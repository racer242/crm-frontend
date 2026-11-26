/**
 * Общие функции для адаптеров (request и response)
 * Подгружаются автоматически через DataAdapterEngine
 *
 * ВАЖНО: функции форматирования дат для отображения удалены — адаптеры
 * передают даты сырыми ISO, а форматирование в часовом поясе зрителя
 * выполняется на клиенте (DataTable type:datetime, Text props.format).
 * Исключение — request-адаптеры статистики: даты подстановки (replacements)
 * конвертируются в пояс сервера API (toZonedDateTime) и отправляются
 * закавыченными (sqlString), т.к. сервер подставляет значения в текст SQL
 * как есть (без кавычек) и они должны быть в поясе хранения данных.
 */

/**
 * Форматирует сумму из копеек в рубли («1 234,56 ₽»).
 * Все API отдают денежные значения в копейках.
 */
function formatSum(sum) {
  if (sum === undefined || sum === null || sum === "") return "—";
  const value = Number(sum);
  if (isNaN(value)) return String(sum);
  return (
    (value / 100)
      .toLocaleString("ru-RU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      // toLocaleString('ru-RU') использует неразрывный пробел (U+00A0) —
      // нормализуем к обычному пробелу для одинакового вывода в Node и браузере
      .replace(/\u00A0/g, " ") + " ₽"
  );
}

/**
 * Форматирует сумму, уже выраженную в рублях («590.30» → «590,30 ₽»).
 * Канал CRM-управления (mgmt): деньги приходят рублями с копейками (§2 ТЗ),
 * делить на 100 не нужно — в отличие от formatSum (промо-инстанс, копейки).
 */
function formatRubles(value) {
  if (value === undefined || value === null || value === "") return "—";
  const num = Number(value);
  if (isNaN(num)) return String(value);
  return (
    num
      .toLocaleString("ru-RU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      .replace(/\u00A0/g, " ") + " ₽"
  );
}

/**
 * Пояс сервера API промо-инстанса для дат подстановки статистических
 * отчётов (replacements.startDate/endDate). Настраивается переменной
 * окружения BITRIX_API_TIMEZONE, по умолчанию — Europe/Moscow.
 */
function getApiTimezone() {
  try {
    return (
      (typeof process !== "undefined" &&
        process.env &&
        process.env.BITRIX_API_TIMEZONE) ||
      "Europe/Moscow"
    );
  } catch (e) {
    return "Europe/Moscow";
  }
}

/**
 * Конвертирует дату (Date | ISO-строка с Z/offset | timestamp) в настенное
 * время заданного пояса в формате "YYYY-MM-DD HH:mm:ss" — для replacements
 * статистических отчётов: значения подставляются в текст SQL как есть,
 * поэтому должны быть в поясе хранения данных сервера (см. getApiTimezone);
 * перед заменой макроса строка оборачивается в кавычки (sqlString).
 *
 * Пустое значение → null (адаптер не включает ключ в replacements).
 * Невалидная дата → возвращается как есть (не ломаем запрос).
 * Невалидный пояс → fallback на Europe/Moscow (Intl бросает RangeError).
 */
function toZonedDateTime(value, timeZone) {
  if (value === undefined || value === null || value === "") return null;

  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return value;

  const options = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    // h23 — чтобы полночь была "00", а не "24" (hour12: false недостаточно)
    hourCycle: "h23",
  };

  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: timeZone || getApiTimezone(),
    }).formatToParts(date);
  } catch (e) {
    // Невалидная таймзона (RangeError) — откатываемся на дефолт
    parts = new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: "Europe/Moscow",
    }).formatToParts(date);
  }

  const get = (type) => {
    const p = parts.find((x) => x.type === type);
    return p ? p.value : "";
  };

  return (
    get("year") +
    "-" +
    get("month") +
    "-" +
    get("day") +
    " " +
    get("hour") +
    ":" +
    get("minute") +
    ":" +
    get("second")
  );
}

/**
 * Граница period-фильтра в настенном времени пояса API — для replacements
 * статистических отчётов (в кавычки оборачивает sqlString на стороне
 * адаптера). edge: "from" — нижняя граница, "to" — верхняя.
 *
 * Контракт FiltersPanel (period): date-only выбор Calendar без времени
 * передаётся строкой 'YYYY-MM-DD' — календарная дата, вне поясов (пояс ОС
 * оператора на границы не влияет). Такие значения трактуются как календарные
 * дни пояса хранения данных:
 *   edge "from" → 'D 00:00:00' (начало дня),
 *   edge "to"   → 'D 23:59:59' (конец дня — весь конечный день включается).
 *
 * Полные значения (Date/ISO — серверные предвыборы, сохранённые URL до этого
 * контракта) конвертируются через toZonedDateTime как есть; полночь пояса
 * в edge "to" снапится на конец дня (полночь в верхней границе практически
 * всегда означает «включая этот день»). Явно выбранное время уважается.
 *
 * Пустое значение → null (адаптер не включает ключ в replacements).
 * Невалидная дата → возвращается как есть (не ломаем запрос).
 */
function toWallPeriodBound(value, edge, timeZone) {
  if (value === undefined || value === null || value === "") return null;

  // Календарная дата 'YYYY-MM-DD' — без new Date (он читает такую строку
  // как UTC-полночь): день в поясе хранения начинается в 00:00:00 и
  // заканчивается в 23:59:59
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value + (edge === "to" ? " 23:59:59" : " 00:00:00");
  }

  const wall = toZonedDateTime(value, timeZone);
  if (
    edge === "to" &&
    typeof wall === "string" &&
    /^\d{4}-\d{2}-\d{2} 00:00:00$/.test(wall)
  ) {
    return wall.slice(0, 10) + " 23:59:59";
  }
  return wall;
}

/**
 * Оборачивает значение в одинарные кавычки для подстановки в SQL текстом.
 * Сервер подставляет значения макросов (replacements) в SQL как есть и
 * кавычки сам не добавляет (обновление 08.10.26), поэтому строковые значения
 * — даты startDate/endDate — фронтенд отправляет уже закавыченными.
 * Апострофы внутри значения удваиваются (' → '').
 */
function sqlString(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

/**
 * Полный URL файла промоинстанса (картинки каталога призов): адрес сервера
 * промоинстанса camps.json → crm_api_url (он же baseUrl канала "instance")
 * + путь из БД (pc.image). Контекст адаптера ctx = { camp: CampItem }
 * передаёт движок (DataAdapterEngine.applyJs ← route.ts /
 * DataFeedServerService). Правила:
 *  - path пуст → "" (картинка скрывается visible-биндингом);
 *  - path — готовый http(s)-URL → проходит как есть;
 *  - нет ctx/кампании/crm_api_url → "" (строить не из чего);
 *  - иначе склейка base + "/" + path (лишние слэши срезаются).
 * image_source_url для отображения картинки НЕ используется — служебное
 * поле промоинстанса, наружу выводится только текстом (попап каталога).
 */
function buildFileUrl(path, ctx) {
  if (typeof path !== "string" || path === "") return "";
  if (/^https?:\/\//i.test(path)) return path;
  const camp = ctx && ctx.camp && typeof ctx.camp === "object" ? ctx.camp : {};
  const base =
    typeof camp.crm_api_url === "string"
      ? camp.crm_api_url.replace(/\/+$/, "")
      : "";
  if (!base) return "";
  return base + "/" + path.replace(/^\/+/, "");
}

/**
 * users-v2 (экспериментальный список участников): алиасы колонок, которые
 * умеет сортировать SQL отчёта — единый белый список для двух адаптеров:
 *  - stats.users.execute.request.js: ORDER_BY принимает только алиас из
 *    списка (чужое значение → дефолт created_at + DESC);
 *  - stats.users.report.response.js: колонки вне списка получают
 *    sortable: false — DataTable не предлагает сортировку, которую SQL
 *    не применит (например full_name — вычисляемое выражение CONCAT(...),
 *    participant_code — исключён по решению).
 */
const USERS_V2_SORTABLE_COLUMNS = [
  "user_id",
  "email",
  "status",
  "participant_status",
  "balance",
  "total_earned",
  "mailing",
  "created_at",
];

function isUsersV2Sortable(column) {
  return USERS_V2_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * receipts («Просмотр чеков» — основная страница «Чеки», с 09.10.26 переведена
 * из эксперимента receipts-v2): алиасы колонок, которые
 * умеет сортировать SQL отчёта — сортировочная карта §4 спеки
 * .prompts/new_req_receipts.md (null = не сортируется), единый белый список
 * для двух адаптеров:
 *  - stats.receipts.execute.request.js: ORDER_BY принимает только алиас из
 *    списка (чужое значение → дефолт registration_date + DESC);
 *  - stats.receipts.report.response.js: колонки вне списка получают
 *    sortable: false — DataTable не предлагает сортировку, которую SQL
 *    не применит (full_name — вычисляемое выражение CONCAT_WS(...),
 *    promo_products_count / promo_products_amount — агрегаты подзапроса).
 */
const RECEIPTS_SORTABLE_COLUMNS = [
  "registration_date",
  "purchase_date",
  "participant_code",
  "email",
  "total_amount",
  "retail_chain",
  "fns_status",
  "moderation_status",
];

function isReceiptsSortable(column) {
  return RECEIPTS_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * users для кампании avito_to_the_top (config_patch → авито-версии адаптеров
 * stats.users.execute.request.avito.js / stats.users.report.response.avito.js):
 * алиасы колонок, которые умеет сортировать SQL отчёта кампании (маппинг
 * .prompts/avito_req.md — avito_id/telegram_id из bot_users, category_name/
 * league_name сортируются по алиасу выдачи). Единый белый список для двух
 * авито-адаптеров; эталонный список сохранён целиком (колонки, отсутствующие
 * в метаданных кампании, просто не показываются).
 */
const USERS_AVITO_SORTABLE_COLUMNS = [
  "user_id",
  "email",
  "status",
  "participant_status",
  "balance",
  "total_earned",
  "mailing",
  "created_at",
  "avito_id",
  "telegram_id",
  "category_name",
  "league_name",
];

function isUsersAvitoSortable(column) {
  return USERS_AVITO_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * users для кампании avito_to_the_top: сентинел-код пункта «Не назначено» в
 * dropdown-фильтрах «Категория»/«Лига». Пункт в options добавляет
 * dictionaries.response.avito.js (статические api-маршруты dict_categories /
 * dict_leagues кампании в config/camps/avito_to_the_top/patch.json),
 * SQL-фрагмент собирает stats.users.execute.request.avito.js: выбор пункта →
 * AND (col IS NULL OR col = '') — участники без назначенного значения.
 * Значение выбрано так, чтобы не совпасть с реальными кодами справочников,
 * и переживает URL-синхронизацию (?category=__none__).
 */
const AVITO_UNASSIGNED_CODE = "__none__";

/**
 * users для кампании avito_to_the_top: обобщённые пункты пар лиг
 * «*ML / *ML_big» в dropdown-фильтре «Лига» (обновление 11.11.26). У каждой
 * лиги с кодом, заканчивающимся на _ML, есть расширенная пара с кодом
 * _ML_big (Cargo/Evacuation/Passenger); логика рейтинга считает их одной
 * лигой (общие агрегации — место в рейтинге, позиция относительно участников),
 * поэтому в справочнике лиг dictionaries.response.avito.js для каждой такой
 * пары после _big вставляется обобщённый пункт с лейблом «<имя base> (все)» и
 * псевдо-кодом pair:<base>. stats.users.execute.request.avito.js разворачивает
 * его синтаксически в IN ('base', 'base_big') — как и сентинел выше, правило
 * самосогласовано между двумя адаптерами через _shared.js. Префикс pair: не
 * встречается в реальных кодах справочников и переживает URL-синхронизацию
 * (?league=pair:Passenger_ML); правило привязано к суффиксам кодов, поэтому в
 * справочниках без пар (например категорий) инъекций не бывает.
 */
const AVITO_ML_PAIR_SUFFIX = "_big";
const AVITO_ML_PAIR_PREFIX = "pair:";

/**
 * users для кампании avito_to_the_top, запрос «Задания участника» (query_id
 * user-avito-tasks, .prompts/user-page-sql2_1.md): алиасы колонок, которые
 * умеет сортировать SQL запроса (маппинг сортировки из дока — 16 алиасов,
 * description → null: длинный текст без индекса не сортируется), единый
 * белый список для двух адаптеров:
 *  - stats.users.tasks.execute.request.avito.js: ORDER_BY принимает только
 *    алиас из списка (чужое значение → дефолт assigned_at + DESC);
 *  - stats.users.tasks.report.response.avito.js: колонки метаданных получают
 *    sortable по этому же списку — DataTable не предлагает сортировку,
 *    которую SQL не применит.
 */
const USERS_AVITO_TASKS_SORTABLE_COLUMNS = [
  "task_id",
  "task_code",
  "title",
  "start_date",
  "finish_date",
  "is_continuous",
  "league_code",
  "segment",
  "status",
  "display_status",
  "accrued_at",
  "avito_id",
  "telegram_id",
  "assigned_at",
  "updated_at",
];

function isUsersAvitoTasksSortable(column) {
  return USERS_AVITO_TASKS_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * users для кампании avito_to_the_top, запрос «Транзакции» (query_id
 * transactions, .prompts/transactions.md §3/§4): алиасы колонок, которые
 * умеет сортировать SQL отчёта (маппинг сортировки дока — 18 алиасов,
 * full_name/error_message → null: вычисляемое CONCAT_WS и длинный текст без
 * индекса не сортируются), единый белый список для трёх адаптеров:
 *  - stats.transactions.execute.request.avito.js: ORDER_MAP (alias → SQL)
 *    покрывает те же ключи;
 *  - stats.transactions.report.response.avito.js: колонки метаданных получают
 *    sortable по этому же списку (и серверные sortable:false уважается);
 *  - фолбэк-колонки адаптера метаданных построены по §3 спеки с sortable из
 *    этого списка.
 */
const TRANSACTIONS_SORTABLE_COLUMNS = [
  "transaction_id",
  "processed_at_msk",
  "type_code",
  "status",
  "points",
  "avito_id",
  "telegram_id",
  "participant_code",
  "user_id",
  "email",
  "category_name",
  "task_code",
  "task_title",
  "segment",
  "league_code",
  "league_name",
];

function isTransactionsSortable(column) {
  return TRANSACTIONS_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * users для кампании avito_to_the_top, запрос «Транзакции участника» (query_id
 * user-transactions, .prompts/transactions-user.md §3): 10 из 11 алиасов
 * сортируемого списка (error_message → null = не сортируется). Единый список
 * для stats.user-transactions.report.response.avito.js (метаданные + фолбэк
 * колонок); request-адаптер валидирует своим ORDER_MAP (та же карта без
 * full_name/avito_id/telegram_id/participant_code/user_id/email/category_name
 * — у запроса участника этих колонок нет).
 */
const USER_TRANSACTIONS_SORTABLE_COLUMNS = [
  "transaction_id",
  "processed_at_msk",
  "type_code",
  "status",
  "points",
  "task_code",
  "task_title",
  "segment",
  "league_code",
  "league_name",
];

function isUserTransactionsSortable(column) {
  return USER_TRANSACTIONS_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * Каталог призов (эталон, страница /ops/prize-catalog, query_id
 * prize-catalog, .prompts/prize-catalog.md): алиасы колонок, которые умеет
 * сортировать SQL отчёта — карта §4 спеки (null = не сортируется;
 * price_rub сортируется по pc.price — копейки). Единый белый список для
 * двух адаптеров:
 *  - stats.prize-catalog.execute.request.js: ORDER_BY принимает только
 *    алиас из списка (чужое значение → дефолт created_at + DESC);
 *  - stats.prize-catalog.report.response.js: колонки вне списка получают
 *    sortable: false — DataTable не предлагает сортировку, которую SQL
 *    не применит (description/image/image_source_url).
 */
const PRIZE_CATALOG_SORTABLE_COLUMNS = [
  "prize_id",
  "code",
  "type_code",
  "title",
  "price_rub",
  "points_cost",
  "act_required",
  "active",
  "is_removed",
  "target_count",
  "created_at",
  "updated_at",
];

function isPrizeCatalogSortable(column) {
  return PRIZE_CATALOG_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * Страница «Призы» (эталон, /ops/prizes, query_id prizes,
 * .prompts/prizes.md): алиасы колонок, которые умеет сортировать SQL
 * отчёта — 22 алиаса §3/§4 спеки (full_name — склейка TRIM(CONCAT_WS)
 * по u.first_name/u.last_name — и act_scan_original_name — имя файла —
 * не сортируются). Единый белый список для двух адаптеров:
 *  - stats.prizes.execute.request.js: ORDER_BY принимает только алиас из
 *    списка (чужое значение → дефолт created_at + DESC);
 *  - stats.prizes.report.response.js: колонки вне списка получают
 *    sortable: false — DataTable не предлагает сортировку, которую SQL
 *    не применит.
 */
const PRIZES_SORTABLE_COLUMNS = [
  "instance_id",
  "prize_code",
  "prize_title",
  "type_code",
  "price_rub",
  "points_cost",
  "act_required",
  "user_id",
  "participant_code",
  "email",
  "issued_at",
  "pool_status",
  "status",
  "act_status",
  "act_scan_uploaded_at",
  "raffle_name",
  "raffle_type",
  "raffle_status",
  "drawn_at",
  "place",
  "external_id",
  "created_at",
];

function isPrizesSortable(column) {
  return PRIZES_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * Акты (страница «Акты», /ops/acts, query_id acts, .prompts/acts.md):
 * алиасы колонок, которые умеет сортировать SQL отчёта — карта §4 спеки
 * (null = не сортируется: act_scan_original_name/act_scan_mime/
 * act_scan_stored_name — поля файла, full_name — склейка
 * TRIM(CONCAT_WS(...))); act_state/days_on_review/act_file_present/has_*
 * сортируются по алиасам SELECT (значения всегда 0/1). Единый белый список
 * для двух адаптеров:
 *  - stats.acts.execute.request.js: ORDER_BY принимает только алиас из
 *    списка (чужое значение → дефолт act_scan_uploaded_at + DESC);
 *  - stats.acts.report.response.js: колонки вне списка получают
 *    sortable: false — DataTable не предлагает сортировку, которую SQL
 *    не применит.
 */
const ACTS_SORTABLE_COLUMNS = [
  "instance_id",
  "act_status",
  "act_state",
  "act_scan_uploaded_at",
  "days_on_review",
  "act_file_present",
  "act_scan_size",
  "act_required",
  "prize_code",
  "prize_title",
  "type_code",
  "price_rub",
  "user_id",
  "participant_code",
  "email",
  "has_passport",
  "has_passport_issue_date",
  "has_passport_issued_by",
  "has_address",
  "has_inn",
  "has_snils",
  "has_agreement",
  "has_passport_main_scan",
  "has_passport_reg_scan",
  "has_inn_scan",
  "has_snils_scan",
  "issued_at",
  "status",
  "pool_status",
  "external_id",
  "created_at",
];

function isActsSortable(column) {
  return ACTS_SORTABLE_COLUMNS.indexOf(String(column || "")) >= 0;
}

/**
 * Словари статусов чека (docs/platform updates/CRM-бэкенд API модерации
 * чеков.md §4.1 moderation_statuses / §4.2 fns_statuses — коды и русские
 * имена). Используются списком «Модерация чеков»:
 *  - mgmt.receipts.get.response.js — опции быстрых дропдаунов статусов
 *    (moderation_quick_options / fns_quick_options) строятся из мета
 *    фильтров списка + этих словарей;
 *  - mgmt.receipts.get.request.js — boolean-массив панели фильтров
 *    (позиции opts, контракт FiltersPanel) конвертируется в кодовый массив
 *    значения запроса §5.1 ({"id": "moderation_status", "value": ["pending"]}).
 */
const MODERATION_STATUS_DICT = [
  { id: "pending", name: "На модерации" },
  { id: "approved", name: "Одобрен" },
  { id: "rejected", name: "Отклонен" },
  { id: "suspended", name: "Отложен" },
  { id: "need_photo", name: "Запрос фото" },
];

const FNS_STATUS_DICT = [
  { id: "no_check", name: "Не проверен" },
  { id: "wait", name: "Ожидает ФНС" },
  { id: "wrong", name: "Не найден в ФНС" },
  { id: "correct", name: "Чек корректный" },
];

/**
 * Значение options-фильтра статусов → массив кодов словаря (§5.1).
 * Формы входа (обе легальны — мета фильтров приходит с сервера, история
 * сохранённых состояний/URL):
 *  - boolean-массив по позициям opts (контракт FiltersPanel) → выбранные
 *    позиции сопоставляются со словарём;
 *  - массив строк (коды или русские имена) → каждая строка сопоставляется
 *    со словарём;
 *  - скаляр (строка) → массив из одного кода;
 *  - пусто/undefined/null → [].
 * opts могут быть кодами или русскими именами — сопоставление в обоих
 * вариантах, без учёта регистра; без opts позиции boolean-массива
 * считаются позициями словаря. Неизвестные значения пропускаются,
 * дубликаты схлопываются.
 */
function optionsFilterToCodes(value, opts, dict) {
  const codes = [];
  const push = (raw) => {
    const needle = String(raw).trim().toLowerCase();
    if (!needle) return;
    const row = dict.find(
      (item) => item.id === needle || item.name.toLowerCase() === needle,
    );
    if (row && codes.indexOf(row.id) < 0) codes.push(row.id);
  };

  let selected = [];
  if (
    Array.isArray(value) &&
    value.some((item) => typeof item === "boolean")
  ) {
    const positions = Array.isArray(opts) && opts.length ? opts : dict.map((r) => r.id);
    selected = value
      .map((on, index) => (on ? positions[index] : null))
      .filter((opt) => opt !== null && opt !== undefined && opt !== "");
  } else if (Array.isArray(value)) {
    selected = value;
  } else if (value !== undefined && value !== null && value !== "") {
    selected = [value];
  }

  selected.forEach(push);
  return codes;
}

/**
 * Опции быстрого дропдауна статусов ({id, name}) из мета фильтров списка
 * + словарь §4.1/§4.2. Фильтр отсутствует или opts пусты → полный словарь;
 * opts (коды или русские имена) сужают список, порядок — словарный.
 */
function quickStatusOptions(filters, filterId, dict) {
  const filter = (Array.isArray(filters) ? filters : []).find(
    (item) => item && item.id === filterId,
  );
  const opts = filter && Array.isArray(filter.opts) ? filter.opts : null;
  if (!opts || opts.length === 0) {
    return dict.map((row) => ({ ...row }));
  }
  const normalized = opts.map((opt) => String(opt).trim().toLowerCase());
  return dict
    .filter((row) =>
      normalized.some(
        (opt) => opt === row.id || opt === row.name.toLowerCase(),
      ),
    )
    .map((row) => ({ ...row }));
}

/**
 * Выбранный код быстрого дропдауна статусов из мета фильтров списка
 * (эхо применённых фильтров): первый код фильтра, валидный по словарю
 * §4.1/§4.2. Фильтра нет или значение пусто → "". Значение бывает строкой
 * или массивом (мульти-выбор панели) — берётся первая валидная позиция,
 * регистр не учитывается. Используется response-адаптером списка для
 * синхронизации значения дропдауна с фактическим фильтром (панель, чипы,
 * URL-восстановление — единая модель).
 */
function quickStatusValue(filters, filterId, dict) {
  const filter = (Array.isArray(filters) ? filters : []).find(
    (item) => item && item.id === filterId,
  );
  const raw = filter ? filter.value : null;
  const list = Array.isArray(raw)
    ? raw
    : raw !== undefined && raw !== null && raw !== ""
      ? [raw]
      : [];
  for (const item of list) {
    const needle = String(item).trim().toLowerCase();
    if (!needle) continue;
    const row = dict.find(
      (r) => r.id === needle || r.name.toLowerCase() === needle,
    );
    if (row) return row.id;
  }
  return "";
}


# Спецификация: карточка одного акта

Одна запись по `{{INSTANCE_ID}}`: акт с файлом, участник с анкетой и сканами, приз краткой справкой, розыгрыш кратко. Все значения — скалярные, по колонкам; JSON-типов в выдаче нет.

> **Защищённый сценарий, не отчёт.** Выгружаются значения ПД (паспорт, ИНН, СНИЛС, адрес) — они нужны для оформления акта. Доступ: отдельное право, журналирование обращений, без кэширования ответа и попадания в экспорт.

---

## 1. Подстановка

| Макрос            | Смысл                                        | Пример значения                          |
| ----------------- | -------------------------------------------- | ---------------------------------------- |
| `{{INSTANCE_ID}}` | UUID экземпляра приза (`prize_instances.id`) | `'01a0c828-5d8f-7b60-867b-266d1fbdbafa'` |

```javascript
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!UUID_RE.test(raw)) throw new Error("Некорректный UUID экземпляра");
return `'${raw}'`;
```

Запрос к серверу: `page = 1`, `limit = 1`, `replacements = { INSTANCE_ID }`. Макрос используется дважды — в поиске экземпляра и в отборе розыгрыша.

---

## 2. SQL-запрос

```sql
WITH win AS (
    SELECT
        raffle_id,
        ROW_NUMBER() OVER (ORDER BY occurred_at DESC, id DESC) AS rn
    FROM raffle_chance
    WHERE is_winning = 1
      AND LOWER(payload->>'$.prize_instance') = LOWER({{INSTANCE_ID}})
)
SELECT
    -- Акт
    BIN_TO_UUID(pi.id)                               AS instance_id,
    pi.act_status,
    CASE
        WHEN pc.act_required = 0            THEN 'NOT_REQUIRED'
        WHEN pi.act_status = 'APPROVED'     THEN 'APPROVED'
        WHEN pi.act_status = 'REJECTED'     THEN 'REJECTED'
        WHEN pi.act_status = 'ACT_UPLOADED' THEN 'ON_REVIEW'
        ELSE 'WAITING_UPLOAD'
    END                                              AS act_state,
    pi.act_scan_stored_name,
    pi.act_scan_original_name,
    pi.act_scan_mime,
    pi.act_scan_size,
    pi.act_scan_uploaded_at,

    -- Участник
    BIN_TO_UUID(pi.user_id)                          AS user_id,
    u.participant_code,
    u.email,
    u.phone,
    u.last_name,
    u.first_name,
    u.third_name,
    TRIM(CONCAT_WS(' ', u.last_name, u.first_name, u.third_name)) AS full_name,
    u.status                                         AS owner_status,
    u.participant_status                             AS owner_participant_status,
    u.created_at                                     AS owner_registered_at,

    -- Расширенная анкета (ПД)
    ue.agreement,
    ue.inn,
    ue.snils,
    ue.passport_series_number,
    ue.passport_issue_date,
    ue.passport_issued_by,
    ue.passport_address,
    ue.updated_at                                    AS extended_updated_at,

    -- Скан: паспорт, основная страница
    ud_pm.stored_name                                AS passport_main_stored_name,
    ud_pm.original_name                              AS passport_main_original_name,
    ud_pm.mime_type                                  AS passport_main_mime,
    ud_pm.size                                       AS passport_main_size,
    ud_pm.created_at                                 AS passport_main_uploaded_at,

    -- Скан: паспорт, регистрация
    ud_pr.stored_name                                AS passport_reg_stored_name,
    ud_pr.original_name                              AS passport_reg_original_name,
    ud_pr.mime_type                                  AS passport_reg_mime,
    ud_pr.size                                       AS passport_reg_size,
    ud_pr.created_at                                 AS passport_reg_uploaded_at,

    -- Скан: ИНН
    ud_inn.stored_name                               AS inn_scan_stored_name,
    ud_inn.original_name                             AS inn_scan_original_name,
    ud_inn.mime_type                                 AS inn_scan_mime,
    ud_inn.size                                      AS inn_scan_size,
    ud_inn.created_at                                AS inn_scan_uploaded_at,

    -- Скан: СНИЛС
    ud_sn.stored_name                                AS snils_scan_stored_name,
    ud_sn.original_name                              AS snils_scan_original_name,
    ud_sn.mime_type                                  AS snils_scan_mime,
    ud_sn.size                                       AS snils_scan_size,
    ud_sn.created_at                                 AS snils_scan_uploaded_at,

    -- Приз (кратко)
    BIN_TO_UUID(pi.prize_id)                         AS prize_id,
    pc.code                                          AS prize_code,
    pc.title                                         AS prize_title,
    pc.type_code,
    ROUND(pc.price / 100, 2)                         AS price_rub,
    pc.points_cost,
    pc.act_required,

    -- Розыгрыш (кратко)
    BIN_TO_UUID(r.id)                                AS raffle_id,
    r.name                                           AS raffle_name,
    r.type                                           AS raffle_type,
    r.status                                         AS raffle_status,
    (SELECT GROUP_CONCAT(jt.source_code ORDER BY jt.source_code SEPARATOR ', ')
       FROM JSON_TABLE(r.source_types, '$[*]'
            COLUMNS (source_code VARCHAR(30) PATH '$')) AS jt
    )                                                AS raffle_source_types,
    r.drawn_at                                       AS raffle_drawn_at,

    -- Состояние экземпляра
    pi.issued_at,
    pi.status,
    pi.pool_status,
    pi.external_id,
    pi.created_at
FROM prize_instances pi
JOIN prize_catalog pc      ON pc.id = pi.prize_id
LEFT JOIN `user` u         ON u.id = pi.user_id
LEFT JOIN user_extended ue ON ue.user_id = pi.user_id
LEFT JOIN user_documents ud_pm  ON ud_pm.user_id  = pi.user_id AND ud_pm.document_type  = 'passport_main'
LEFT JOIN user_documents ud_pr  ON ud_pr.user_id  = pi.user_id AND ud_pr.document_type  = 'passport_reg'
LEFT JOIN user_documents ud_inn ON ud_inn.user_id = pi.user_id AND ud_inn.document_type = 'inn_scan'
LEFT JOIN user_documents ud_sn  ON ud_sn.user_id  = pi.user_id AND ud_sn.document_type  = 'snils_scan'
LEFT JOIN win w            ON w.rn = 1
LEFT JOIN raffle r         ON r.id = w.raffle_id
WHERE pi.id = UUID_TO_BIN({{INSTANCE_ID}})
```

**Соединения.** Все по уникальным ключам, `eq_ref`, не более одной строки на соединение: `pc` — PK, `u` — PK, `ue` — UNIQUE `user_id`, четыре `user_documents` — UNIQUE `(user_id, document_type)`, `r` — PK. В `win` остаётся одна строка (`rn = 1`); условие связи с экземпляром не нужно — CTE уже отфильтрован по тому же `{{INSTANCE_ID}}`. Строка акта не размножается.

**Сканы развёрнуты по колонкам.** Четыре типа документов известны и фиксированы, поэтому вместо массива — четыре набора скалярных полей. Префикс колонки совпадает со значением `document_type`.

**`raffle_source_types` — строка.** JSON-массив из БД разворачивается через `JSON_TABLE` + `GROUP_CONCAT`: `["receipt","promo_code"]` → `receipt, promo_code`. Пустой массив даёт `NULL`.

**Связь с розыгрышем** — через `payload.prize_instance` (подтверждено выгрузкой). `LOWER()` с двух сторон обязателен: строки из JSON сравниваются бинарно. Данные шанса не выводятся, шанс служит только мостом.

---

## 3. Описание колонок (JSON)

```json
[
  { "name": "instance_id", "type": "string", "title": "ID экземпляра" },
  { "name": "act_status", "type": "string", "title": "Статус акта" },
  { "name": "act_state", "type": "string", "title": "Состояние акта (сводно)" },
  {
    "name": "act_scan_stored_name",
    "type": "string",
    "title": "Файл акта (внутреннее имя)"
  },
  {
    "name": "act_scan_original_name",
    "type": "string",
    "title": "Файл акта (исходное имя)"
  },
  { "name": "act_scan_mime", "type": "string", "title": "MIME файла акта" },
  {
    "name": "act_scan_size",
    "type": "number",
    "title": "Размер файла акта, байт"
  },
  {
    "name": "act_scan_uploaded_at",
    "type": "datetime",
    "title": "Дата загрузки акта"
  },

  { "name": "user_id", "type": "string", "title": "ID участника" },
  { "name": "participant_code", "type": "string", "title": "Код участника" },
  { "name": "email", "type": "string", "title": "Email" },
  { "name": "phone", "type": "string", "title": "Телефон" },
  { "name": "last_name", "type": "string", "title": "Фамилия" },
  { "name": "first_name", "type": "string", "title": "Имя" },
  { "name": "third_name", "type": "string", "title": "Отчество" },
  { "name": "full_name", "type": "string", "title": "ФИО" },
  {
    "name": "owner_status",
    "type": "string",
    "title": "Статус учётной записи"
  },
  {
    "name": "owner_participant_status",
    "type": "string",
    "title": "Статус анкеты"
  },
  {
    "name": "owner_registered_at",
    "type": "datetime",
    "title": "Дата регистрации"
  },

  { "name": "agreement", "type": "boolean", "title": "Согласие" },
  { "name": "inn", "type": "string", "title": "ИНН", "sensitive": true },
  { "name": "snils", "type": "string", "title": "СНИЛС", "sensitive": true },
  {
    "name": "passport_series_number",
    "type": "string",
    "title": "Паспорт: серия и номер",
    "sensitive": true
  },
  {
    "name": "passport_issue_date",
    "type": "date",
    "title": "Паспорт: дата выдачи",
    "sensitive": true
  },
  {
    "name": "passport_issued_by",
    "type": "string",
    "title": "Паспорт: кем выдан",
    "sensitive": true
  },
  {
    "name": "passport_address",
    "type": "string",
    "title": "Адрес регистрации",
    "sensitive": true
  },
  {
    "name": "extended_updated_at",
    "type": "datetime",
    "title": "Дата обновления анкеты"
  },

  {
    "name": "passport_main_stored_name",
    "type": "string",
    "title": "Скан паспорта (основной): внутреннее имя",
    "sensitive": true
  },
  {
    "name": "passport_main_original_name",
    "type": "string",
    "title": "Скан паспорта (основной): файл",
    "sensitive": true
  },
  {
    "name": "passport_main_mime",
    "type": "string",
    "title": "Скан паспорта (основной): MIME"
  },
  {
    "name": "passport_main_size",
    "type": "number",
    "title": "Скан паспорта (основной): размер, байт"
  },
  {
    "name": "passport_main_uploaded_at",
    "type": "datetime",
    "title": "Скан паспорта (основной): загружен"
  },

  {
    "name": "passport_reg_stored_name",
    "type": "string",
    "title": "Скан паспорта (регистрация): внутреннее имя",
    "sensitive": true
  },
  {
    "name": "passport_reg_original_name",
    "type": "string",
    "title": "Скан паспорта (регистрация): файл",
    "sensitive": true
  },
  {
    "name": "passport_reg_mime",
    "type": "string",
    "title": "Скан паспорта (регистрация): MIME"
  },
  {
    "name": "passport_reg_size",
    "type": "number",
    "title": "Скан паспорта (регистрация): размер, байт"
  },
  {
    "name": "passport_reg_uploaded_at",
    "type": "datetime",
    "title": "Скан паспорта (регистрация): загружен"
  },

  {
    "name": "inn_scan_stored_name",
    "type": "string",
    "title": "Скан ИНН: внутреннее имя",
    "sensitive": true
  },
  {
    "name": "inn_scan_original_name",
    "type": "string",
    "title": "Скан ИНН: файл",
    "sensitive": true
  },
  { "name": "inn_scan_mime", "type": "string", "title": "Скан ИНН: MIME" },
  {
    "name": "inn_scan_size",
    "type": "number",
    "title": "Скан ИНН: размер, байт"
  },
  {
    "name": "inn_scan_uploaded_at",
    "type": "datetime",
    "title": "Скан ИНН: загружен"
  },

  {
    "name": "snils_scan_stored_name",
    "type": "string",
    "title": "Скан СНИЛС: внутреннее имя",
    "sensitive": true
  },
  {
    "name": "snils_scan_original_name",
    "type": "string",
    "title": "Скан СНИЛС: файл",
    "sensitive": true
  },
  { "name": "snils_scan_mime", "type": "string", "title": "Скан СНИЛС: MIME" },
  {
    "name": "snils_scan_size",
    "type": "number",
    "title": "Скан СНИЛС: размер, байт"
  },
  {
    "name": "snils_scan_uploaded_at",
    "type": "datetime",
    "title": "Скан СНИЛС: загружен"
  },

  { "name": "prize_id", "type": "string", "title": "ID позиции каталога" },
  { "name": "prize_code", "type": "string", "title": "Код приза в CRM" },
  { "name": "prize_title", "type": "string", "title": "Название приза" },
  { "name": "type_code", "type": "string", "title": "Группа (тип)" },
  { "name": "price_rub", "type": "number", "title": "Стоимость, ₽ (для акта)" },
  { "name": "points_cost", "type": "number", "title": "Цена в баллах" },
  { "name": "act_required", "type": "boolean", "title": "Акт требуется" },

  { "name": "raffle_id", "type": "string", "title": "ID розыгрыша" },
  { "name": "raffle_name", "type": "string", "title": "Розыгрыш" },
  { "name": "raffle_type", "type": "string", "title": "Тип розыгрыша" },
  { "name": "raffle_status", "type": "string", "title": "Статус розыгрыша" },
  {
    "name": "raffle_source_types",
    "type": "string",
    "title": "Источники шансов"
  },
  { "name": "raffle_drawn_at", "type": "datetime", "title": "Дата розыгрыша" },

  { "name": "issued_at", "type": "datetime", "title": "Дата выдачи приза" },
  { "name": "status", "type": "string", "title": "Статус приза" },
  { "name": "pool_status", "type": "string", "title": "Статус в пуле" },
  { "name": "external_id", "type": "string", "title": "ID во внешней системе" },
  {
    "name": "created_at",
    "type": "datetime",
    "title": "Дата создания экземпляра"
  }
]
```

`"sensitive": true` — маркер для слоя выдачи: маскируется по умолчанию, раскрывается по отдельному праву. Если формат колонок его не поддерживает — ведите список в конфигурации маршрута.

---

## 4. Файлы

**Публичных адресов файлов в БД нет.** Файлы лежат вне каталога сайта, отдаёт их приложение по своим маршрутам; в таблицах только `stored_name`. URL собирает слой выдачи:

```javascript
act.file_url = act.act_scan_stored_name
  ? renderRoute(ACT_SCAN_ROUTE, { storedName: act.act_scan_stored_name })
  : null;

const SCANS = ["passport_main", "passport_reg", "inn_scan", "snils_scan"];

act.scans = SCANS.map((type) => ({
  type,
  original_name: act[`${type}_original_name`],
  mime: act[`${type}_mime`],
  size: act[`${type}_size`],
  uploaded_at: act[`${type}_uploaded_at`],
  file_url: act[`${type}_stored_name`]
    ? renderRoute(USER_DOCUMENT_ROUTE, {
        storedName: act[`${type}_stored_name`],
      })
    : null,
}));
```

**Превью или ссылка** — по MIME, отдельного признака в выдаче нет:

| Условие                             | Отображение                                     |
| ----------------------------------- | ----------------------------------------------- |
| `mime` начинается с `image/`        | превью изображения                              |
| `mime` иной, `stored_name` заполнен | ссылка на скачивание (обычно `application/pdf`) |
| `stored_name` пуст                  | блок «не загружено»                             |

---

## 5. Преобразование ответа

### 5.1. Ответ сервера

```json
{
  "columns": [],
  "rows": [],
  "filters": [],
  "search": "",
  "pagination": { "page": 1, "limit": 1, "total_items": 1, "total_pages": 1 }
}
```

### 5.2. Типы значений

| Тип БД                                  | Тип в объекте       | Правило                                                                                                                                                   |
| --------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BINARY(16)`                            | `string`            | `BIN_TO_UUID()` в SQL                                                                                                                                     |
| `INT` (копейки, `price`)                | `number`            | /100, `ROUND(...,2)`                                                                                                                                      |
| `INT` (баллы, байты)                    | `number`            | как есть                                                                                                                                                  |
| `TINYINT` (`agreement`, `act_required`) | `boolean`           | `1`/`0` → `true`/`false`; `NULL` сохраняется                                                                                                              |
| `DATETIME`                              | `string`            | ISO-8601 `YYYY-MM-DDTHH:MM:SS+03:00`; даты МСК, без конвертации                                                                                           |
| `DATE` (`passport_issue_date`)          | `string`            | `YYYY-MM-DD`, без времени и пояса                                                                                                                         |
| `JSON` в БД (`source_types`)            | `string`            | развёрнут в строку через запятую в SQL                                                                                                                    |
| `VARCHAR` (enum)                        | `string` + `_label` | `act_status_label`, `act_state_label`, `status_label`, `pool_status_label`, `owner_status_label`, `owner_participant_status_label`, `raffle_status_label` |
| `NULL`                                  | `null`              | в JSON                                                                                                                                                    |

### 5.3. Формирование карточки

```javascript
const row = result.rows[0];
if (!row) return null; // экземпляр не найден → 404

const act = transformRow(row); // ключи = columns[].name
// далее: подписи enum, file_url, маска ПД по праву
```

`meta` не формируется; `pagination.total_items` — только признак наличия записи.

### 5.4. Словари

**`act_state`**

| Значение         | Подпись          | Условие                           |
| ---------------- | ---------------- | --------------------------------- |
| `NOT_REQUIRED`   | Акт не требуется | `act_required = 0`                |
| `WAITING_UPLOAD` | Ожидает загрузки | требуется, `act_status = PENDING` |
| `ON_REVIEW`      | На проверке      | `act_status = ACT_UPLOADED`       |
| `APPROVED`       | Подтверждён      | `act_status = APPROVED`           |
| `REJECTED`       | Отклонён         | `act_status = REJECTED`           |

**`raffle_status`**: `DRAFT` — Черновик, `IN_PROGRESS` — В процессе, `COMPLETED` — Завершён, `PUBLISHED` — Опубликован, `ANNULLED` — Аннулирован.

**Источники шансов** (для разбора строки `raffle_source_types`): `receipt` — Чек, `promo_code` — Промокод, `gtin_code` — Код маркировки, `game_win` — Выигрыш в игре, `points_purchase` — Покупка за баллы, `manual` — Ручной.

```javascript
act.raffle_source_types_label = (act.raffle_source_types ?? "")
  .split(", ")
  .filter(Boolean)
  .map((code) => SOURCE_LABELS[code] ?? code)
  .join(", ");
```

Подписи `status` и `pool_status` — из `opts` + `mapping` фильтров отчёта «Призы».

### 5.5. Готовность комплекта — на фронте

```javascript
const filled = (v) => v !== null && v !== undefined && String(v).trim() !== "";

const missing = [
  !filled(act.passport_series_number) && "Паспорт: серия и номер",
  !filled(act.passport_issue_date) && "Паспорт: дата выдачи",
  !filled(act.passport_issued_by) && "Паспорт: кем выдан",
  !filled(act.passport_address) && "Адрес регистрации",
  !filled(act.inn) && "ИНН",
  !filled(act.snils) && "СНИЛС",
  act.agreement !== true && "Согласие",
  !filled(act.passport_main_stored_name) && "Скан паспорта (основной)",
  !filled(act.passport_reg_stored_name) && "Скан паспорта (регистрация)",
  !filled(act.inn_scan_stored_name) && "Скан ИНН",
  !filled(act.snils_scan_stored_name) && "Скан СНИЛС",
].filter(Boolean);

const docsReady = missing.length === 0;
```

Если требуемый набор зависит от стоимости приза — состав проверки корректируется по `price_rub` и порогу из бизнес-правила (в схеме порога нет).

---

## 6. Нюансы

### Акт и документы

1. **Заполненность видна по значениям.** `NULL` в поле анкеты — не заполнено; `NULL` в `*_stored_name` — скан не загружен; `act_scan_stored_name = NULL` — акт не загружен. Признаков наличия и производных флагов в выдаче нет.
2. **`agreement` может быть `NULL`** — записи в `user_extended` нет вообще; `false` — анкета есть, согласия нет. Различие полезно, поэтому `COALESCE` не применяется.
3. **Сканы развёрнуты по колонкам, набор типов фиксирован.** Префиксы совпадают со значениями `document_type`. `document_type` — `VARCHAR(30)` без `CHECK`: если в БД появится новый тип, он в карточку не попадёт — набор соединений и колонок расширяется вручную.
4. **Один файл на тип** — `UNIQUE (user_id, document_type)`; повторная загрузка замещает запись.
5. **У сканов нет флага отзыва** — удаление физическое, наличие = строка существует.
6. **Кто и когда проверил акт — не хранится.** В `prize_instances` нет `act_moderator_id` / `act_checked_at` (в отличие от `receipt`). Доступны только `act_status` и `act_scan_uploaded_at`.
7. **Нет `updated_at`** ни у `prize_instances`, ни у `user_documents`. Дата обновления анкеты — `extended_updated_at`, дата загрузки скана — `*_uploaded_at`.
8. **Рассогласование**: `act_scan_stored_name` заполнен при `act_status = 'PENDING'` (или наоборот) — повод проверить данные.
9. **`act_required = 0`** — карточка отдаётся, `act_state = NOT_REQUIRED`; файл акта при этом может быть загружен (аномалия).

### Розыгрыш

10. **Пустой блок — не ошибка.** Все `raffle_*` равны `NULL`, если приз куплен за баллы, выдан вручную, либо шанс пришёл из CRM без ключа `prize_instance`. Акт при этом оформляется штатно.
11. **Несколько выигрышных шансов на экземпляр** — аномалия данных; берётся самый поздний по `occurred_at`. В выдаче не отражается: данные шанса не выводятся. При необходимости контроля — отдельный диагностический запрос по `raffle_chance`.
12. **`raffle_source_types` — строка кодов через запятую**, отсортирована по алфавиту. Пустой массив в БД даёт `NULL`. Подписи собираются на фронте по словарю.
13. **Протокол розыгрыша вне карточке**: `seed`, `input_hash`, `result_hash`, `sample_size`, `algorithm_version`, `protocol_payload`, `chances_snapshot`, сроки сбора, порции результата — не выводятся. При необходимости — отдельный запрос по `raffle_id` с административным правом.
14. **Производительность CTE:** условие `is_winning = 1` подходящего индекса не имеет (`idx_raffle_chance_raffle` начинается с `raffle_id`). При росте журнала добавьте в CTE `AND status = 'PLAYED'` — сработает `idx_raffle_chance_pick`. Выигрышный шанс по смыслу разыгран, но схемой это не гарантировано — проверяйте на данных.

### Участник и доступ

15. **Свободный экземпляр** (`user_id IS NULL`): участник и анкета — `NULL`, все поля сканов — `NULL`. Акт отдаётся; оформлять некому.
16. **Удалённый участник**: `prize_instances.user_id` — `ON DELETE SET NULL`, `user_extended` и `user_documents` — `ON DELETE CASCADE`. Экземпляр остаётся, ПД исчезают — штатное состояние. Шансы удаляются каскадно, поэтому блок розыгрыша тоже опустеет.
17. **ПД в выдаче**: маскировать по умолчанию, раскрытие — по отдельному праву с журналированием. Ответ не кэшировать, в экспорты и логи не писать. `*_stored_name` — служебные поля, наружу не показывать.
18. **Приз — краткая справка**: без `description`, `image`, `active`, `is_removed`, `target_count` и дат каталога. Полные данные — в карточке приза и справочнике.

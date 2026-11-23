/**
 * Response adapter for the act card stats query (POST
 * ops/acts-card/execute → /api/v1/crm/stats/query/act/execute;
 * SQL: .prompts/act.md — «Карточка одного акта»: prize_instances ×
 * prize_catalog × user × user_extended × user_documents(×4) × raffle).
 *
 * The card is NOT a table: the feed target (setStateField) REPLACES the
 * whole state.act object, so the adapter returns the FULL card state —
 * one row (rows[0], id wrapper + values merged); empty rows → the empty
 * card state (panels show «—», the documents/raffle panels hide via
 * visible-bindings; spec §5.3: no row → null/404). The envelope forms are
 * handled like in the card/list adapters: {status:"ok", data}, spec
 * {rows, pagination}, current {items, pagination}, legacy raw array.
 *
 * Labels (a server *_label wins, otherwise the code → dictionary):
 *  - act_status — the acts list dictionary (stats.acts.execute.response.js);
 *  - act_state — spec §5.4 (5 states) + Tag severity;
 *  - status/pool_status of the instance — the «Призы» dictionaries
 *    (stats.prizes.execute.response.js);
 *  - owner_status/owner_participant_status — the users dictionaries
 *    (stats.users.execute.response.js);
 *  - raffle_status — spec §5.4 (5 codes);
 *  - raffle_source_types — the DB JSON string «code, code» is split and
 *    translated per §5.4 (raffle_source_types_label);
 *  - raffle_type has no dictionary in the spec — stays raw (like the
 *    prize-raffle adapter).
 *
 * Null handling: text/number → «—» (0 stays 0); booleans → Да/Нет, null →
 * «—» (agreement NULL means there is no user_extended record at all —
 * §6.2, COALESCE is NOT applied); DATETIME/DATE stay raw (the page
 * renders them through Text dataType: "date"); sizes → human-readable
 * Б/КБ/МБ (the prize-act adapter convention).
 *
 * §5.5 Готовность комплекта is computed HERE — filled() over the extended
 * form fields and the four scans (agreement !== true counts as missing):
 * docs_missing (array of names), docs_missing_text (", "-joined for
 * display), docs_ready (boolean).
 *
 * File downloads: the spec §4 keeps only stored_name in the payload (the
 * URL is built by the serving layer of the promo instance); the CRM
 * API has no documented file route by stored_name, so the act scan
 * download comes from the CLASSIC act GET — the second feed of the page
 * (adapter act.get.response → state.actFile.file_url, the proxy
 * /api/ops/files/**). This adapter therefore does NOT build file URLs and
 * does NOT expose *_stored_name (служебные поля, наружу не показывать —
 * §5.3/§6.17).
 */

// acts list dictionary (stats.acts.execute.response.js)
const ACT_STATUS_LABELS = Object.assign(Object.create(null), {
  PENDING: "Ожидает",
  ACT_UPLOADED: "Акт загружен",
  APPROVED: "Подтверждён",
  REJECTED: "Отклонён",
});

// Spec §5.4: act_state — сводное состояние акта + Tag severity
const ACT_STATE_LABELS = Object.assign(Object.create(null), {
  NOT_REQUIRED: "Акт не требуется",
  WAITING_UPLOAD: "Ожидает загрузки",
  ON_REVIEW: "На проверке",
  APPROVED: "Подтверждён",
  REJECTED: "Отклонён",
});
const ACT_STATE_SEVERITIES = Object.assign(Object.create(null), {
  not_required: "secondary",
  waiting_upload: "warning",
  on_review: "info",
  approved: "success",
  rejected: "danger",
});

// Instance status/pool — the «Призы» dictionaries
// (stats.prizes.execute.response.js)
const STATUS_LABELS = Object.assign(Object.create(null), {
  FREE: "Свободен",
  DATA_NEEDED: "Нужны данные",
  RECEIVED: "Получен",
  SENDING: "Отправляется",
  SENT: "Отправлен",
  ERROR: "Ошибка",
  DOWNLOAD: "Скачивается",
  PROCESSING: "В обработке",
  READY_FOR_DELIVERY: "Готов к выдаче",
  NEED_CODE: "Нужен код",
  DELETED: "Удалён",
  PENDING: "Ожидает (legacy)",
  ACT_UPLOADED: "Акт загружен (legacy)",
  REJECTED: "Отклонён (legacy)",
});
const STATUS_SEVERITIES = Object.assign(Object.create(null), {
  free: "secondary",
  data_needed: "warning",
  received: "success",
  sending: "info",
  sent: "info",
  error: "danger",
  download: "info",
  processing: "info",
  ready_for_delivery: "info",
  need_code: "warning",
  deleted: "danger",
  pending: "warning",
  act_uploaded: "info",
  rejected: "danger",
});
const POOL_STATUS_LABELS = Object.assign(Object.create(null), {
  active: "В пуле",
  removing: "К изъятию",
  removed: "Изъят",
});

// Owner statuses — the users dictionaries
// (stats.users.execute.response.js)
const OWNER_STATUS_LABELS = Object.assign(Object.create(null), {
  active: "Активен",
  blocked: "Заблокирован",
  deleted: "Удалён",
});
const PARTICIPANT_STATUS_LABELS = Object.assign(Object.create(null), {
  ANKET_REQUIRED: "Анкета не заполнена",
  PARTICIPANT: "Участник",
});


// Spec §5.4: raffle_status
const RAFFLE_STATUS_LABELS = Object.assign(Object.create(null), {
  DRAFT: "Черновик",
  IN_PROGRESS: "В процессе",
  COMPLETED: "Завершён",
  PUBLISHED: "Опубликован",
  ANNULLED: "Аннулирован",
});

// Spec §5.4: источники шансов (raffle_source_types codes)
const SOURCE_LABELS = Object.assign(Object.create(null), {
  receipt: "Чек",
  promo_code: "Промокод",
  gtin_code: "Код маркировки",
  game_win: "Выигрыш в игре",
  points_purchase: "Покупка за баллы",
  manual: "Ручной",
});

// text/number: null/"" → «—» (0 stays 0)
function text(value) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

// boolean: true → Да, false → Нет, null/undefined → «—»
function boolLabel(value) {
  if (value === true) return "Да";
  if (value === false) return "Нет";
  return "—";
}

// enum: an explicit *_label from the backend wins, otherwise the
// dictionary; null/empty → «—», an unknown code stays raw
function label(value, labels, explicit) {
  if (typeof explicit === "string" && explicit !== "") return explicit;
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && labels[value]) return labels[value];
  return value;
}

// Human-readable file size: Б / КБ / МБ (one decimal for the big units)
function sizeText(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n)) return "—";
  if (n < 1024) return n + " Б";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " КБ";
  return (n / (1024 * 1024)).toFixed(1) + " МБ";
}

// raw DATETIME/DATE: keep null or the ISO / `YYYY-MM-DD` string as is
function raw(value) {
  return value !== undefined ? value : null;
}

// raffle_source_types: the DB JSON string «code, code» → labeled list
// (§5.4); NULL/empty → «—»
function sourcesLabel(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }
  const parts = String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return "—";
  return parts.map((code) => SOURCE_LABELS[code] || code).join(", ");
}

// §5.5: filled = not null/undefined/empty-after-trim
function filled(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

// One row out of any envelope form (same as prize-details)
function firstRow(payload) {
  if (Array.isArray(payload)) return payload[0] || null;
  if (Array.isArray(payload.rows)) {
    const first = payload.rows[0];
    if (!first || typeof first !== "object") return null;
    return Object.assign({}, first, first.values || {});
  }
  if (Array.isArray(payload.items)) return payload.items[0] || null;
  return null;
}

function transform(data) {
  const payload = data && data.status === "ok" ? data.data : data;
  if (!payload || typeof payload !== "object") return emptyState();
  const row = firstRow(payload);
  if (!row || typeof row !== "object") return emptyState();
  return mapRow(row);
}

// The empty card state — the exact shape of mapRow() output (setStateField
// replaces the whole state.act; panels show «—», documents/raffle panels
// are hidden by visible-bindings of user_id/raffle_id)
function emptyState() {
  return {
    instance_id: "",
    act_status: "",
    act_status_label: "—",
    act_state: "",
    act_state_label: "—",
    act_state_severity: "secondary",
    act_scan_original_name: "—",
    act_scan_mime: "—",
    act_scan_size_text: "—",
    act_scan_uploaded_at: null,
    user_id: "",
    user_go_disabled: true,
    participant_code: "—",
    full_name: "—",
    email: "—",
    phone: "—",
    owner_status_label: "—",
    owner_participant_status_label: "—",
    owner_registered_at: null,
    agreement_label: "—",
    inn: "—",
    snils: "—",
    passport_series_number: "—",
    passport_issue_date: null,
    passport_issued_by: "—",
    passport_address: "—",
    extended_updated_at: null,
    passport_main_original_name: "—",
    passport_main_mime: "—",
    passport_main_size_text: "—",
    passport_main_uploaded_at: null,
    passport_reg_original_name: "—",
    passport_reg_mime: "—",
    passport_reg_size_text: "—",
    passport_reg_uploaded_at: null,
    inn_scan_original_name: "—",
    inn_scan_mime: "—",
    inn_scan_size_text: "—",
    inn_scan_uploaded_at: null,
    snils_scan_original_name: "—",
    snils_scan_mime: "—",
    snils_scan_size_text: "—",
    snils_scan_uploaded_at: null,
    docs_missing: [],
    docs_missing_text: "",
    docs_ready: false,
    docs_ready_label: "Комплект не готов",
    docs_ready_severity: "danger",
    prize_id: "",
    prize_code: "—",
    prize_title: "—",
    type_code: "—",
    price_rub: "—",
    points_cost: "—",
    act_required_label: "—",
    status: "",
    status_label: "—",
    status_severity: "secondary",
    pool_status_label: "—",
    issued_at: null,
    external_id: "—",
    created_at: null,
    raffle_id: "",
    raffle_name: "—",
    raffle_type: "—",
    raffle_status_label: "—",
    raffle_source_types_label: "—",
    raffle_drawn_at: null,
  };
}

function mapRow(row) {
  const values = row && row.values && typeof row.values === "object" ? row.values : row;
  const out = Object.assign({}, values);

  // §5.5 Готовность комплекта — по сырым значениям (не «—»): NULL в поле
  // анкеты — не заполнено, NULL в *_stored_name — скан не загружен,
  // agreement !== true — согласия нет (включая NULL = записи анкеты нет)
  const missing = [
    !filled(out.passport_series_number) && "Паспорт: серия и номер",
    !filled(out.passport_issue_date) && "Паспорт: дата выдачи",
    !filled(out.passport_issued_by) && "Паспорт: кем выдан",
    !filled(out.passport_address) && "Адрес регистрации",
    !filled(out.inn) && "ИНН",
    !filled(out.snils) && "СНИЛС",
    out.agreement !== true && "Согласие",
    !filled(out.passport_main_stored_name) && "Скан паспорта (основной)",
    !filled(out.passport_reg_stored_name) && "Скан паспорта (регистрация)",
    !filled(out.inn_scan_stored_name) && "Скан ИНН",
    !filled(out.snils_scan_stored_name) && "Скан СНИЛС",
  ].filter(Boolean);

  return {
    instance_id: out.instance_id || "",
    // Акт
    act_status: out.act_status || "",
    act_status_label: label(out.act_status, ACT_STATUS_LABELS, out.act_status_label),
    act_state: out.act_state || "",
    act_state_label: label(out.act_state, ACT_STATE_LABELS, out.act_state_label),
    act_state_severity:
      ACT_STATE_SEVERITIES[String(out.act_state || "").toLowerCase()] || "secondary",
    // stored_name не показываем (служебное) — имя файла для скачивания
    // приходит из классического GET (state.actFile.file_url)
    act_scan_original_name: text(out.act_scan_original_name),
    act_scan_mime: text(out.act_scan_mime),
    act_scan_size_text: sizeText(out.act_scan_size),
    act_scan_uploaded_at: raw(out.act_scan_uploaded_at),
    // Участник (правая панель; свободный экземпляр — NULL и «—»)
    user_id: out.user_id || "",
    user_go_disabled: !out.user_id,
    participant_code: text(out.participant_code),
    full_name: text(out.full_name),
    email: text(out.email),
    phone: text(out.phone),
    owner_status_label: label(out.owner_status, OWNER_STATUS_LABELS, out.owner_status_label),
    owner_participant_status_label: label(
      out.owner_participant_status,
      PARTICIPANT_STATUS_LABELS,
      out.owner_participant_status_label,
    ),
    owner_registered_at: raw(out.owner_registered_at),
    // Анкета (ПД) — левая панель «Информация о документах участника»
    agreement_label: boolLabel(out.agreement),
    inn: text(out.inn),
    snils: text(out.snils),
    passport_series_number: text(out.passport_series_number),
    passport_issue_date: raw(out.passport_issue_date),
    passport_issued_by: text(out.passport_issued_by),
    passport_address: text(out.passport_address),
    extended_updated_at: raw(out.extended_updated_at),
    // Сканы (4 типа, метаданные без URL — §4: URL собирает слой выдачи
    // промоинстанса; *_stored_name наружу не выводятся)
    passport_main_original_name: text(out.passport_main_original_name),
    passport_main_mime: text(out.passport_main_mime),
    passport_main_size_text: sizeText(out.passport_main_size),
    passport_main_uploaded_at: raw(out.passport_main_uploaded_at),
    passport_reg_original_name: text(out.passport_reg_original_name),
    passport_reg_mime: text(out.passport_reg_mime),
    passport_reg_size_text: sizeText(out.passport_reg_size),
    passport_reg_uploaded_at: raw(out.passport_reg_uploaded_at),
    inn_scan_original_name: text(out.inn_scan_original_name),
    inn_scan_mime: text(out.inn_scan_mime),
    inn_scan_size_text: sizeText(out.inn_scan_size),
    inn_scan_uploaded_at: raw(out.inn_scan_uploaded_at),
    snils_scan_original_name: text(out.snils_scan_original_name),
    snils_scan_mime: text(out.snils_scan_mime),
    snils_scan_size_text: sizeText(out.snils_scan_size),
    snils_scan_uploaded_at: raw(out.snils_scan_uploaded_at),
    docs_missing: missing,
    docs_missing_text: missing.join(", "),
    docs_ready: missing.length === 0,
    docs_ready_label: missing.length === 0 ? "Комплект готов" : "Комплект не готов",
    docs_ready_severity: missing.length === 0 ? "success" : "danger",
    // Приз (краткая справка §6.18 — без description/image/дат каталога)
    prize_id: out.prize_id || "",
    prize_code: text(out.prize_code),
    prize_title: text(out.prize_title),
    type_code: text(out.type_code),
    price_rub: text(out.price_rub),
    points_cost: text(out.points_cost),
    act_required_label: boolLabel(out.act_required),
    status: out.status || "",
    status_label: label(out.status, STATUS_LABELS, out.status_label),
    status_severity:
      STATUS_SEVERITIES[String(out.status || "").toLowerCase()] || "secondary",
    pool_status_label: label(out.pool_status, POOL_STATUS_LABELS, out.pool_status_label),
    issued_at: raw(out.issued_at),
    external_id: text(out.external_id),
    created_at: raw(out.created_at),
    // Розыгрыш (кратко; пустой блок — не ошибка §6.10, панель скрыта)
    raffle_id: out.raffle_id || "",
    raffle_name: text(out.raffle_name),
    raffle_type: text(out.raffle_type),
    raffle_status_label: label(out.raffle_status, RAFFLE_STATUS_LABELS, out.raffle_status_label),
    raffle_source_types_label: sourcesLabel(out.raffle_source_types),
    raffle_drawn_at: raw(out.raffle_drawn_at),
  };
}




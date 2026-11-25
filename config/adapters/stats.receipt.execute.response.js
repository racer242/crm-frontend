/**
 * Response adapter for the receipt card stats query (POST
 * ops/receipts-card/execute → /api/v1/crm/stats/query/receipt/execute;
 * SQL: .prompts/receipt.md — «Карточка одного чека», запрос 1 «Шапка чека»:
 * receipt × user × admin_user × decline_reason × raffle_chance × raffle ×
 * агрегат позиций).
 *
 * The card is NOT a table: the feed target REPLACES the whole state object,
 * so the adapter returns the FULL card state — one row (rows[0], id wrapper
 * + values merged); empty rows → the empty card state (panels show «—»,
 * the chance/raffle panels hide via visible-bindings; spec §5.2: no row →
 * null/404 — the adapter degrades to the empty state, the card stays
 * renderable). Envelope forms: {status:"ok", data}, {rows, pagination},
 * {items, pagination}, legacy raw array (firstRow — the act card
 * convention).
 *
 * Labels — a server *_label wins (§5.1: VARCHAR enum → string + _label),
 * otherwise the code → the §5.4 dictionaries; an unknown code stays raw:
 *  - status (модерация) + Tag severity;
 *  - fns_status + Tag severity;
 *  - chance_status, raffle_status (§5.4) + severity;
 *  - owner_status (§5.4).
 * refuse_reason — the code; refuse_reason_name (the decline_reason join,
 * §2.1) is the display name; у старого чека причина может быть погашена —
 * соединение намеренно без is_active (§6.6).
 *
 * Null handling: text/number → «—» (0 stays 0); booleans → Да/Нет, null →
 * «—» — chance_is_winning is three-valued (null = ещё не разыгран, НЕ
 * приводить к false, §5.4); DATETIME stays raw (the page renders through
 * Text dataType: "date"); moderator_label = moderator_name ??
 * moderator_email (§5.2 — admin_user.name is DEFAULT NULL).
 */

// §5.4: статус модерации инстанса (+ HAND_LOAD — ручная загрузка, как в
// stats.receipts.execute.response.js / receipt.get.response.js)
const STATUS_LABELS = Object.assign(Object.create(null), {
  CHECKING: "На проверке",
  ACCEPTED: "Принят",
  REFUSED: "Отклонён",
  SUSPENDED: "Отложен",
  NEED_PHOTO: "Требуется загрузка фото",
  HAND_LOAD: "Ручная загрузка",
});
const STATUS_SEVERITIES = Object.assign(Object.create(null), {
  checking: "info",
  accepted: "success",
  refused: "danger",
  suspended: "warning",
  need_photo: "warning",
  hand_load: "info",
});

// §5.4: fns_status
const FNS_STATUS_LABELS = Object.assign(Object.create(null), {
  no_check: "Не проверен",
  wait: "Ожидает ФНС",
  wrong: "Не найден в ФНС",
  correct: "Чек корректный",
});
const FNS_STATUS_SEVERITIES = Object.assign(Object.create(null), {
  no_check: "secondary",
  wait: "warning",
  wrong: "danger",
  correct: "success",
});

// §5.4: chance_status
const CHANCE_STATUS_LABELS = Object.assign(Object.create(null), {
  FREE: "Свободен",
  BOOKED: "Забронирован розыгрышем",
  PLAYED: "Разыгран",
});
const CHANCE_STATUS_SEVERITIES = Object.assign(Object.create(null), {
  free: "secondary",
  booked: "info",
  played: "success",
});

// §5.4: raffle_status
const RAFFLE_STATUS_LABELS = Object.assign(Object.create(null), {
  DRAFT: "Черновик",
  IN_PROGRESS: "В процессе",
  COMPLETED: "Завершён",
  PUBLISHED: "Опубликован",
  ANNULLED: "Аннулирован",
});
const RAFFLE_STATUS_SEVERITIES = Object.assign(Object.create(null), {
  draft: "secondary",
  in_progress: "info",
  completed: "success",
  published: "success",
  annulled: "danger",
});

// §5.4: owner_status (учётная запись участника)
const OWNER_STATUS_LABELS = Object.assign(Object.create(null), {
  active: "Активна",
  blocked: "Заблокирована",
  deleted: "Удалена",
});

// text/number: null/"" → «—» (0 stays 0)
function text(value) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

// boolean: true → Да, false → Нет, null/undefined → «—» (three-valued-safe:
// chance_is_winning null = ещё не разыгран — §5.4)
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

function severity(value, severities) {
  return severities[String(value || "").toLowerCase()] || "secondary";
}

// raw DATETIME: keep null or the ISO string as is
function raw(value) {
  return value !== undefined && value !== null ? value : null;
}

// filled = not null/undefined/empty-after-trim
function filled(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

// One row out of any envelope form (same as the act card)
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

// QR t=ГГГГММДДTЧЧММ: date AND time required (§6.2 — minute precision;
// a date-only value gives no QR)
function qrTimestamp(value) {
  const m = String(value || "").match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/,
  );
  return m ? m[1] + m[2] + m[3] + "T" + m[4] + m[5] : "";
}

// fiscal QR: strict — fn/fp/fd non-empty AND a finite ruble sum AND a
// parseable datetime; otherwise "" (the QR block hides)
function buildFiscalQr(out) {
  const sum = Number(out.sum_rub);
  const t = qrTimestamp(out.purchase_at);
  if (
    !filled(out.fn) ||
    !filled(out.fp) ||
    !filled(out.fd) ||
    !Number.isFinite(sum) ||
    !t
  ) {
    return { qr: "", ready: false };
  }
  const qr =
    "t=" + t +
    "&s=" + sum.toFixed(2) +
    "&fn=" + String(out.fn).trim() +
    "&i=" + String(out.fd).trim() +
    "&fp=" + String(out.fp).trim() +
    "&n=1";
  return { qr, ready: true };
}

// §4: photos_list «name | name» → photos[]; the URL — file proxy over the
// receipt photo endpoint §2.12.1; ready paths go through as is; absolute
// http(s) URLs pass untouched
function buildPhotos(out) {
  const names = String(out.photos_list || "")
    .split(" | ")
    .map((part) => part.trim())
    .filter(Boolean);
  const receiptId = String(out.receipt_id || "");
  return names.map((name, index) => {
    let url = "";
    if (/^https?:\/\//i.test(name)) {
      url = name;
    } else if (name.indexOf("/") >= 0) {
      url = "/api/ops/files" + (name.charAt(0) === "/" ? name : "/" + name);
    } else if (receiptId) {
      url = "/api/ops/files/receipts/" + receiptId + "/photo/" + name;
    }
    return {
      name,
      url,
      url_raw: name,
      n: index + 1,
      label: "Фото чека " + (index + 1),
    };
  });
}

// The empty card state — the exact shape of mapRow() output (the feed
// target replaces the whole state object; panels show «—», the chance/
// raffle panels are hidden by visible-bindings of chance_id/raffle_id)
function emptyState() {
  return {
    receipt_id: "",
    fn: "—",
    fp: "—",
    fd: "—",
    md5_hash: "—",
    sum_rub: "—",
    sum_rub_label: "—",
    items_sum_rub: "—",
    items_sum_rub_label: "—",
    promo_products_count: "—",
    promo_products_amount: "—",
    promo_products_amount_label: "—",
    purchase_at: null,
    purchase_raw: "—",
    purchase_raw_z: false,
    created_at: null,
    status: "",
    status_label: "—",
    status_severity: "secondary",
    fns_status: "",
    fns_status_label: "—",
    fns_status_severity: "secondary",
    last_fns_check: null,
    refuse_reason: "",
    refuse_reason_label: "—",
    moderator_comment: "—",
    moderated_at: null,
    moderator_id: "",
    moderator_name: "—",
    moderator_email: "—",
    moderator_label: "—",
    store_inn: "—",
    store_name: "—",
    region: "—",
    city: "—",
    load_type: "—",
    interface: "—",
    photos: [],
    photos_count: 0,
    photos_label: "—",
    raw_json: null,
    user_id: "",
    user_go_disabled: true,
    participant_code: "—",
    email: "—",
    phone: "—",
    full_name: "—",
    owner_status_label: "—",
    owner_registered_at: null,
    chance_id: "",
    chance_status: "",
    chance_status_label: "—",
    chance_status_severity: "secondary",
    chance_is_winning_label: "—",
    chance_place: "—",
    raffle_id: "",
    raffle_name: "—",
    raffle_type: "—",
    raffle_status_label: "—",
    raffle_status_severity: "secondary",
    raffle_drawn_at: null,
    fiscal_qr: "",
    fiscal_qr_ready: false,
  };
}

function mapRow(row) {
  const values =
    row && row.values && typeof row.values === "object" ? row.values : row;
  const out = Object.assign({}, values);
  const qr = buildFiscalQr(out);
  const photos = buildPhotos(out);

  return {
    receipt_id: out.receipt_id || "",
    // Реквизиты и суммы (§6.8: sum_rub из реквизитов чека, items_sum_rub —
    // по позициям; расхождение — диагностический признак)
    fn: text(out.fn),
    fp: text(out.fp),
    fd: text(out.fd),
    md5_hash: text(out.md5_hash),
    sum_rub:
      out.sum_rub === null || out.sum_rub === undefined ? "—" : out.sum_rub,
    sum_rub_label: filled(out.sum_rub) ? formatRubles(out.sum_rub) : "—",
    items_sum_rub:
      out.items_sum_rub === null || out.items_sum_rub === undefined
        ? "—"
        : out.items_sum_rub,
    items_sum_rub_label: filled(out.items_sum_rub)
      ? formatRubles(out.items_sum_rub)
      : "—",
    promo_products_count:
      out.promo_products_count === null ||
      out.promo_products_count === undefined
        ? "—"
        : out.promo_products_count,
    promo_products_amount:
      out.promo_products_amount === null ||
      out.promo_products_amount === undefined
        ? "—"
        : out.promo_products_amount,
    promo_products_amount_label: filled(out.promo_products_amount)
      ? formatRubles(out.promo_products_amount)
      : "—",
    // Даты (raw — рендер на клиенте; purchase_raw рядом с purchase_at,
    // Z-метка → предупреждение §6.3)
    purchase_at: raw(out.purchase_at),
    purchase_raw: text(out.purchase_raw),
    purchase_raw_z: /[zZ]\s*$/.test(String(out.purchase_raw || "")),
    created_at: raw(out.created_at),
    // Состояния (§6.5: два статуса независимы)
    status: out.status || "",
    status_label: label(out.status, STATUS_LABELS, out.status_label),
    status_severity: severity(out.status, STATUS_SEVERITIES),
    fns_status: out.fns_status || "",
    fns_status_label: label(
      out.fns_status,
      FNS_STATUS_LABELS,
      out.fns_status_label,
    ),
    fns_status_severity: severity(out.fns_status, FNS_STATUS_SEVERITIES),
    last_fns_check: raw(out.last_fns_check),
    refuse_reason: out.refuse_reason || "",
    refuse_reason_label: label(out.refuse_reason, {}, out.refuse_reason_name),
    moderator_comment: text(out.moderator_comment),
    moderated_at: raw(out.moderated_at),
    // Модератор (§6.7: может быть пустым; имя с подстановкой email)
    moderator_id: out.moderator_id || "",
    moderator_name: text(out.moderator_name),
    moderator_email: text(out.moderator_email),
    moderator_label: filled(out.moderator_name)
      ? out.moderator_name
      : filled(out.moderator_email)
        ? out.moderator_email
        : "—",
    // Торговая точка и загрузка
    store_inn: text(out.store_inn),
    store_name: text(out.store_name),
    region: text(out.region),
    city: text(out.city),
    load_type: text(out.load_type),
    interface: text(out.interface),
    // Фото и сырой ответ ФНС (§6.17: raw_json — свёрнутый блок;
    // §6.18: наружу превью по маршруту, не имена)
    photos,
    photos_count: photos.length,
    photos_label: photos.length ? "Фото чека (" + photos.length + ")" : "—",
    raw_json: raw(out.raw_json),
    // Участник (пустой блок — не ошибка, панель скрывается по user_id)
    user_id: out.user_id || "",
    user_go_disabled: !out.user_id,
    participant_code: text(out.participant_code),
    email: text(out.email),
    phone: text(out.phone),
    full_name: text(out.full_name),
    owner_status_label: label(
      out.owner_status,
      OWNER_STATUS_LABELS,
      out.owner_status_label,
    ),
    owner_registered_at: raw(out.owner_registered_at),
    // Шанс и розыгрыш (§6.13-15: пустой блок — не ошибка; шанс без
    // розыгрыша возможен; place сейчас NULL)
    chance_id: out.chance_id || "",
    chance_status: out.chance_status || "",
    chance_status_label: label(
      out.chance_status,
      CHANCE_STATUS_LABELS,
      out.chance_status_label,
    ),
    chance_status_severity: severity(
      out.chance_status,
      CHANCE_STATUS_SEVERITIES,
    ),
    chance_is_winning_label: boolLabel(out.chance_is_winning),
    chance_place: text(out.chance_place),
    raffle_id: out.raffle_id || "",
    raffle_name: text(out.raffle_name),
    raffle_type: text(out.raffle_type),
    raffle_status_label: label(
      out.raffle_status,
      RAFFLE_STATUS_LABELS,
      out.raffle_status_label,
    ),
    raffle_status_severity: severity(
      out.raffle_status,
      RAFFLE_STATUS_SEVERITIES,
    ),
    raffle_drawn_at: raw(out.raffle_drawn_at),
    // QR чека (строгий: все данные или скрыть)
    fiscal_qr: qr.qr,
    fiscal_qr_ready: qr.ready,
  };
}







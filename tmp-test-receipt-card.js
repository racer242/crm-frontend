/**
 * Стенд: карточка чека на stats-запросах receipt / receipt-products
 * (.prompts/receipt.md) — адаптеры:
 *  - stats.receipt.execute.request.js / stats.receipt.execute.response.js;
 *  - stats.receipt-products.execute.request.js / …response.js.
 * Запуск: node tmp-test-receipt-card.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SHARED = fs.readFileSync(path.join(ROOT, "config/adapters/_shared.js"), "utf8");

function loadAdapter(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  // Тот же контракт, что DataAdapterEngine.applyJs: shared + transform(data, ctx)
  return new Function("data", "ctx", SHARED + "; " + src + "; return transform(data, ctx);");
}

let failed = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    console.log("PASS", name);
  } else {
    failed++;
    console.log("FAIL", name, "\n  actual:  ", a, "\n  expected:", e);
  }
}

const UUID = "01a11b99-9159-72ce-b727-f802e4d6bdd8";

// ─────────────────────────── request: шапка чека ───────────────────────────
const receiptRequest = loadAdapter("config/adapters/stats.receipt.execute.request.js");

check("receipt.request: UUID → quoted macro", receiptRequest({ receipt_id: UUID }), {
  page: 1,
  limit: 1,
  replacements: { RECEIPT_ID: "'" + UUID + "'" },
});
check(
  "receipt.request: uppercase UUID → lowercase quoted",
  receiptRequest({ receipt_id: "01A11B99-9159-72CE-B727-F802E4D6BDD8" }).replacements.RECEIPT_ID,
  "'" + UUID + "'",
);
check("receipt.request: invalid → empty key", receiptRequest({ receipt_id: "123" }), {
  page: 1,
  limit: 1,
  replacements: { RECEIPT_ID: "" },
});
check("receipt.request: missing → empty key", receiptRequest({}), {
  page: 1,
  limit: 1,
  replacements: { RECEIPT_ID: "" },
});

// ─────────────────────── request: позиции чека ───────────────────────────
const productsRequest = loadAdapter(
  "config/adapters/stats.receipt-products.execute.request.js",
);

check(
  "products.request: полный прогон (пагинация, сортировка, поиск, фильтр)",
  productsRequest({
    receipt_id: UUID,
    first: 10,
    rows: 5,
    sortField: "product_name",
    sortOrder: 1,
    search: "монитор",
    filters: [{ id: "accepted", name: "Акционный товар", type: "options", opts: ["Не акционный", "Акционный"], value: [true, false] }],
  }),
  {
    page: 3,
    limit: 5,
    replacements: {
      RECEIPT_ID: "'" + UUID + "'",
      ACCEPTED_FILTER: "AND ri.accepted IN (0)",
      SEARCH_FILTER:
        "AND (BIN_TO_UUID(ri.id) LIKE '%монитор%' OR ri.name LIKE '%монитор%' OR ri.gtin LIKE '%монитор%' OR gp.name LIKE '%монитор%' OR gp.trade_item_category LIKE '%монитор%')",
      ORDER_BY: "ri.name",
      ORDER_DIR: "ASC",
    },
  },
);

check(
  "products.request: без сортировки → дефолт accepted DESC (§3.4)",
  productsRequest({ receipt_id: UUID }).replacements,
  {
    RECEIPT_ID: "'" + UUID + "'",
    ACCEPTED_FILTER: "",
    SEARCH_FILTER: "",
    ORDER_BY: "ri.accepted",
    ORDER_DIR: "DESC",
  },
);

check(
  "products.request: неизвестная сортировка → дефолт",
  productsRequest({ receipt_id: UUID, sortField: "hacker--drop", sortOrder: -1 }).replacements.ORDER_BY,
  "ri.accepted",
);

check(
  "products.request: оба пункта фильтра → пусто (§3.5: ограничивать всем meaningless)",
  productsRequest({
    receipt_id: UUID,
    filters: [{ id: "accepted", value: [true, true] }],
  }).replacements.ACCEPTED_FILTER,
  "",
);

check(
  "products.request: ничего не выбрано → пусто",
  productsRequest({
    receipt_id: UUID,
    filters: [{ id: "accepted", value: [false, false] }],
  }).replacements.ACCEPTED_FILTER,
  "",
);

check(
  "products.request: только «Акционный» → IN (1)",
  productsRequest({
    receipt_id: UUID,
    filters: [{ id: "accepted", value: [false, true] }],
  }).replacements.ACCEPTED_FILTER,
  "AND ri.accepted IN (1)",
);

check(
  "products.request: кодовое эхо [\"1\"] толерантно",
  productsRequest({
    receipt_id: UUID,
    filters: [{ id: "accepted", value: ["1"] }],
  }).replacements.ACCEPTED_FILTER,
  "AND ri.accepted IN (1)",
);

check(
  "products.request: поиск с экранированием % _ '",
  productsRequest({ receipt_id: UUID, search: "100%_о'кей" }).replacements.SEARCH_FILTER.indexOf("100\\%\\_о''кей") !== -1,
  true,
);

check(
  "products.request: пустой поиск → пустой макрос",
  productsRequest({ receipt_id: UUID, search: "   " }).replacements.SEARCH_FILTER,
  "",
);

check(
  "products.request: битый JSON фильтров → пустой фильтр",
  productsRequest({ receipt_id: UUID, filters: "[битый" }).replacements.ACCEPTED_FILTER,
  "",
);

check(
  "products.request: невалидный UUID → пустой ключ (422)",
  productsRequest({ receipt_id: "xx", first: 0, rows: 10 }).replacements.RECEIPT_ID,
  "",
);

// ─────────────────────── response: шапка чека ───────────────────────
const receiptResponse = loadAdapter("config/adapters/stats.receipt.execute.response.js");

const FULL_ROW = {
  rows: [
    {
      id: 1,
      values: {
        receipt_id: UUID,
        fn: "738244800754876",
        fp: "3468636",
        fd: "2357",
        md5_hash: "abc123",
        sum_rub: 590.3,
        purchase_at: "2026-11-04T11:00:00+03:00",
        purchase_raw: "2026-11-04T08:00:00Z",
        status: "CHECKING",
        fns_status: "wrong",
        last_fns_check: "2026-11-05 10:00:00",
        refuse_reason: "WRONG_CHECK",
        refuse_reason_name: "Чек некорректен",
        moderator_comment: "Проверить вручную",
        moderated_at: "2026-11-05 12:30:00",
        moderator_id: "aa000000-0000-0000-0000-000000000001",
        moderator_name: null,
        moderator_email: "mod@example.com",
        store_inn: "7701234567",
        store_name: "Пятёрочка",
        region: "Москва",
        city: "Москва",
        load_type: "auto",
        interface: "mobile",
        photos_list: "0123abcd.jpg | 4567efgh.png",
        raw_json: '{"raw":true}',
        items_sum_rub: 590.3,
        promo_products_count: 2,
        promo_products_amount: 300,
        user_id: "u1u1u1u1-1111-1111-1111-111111111111",
        participant_code: "PC-1",
        email: "user@example.com",
        phone: "+7 900 000-00-00",
        full_name: "Иванов Иван Иванович",
        owner_status: "active",
        owner_registered_at: "2026-01-01 00:00:00",
        chance_id: "c1c1c1c1-1111-1111-1111-111111111111",
        chance_status: "BOOKED",
        chance_is_winning: null,
        chance_place: null,
        raffle_id: "r1r1r1r1-1111-1111-1111-111111111111",
        raffle_name: "Розыгрыш №1",
        raffle_type: "random",
        raffle_status: "IN_PROGRESS",
        raffle_drawn_at: null,
        created_at: "2026-11-04 12:00:00",
      },
    },
  ],
  pagination: { page: 1, limit: 1, total_items: 1 },
};

const card = receiptResponse({ status: "ok", data: FULL_ROW });

check("receipt.response: fiscal_qr строгий (все данные есть)", card.fiscal_qr, "t=20261104T1100&s=590.30&fn=738244800754876&i=2357&fp=3468636&n=1");
check("receipt.response: fiscal_qr_ready", card.fiscal_qr_ready, true);
check("receipt.response: статусы (§5.4 словари)", [card.status_label, card.status_severity, card.fns_status_label, card.fns_status_severity], ["На проверке", "info", "Не найден в ФНС", "danger"]);
check("receipt.response: отказ (server name приоритет)", [card.refuse_reason, card.refuse_reason_label], ["WRONG_CHECK", "Чек некорректен"]);
check("receipt.response: модератор label = email (name NULL, §5.2)", card.moderator_label, "mod@example.com");
check("receipt.response: participant блок", [card.full_name, card.phone, card.owner_status_label, card.user_go_disabled], ["Иванов Иван Иванович", "+7 900 000-00-00", "Активна", false]);
check("receipt.response: chance three-valued (null ≠ Нет, §5.4)", [card.chance_status_label, card.chance_is_winning_label, card.chance_place], ["Забронирован розыгрышем", "—", "—"]);
check("receipt.response: розыгрыш", [card.raffle_name, card.raffle_status_label, card.raffle_drawn_at], ["Розыгрыш №1", "В процессе", null]);
check("receipt.response: суммы (рубли из SQL)", [card.sum_rub_label, card.items_sum_rub_label, card.promo_products_amount_label, card.promo_products_count], ["590,30 ₽", "590,30 ₽", "300,00 ₽", 2]);
check("receipt.response: Z-метка purchase_raw (§6.3)", card.purchase_raw_z, true);

check("receipt.response: фото — имена → прокси §2.12.1", card.photos, [
  { name: "0123abcd.jpg", url: "/api/ops/files/receipts/" + UUID + "/photo/0123abcd.jpg", url_raw: "0123abcd.jpg", n: 1, label: "Фото чека 1" },
  { name: "4567efgh.png", url: "/api/ops/files/receipts/" + UUID + "/photo/4567efgh.png", url_raw: "4567efgh.png", n: 2, label: "Фото чека 2" },
]);
check("receipt.response: photos_count/label", [card.photos_count, card.photos_label], [2, "Фото чека (2)"]);
check("receipt.response: raw_json сохранён", card.raw_json, '{"raw":true}');

const noFp = receiptResponse({ status: "ok", data: { rows: [{ values: { ...FULL_ROW.rows[0].values, fp: null } }] } });
check("receipt.response: без ФП → QR скрыт", [noFp.fiscal_qr, noFp.fiscal_qr_ready], ["", false]);

const dateOnly = receiptResponse({ status: "ok", data: { rows: [{ values: { ...FULL_ROW.rows[0].values, purchase_at: "2026-11-04" } }] } });
check("receipt.response: purchase_at без времени → QR скрыт", [dateOnly.fiscal_qr, dateOnly.fiscal_qr_ready], ["", false]);

const readyPath = receiptResponse({
  status: "ok",
  data: { rows: [{ values: { ...FULL_ROW.rows[0].values, photos_list: "receipts/01/abc.jpg" } }] },
});
check("receipt.response: готовый путь в photos → прокси как есть (§4)", readyPath.photos[0].url, "/api/ops/files/receipts/01/abc.jpg");

const absPath = receiptResponse({
  status: "ok",
  data: { rows: [{ values: { ...FULL_ROW.rows[0].values, photos_list: "https://cdn.example.com/a.jpg" } }] },
});
check("receipt.response: абсолютный URL проходит как есть", absPath.photos[0].url, "https://cdn.example.com/a.jpg");

const serverLabels = receiptResponse({
  status: "ok",
  data: { rows: [{ values: { ...FULL_ROW.rows[0].values, status: "CHECKING", status_label: "Проверяется вручную" } }] },
});
check("receipt.response: серверный *_label приоритетен", serverLabels.status_label, "Проверяется вручную");

check("receipt.response: нет строк → пустая карточка", Object.keys(receiptResponse({ status: "ok", data: { rows: [] } })).length > 0, true);
check("receipt.response: пустая карточка fiscal_qr", receiptResponse({ status: "ok", data: { rows: [] } }).fiscal_qr, "");
check("receipt.response: мусор → пустая карточка", receiptResponse("мусор").receipt_id, "");
check("receipt.response: raw array envelope", receiptResponse([FULL_ROW.rows[0].values]).sum_rub_label, "590,30 ₽");

// ─────────────────────── response: позиции чека ───────────────────────
const productsResponse = loadAdapter(
  "config/adapters/stats.receipt-products.execute.response.js",
);

check(
  "products.response: rows/meta → value/totalRecords/first/rows",
  productsResponse({
    rows: [
      { id: 1, values: { item_id: "i1", product_name: "Молоко", gtin: "04600000000001", quantity: 2, price_rub: 59.9, sum_rub: 119.8, accepted: true, production_name: "Молоко 3.2%", production_category: "Молочка", production_is_active: true } },
      { id: 2, values: { item_id: "i2", product_name: "Хлеб", gtin: null, quantity: 1, price_rub: null, sum_rub: null, accepted: false, production_name: null, production_category: null, production_is_active: null } },
    ],
    meta: { total_count: 42, first: 10, limit: 5 },
  }),
  {
    value: [
      { item_id: "i1", product_name: "Молоко", gtin: "04600000000001", quantity: 2, price_rub: 59.9, sum_rub: 119.8, accepted: true, production_name: "Молоко 3.2%", production_category: "Молочка", production_is_active: true, accepted_icon: "pi pi-check-circle", accepted_severity: "success" },
      { item_id: "i2", product_name: "Хлеб", gtin: null, quantity: 1, price_rub: null, sum_rub: null, accepted: false, production_name: null, production_category: null, production_is_active: null, accepted_icon: "pi pi-times-circle", accepted_severity: "secondary" },
    ],
    totalRecords: 42,
    first: 10,
    rows: 5,
  },
);

check(
  "products.response: pagination-форма (page/limit/total_items)",
  productsResponse({ rows: [], pagination: { page: 3, limit: 10, total_items: 42 } }).first,
  20,
);

check(
  "products.response: items-форма (current format)",
  productsResponse({ items: [{ gtin: "1" }], pagination: { page: 1, limit: 10, total_items: 1 } }).totalRecords,
  1,
);

check(
  "products.response: мусор → пустой список",
  productsResponse("битый ответ"),
  { value: [], totalRecords: 0, first: 0, rows: 10 },
);

check(
  "products.response: обёртка {status:ok,data}",
  productsResponse({ status: "ok", data: { rows: [{ values: { gtin: "9" } }], meta: { total_count: 1, first: 0, limit: 10 } } }).value.map((r) => [r.gtin, r.accepted_icon, r.accepted_severity]),
  [["9", "", ""]],
);

// ─── mgmt карточка: словари/реквизиты/PATCH (обновление 11.25) ───
const loadPlain = (rel) =>
  new Function(
    "data",
    SHARED + "; " + fs.readFileSync(path.join(ROOT, rel), "utf8") + "; return transform(data);",
  );

const patchRequest = loadPlain("config/adapters/mgmt.receipt.patch.request.js");
const checkResponse = loadPlain("config/adapters/mgmt.receipt.check.response.js");
const getResponse = loadPlain("config/adapters/mgmt.receipt.get.response.js");

check(
  "mgmt.patch: реквизиты чека уходят, пустые отбрасываются",
  patchRequest({
    retail_chain_id: 3,
    moderation_status: "CHECKING",
    comment: "",
    decline_reason: "",
    purchase_date: "2026-11-04",
    purchase_time: "",
    total_amount: "590,30",
    fiscal_data: {
      fiscal_number: "738244800754876",
      fiscal_document_number: "",
      fiscal_sign: "3468636",
    },
  }),
  {
    retail_chain_id: 3,
    moderation_status: "CHECKING",
    comment: "",
    decline_reason: "",
    purchase_date: "2026-11-04",
    total_amount: 590.3,
    fiscal_data: { fiscal_number: "738244800754876", fiscal_sign: "3468636" },
  },
);

check(
  "mgmt.patch: всё пусто → реквизитов в теле нет",
  patchRequest({
    moderation_status: "CHECKING",
    purchase_date: "  ",
    purchase_time: null,
    total_amount: "",
    fiscal_data: { fiscal_number: "", fiscal_document_number: null, fiscal_sign: "" },
  }),
  { moderation_status: "CHECKING" },
);

check(
  "mgmt.patch: нечисловая сумма → ключ не включается",
  patchRequest({ moderation_status: "CHECKING", total_amount: "abc" }).total_amount,
  undefined,
);

check(
  "mgmt.patch: products-нормализация массива (position_id → id, API принимает «id»)",
  patchRequest({
    moderation_status: "CHECKING",
    products: [
      { position_id: "103527", is_promo: "true" },
      { position_id: "", is_promo: true },
    ],
  }),
  {
    moderation_status: "CHECKING",
    products: [{ id: "103527", is_promo: true }],
  },
);

check(
  "mgmt.patch: массив с id+gtin сохраняет gtin (бэкенд валидирует gtin позиции)",
  patchRequest({
    moderation_status: "CHECKING",
    products: [
      { id: "103527", gtin: "4607001775058", is_promo: "true" },
    ],
  }),
  {
    moderation_status: "CHECKING",
    products: [
      { id: "103527", gtin: "4607001775058", is_promo: true },
    ],
  },
);

check(
  "mgmt.check: decline → REFUSED + ключ rejected",
  checkResponse({ decline_reason: "WRONG_CHECK", fns_status: "wrong" }),
  { decline_reason: "WRONG_CHECK", fns_status: "wrong", moderation_status: "REFUSED", moderation_status_key: "rejected" },
);

check(
  "mgmt.check: без decline → ACCEPTED + ключ accepted",
  checkResponse({ decline_reason: null }),
  { decline_reason: null, moderation_status: "ACCEPTED", moderation_status_key: "accepted" },
);

const getUpper = getResponse({
  moderation_status: "REFUSED",
  total_amount: 590.3,
  promo_products_amount: 300,
  moderation_statuses: [{ id: "REFUSED", name: "Отклонён" }],
  fns_statuses: [],
  decline_reasons: [{ id: "WRONG_CHECK", name: "Чек некорректен" }],
  decline_reason: "WRONG_CHECK",
});
check(
  "mgmt.get: REFUSED (uppercase) → ключ rejected + причина видна",
  [getUpper.moderation_status_key, getUpper.show_decline_reason, getUpper.moderationStatusSeverity],
  ["rejected", true, "danger"],
);

const getLower = getResponse({
  moderation_status: "rejected",
  total_amount: 590.3,
  moderation_statuses: [{ id: "rejected", name: "Отклонен" }],
  fns_statuses: [],
  decline_reasons: [],
  decline_reason: "",
});
check(
  "mgmt.get: rejected (§4.1 lowercase) → тот же ключ",
  [getLower.moderation_status_key, getLower.show_decline_reason],
  ["rejected", true],
);

const getChecking = getResponse({
  moderation_status: "CHECKING",
  total_amount: 590.3,
  moderation_statuses: [],
  fns_statuses: [],
  decline_reasons: [],
});
check(
  "mgmt.get: CHECKING → ключ checking, причина скрыта",
  [getChecking.moderation_status_key, getChecking.show_decline_reason],
  ["checking", false],
);

check(
  "products.response: accepted → иконка/severity (true/false/null)",
  productsResponse({
    rows: [
      { values: { gtin: "1", accepted: true } },
      { values: { gtin: "2", accepted: false } },
      { values: { gtin: "3", accepted: null } },
    ],
    meta: { total_count: 3, first: 0, limit: 10 },
  }).value.map((r) => [r.gtin, r.accepted_icon, r.accepted_severity]),
  [
    ["1", "pi pi-check-circle", "success"],
    ["2", "pi pi-times-circle", "secondary"],
    ["3", "", ""],
  ],
);

// ─── mgmt продукция: тумблер «Акционный» вместо попапа (обновление 27.11.26) ───
const productsMgmt = loadPlain("config/adapters/mgmt.receipt-products.response.js");

check(
  "mgmt.products.response: _index по позиции страницы, is_promo строго boolean, _rowId = row.id (без row.id — фолбэк position_id)",
  productsMgmt({
    columns: [],
    rows: [
      { id: "pos-103527", values: { position_id: 103527, gtin: "", product_name: "Бренди", is_promo: true } },
      { id: "103528", values: { position_id: 103528, gtin: "4607001775058", product_name: "MONARCH", is_promo: false } },
      { id: "103529", values: { position_id: 103529, product_name: "Сыр", is_promo: "false" } },
      { id: "103530", values: { position_id: 103530, product_name: "Сок" } },
      { values: { position_id: 103531, product_name: "Чай", is_promo: false } },
    ],
    meta: { total_count: 5, first: 0, limit: 10 },
  }).value.map((r) => [r._index, r._rowId, r.is_promo, r.is_promo_icon]),
  [
    [0, "pos-103527", true, undefined],
    [1, "103528", false, undefined],
    [2, "103529", false, undefined],
    [3, "103530", false, undefined],
    [4, "103531", false, undefined],
  ],
);

check(
  "mgmt.patch: products-накопитель ({position_id: {id=pos-…, gtin, is_promo}}) → массив [{id, gtin, is_promo}] (провод-id = API-id строки)",
  patchRequest({
    moderation_status: "CHECKING",
    products: {
      103527: { id: "pos-103527", gtin: "4607001775058", is_promo: true },
      103528: { id: "103528", gtin: "4600999999999", is_promo: "false" },
      103529: { id: "103529", gtin: "", is_promo: false },
    },
  }),
  {
    moderation_status: "CHECKING",
    products: [
      { id: "pos-103527", gtin: "4607001775058", is_promo: true },
      { id: "103528", gtin: "4600999999999", is_promo: false },
      { id: "103529", is_promo: false },
    ],
  },
);

check(
  "mgmt.patch: неразрешённые {#row.gtin}/{#row._rowId} отфильтрованы (gtin не включается, id → ключ накопителя); boolean-значение толерантно",
  patchRequest({
    moderation_status: "CHECKING",
    products: {
      103527: { id: "103527", gtin: "{#row.gtin}", is_promo: true },
      103530: { id: "{#row._rowId}", gtin: "{#row.gtin}", is_promo: false },
      103528: true,
    },
  }),
  {
    moderation_status: "CHECKING",
    products: [
      { id: "103527", is_promo: true },
      { id: "103528", is_promo: true },
      { id: "103530", is_promo: false },
    ],
  },
);

check(
  "mgmt.patch: пустой накопитель → products в теле нет",
  patchRequest({ moderation_status: "CHECKING", products: {} }),
  { moderation_status: "CHECKING" },
);

check(
  "mgmt.patch: без products → тело как есть",
  patchRequest({ moderation_status: "CHECKING" }),
  { moderation_status: "CHECKING" },
);

check(
  "mgmt.get: productsChanged: {} в выходе (накопитель тумблера)",
  [typeof getUpper.productsChanged, Object.keys(getUpper.productsChanged).length],
  ["object", 0],
);

// ── mgmt страница: структура конфига (тумблер, демонтаж попапа, PATCH) ──
const cardPage = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config/pages/crm-management/receipt.json"), "utf8"),
);
function findInTree(node, id) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findInTree(item, id);
      if (found) return found;
    }
    return null;
  }
  if (node.id === id) return node;
  for (const value of Object.values(node)) {
    const found = findInTree(value, id);
    if (found) return found;
  }
  return null;
}

check(
  "page: колонка is_promo — InputSwitch по центру ячейки (visibleRow position_id, биндинг строки, накопитель {ключ=position_id, id=_rowId, gtin, is_promo})",
  (() => {
    const sw = findInTree(cardPage, "promoSwitch");
    if (!sw) return null;
    const cmds = sw.events[0].commands.filter((c) => c.type !== "log");
    return (
      sw && {
        componentType: sw.componentType,
        visibleRow: sw.visibleRow,
        className: sw.className,
        value: sw.props.value,
        inline: sw.props.inline,
        targetMap: cmds[0].params.target,
        storedValue: cmds[0].params.value,
        targetRow: cmds[1].params.target,
        rowSource: cmds[1].params.source,
      }
    );
  })(),
  {
    componentType: "InputSwitch",
    visibleRow: "{#row.position_id}",
    className: "mb-0 w-full justify-content-center",
    value: "@state.products.value.{#row._index}.is_promo",
    inline: "true",
    targetMap: "state.receiptData.productsChanged.{#row.position_id}",
    storedValue: {
      id: "{#row._rowId}",
      gtin: "{#row.gtin}",
      is_promo: "{$event.value}",
    },
    targetRow: "state.products.value.{#row._index}.is_promo",
    rowSource: "event.value",
  },
);

check(
  "page: попап продукции демонтирован (секция, шорткаты, state)",
  [
    findInTree(cardPage, "productEditDialogSection"),
    findInTree(cardPage, "productEditDialog"),
    cardPage.shortcuts.saveProduct,
    cardPage.shortcuts.closeProductEdit,
    cardPage.state.productsEdit,
    cardPage.state.productsEditVisible,
    cardPage.state.savingProduct,
    cardPage.state.productSaveResult,
  ],
  [null, null, undefined, undefined, undefined, undefined, undefined, undefined],
);

check(
  "page: PATCH data несёт products-накопитель",
  cardPage.shortcuts.saveReceipt.params.commands.find((c) => c.type === "sendRequest")
    .params.data.products,
  "{$state.receiptData.productsChanged}",
);

check(
  "page: saveReceipt (панель «Модерация») шлёт только панельные поля + очередь следующего чека CHECKING",
  (() => {
    const send = cardPage.shortcuts.saveReceipt.params.commands.find(
      (c) => c.type === "sendRequest",
    );
    // next-GET ищется по URL (обновление 01.12.26 №4: он перенесён в конец
    // onSuccess — после GET шапки и requestProducts)
    const next = send.params.onSuccess.find(
      (c) =>
        c.type === "sendRequest" &&
        c.params.url.indexOf("/next/CHECKING") >= 0,
    );
    return {
      keys: Object.keys(send.params.data),
      nextUrl: next && next.params.url,
      nextTarget: next && next.params.target,
    };
  })(),
  {
    keys: ["retail_chain_id", "moderation_status", "decline_reason", "products"],
    nextUrl:
      "/api/mgmt/receipts/{$location.routeParams.receipt_id}/next/CHECKING",
    nextTarget: "state.nextReceipt",
  },
);

check(
  "page: saveFiscal — отдельный PATCH только реквизитами чека (кнопка «Применить» теперь в попапе — см. check попапа)",
  (() => {
    const fiscal = cardPage.shortcuts.saveFiscal;
    const send = fiscal.params.commands.find((c) => c.type === "sendRequest");
    return {
      shortcutType: fiscal.type,
      dataKeys: Object.keys(send.params.data),
      method: send.params.method,
      fiscalData: Object.keys(send.params.data.fiscal_data),
      onSuccessFlags: send.params.onSuccess.map((c) => c.params.target),
    };
  })(),
  {
    shortcutType: "sequence",
    dataKeys: ["purchase_date", "purchase_time", "total_amount", "fiscal_data"],
    method: "PATCH",
    fiscalData: ["fiscal_number", "fiscal_document_number", "fiscal_sign"],
    onSuccessFlags: [
      "state.saving",
      "state.sentSuccessfully",
      "state.fiscalEditDialogVisible",
    ],
  },
);

check(
  "page: state.receiptData.productsChanged дефолт = {}",
  cardPage.state.receiptData.productsChanged,
  {},
);

// ───────────── engine: защита дефов от «съедания» контейнерами ─────────────
// Дефы детей (components/headerComponents/tabs/customColumns) не должны
// резолвиться на уровне контейнера: resolveDeep спускается в props.components,
// подставляет литерал {#row._index} в путь state → undefined, и @state-биндинг
// value тумблера «Акционный» теряется ещё до подстановки строки таблицей.
const ucbSource = fs.readFileSync(
  path.join(ROOT, "src/engine/hooks/useComponentBindings.ts"),
  "utf8",
);
const tplKeysMatch = ucbSource.match(
  /const TEMPLATE_PROP_KEYS = \[([\s\S]*?)\] as const;/,
);
check(
  "engine: TEMPLATE_PROP_KEYS найден в useComponentBindings.ts",
  Boolean(tplKeysMatch),
  true,
);
check(
  "engine: template-ключи покрывают все поддеревья дефов",
  tplKeysMatch
    ? ["customColumns", "components", "headerComponents", "tabs"].every((k) =>
        tplKeysMatch[1].includes(`"${k}"`),
      )
    : false,
  true,
);

// ───────────── engine: cloneSafe в FormatEngine (события в data списков) ─────────────
// В data шорткатов requestProducts/requestReceipts лежит «event»: «{$event}» —
// адаптер списка берёт из него пагинацию. Правила list-request-format
// («event», «event.value») через applyFormatToValue (remap пропсов) применяются
// К САМОМУ объекту события. Раньше applyFormat делал structuredClone(event) —
// нативные события браузера не клонируются (DataCloneError), а после замены
// на by-reference инстансы классов оставались в data ЖИВЫМИ ссылками:
// React-синтетическое событие кнопки тянет fiber (stateNode → DOM →
// __reactFiber$ → fiber) и JSON.stringify падал с «Converting circular
// structure to JSON» на GET products (п.4 after_receipt_moderation-1.md).
// Теперь cloneSafe: plain/массивы — глубокая копия (WeakMap-memo), инстансы
// классов — плоский снимок примитивных own-свойств (JSON-сериализуем).
const os = require("os");
const ts = require("typescript");
(function checkCloneSafe() {
  function transpile(rel) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    return ts.transpileModule(src, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fmt-engine-"));
  fs.writeFileSync(
    path.join(tmp, "FormatEngine.js"),
    transpile("src/core/FormatEngine.ts"),
  );
  fs.writeFileSync(
    path.join(tmp, "PathResolver.js"),
    transpile("src/core/PathResolver.ts"),
  );
  const { FormatEngine } = require(path.join(tmp, "FormatEngine.js"));
  const engine = new FormatEngine();

  // «Нативное» событие: property-функция делает его неклонируемым
  // structuredClone'ом (как PointerEvent в браузере)
  class NativeEvent {
    constructor() {
      this.pointerId = 7;
      this.preventDefault = () => {};
    }
  }
  const tableEvent = {
    originalEvent: new NativeEvent(),
    first: 20,
    rows: 10,
    filters: [
      {
        id: "accepted",
        name: "Акционный",
        type: "options",
        opts: ["a", "b"],
        value: [true],
      },
    ],
  };
  // Точная имитация вызова CommandExecutor.applyFormatToValue(name="event"):
  // remap правил «event»/«event.value» на объект события
  const objectRules = [
    { prop: "event", type: "RemoveProps", params: { props: ["filters"] } },
    {
      prop: "value",
      type: "PopIfHasNullProps",
      params: { props: ["value"] },
    },
  ];
  let threw = null;
  let formatted = null;
  try {
    formatted = engine.applyFormat(tableEvent, objectRules);
  } catch (e) {
    threw = e.message;
  }
  check(
    "engine: applyFormat события без structuredClone (cloneSafe) — не бросает DataCloneError",
    [threw, Object.keys(formatted || {})],
    [null, ["originalEvent", "first", "rows", "filters"]],
  );
  check(
    "engine: событие скопировано (оригинал не мутирован), own-поля читаются",
    [
      formatted !== tableEvent,
      formatted.first,
      formatted.originalEvent.pointerId,
      typeof formatted.originalEvent.preventDefault,
      tableEvent.originalEvent.pointerId,
    ],
    [true, 20, 7, "undefined", 7],
  );
  // mergeUrlParams-ветка: правила filters на объекте values — прежняя семантика
  const values = {
    first: 10,
    filters: [
      {
        id: "accepted",
        name: "Акционный",
        type: "options",
        opts: ["a", "b"],
        value: [true, false],
      },
    ],
  };
  const merged = engine.applyFormat(values, [
    {
      prop: "filters",
      type: "PopIfHasNullProps",
      params: { props: ["value"] },
    },
    {
      prop: "filters",
      type: "RemoveProps",
      params: { props: ["name", "type", "opts"] },
    },
  ]);
  check(
    "engine: RemoveProps/PopIfHasNullProps на filters — семантика сохранена, вход не тронут",
    [
      merged.filters[0],
      values.filters[0].name,
      values.filters[0].opts.length,
    ],
    [
      { id: "accepted", value: [true, false] },
      "Акционный",
      2,
    ],
  );
  // plain-структуры: глубокая копия (идентичность вложенных объектов меняется)
  const plain = { a: { b: 1 } };
  const copied = engine.applyFormat(plain, [
    { prop: "a", type: "RemoveProps", params: { props: ["zzz"] } },
  ]);
  check(
    "engine: plain-объекты по-прежнему глубокая копия",
    [copied.a !== plain.a, copied.a.b, plain.a.b],
    [true, 1, 1],
  );

  // fiber-подобный циклический граф классов (React internals): инстансы
  // классов не клонируются глубоко и не оставляются по ссылке — вместо
  // этого плоский снимок примитивных own-свойств. Раньше (by-reference)
  // живая ссылка на синтетическое событие тянула fiber-граф в
  // JSON.stringify → «Converting circular structure to JSON»
  class FakeFiber {
    constructor(tag) {
      this.child = null;
      this.return = null;
      this.alternate = null;
      this.tag = tag;
    }
  }
  class FakeSyntheticEvent {
    constructor(fiber) {
      this._targetInst = fiber;
      this.type = "click";
      this.preventDefault = () => {};
    }
  }
  const fiberA = new FakeFiber(3);
  const fiberB = new FakeFiber(3);
  fiberA.child = fiberB;
  fiberB.return = fiberA;
  fiberA.alternate = fiberB;
  fiberB.alternate = fiberA;
  const synthetic = new FakeSyntheticEvent(fiberA);
  let fiberThrew = null;
  let fiberFormatted = null;
  try {
    fiberFormatted = engine.applyFormat(synthetic, objectRules);
  } catch (e) {
    fiberThrew = e.message;
  }
  const fiberJson = (() => {
    try {
      JSON.stringify(fiberFormatted);
      return "ok";
    } catch (e) {
      return e.message;
    }
  })();
  check(
    "engine: инстансы классов → плоский снимок примитивов, JSON-сериализуем (fiber/DOM не утекают)",
    [
      fiberThrew,
      fiberFormatted === synthetic,
      fiberFormatted.type,
      fiberFormatted._targetInst,
      fiberFormatted.preventDefault,
      fiberJson,
    ],
    [null, false, "click", undefined, undefined, "ok"],
  );

  // циклический plain-объект: WeakMap-memo не даёт уйти в бесконечность
  const cyclic = { name: "x" };
  cyclic.self = cyclic;
  let cyclicThrew = null;
  let cyclicFormatted = null;
  try {
    cyclicFormatted = engine.applyFormat(cyclic, [
      { prop: "name", type: "RemoveProps", params: { props: ["zzz"] } },
    ]);
  } catch (e) {
    cyclicThrew = e.message;
  }
  check(
    "engine: циклический plain-объект не валит клонирование (WeakMap-memo)",
    [cyclicThrew, cyclicFormatted && cyclicFormatted.name],
    [null, "x"],
  );

  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch (e) {
    /* tmp cleanup best-effort */
  }
})();

// ─── Правки №6 (живая проверка): ссылки панелей и таблица фото ───

// url navigate/downloadFile разрешает MacroEngine — только {$…}-макросы;
// {@…} — синтаксис биндингов компонентов, в url он не разрешается и уезжает
// в адрес литералом (%7B@state…%7D). Биндинги @state легальны только в props.
const badUrlMacros = [];
const collectBadUrls = (node) => {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach(collectBadUrls);
    return;
  }
  if (
    (node.type === "navigate" || node.type === "downloadFile") &&
    node.params &&
    typeof node.params.url === "string" &&
    node.params.url.includes("{@")
  ) {
    badUrlMacros.push(node.type + ": " + node.params.url);
  }
  Object.values(node).forEach(collectBadUrls);
};
collectBadUrls(cardPage);
check(
  "page: в url navigate/downloadFile нет {@…} — только {$…}-макросы (иначе адрес уезжает литералом)",
  badUrlMacros,
  [],
);

const navigateUrls = [];
const collectNavigate = (node) => {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach(collectNavigate);
    return;
  }
  if (
    node.type === "navigate" &&
    node.params &&
    typeof node.params.url === "string"
  ) {
    navigateUrls.push(node.params.url);
  }
  Object.values(node).forEach(collectNavigate);
};
collectNavigate(cardPage);
check(
  "page: переходы панелей — макросы {$state…} (участник / чек промо / розыгрыш)",
  [
    navigateUrls.includes("/ops/users/{$state.receiptData.user_id}"),
    navigateUrls.includes("/ops/receipts/{$state.receiptData.receipt_id}"),
    navigateUrls.includes("/ops/raffles/{$state.receiptExtra.raffle_id}"),
  ],
  [true, true, true],
);

// Таблица фото: явная базовая колонка photo обязательна — при columns: []
// движок строит авто-колонки из ключей строки (name/url/url_raw/n/label —
// текст вместо картинки); явная колонка смёржится с customColumn photo
// (mergeCustomColumns) → единственный столбец с Image
const photosTable = findInTree(cardPage, "receiptPhotosList");
check(
  "page: таблица фото — один столбец photo (Image {#row.url}, без автоколонок)",
  photosTable && {
    columns: photosTable.props.columns,
    customField: photosTable.props.customColumns[0].field,
    bodyComponent: photosTable.props.customColumns[0].body[0].componentType,
    src: photosTable.props.customColumns[0].body[0].props.src,
    value: photosTable.props.value,
    showHeaders: photosTable.props.showHeaders,
  },
  {
    columns: [{ field: "photo" }],
    customField: "photo",
    bodyComponent: "Image",
    src: "{#row.url}",
    value: "@state.receiptExtra.photos",
    showHeaders: false,
  },
);

// ─── Правки №7: попап «Редактировать фискальные данные» ───
const fiscalDialog = findInTree(cardPage, "fiscalEditDialog");
const dialogForm = findInTree(cardPage, "fiscalEditDialogForm");
const dialogPhotos = findInTree(cardPage, "dialogPhotosGalleria");
const dialogCancel = findInTree(cardPage, "dialogFiscalCancelButton");
const dialogApply = findInTree(cardPage, "dialogFiscalApplyButton");
const moderationDialogBtn = findInTree(cardPage, "btnFiscalEditDialog");

check(
  "state: fiscalEditDialogVisible по умолчанию false",
  cardPage.state.fiscalEditDialogVisible,
  false,
);

check(
  "page: кнопка внизу панели «Модерация» открывает попап фискальных данных",
  moderationDialogBtn && {
    label: moderationDialogBtn.props.label,
    target: moderationDialogBtn.events[0].commands[0].params.target,
    value: moderationDialogBtn.events[0].commands[0].params.value,
  },
  {
    label: "Редактировать фискальные данные",
    target: "state.fiscalEditDialogVisible",
    value: true,
  },
);

check(
  "page: попап фискальных данных — Dialog на всё окно, onHide закрывает",
  fiscalDialog && {
    componentType: fiscalDialog.componentType,
    visible: fiscalDialog.props.visible,
    modal: fiscalDialog.props.modal,
    width: fiscalDialog.props.style.width,
    onHideTarget: fiscalDialog.events[0].commands[0].params.target,
    onHideValue: fiscalDialog.events[0].commands[0].params.value,
  },
  {
    componentType: "Dialog",
    visible: "@state.fiscalEditDialogVisible",
    modal: true,
    width: "95vw",
    onHideTarget: "state.fiscalEditDialogVisible",
    onHideValue: false,
  },
);

check(
  "page: попап — форма слева (6 полей receiptData) / фото справа / футер Отменить+Применить",
  fiscalDialog && {
    layout: fiscalDialog.props.components[0].className,
    formCols: dialogForm.className,
    formFields: dialogForm.props.components.map((c) => c.props.components[0].id),
    photoValue: dialogPhotos.props.value,
    photoComponent: dialogPhotos.componentType,
    photoSrcField: dialogPhotos.props.srcField,
    photoItemStyle: dialogPhotos.props.itemStyle,
    photoThumbStyle: dialogPhotos.props.thumbStyle,
    photoRootStyle: dialogPhotos.props.style,
    photoThumbPt: dialogPhotos.props.pt.thumbnailContainer.style,
    photoNumVisible: dialogPhotos.props.numVisible,
    cancelTarget: dialogCancel.events[0].commands[0].params.target,
    cancelValue: dialogCancel.events[0].commands[0].params.value,
    applyShortcut: dialogApply.events[0].commands[0],
    applyLoading: dialogApply.props.loading,
  },
  {
    layout: "w-full grid",
    formCols: "col-12 lg:col-5",
    formFields: [
      "dialogFiscalPurchaseDateInput",
      "dialogFiscalPurchaseTimeInput",
      "dialogFiscalTotalAmountInput",
      "dialogFiscalFnInput",
      "dialogFiscalFdInput",
      "dialogFiscalFpInput",
    ],
    photoValue: "@state.receiptExtra.photos",
    photoComponent: "Galleria",
    photoSrcField: "url",
    photoItemStyle: { height: "55vh", width: "auto" },
    photoThumbStyle: { height: "6vh", width: "auto" },
    photoRootStyle: { background: "var(--surface-200)" },
    photoThumbPt: {
      background: "var(--surface-400)",
      padding: "0.25rem 0",
    },
    photoNumVisible: 5,
    cancelTarget: "state.fiscalEditDialogVisible",
    cancelValue: false,
    applyShortcut: "saveFiscal",
    applyLoading: "@state.saving",
  },
);

check(
  "page: saveFiscal.onSuccess закрывает попап (третий setProperty)",
  (() => {
    const seq = cardPage.shortcuts.saveFiscal.params.commands;
    const send = seq.find((c) => c.type === "sendRequest");
    const onSuccess = send.params.onSuccess;
    const last = onSuccess[onSuccess.length - 1];
    return {
      len: onSuccess.length,
      target: last.params.target,
      value: last.params.value,
    };
  })(),
  { len: 3, target: "state.fiscalEditDialogVisible", value: false },
);

check(
  "page: панель «Редактировать фискальные данные» убрана (форма только в попапе), соседние панели целы",
  [
    findInTree(cardPage, "receiptFiscalEditPanel"),
    !!findInTree(cardPage, "receiptPhotosPanel"),
    !!findInTree(cardPage, "moderatorPanel"),
    !!findInTree(cardPage, "btnFiscalEditDialog"),
  ],
  [null, true, true, true],
);

check(
  "engine: renderGalleria зарегистрирован (galleria/image import, case в ComponentRenderer, экспорт index)",
  [
    fs
      .readFileSync(
        path.join(ROOT, "src/engine/components/ContainerComponents.tsx"),
        "utf8",
      )
      .includes('from "primereact/galleria"'),
    fs
      .readFileSync(
        path.join(ROOT, "src/engine/components/ContainerComponents.tsx"),
        "utf8",
      )
      .includes("export function renderGalleria"),
    fs
      .readFileSync(path.join(ROOT, "src/engine/ComponentRenderer.tsx"), "utf8")
      .includes('case "Galleria"'),
    fs
      .readFileSync(path.join(ROOT, "src/engine/components/index.ts"), "utf8")
      .includes("renderGalleria"),
  ],
  [true, true, true, true],
);

console.log(failed === 0 ? "\nALL PASS" : "\nFAILURES: " + failed);
process.exit(failed === 0 ? 0 : 1);




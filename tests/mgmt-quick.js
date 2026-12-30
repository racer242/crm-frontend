// tests/mgmt-quick.js — стенд списка «Модерация чеков» (универсальные
// фильтры БЕЗ справочников и quick + проводка дропдаунов статусов):
//  1) mgmt.receipts.get.request.js — фильтры проходят БЕЗ преобразований
//     значений: их формы определяет сервер (options — boolean-массивы по
//     позициям opts, период/range — массивы, checkbox — скаляр); SSR
//     JSON-строка парсится; first/rows/sortOrder → числа; пустые
//     значения/массивы отбрасываются. ЕДИНСТВЕННОЕ исключение — дропдауны
//     статусов («Статус модерации», «Статус ФНС»): на событии дропдауна
//     (event.value — строка, равная moderation_status_value /
//     fns_status_value из state) выбранное имя опции подставляется в
//     соответствующий фильтр как boolean-позиция opts из сырного набора
//     filters_raw (формат вырезает opts из filters до адаптера); словари
//     opts не пересекаются — событие одного не подставляет другой; события
//     панели/чипов/сортировки/пагинации/поиска/SSR проходят как есть —
//     мульти-выбор панели не трогается;
//  2) mgmt.receipts.get.response.js — filters проходят как есть, кроме
//     универсальной нормализации по ФОРМЕ значения (boolean-массив без
//     единого true и range «весь диапазон» → value: undefined);
//     moderation_status_value / fns_status_value — имя опции ПЕРВОГО
//     выбранного пункта соответствующего фильтра эхо (мульти-выбор →
//     первый; пусто/фильтра нет → ""); filter_options,
//     updated_at, applyLabels;
//  3) receipts.json — универсальная схема URL: requestReceipts сохраняет URL
//     в LS, onLoad переходит на сохранённый URL (guard от зацикливания),
//     сброс = LS + navigate; оба дропдауна статусов: value = значение из
//     state.receipts, onChange пишет выбор в тот же state и дергает
//     requestReceipts (в data — оба значения и сырный filters_raw); ни
//     одного quick-ключа в state и ни одного quick-упоминания в адаптерах.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SHARED = fs.readFileSync(path.join(ROOT, "config/adapters/_shared.js"), "utf8");

function loadAdapter(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(SHARED + "\n" + src, ctx);
  return ctx.transform;
}

let pass = 0;
let fail = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
    console.log("PASS " + name);
  } else {
    fail++;
    console.log("FAIL " + name + "\n  actual:   " + a + "\n  expected: " + e);
  }
}

// ───────── request: фильтры без преобразований значений ─────────
const receiptListRequest = loadAdapter("config/adapters/mgmt.receipts.get.request.js");

// Реальные opts бэкенда «Модерация чеков» (мета фильтров списка)
const MOD_OPTS = [
  "На проверке",
  "Принят",
  "Отклонён",
  "Отложен",
  "Требуется загрузка фото",
  "Ручная загрузка",
];
const FNS_OPTS = ["Не проверен", "Ожидает ФНС", "Не найден в ФНС", "Чек корректный"];

const baseFilters = (modValue, fnsValue) =>
  [
    { id: "moderation_status", name: "Статус модерации", type: "options", opts: MOD_OPTS, value: modValue },
    { id: "fns_status", name: "Статус ФНС", type: "options", opts: FNS_OPTS, value: fnsValue },
    { id: "retail_chain", name: "Торговая сеть", type: "options", opts: ["Другие", "Магнит"], value: [true, false] },
    { id: "promo_products_amount", name: "Сумма акционных", type: "range", value: undefined },
  ].filter((f) => f.value !== undefined);

// a) РЕАЛЬНЫЙ КЕЙС: boolean-выбор панели уходит БЕЗ ИЗМЕНЕНИЙ
check(
  "request: панель boolean → как есть (никаких конвертаций в коды)",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([true, false, false, false, false, false], undefined),
  }).filters,
  [
    { id: "moderation_status", value: [true, false, false, false, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// b) мульти-выбор панели (два пункта) → как есть
check(
  "request: мульти-выбор boolean → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, true, false, false, false, true], [false, true, false, false]),
  }).filters,
  [
    { id: "moderation_status", value: [false, true, false, false, false, true] },
    { id: "fns_status", value: [false, true, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// c) Boolean «ничего не выбрано» (форма эхо сервера) → проходит как есть
check(
  "request: boolean без выбора (форма сервера) → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, false, false, false, false, false], undefined),
  }).filters.find((f) => f.id === "moderation_status").value,
  [false, false, false, false, false, false],
);

// d) строковые значения из восстановленного URL проходят как есть
check(
  "request: строковые значения из URL → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters(["Принят"], ["Ожидает ФНС"]),
  }).filters,
  [
    { id: "moderation_status", value: ["Принят"] },
    { id: "fns_status", value: ["Ожидает ФНС"] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// e) SSR JSON-строка фильтров (URL) парсится, значения не тронуты
check(
  "request: SSR JSON-строка фильтров → парсится, значения как есть",
  receiptListRequest({
    first: 10, rows: 10, sortField: "updated_at", sortOrder: -1, search: "REC-1",
    filters: JSON.stringify(baseFilters([true, false, false, false, false, false], undefined)),
  }).filters,
  [
    { id: "moderation_status", value: [true, false, false, false, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// f) пустые значения отбрасываются, matchMode сохраняется
check(
  "request: пустые значения отброшены, matchMode сохранён",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: [
      { id: "a", value: undefined },
      { id: "b", value: null },
      { id: "c", value: "" },
      { id: "d", value: [] },
      { id: "e", value: "X", matchMode: "equals" },
    ],
  }).filters,
  [{ id: "e", value: "X", matchMode: "equals" }],
);

// g) URL-строки пагинации/сортировки → числа + направление
check(
  "request: first/rows/sortOrder из URL (строки) → first/limit/direction",
  (() => {
    const r = receiptListRequest({
      first: "20", rows: "10", sortField: "updated_at", sortOrder: "-1", search: "abc",
      filters: [],
    });
    return [r.first, r.limit, r.sort, r.direction, r.search];
  })(),
  [20, 10, "updated_at", "desc", "abc"],
);

// h) без фильтров вовсе — не падает
check(
  "request: без filters вовсе → []",
  receiptListRequest({ first: 0, rows: 10 }).filters,
  [],
);

// Компактная база после list-request-format: [{id, value}] без name/type/opts
const compactFilters = (modValue, fnsValue) =>
  baseFilters(modValue, fnsValue).map(({ id, value }) => ({ id, value }));

// h2) КЕЙС: выбор в дропдауне → имя опции подставляется boolean-позицией.
// Эхо имело «Отклонён» (позиция 2), в дропдауне выбрали «Принят» (позиция 1):
// entry moderation_status компактной базы заменяется in-place, retail_chain
// сохраняется
check(
  "request: событие дропдауна → имя опции подставляется boolean-позицией",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Принят",
    filters: compactFilters([false, false, true, false, false, false], undefined),
    filters_raw: baseFilters([false, false, true, false, false, false], undefined),
    event: { value: "Принят" },
  }).filters,
  [
    { id: "moderation_status", value: [false, true, false, false, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// h3) событие панели (event.value — массив фильтров) → подстановки НЕТ,
// мульти-выбор панели проходит как есть («дропбокс на него не влияет»)
check(
  "request: событие панели (массив) → как есть, мульти не тронут",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Принят",
    filters: compactFilters([true, false, true, false, false, false], undefined),
    filters_raw: baseFilters([true, false, true, false, false, false], undefined),
    event: { value: [{ id: "moderation_status", value: [true, false, true, false, false, false] }] },
  }).filters.find((f) => f.id === "moderation_status").value,
  [true, false, true, false, false, false],
);

// h4) событие сортировки/пагинации (event без value) → подстановки нет
check(
  "request: событие сортировки (без value) → как есть",
  receiptListRequest({
    first: 10, rows: 10, sortField: "updated_at", sortOrder: -1, search: "",
    moderation_status_value: "Принят",
    filters: compactFilters([false, false, true, false, false, false], undefined),
    filters_raw: baseFilters([false, false, true, false, false, false], undefined),
    event: { sortField: "updated_at", sortOrder: -1 },
  }).filters.find((f) => f.id === "moderation_status").value,
  [false, false, true, false, false, false],
);

// h5) SSR dataFeed: event и filters_raw нет → подстановки нет, строка парсится
check(
  "request: SSR (event/filters_raw нет) → как есть",
  receiptListRequest({
    first: "0", rows: "10", sortField: "", sortOrder: "1", search: "",
    filters: JSON.stringify(compactFilters([true, false, false, false, false, false], undefined)),
  }).filters,
  [
    { id: "moderation_status", value: [true, false, false, false, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// h6) событие дропдауна, но значения нет в opts (устаревшее) → как есть
check(
  "request: значения нет в opts → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Нет такого",
    filters: compactFilters([false, false, true, false, false, false], undefined),
    filters_raw: baseFilters([false, false, true, false, false, false], undefined),
    event: { value: "Нет такого" },
  }).filters.find((f) => f.id === "moderation_status").value,
  [false, false, true, false, false, false],
);

// h7) поиск: event.value — строка, но не равна moderation_status_value → как есть
check(
  "request: поиск (строка ≠ moderation_status_value) → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "Принят",
    moderation_status_value: "На проверке",
    filters: compactFilters([true, false, false, false, false, false], undefined),
    filters_raw: baseFilters([true, false, false, false, false, false], undefined),
    event: { value: "Принят" },
  }).filters.find((f) => f.id === "moderation_status").value,
  [true, false, false, false, false, false],
);

// h8) событие дропдауна ФНС → подстановка fns, moderation не тронут
// (эхо ФНС «Чек корректный», в дропдауне выбрали «Ожидает ФНС»)
check(
  "request: событие дропдауна ФНС → fns подставляется, moderation не тронут",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Принят",
    fns_status_value: "Ожидает ФНС",
    filters: compactFilters([true, false, false, false, false, false], [false, false, false, true]),
    filters_raw: baseFilters([true, false, false, false, false, false], [false, false, false, true]),
    event: { value: "Ожидает ФНС" },
  }).filters,
  [
    { id: "moderation_status", value: [true, false, false, false, false, false] },
    { id: "fns_status", value: [false, true, false, false] },
    { id: "retail_chain", value: [true, false] },
  ],
);

// h9) событие дропдауна модерации → fns не тронут (перекрёстная проверка)
check(
  "request: событие дропдауна модерации → fns не тронут",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Принят",
    fns_status_value: "Чек корректный",
    filters: compactFilters([false, false, true, false, false, false], [false, false, false, true]),
    filters_raw: baseFilters([false, false, true, false, false, false], [false, false, false, true]),
    event: { value: "Принят" },
  }).filters.find((f) => f.id === "fns_status").value,
  [false, false, false, true],
);

// h10) событие дропдауна ФНС, но значения нет в opts (устаревшее) → как есть
check(
  "request: ФНС — значения нет в opts → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    moderation_status_value: "Принят",
    fns_status_value: "Нет такого",
    filters: compactFilters([false, false, true, false, false, false], [false, false, false, true]),
    filters_raw: baseFilters([false, false, true, false, false, false], [false, false, false, true]),
    event: { value: "Нет такого" },
  }).filters.find((f) => f.id === "fns_status").value,
  [false, false, false, true],
);

// ───────── response: filters как есть + нормализация по форме значения ─────────
const receiptListResponse = loadAdapter("config/adapters/mgmt.receipts.get.response.js");
const SERVER_PAYLOAD = {
  columns: [
    { id: "receipt_id", title: "ID чека (пром.)", type: "string", sortable: true },
    { id: "moderation_status", title: "Статус модерации", type: "string", sortable: true },
    { id: "updated_at", title: "Обновлён", type: "datetime", sortable: true },
  ],
  rows: [
    {
      id: "rcpt-1",
      values: {
        receipt_id: "rcpt-1",
        moderation_status: "pending",
        status_label: "На модерации",
        updated_at: "2026-11-20T10:00:00Z",
      },
    },
  ],
  meta: { total_count: 1, limit: 10, first: 0, sort: "updated_at", direction: "asc" },
  search: "",
  filters: [
    {
      id: "moderation_status",
      name: "Статус модерации",
      type: "options",
      opts: MOD_OPTS,
      value: [true, false, false, false, false, false],
    },
    { id: "fns_status", name: "Статус ФНС", type: "options", opts: FNS_OPTS, value: undefined },
    { id: "retail_chain", name: "Торговая сеть", type: "options", opts: ["Другие", "Магнит"], value: [true, false] },
    { id: "registration_date", name: "Период регистрации", type: "period", opts: null, value: undefined },
    { id: "promo_products_amount", name: "Сумма акционных", type: "range", opts: [0, 1020], value: [0, 1020] },
    { id: "has_promo_products", name: "Есть акционные продукты", type: "checkbox", opts: null, value: true },
  ],
};

// i) выбранные фильтры проходят как есть (booleans/скаляры не тронуты)
check(
  "response: выбор (boolean/скаляр) проходит как есть",
  receiptListResponse(SERVER_PAYLOAD).filters.map((f) => ({ id: f.id, value: f.value })),
  [
    { id: "moderation_status", value: [true, false, false, false, false, false] },
    { id: "fns_status", value: undefined },
    { id: "retail_chain", value: [true, false] },
    { id: "registration_date", value: undefined },
    { id: "promo_products_amount", value: undefined },
    { id: "has_promo_products", value: true },
  ],
);

// j) КЕЙС ПОЛЬЗОВАТЕЛЯ: эхо «ничего не выбрано» ([false×6]) → value undefined
check(
  "response: boolean-эхо без единого true → value undefined",
  receiptListResponse({
    ...SERVER_PAYLOAD,
    filters: SERVER_PAYLOAD.filters.map((f) =>
      f.id === "moderation_status" ? { ...f, value: [false, false, false, false, false, false] } : f,
    ),
  }).filters.find((f) => f.id === "moderation_status").value,
  undefined,
);

// k) range «весь диапазон» → undefined (универсальная нормализация)
check(
  "response: range весь диапазон → value undefined",
  receiptListResponse(SERVER_PAYLOAD).filters.find((f) => f.id === "promo_products_amount").value,
  undefined,
);

// l) частичный range и мульти-boolean не затронуты
check(
  "response: частичный range и boolean с выбором → как есть",
  receiptListResponse({
    ...SERVER_PAYLOAD,
    filters: [
      { id: "promo_products_amount", name: "Сумма акционных", type: "range", opts: [0, 1020], value: [0, 500] },
      { id: "moderation_status", name: "Статус модерации", type: "options", opts: MOD_OPTS, value: [false, true, false, false, false, true] },
    ],
  }).filters.map((f) => f.value),
  [
    [0, 500],
    [false, true, false, false, false, true],
  ],
);

// m) в результате нет никаких quick-ключей
check(
  "response: результат без quick-ключей",
  Object.keys(receiptListResponse(SERVER_PAYLOAD)).filter((k) => /quick/i.test(k)),
  [],
);

// m2) filter_options — opts всех options-фильтров строками, по id
check(
  "response: filter_options — moderation_status/fns_status из opts",
  [
    receiptListResponse(SERVER_PAYLOAD).filter_options.moderation_status,
    receiptListResponse(SERVER_PAYLOAD).filter_options.fns_status,
  ],
  [MOD_OPTS, FNS_OPTS],
);
check(
  "response: filter_options — retail_chain тем же механизмом, не-options нет",
  [
    Object.keys(receiptListResponse(SERVER_PAYLOAD).filter_options),
    receiptListResponse(SERVER_PAYLOAD).filter_options.retail_chain,
  ],
  [
    ["moderation_status", "fns_status", "retail_chain"],
    ["Другие", "Магнит"],
  ],
);
check(
  "response: filter_options — пустые/мусорные opts отброшены, filters нет → {}",
  [
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: [
        { id: "x", type: "options", opts: ["A", null, "", "B"] },
        { id: "y", type: "options", opts: null },
        { id: "z", type: "range", opts: [0, 10] },
      ],
    }).filter_options,
    receiptListResponse({ ...SERVER_PAYLOAD, filters: [] }).filter_options,
    receiptListResponse({ ...SERVER_PAYLOAD, filters: undefined }).filter_options,
  ],
  [
    { x: ["A", "B"] },
    {},
    {},
  ],
);

// m3) moderation_status_value: эхо выбора → имя опции (первый true)
check(
  "response: moderation_status_value — имя опции первого true",
  receiptListResponse(SERVER_PAYLOAD).moderation_status_value,
  "На проверке",
);

// m4) мульти-выбор → ПЕРВЫЙ выбранный
check(
  "response: moderation_status_value — мульти-выбор → первый выбранный",
  receiptListResponse({
    ...SERVER_PAYLOAD,
    filters: SERVER_PAYLOAD.filters.map((f) =>
      f.id === "moderation_status" ? { ...f, value: [false, true, false, false, false, true] } : f,
    ),
  }).moderation_status_value,
  "Принят",
);

// m5) ничего не выбрано / фильтра нет / opts нет → "" (дропдаун пуст)
check(
  "response: moderation_status_value — пусто/нет фильтра/нет opts → \"\"",
  [
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: SERVER_PAYLOAD.filters.map((f) =>
        f.id === "moderation_status" ? { ...f, value: [false, false, false, false, false, false] } : f,
      ),
    }).moderation_status_value,
    receiptListResponse({ ...SERVER_PAYLOAD, filters: [] }).moderation_status_value,
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: SERVER_PAYLOAD.filters.filter((f) => f.id !== "moderation_status"),
    }).moderation_status_value,
  ],
  ["", "", ""],
);

// m6) строковое эхо (дефензивно) → строка как есть
check(
  "response: moderation_status_value — строковое эхо → как есть",
  receiptListResponse({
    ...SERVER_PAYLOAD,
    filters: SERVER_PAYLOAD.filters.map((f) =>
      f.id === "moderation_status" ? { ...f, value: ["Принят"] } : f,
    ),
  }).moderation_status_value,
  "Принят",
);

// m7) fns_status_value: эхо → имя опции; мульти → первый; пусто → "";
// строковое эхо → как есть
check(
  "response: fns_status_value — имя/мульти → первый/пусто → \"\"/строка",
  [
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: SERVER_PAYLOAD.filters.map((f) =>
        f.id === "fns_status" ? { ...f, value: [false, true, false, false] } : f,
      ),
    }).fns_status_value,
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: SERVER_PAYLOAD.filters.map((f) =>
        f.id === "fns_status" ? { ...f, value: [true, false, true, false] } : f,
      ),
    }).fns_status_value,
    receiptListResponse(SERVER_PAYLOAD).fns_status_value,
    receiptListResponse({
      ...SERVER_PAYLOAD,
      filters: SERVER_PAYLOAD.filters.map((f) =>
        f.id === "fns_status" ? { ...f, value: ["Чек корректный"] } : f,
      ),
    }).fns_status_value,
  ],
  ["Ожидает ФНС", "Не проверен", "", "Чек корректный"],
);

// n) updated_at колонка проходит (sortable, dataType date)
check(
  "response: updated_at колонка проходит (sortable, dataType date)",
  receiptListResponse(SERVER_PAYLOAD).columns.find((c) => c.field === "updated_at"),
  { field: "updated_at", header: "Обновлён", sortable: true, dataType: "date" },
);

// ───────── страница: универсальное автосохранение URL в localStorage ─────────
const pageRaw = fs.readFileSync(
  path.join(ROOT, "config/pages/crm-management/receipts.json"),
  "utf8",
);
const page = JSON.parse(pageRaw);

function findComponent(node, id) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findComponent(item, id);
      if (found) return found;
    }
    return null;
  }
  if (node && typeof node === "object") {
    if (node.id === id) return node;
    for (const key of Object.keys(node)) {
      const found = findComponent(node[key], id);
      if (found) return found;
    }
  }
  return null;
}

// state: savedUrl на месте, легаси-поля удалены
check(
  "page: state.savedUrl/restoreUrl = \"\", легаси-поля удалены",
  (() => {
    const s = page.state;
    return [
      s.savedUrl,
      s.restoreUrl,
      "savedQuery" in s,
      "restoreReady" in s,
      "pageHasSelection" in s,
    ];
  })(),
  ["", "", false, false, false],
);

// state.receipts: значения дропдаунов статусов инициализированы пустыми
check(
  "page: state.receipts.moderation_status_value/fns_status_value = \"\"",
  [
    page.state.receipts.moderation_status_value,
    page.state.receipts.fns_status_value,
  ],
  ["", ""],
);

// НИ ОДНОГО quick-ключа в state (ни на верхнем уровне, ни в receipts.*)
check(
  "page: в state нет ни одного quick-ключа",
  (() => {
    const hits = [];
    const walk = (node, pathName) => {
      if (Array.isArray(node)) {
        node.forEach((item, i) => walk(item, pathName + "[" + i + "]"));
        return;
      }
      if (!node || typeof node !== "object") return;
      for (const [key, val] of Object.entries(node)) {
        if (/quick/i.test(key)) hits.push(pathName + "." + key);
        walk(val, pathName + "." + key);
      }
    };
    walk(page.state, "state");
    return hits;
  })(),
  [],
);

// шортката savePageState больше нет
check("page: шорткат savePageState удалён", page.shortcuts.savePageState, undefined);

// requestReceipts: [sendRequest, mergeUrlParams, setProperty savedUrl,
// setProperty guard (сброс пустого состояния), setToLocalStorage]
// (отладочная команда "log" в начале цепочки допускается и игнорируется)
check(
  "page: requestReceipts — отправка, URL, автосохранение URL в LS",
  page.shortcuts.requestReceipts.params.commands
    .filter((c) => c.type !== "log")
    .map((c) => c.type),
  ["sendRequest", "mergeUrlParams", "setProperty", "setProperty", "setToLocalStorage"],
);

// sendRequest data — универсальные поля + значения обоих дропдаунов и сырный
// набор фильтров для подстановки (filters_raw; формат на него правил не
// имеет), без quick
check(
  "page: sendRequest data — поля, значения дропдаунов, filters_raw, без quick",
  (() => {
    const send = page.shortcuts.requestReceipts.params.commands.find(
      (c) => c.type === "sendRequest",
    );
    const data = send.params.data;
    return [
      Object.keys(data),
      Object.keys(data).filter((k) => /quick/i.test(k)),
      data.moderation_status_value,
      data.fns_status_value,
      data.filters_raw,
    ];
  })(),
  [
    [
      "event",
      "first",
      "rows",
      "sortField",
      "sortOrder",
      "search",
      "moderation_status_value",
      "fns_status_value",
      "filters",
      "filters_raw",
    ],
    [],
    "{$state.receipts.moderation_status_value}",
    "{$state.receipts.fns_status_value}",
    "{$state.receipts.filters}",
  ],
);
check(
  "page: автосохранение — весь URL, без условий",
  (() => {
    const cmds = page.shortcuts.requestReceipts.params.commands;
    const saved = cmds.find(
      (c) => c.type === "setProperty" && c.params.target === "state.savedUrl",
    );
    const ls = cmds.find((c) => c.type === "setToLocalStorage");
    return [
      [saved.params.target, saved.params.value, "condition" in saved.params],
      [ls.params.key, ls.params.value, "condition" in ls.params],
    ];
  })(),
  [
    ["state.savedUrl", "{$location.pathname}{$location.search}", false],
    ["{$state.pageStateKey}", "{$state.savedUrl}", false],
  ],
);
// снимок URL зачищается универсальным format-правилом RemoveUrlParams:
// first/rows/search не попадают в LS; живой URL (mergeUrlParams) не трогается
check(
  "page: setProperty savedUrl — format RemoveUrlParams [props+values]",
  (() => {
    const cmds = page.shortcuts.requestReceipts.params.commands;
    const saved = cmds.find(
      (c) => c.type === "setProperty" && c.params.target === "state.savedUrl",
    );
    return [saved.params.value, saved.params.format];
  })(),
  [
    "{$location.pathname}{$location.search}",
    [
      {
        prop: "value",
        type: "RemoveUrlParams",
        params: {
          props: ["first", "rows", "search", "sortField", "sortOrder", "filters"],
          values: {
            sortField: "registration_date",
            sortOrder: "-1",
            filters: "[]",
          },
        },
      },
    ],
  ],
);
check(
  "page: setToLocalStorage в конфиге ровно один — в requestReceipts",
  (pageRaw.match(/"setToLocalStorage"/g) || []).length,
  1,
);

// guard пустого состояния: если после RemoveUrlParams снимок совпал с чистым
// pathname (в URL были только first/rows/search — например, ввели поиск),
// savedUrl очищается — поиск не является состоянием, кнопка сброса не должна
// появляться; setToLocalStorage при этом пишет "" (затирая устаревший снимок)
check(
  "page: guard — savedUrl очищается, если снимок равен чистому pathname",
  (() => {
    const cmds = page.shortcuts.requestReceipts.params.commands;
    const setSaved = cmds.filter(
      (c) => c.type === "setProperty" && c.params.target === "state.savedUrl",
    );
    const guard = setSaved[1];
    return [
      setSaved.length,
      [guard.params.target, guard.params.value, guard.params.condition],
    ];
  })(),
  [
    2,
    [
      "state.savedUrl",
      "",
      { value: "{$state.savedUrl}", equals: "{$location.pathname}" },
    ],
  ],
);

// onLoad: ключ → чтение LS → guard от зацикливания → navigate
check(
  "page: onLoad — переход на сохранённый URL с защитой от зацикливания",
  (() => {
    const cmds = page.events.find((e) => e.type === "onLoad").commands;
    const copy = cmds[2];
    const guard = cmds[3];
    const nav = cmds[4];
    return [
      cmds.length,
      [cmds[0].type, cmds[0].params.target],
      [cmds[1].type, cmds[1].params.target],
      [
        copy.type,
        copy.params.target,
        copy.params.value,
        copy.params.condition,
      ],
      [
        guard.type,
        guard.params.value,
        guard.params.condition.value,
        guard.params.condition.equals,
      ],
      [nav.type, nav.params.url, nav.params.condition],
    ];
  })(),
  [
    5,
    ["setProperty", "state.pageStateKey"],
    ["getFromLocalStorage", "state.savedUrl"],
    [
      "setProperty",
      "state.restoreUrl",
      "{$state.savedUrl}",
      { value: "{$location.search}", not: true },
    ],
    [
      "setProperty",
      "",
      "{$state.restoreUrl}",
      "{$location.pathname}{$location.search}",
    ],
    ["navigate", "{$state.restoreUrl}", { value: "{$state.restoreUrl}" }],
  ],
);

// конвенция движка: у команд нет условий на уровне команды — только внутри params
check(
  "page: нет условий на уровне команды (только внутри params)",
  (() => {
    const bad = [];
    const walk = (node) => {
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (!node || typeof node !== "object") return;
      if (
        typeof node.type === "string" &&
        node.condition !== undefined &&
        (node.params === undefined || node.params.condition === undefined)
      ) {
        bad.push(node.type);
      }
      Object.values(node).forEach(walk);
    };
    walk(page);
    return bad;
  })(),
  [],
);

// цепочки событий: сохранение только в requestReceipts
check(
  "page: savePageState удалён из всех событий",
  (() => {
    const ids = [
      ["receiptsSearchInput", "onChange"],
      ["receiptsActiveFilterChips", "onChange"],
      ["receiptsFilterDrawer", "onChange"],
      ["receiptsTable", "onSort"],
      ["receiptsTable", "onPage"],
    ];
    return ids.map(([id, ev]) => {
      const comp = findComponent(page.sections, id);
      const cmds = (comp.events || []).find((e) => e.type === ev).commands;
      return cmds.filter((c) => c === "savePageState").length;
    });
  })(),
  [0, 0, 0, 0, 0],
);

// onSort/onPage: write-back события в state сохранён
check(
  "page: onSort/onPage — write-back event в state перед requestReceipts",
  (() => {
    const table = findComponent(page.sections, "receiptsTable");
    const onSort = table.events.find((e) => e.type === "onSort").commands;
    const onPage = table.events.find((e) => e.type === "onPage").commands;
    const mapChain = (cmds) =>
      cmds.map((c) =>
        typeof c === "string"
          ? c
          : [c.type, c.params.source, c.params.target].join("|"),
      );
    return [mapChain(onSort), mapChain(onPage)];
  })(),
  [
    [
      "setProperty|event.sortField|state.receipts.sortField",
      "setProperty|event.sortOrder|state.receipts.sortOrder",
      "requestReceipts",
    ],
    [
      "setProperty|event.first|state.receipts.first",
      "setProperty|event.rows|state.receipts.rows",
      "requestReceipts",
    ],
  ],
);

// дропдауны статусов — опции из filter_options; у обоих value-биндинг и
// onChange (запись выбора в свой state + requestReceipts)
check(
  "page: дропдауны статусов — options из filter_options, value/onChange у обоих",
  (() => {
    const mod = findComponent(page.sections, "receiptsModerationStatusDropdown");
    const fns = findComponent(page.sections, "receiptsFnsStatusDropdown");
    const chain = (comp) =>
      (comp.events || []).find((e) => e.type === "onChange").commands.map(
        (c) =>
          typeof c === "string"
            ? c
            : [c.type, c.params.source, c.params.target].join("|"),
      );
    return [
      [
        mod.componentType,
        mod.props.options,
        "optionLabel" in mod.props,
        mod.props.value,
        chain(mod),
        mod.props.placeholder,
        mod.props.showClear,
      ],
      [
        fns.componentType,
        fns.props.options,
        "optionLabel" in fns.props,
        fns.props.value,
        chain(fns),
        fns.props.placeholder,
        fns.props.showClear,
      ],
    ];
  })(),
  [
    [
      "Dropdown",
      "@state.receipts.filter_options.moderation_status",
      false,
      "@state.receipts.moderation_status_value",
      [
        "setProperty|event.value|state.receipts.moderation_status_value",
        "requestReceipts",
      ],
      "Статус модерации",
      null,
    ],
    [
      "Dropdown",
      "@state.receipts.filter_options.fns_status",
      false,
      "@state.receipts.fns_status_value",
      [
        "setProperty|event.value|state.receipts.fns_status_value",
        "requestReceipts",
      ],
      "Статус ФНС",
      null,
    ],
  ],
);

// кнопка сброса: видна по @state.savedUrl; клик — LS + navigate на чистый URL
check(
  "page: кнопка сброса — visible по savedUrl, сброс = LS + navigate",
  (() => {
    const btn = findComponent(page.sections, "mgmtReceiptsResetStateButton");
    const cmds = btn.events.find((e) => e.type === "onClick").commands;
    return [
      btn.visible,
      cmds.map((c) => c.type),
      [cmds[1].params.target, cmds[1].params.value, cmds[2].params.url],
    ];
  })(),
  [
    "@state.savedUrl",
    ["removeFromLocalStorage", "setProperty", "navigate"],
    ["state.savedUrl", "", "{$location.pathname}"],
  ],
);

// Ширины строки поиска
check(
  "page: поиск flex-1 min-w-0, дропдауны inline+w-14rem без min-w-max",
  (() => {
    const search = findComponent(page.sections, "receiptsSearchInput");
    const mod = findComponent(page.sections, "receiptsModerationStatusDropdown");
    const fns = findComponent(page.sections, "receiptsFnsStatusDropdown");
    return [
      search.className,
      mod.className,
      mod.props.inline,
      fns.className,
      fns.props.inline,
      [search.className, mod.className, fns.className].join(" ").includes("min-w-max"),
    ];
  })(),
  [
    "flex-1 min-w-0 p-inputtext-sm mb-0",
    "flex-grow-0 flex-shrink-0 w-14rem p-inputtext-sm mb-0",
    "true",
    "flex-grow-0 flex-shrink-0 w-14rem p-inputtext-sm mb-0",
    "true",
    false,
  ],
);

console.log("\nPASS: " + pass + ", FAIL: " + fail);
process.exit(fail > 0 ? 1 : 0);

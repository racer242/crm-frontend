// tmp-test-mgmt-quick.js — стенд задач 5–7 (список «Модерация чеков»):
//  1) _shared.js — словари §4.1/§4.2 + optionsFilterToCodes + quickStatusOptions;
//  2) mgmt.receipts.get.response.js — moderation_quick_options/fns_quick_options
//     из мета фильтров (opts коды/русские/нет фильтра), updated_at проходит;
//  3) mgmt.receipts.get.request.js — boolean-массивы панели → коды §5.1,
//     подмешивание дропдаунов, дедуп, пустые отбрасываются, retail_chain не тронут,
//     SSR JSON-строка фильтров.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = process.cwd();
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

// _shared.js — const'ы не.attach'атся к vm-контексту, вынимаем probe-объектом
const SH = (() => {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(
    SHARED +
      "\n;__probe = { MODERATION_STATUS_DICT, FNS_STATUS_DICT, optionsFilterToCodes, quickStatusOptions };",
    ctx,
  );
  return ctx.__probe;
})();

// Эталоны словарей — спека docs/platform updates/CRM-бэкенд API модерации чеков.md §4.1/§4.2
const MOD_DICT = [
  { id: "pending", name: "На модерации" },
  { id: "approved", name: "Одобрен" },
  { id: "rejected", name: "Отклонен" },
  { id: "suspended", name: "Отложен" },
  { id: "need_photo", name: "Запрос фото" },
];
const FNS_DICT = [
  { id: "no_check", name: "Не проверен" },
  { id: "wait", name: "Ожидает ФНС" },
  { id: "wrong", name: "Не найден в ФНС" },
  { id: "correct", name: "Чек корректный" },
];

// ───────────────────────── _shared.js: словари и хелперы ─────────────────────────
check(
  "shared: MODERATION_STATUS_DICT = §4.1 (5 кодов)",
  SH.MODERATION_STATUS_DICT.map((r) => r.id + "=" + r.name),
  MOD_DICT.map((r) => r.id + "=" + r.name),
);
check(
  "shared: FNS_STATUS_DICT = §4.2 (4 кода)",
  SH.FNS_STATUS_DICT.map((r) => r.id + "=" + r.name),
  FNS_DICT.map((r) => r.id + "=" + r.name),
);
check(
  "shared: optionsFilterToCodes — boolean + русские opts",
  SH.optionsFilterToCodes(
    [false, true, false, false, false],
    ["На модерации", "Одобрен", "Отклонен", "Отложен", "Запрос фото"],
    SH.MODERATION_STATUS_DICT,
  ),
  ["approved"],
);
check(
  "shared: optionsFilterToCodes — boolean + кодовые opts",
  SH.optionsFilterToCodes([true, true, false, false], ["wait", "correct"], SH.FNS_STATUS_DICT),
  ["wait", "correct"],
);
check(
  "shared: optionsFilterToCodes — кодовый массив проходит с дедупом",
  SH.optionsFilterToCodes(["pending", "pending", "unknown"], null, SH.MODERATION_STATUS_DICT),
  ["pending"],
);
check(
  "shared: optionsFilterToCodes — скаляр",
  SH.optionsFilterToCodes("Одобрен", null, SH.MODERATION_STATUS_DICT),
  ["approved"],
);
check(
  "shared: optionsFilterToCodes — пустоты",
  [
    SH.optionsFilterToCodes(undefined, null, SH.MODERATION_STATUS_DICT),
    SH.optionsFilterToCodes(null, null, SH.MODERATION_STATUS_DICT),
    SH.optionsFilterToCodes("", null, SH.MODERATION_STATUS_DICT),
    SH.optionsFilterToCodes([false, false], ["a"], SH.MODERATION_STATUS_DICT),
  ],
  [[], [], [], []],
);
check(
  "shared: quickStatusOptions — русские opts (в словарном порядке)",
  SH.quickStatusOptions(
    [{ id: "moderation_status", type: "options", opts: ["Одобрен", "На модерации"] }],
    "moderation_status",
    SH.MODERATION_STATUS_DICT,
  ),
  [MOD_DICT[0], MOD_DICT[1]],
);
check(
  "shared: quickStatusOptions — кодовые opts",
  SH.quickStatusOptions(
    [{ id: "fns_status", type: "options", opts: ["wait", "correct"] }],
    "fns_status",
    SH.FNS_STATUS_DICT,
  ),
  [FNS_DICT[1], FNS_DICT[3]],
);
check(
  "shared: quickStatusOptions — фильтра нет → полный словарь",
  SH.quickStatusOptions([], "moderation_status", SH.MODERATION_STATUS_DICT),
  MOD_DICT,
);
check(
  "shared: quickStatusOptions — фильтр без opts → полный словарь",
  SH.quickStatusOptions([{ id: "moderation_status", type: "options" }], "moderation_status", SH.MODERATION_STATUS_DICT),
  MOD_DICT,
);
// ───────────────────── response: опции дропдаунов + updated_at ─────────────────────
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
      opts: ["На модерации", "Одобрен", "Отклонен", "Отложен", "Запрос фото"],
      value: undefined,
    },
    {
      id: "fns_status",
      name: "Статус ФНС",
      type: "options",
      opts: ["Не проверен", "Ожидает ФНС", "Не найден в ФНС", "Чек корректный"],
      value: undefined,
    },
  ],
};
const listResult = receiptListResponse(SERVER_PAYLOAD);
check(
  "response: moderation_quick_options — 5 опций §4.1",
  listResult.moderation_quick_options,
  MOD_DICT,
);
check(
  "response: fns_quick_options — 4 опции §4.2",
  listResult.fns_quick_options,
  FNS_DICT,
);
check(
  "response: updated_at колонка проходит (sortable, dataType date)",
  listResult.columns.find((c) => c.field === "updated_at"),
  { field: "updated_at", header: "Обновлён", sortable: true, dataType: "date" },
);
check(
  "response: фильтры-мета уходят в state как есть",
  listResult.filters.map((f) => f.id),
  ["moderation_status", "fns_status"],
);
check(
  "response: кодовые opts → те же опции",
  receiptListResponse({ ...SERVER_PAYLOAD, filters: [
    { id: "moderation_status", name: "Статус модерации", type: "options", opts: ["pending", "approved", "rejected", "suspended", "need_photo"] },
    { id: "fns_status", name: "Статус ФНС", type: "options", opts: ["no_check", "wait", "wrong", "correct"] },
  ] }).moderation_quick_options,
  MOD_DICT,
);
check(
  "response: пустые filters → полные словари",
  [
    receiptListResponse({ ...SERVER_PAYLOAD, filters: [] }).moderation_quick_options.length,
    receiptListResponse({ ...SERVER_PAYLOAD, filters: undefined }).fns_quick_options.length,
  ],
  [5, 4],
);
// ───────────────────── request: коды §5.1 + merge дропдаунов ─────────────────────
const receiptListRequest = loadAdapter("config/adapters/mgmt.receipts.get.request.js");
const MOD_OPTS = ["На модерации", "Одобрен", "Отклонен", "Отложен", "Запрос фото"];
const FNS_OPTS = ["Не проверен", "Ожидает ФНС", "Не найден в ФНС", "Чек корректный"];
const baseFilters = (modValue, fnsValue) =>
  [
    { id: "moderation_status", name: "Статус модерации", type: "options", opts: MOD_OPTS, value: modValue },
    { id: "fns_status", name: "Статус ФНС", type: "options", opts: FNS_OPTS, value: fnsValue },
    { id: "retail_chain", name: "Торговая сеть", type: "options", opts: ["Магнит", "Пятёрочка"], value: [false, true] },
    { id: "promo_products_amount", name: "Сумма акционных", type: "range", value: undefined },
  ].filter((f) => f.value !== undefined);

// a) панель: boolean-массивы → коды; дропдаун подмешивается
check(
  "request: панель approved + дропдаун rejected → ['approved','rejected']",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, true, false, false, false], undefined),
    moderation_quick: "rejected",
  }).filters,
  [
    { id: "moderation_status", value: ["approved", "rejected"] },
    { id: "retail_chain", value: [false, true] },
  ],
);

// b) дропдаун без панельного фильтра → фильтр создаётся (append в конец списка)
check(
  "request: дропдауны pending/wait без панели → кодовые массивы",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters(undefined, undefined),
    moderation_quick: "pending", fns_quick: "wait",
  }).filters,
  [
    { id: "retail_chain", value: [false, true] },
    { id: "moderation_status", value: ["pending"] },
    { id: "fns_status", value: ["wait"] },
  ],
);

// c) кодовый массив из сохранённого URL + дедуп дропдауна
check(
  "request: кодовый массив + дубликат дропдауна → дедуп",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters(["pending"], undefined),
    moderation_quick: "pending",
  }).filters.find((f) => f.id === "moderation_status").value,
  ["pending"],
);

// d) ничего не выбрано → статусы не уходят, retail_chain не тронут
check(
  "request: всё пусто → статусы отброшены",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, false, false, false, false], [false, false, false, false]),
    moderation_quick: "", fns_quick: "",
  }).filters,
  [{ id: "retail_chain", value: [false, true] }],
);

// e) дропдаун очищен (null) — панельный выбор остаётся (позиция 3 = «Отложен»)
check(
  "request: дропдаун null → панель без изменений",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, false, false, true, false], undefined),
    moderation_quick: null, fns_quick: null,
  }).filters.find((f) => f.id === "moderation_status").value,
  ["suspended"],
);

// f) мусорный код дропдауна (сохранённое состояние) игнорируется
check(
  "request: неизвестный код дропдауна → игнор",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: [],
    moderation_quick: "zzz",
  }).filters,
  [],
);

// g) SSR JSON-строка фильтров (URL) + дропдаун
check(
  "request: SSR JSON-строка фильтров → парсится и конвертится",
  receiptListRequest({
    first: 10, rows: 10, sortField: "updated_at", sortOrder: -1, search: "REC-1",
    filters: JSON.stringify(baseFilters([true, false, false, false, false], undefined)),
    moderation_quick: "approved",
  }).filters,
  [
    { id: "moderation_status", value: ["pending", "approved"] },
    { id: "retail_chain", value: [false, true] },
  ],
);

// h) пагинация/сортировка/поиск не задеты (регресс)
check(
  "request: first/limit/sort/direction/search",
  (() => {
    const r = receiptListRequest({
      first: 20, rows: 10, sortField: "updated_at", sortOrder: -1, search: "abc",
      filters: [],
    });
    return [r.first, r.limit, r.sort, r.direction, r.search];
  })(),
  [20, 10, "updated_at", "desc", "abc"],
);

// i) без quick-полей вовсе (старый вызов dataFeed SSR) — не падает
check(
  "request: без moderation_quick/fns_quick (SSR dataFeed)",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, true, false, false, false], undefined),
  }).filters.find((f) => f.id === "moderation_status").value,
  ["approved"],
);

// ───────────── страница: шорткат savePageState + вызовы + ширины ─────────────
const pageRaw = fs.readFileSync(
  path.join(ROOT, "config/pages/crm-management/receipts.json"),
  "utf8",
);
const page = JSON.parse(pageRaw);

const SAVE_VALUE = {
  has_state: true,
  filters: "{$state.receipts.filters}",
  sortField: "{$state.receipts.sortField}",
  sortOrder: "{$state.receipts.sortOrder}",
  moderation_quick: "{$state.moderation_quick}",
  fns_quick: "{$state.fns_quick}",
};
const sps = page.shortcuts.savePageState;
const spsC = (i) => (sps ? sps.params.commands[i] : undefined);
check(
  "page: шорткат savePageState — флаг-цепочка (OR из 4 условий) + условные save/очистка",
  sps && {
    type: sps.type,
    count: sps.params.commands.length,
    flagReset: [spsC(0).type, spsC(0).params.target, spsC(0).params.value],
    orConditions: [1, 2, 3, 4].map(
      (i) => [spsC(i).params.target, spsC(i).params.value, spsC(i).condition.value],
    ),
    lsSave: [spsC(5).type, spsC(5).condition.value, spsC(5).params.value],
    spSave: [spsC(6).type, spsC(6).params.target, spsC(6).condition.value],
    lsClean: [spsC(7).type, spsC(7).condition],
    spClean: [
      spsC(8).type,
      spsC(8).params.target,
      spsC(8).params.value,
      spsC(8).condition,
    ],
  },
  {
    type: "sequence",
    count: 9,
    flagReset: ["setProperty", "state.pageHasSelection", false],
    orConditions: [
      ["state.pageHasSelection", true, "{$state.receipts.filters.length}"],
      ["state.pageHasSelection", true, "{$state.receipts.sortField}"],
      ["state.pageHasSelection", true, "{$state.moderation_quick}"],
      ["state.pageHasSelection", true, "{$state.fns_quick}"],
    ],
    lsSave: ["setToLocalStorage", "{$state.pageHasSelection}", SAVE_VALUE],
    spSave: ["setProperty", "state.savedQuery", "{$state.pageHasSelection}"],
    lsClean: [
      "removeFromLocalStorage",
      { value: "{$state.pageHasSelection}", not: true },
    ],
    spClean: [
      "setProperty",
      "state.savedQuery",
      "",
      { value: "{$state.pageHasSelection}", not: true },
    ],
  },
);
check(
  "page: state.pageHasSelection инициализирован false",
  page.state.pageHasSelection,
  false,
);
check(
  "page: setToLocalStorage в конфиге ровно один — в шорткате",
  (pageRaw.match(/"setToLocalStorage"/g) || []).length,
  1,
);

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
const saveCalls = [
  ["receiptsModerationQuickFilter", "onChange"],
  ["receiptsFnsQuickFilter", "onChange"],
  ["receiptsActiveFilterChips", "onChange"],
  ["receiptsFilterDrawer", "onChange"],
  ["receiptsTable", "onSort"],
].map(([id, ev]) => {
  const comp = findComponent(page.sections, id);
  if (!comp) return "missing:" + id;
  const cmds = (comp.events || []).find((e) => e.type === ev).commands;
  return cmds.filter((c) => c === "savePageState").length;
});
check(
  "page: savePageState вызывается во всех 5 местах автосохранения",
  saveCalls,
  [1, 1, 1, 1, 1],
);
check(
  "page: onSort/onPage — write-back event в state перед savePageState/requestReceipts",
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
      "savePageState",
      "requestReceipts",
    ],
    [
      "setProperty|event.first|state.receipts.first",
      "setProperty|event.rows|state.receipts.rows",
      "requestReceipts",
    ],
  ],
);
check(
  "page: inline setToLocalStorage больше нигде (дублей нет)",
  (() => {
    const ids = [
      "receiptsModerationQuickFilter",
      "receiptsFnsQuickFilter",
      "receiptsActiveFilterChips",
      "receiptsFilterDrawer",
    ];
    return ids.every((id) => {
      const comp = findComponent(page.sections, id);
      return (comp.events || []).every(
        (e) => !e.commands.some((c) => typeof c === "object" && c.type === "setToLocalStorage"),
      );
    });
  })(),
  true,
);
// Видимость кнопки сброса — по savedQuery.has_state (savedQuery обновляет шорткат)
check(
  "page: кнопка сброса видна по @state.savedQuery.has_state",
  (() => {
    const btn = findComponent(page.sections, "mgmtReceiptsResetStateButton");
    return btn.visible;
  })(),
  { calc: "equals", params: { value: "@state.savedQuery.has_state", equals: true } },
);
// Кнопка сброса: детерминированный клиентский сброс без navigate
check(
  "page: кнопка сброса — сброс LS/savedQuery/quicks/filters/sort/first/search + requestReceipts",
  (() => {
    const btn = findComponent(page.sections, "mgmtReceiptsResetStateButton");
    const cmds = btn.events.find((e) => e.type === "onClick").commands;
    return {
      navigate: cmds.some(
        (c) => typeof c === "object" && c.type === "navigate",
      ),
      chain: cmds.map((c) =>
        typeof c === "string"
          ? c
          : c.type === "setProperty"
            ? ["setProperty", c.params.target, JSON.stringify(c.params.value)].join("|")
            : [c.type, JSON.stringify(c.params)].join("|"),
      ),
    };
  })(),
  {
    navigate: false,
    chain: [
      'removeFromLocalStorage|{"key":"{$state.pageStateKey}"}',
      'setProperty|state.savedQuery|""',
      'setProperty|state.moderation_quick|""',
      'setProperty|state.fns_quick|""',
      'setProperty|state.receipts.filters|[]',
      'setProperty|state.receipts.sortField|""',
      'setProperty|state.receipts.sortOrder|1',
      'setProperty|state.receipts.first|0',
      'setProperty|state.receipts.search|""',
      "requestReceipts",
    ],
  },
);
// Ширины строки поиска (фикс 3)
check(
  "page: поиск flex-1 min-w-0, дропдауны inline+w-14rem без min-w-max",
  (() => {
    const search = findComponent(page.sections, "receiptsSearchInput");
    const mod = findComponent(page.sections, "receiptsModerationQuickFilter");
    const fns = findComponent(page.sections, "receiptsFnsQuickFilter");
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



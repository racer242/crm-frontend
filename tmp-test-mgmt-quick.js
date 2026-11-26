// tmp-test-mgmt-quick.js — стенд списка «Модерация чеков» (универсальное
// автосохранение URL + дропдауны статусов):
//  1) _shared.js — словари §4.1/§4.2 + optionsFilterToCodes + quickStatusOptions;
//  2) mgmt.receipts.get.response.js — moderation_quick_options/fns_quick_options
//     из мета фильтров (opts коды/русские/нет фильтра), updated_at проходит;
//  3) mgmt.receipts.get.request.js — boolean-массивы панели → коды §5.1,
//     строки URL-параметров → числа, пустые отбрасываются, retail_chain не
//     тронут, SSR JSON-строка фильтров;
//  4) receipts.json — универсальная схема: requestReceipts сохраняет URL в LS,
//     onLoad переходит на сохранённый URL, сброс = LS + navigate на чистый URL,
//     дропдауны статусов оставлены без проводки, condition только внутри params.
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
// ───────────── request: коды §5.1, SSR-строки, пагинация ─────────────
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

// a) панель: boolean-массивы → коды §5.1
check(
  "request: панель approved → ['approved'], retail_chain не тронут",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, true, false, false, false], undefined),
  }).filters,
  [
    { id: "moderation_status", value: ["approved"] },
    { id: "retail_chain", value: [false, true] },
  ],
);

// b) ничего не выбрано → статусы отброшены
check(
  "request: всё пусто → статусы отброшены",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([false, false, false, false, false], [false, false, false, false]),
  }).filters,
  [{ id: "retail_chain", value: [false, true] }],
);

// c) кодовый массив из восстановленного URL проходит как есть
check(
  "request: кодовый массив из URL → как есть",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters(["pending"], undefined),
  }).filters.find((f) => f.id === "moderation_status").value,
  ["pending"],
);

// d) пустой кодовый массив статуса отбрасывается
check(
  "request: пустой кодовый массив статуса → отброшен",
  receiptListRequest({
    first: 0, rows: 10, sortField: "", sortOrder: 1, search: "",
    filters: baseFilters([], []),
  }).filters,
  [{ id: "retail_chain", value: [false, true] }],
);

// e) SSR JSON-строка фильтров (URL) парсится
check(
  "request: SSR JSON-строка фильтров → парсится и конвертится",
  receiptListRequest({
    first: 10, rows: 10, sortField: "updated_at", sortOrder: -1, search: "REC-1",
    filters: JSON.stringify(baseFilters([true, false, false, false, false], undefined)),
  }).filters,
  [
    { id: "moderation_status", value: ["pending"] },
    { id: "retail_chain", value: [false, true] },
  ],
);

// f) URL-строки пагинации/сортировки → числа + направление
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

// g) без фильтров вовсе (вызовы без filters) — не падает
check(
  "request: без filters вовсе → []",
  receiptListRequest({ first: 0, rows: 10 }).filters,
  [],
);

// ───────────── страница: универсальное автосохранение URL в localStorage ─────────────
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

// state: savedUrl на месте, легаси-поля удалены (включая quick-параметры)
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
      "moderation_quick" in s,
      "fns_quick" in s,
    ];
  })(),
  ["", "", false, false, false, false, false],
);

// шортката savePageState больше нет
check("page: шорткат savePageState удалён", page.shortcuts.savePageState, undefined);

// requestReceipts: [sendRequest, mergeUrlParams, setProperty savedUrl, setToLocalStorage]
// (отладочная команда "log" в начале цепочки допускается и игнорируется)
check(
  "page: requestReceipts — отправка, URL, автосохранение URL в LS",
  page.shortcuts.requestReceipts.params.commands
    .filter((c) => c.type !== "log")
    .map((c) => c.type),
  ["sendRequest", "mergeUrlParams", "setProperty", "setToLocalStorage"],
);
check(
  "page: sendRequest data без moderation_quick/fns_quick",
  (() => {
    const send = page.shortcuts.requestReceipts.params.commands.find(
      (c) => c.type === "sendRequest",
    );
    const data = send.params.data;
    return ["moderation_quick" in data, "fns_quick" in data, Object.keys(data)];
  })(),
  [
    false,
    false,
    ["event", "first", "rows", "sortField", "sortOrder", "search", "filters"],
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
check(
  "page: setToLocalStorage в конфиге ровно один — в requestReceipts",
  (pageRaw.match(/"setToLocalStorage"/g) || []).length,
  1,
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

// цепочки событий: savePageState удалён отовсюду — сохранение только в requestReceipts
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
// дропдауны статусов оставлены, но без проводки (без value и onChange)
check(
  "page: дропдауны статусов — боксы на месте, проводка удалена",
  (() => {
    const mod = findComponent(page.sections, "receiptsModerationQuickFilter");
    const fns = findComponent(page.sections, "receiptsFnsQuickFilter");
    return [
      [!!mod, mod.componentType, mod.props.options, "value" in mod.props, !("events" in mod)],
      [!!fns, fns.componentType, fns.props.options, "value" in fns.props, !("events" in fns)],
    ];
  })(),
  [
    [true, "Dropdown", "@state.moderation_quick_options", false, true],
    [true, "Dropdown", "@state.fns_quick_options", false, true],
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



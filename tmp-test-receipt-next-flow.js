/**
 * Интеграционный стенд «Применить / Применить и перейти» карточки чека mgmt.
 *
 * Реальный CommandExecutor + StateManager + DataFeedService + MacroEngine
 * (ts.transpileModule → плоский tmp dir с перезаписью "@/..." алиасов),
 * fetch замокан. Воспроизводит sendRequest saveReceipt из
 * config/pages/crm-management/receipt.json с событием кнопки-контекста
 * (React-синтетическое событие с fiber-циклом, как в браузере):
 *
 *   PATCH → onSuccess: setProperty×4 → next-GET (condition goNextReceipt;
 *           onSuccess: navigate /mgmt/receipts/{$event.result.id}) →
 *           GET receipt → products-GET (data.event = "{$event}") →
 *           refresh (condition not goNextReceipt — skip)
 *
 * Проверки (п.4/п.5 .prompts/after_receipt_moderation-1.md):
 *  1. PATCH-тело уходит JSON-строкой, products — массив {id, gtin, is_promo};
 *  2. navigate срабатывает с CRM id следующего чека ({$event.result.id});
 *  3. products-GET уходит с event-параметром в query, который
 *     JSON-сериализуем — fiber/DOM не рвут JSON.stringify
 *     («Converting circular structure to JSON»);
 *  4. state.dataFeedErrors пуст (useDataFeedErrors не покажет тост);
 *  5. state.nextReceipt = {id} следующего чека.
 */

const path = require("path");
const fs = require("fs");
const os = require("os");
const ts = require("typescript");

const ROOT = path.resolve(__dirname);
const UUID = "aa000000-0000-0000-0000-0000000000aa";
// CRM id следующего чека — число (живой случай: адаптер next-ответа
// пропускает «компактный id», не только dashed-UUID)
const NEXT_ID = "4242";

let pass = 0;
let fail = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
    console.log(`  ✅ ${name}`);
  } else {
    fail++;
    console.log(`  ❌ ${name}\n     expected: ${e}\n     actual:   ${a}`);
  }
}

// ───────────── транспиляция движка в плоский tmp dir ─────────────
const FILES = [
  "src/core/PathResolver.ts",
  "src/core/ElementIndex.ts",
  "src/core/StateManager.ts",
  "src/utils/datetime.ts",
  "src/utils/env.ts",
  "src/utils/location.ts",
  "src/utils/http.ts",
  "src/utils/parseApiError.ts",
  "src/core/MacroEngine.ts",
  "src/core/FormatEngine.ts",
  "src/core/RulesEngine.ts",
  "src/core/DataFeedService.ts",
  "src/core/CommandExecutor.ts",
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "receipt-flow-"));
for (const rel of FILES) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  let out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  out = out
    .replace(/"@\/types\/adapter"/g, '"./types.js"')
    .replace(/"@\/types"/g, '"./types.js"')
    .replace(/"@\/utils\/http"/g, '"./http.js"')
    .replace(/"@\/utils\/env"/g, '"./env.js"')
    .replace(/"@\/utils\/location"/g, '"./location.js"')
    .replace(/"@\/utils\/datetime"/g, '"./datetime.js"')
    .replace(/"@\/utils\/parseApiError"/g, '"./parseApiError.js"');
  fs.writeFileSync(
    path.join(tmp, path.basename(rel).replace(/\.ts$/, ".js")),
    out,
  );
}
fs.writeFileSync(path.join(tmp, "types.js"), "module.exports = {};");

// ───────────── браузерная среда: window + client location ─────────────
global.window = {
  location: {
    href: "http://localhost/mgmt/receipts/" + UUID,
    host: "localhost",
    hostname: "localhost",
    port: "",
    protocol: "http:",
    origin: "http://localhost",
    pathname: "/mgmt/receipts/" + UUID,
    search: "",
    hash: "",
  },
};
const pushedUrls = [];
global.window.history = {
  pushState: (state, title, url) => pushedUrls.push(String(url)),
};

// ───────────── мок fetch (proxy-маршруты /api/mgmt/...) ─────────────
const calls = [];
global.fetch = async (url, options = {}) => {
  const method = (options.method || "GET").toUpperCase();
  const u = String(url);
  calls.push({ method, url: u, body: options.body });
  const json = (data) => ({
    ok: true,
    status: 200,
    headers: {
      get: (h) => (String(h).toLowerCase() === "content-type" ? "application/json" : null),
    },
    text: async () => JSON.stringify(data),
    json: async () => data,
    blob: async () => ({}),
  });
  if (method === "PATCH") return json({ success: true });
  if (u.includes("/next/CHECKING")) {
    // Прокси-маршрут возвращает УЖЕ адаптированный ответ: CRM id не
    // dashed-UUID (живой случай — число), серверный адаптер
    // mgmt.receipt.next.response приводит его к строке "4242"
    return json({ id: "4242" });
  }
  if (u.includes("/products")) {
    // Ответ products-фила содержит и пагинацию (request-адаптер реального
    // маршрута возвращает value/columns/filters/totalRecords + first/rows):
    // storeInState заменяет state.products целиком, и хвост requestProducts
    // (mergeUrlParams) должен увидеть актуальные first/rows/sortField/…
    return json({
      value: [],
      totalRecords: 0,
      first: 0,
      rows: 10,
      sortField: "",
      sortOrder: 1,
      search: "",
      filters: [],
    });
  }
  return json({ receipt_id: UUID, status: "CHECKING" });
};

// ───────────── сборка executor ─────────────
const { ElementIndex } = require(path.join(tmp, "ElementIndex.js"));
const { StateManager } = require(path.join(tmp, "StateManager.js"));
const { CommandExecutor } = require(path.join(tmp, "CommandExecutor.js"));

const pageState = {
  goNextReceipt: true, // кнопка «Применить и перейти» выставила перед saveReceipt
  products: { first: 0, rows: 10, sortField: "", sortOrder: 1, search: "", filters: [] },
  receiptData: {
    receipt_id: UUID,
    retail_chain_id: 5,
    moderation_status: "ACCEPTED",
    decline_reason: null,
    productsChanged: {
      "pos-1": { id: "pos-1", gtin: "0460000000001", is_promo: true },
    },
  },
};
const pageConfig = {
  id: "receipt",
  route: "/mgmt/receipts/[receipt_id]",
  state: pageState,
};
const elementIndex = new ElementIndex({
  receipt: { id: "receipt", type: "page", state: pageState },
});
const appConfig = { pages: [pageConfig], config: {} };
const stateManager = new StateManager(appConfig, elementIndex);

const navigated = [];
const toasts = [];
const executor = new CommandExecutor({
  pageId: "receipt",
  pageRoute: "/mgmt/receipts/[receipt_id]",
  triggerComponentId: "receipt",
  appConfig,
  stateManager,
  navigate: (url) => navigated.push(url),
  showToast: (message, severity) => toasts.push({ message, severity }),
  refresh: () => {},
  confirm: async () => true,
});

// ───────────── событие кнопки: React-синтетика с fiber-циклом ─────────────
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
const buttonEvent = new FakeSyntheticEvent(fiberA);
// DOM-узел кнопки, замыкающий круг fiber.stateNode → button → __reactFiber$
buttonEvent.target = { __reactFiber$3phx4pzgcpp: fiberA, tagName: "BUTTON" };
fiberA.stateNode = buttonEvent.target;

// ───────────── конфиг sendRequest saveReceipt (verbatim из receipt.json) ─────────────
const saveReceiptParams = {
  url: "/api/mgmt/receipts/{$location.routeParams.receipt_id}",
  method: "PATCH",
  target: "state.saveResult",
  data: {
    retail_chain_id: "{$state.receiptData.retail_chain_id}",
    moderation_status: "{$state.receiptData.moderation_status}",
    decline_reason: "{$state.receiptData.decline_reason}",
    products: "{$state.receiptData.productsChanged}",
  },
  onSuccess: [
    { type: "setProperty", params: { target: "state.saving", value: false } },
    { type: "setProperty", params: { target: "state.saved", value: true } },
    { type: "setProperty", params: { target: "state.sentSuccessfully", value: true } },
    { type: "setProperty", params: { target: "state.autoChecked", value: false } },
    {
      type: "sendRequest",
      params: {
        url: "/api/mgmt/receipts/{$location.routeParams.receipt_id}",
        method: "GET",
        target: "state.receiptData",
      },
    },
    {
      // requestProducts (шорткат развёрнут): data.event = {$event}
      type: "sendRequest",
      params: {
        url: "/api/mgmt/receipts/{$location.routeParams.receipt_id}/products",
        method: "GET",
        target: "state.products",
        data: {
          event: "{$event}",
          first: "{$state.products.first}",
          rows: "{$state.products.rows}",
          sortField: "{$state.products.sortField}",
          sortOrder: "{$state.products.sortOrder}",
          search: "{$state.products.search}",
          filters: "{$state.products.filters}",
        },
        format: [
          { prop: "filters", type: "PopIfHasNullProps", params: { props: ["value"] } },
          { prop: "filters", type: "RemoveProps", params: { props: ["name", "type", "opts"] } },
          { prop: "event.value", type: "PopIfHasNullProps", params: { props: ["value"] } },
          { prop: "event.value", type: "RemoveProps", params: { props: ["name", "type", "opts"] } },
          { prop: "event", type: "RemoveProps", params: { props: ["filters"] } },
        ],
      },
    },
    {
      // Хвост requestProducts: URL-команда пишет адрес через pushState
      type: "mergeUrlParams",
      params: {
        values: {
          first: "{$state.products.first}",
          rows: "{$state.products.rows}",
          sortField: "{$state.products.sortField}",
          sortOrder: "{$state.products.sortOrder}",
          search: "{$state.products.search}",
          filters: "{$state.products.filters}",
        },
      },
    },
    {
      // navigate — ПОСЛЕДНИМ (обновление 01.12.26 №4): pushState URL-команды
      // в процессе незавершённого перехода Next.js срезал его
      type: "sendRequest",
      params: {
        url: "/api/mgmt/receipts/{$location.routeParams.receipt_id}/next/CHECKING",
        method: "GET",
        target: "state.nextReceipt",
        onSuccess: [
          {
            type: "navigate",
            params: {
              url: "/mgmt/receipts/{$event.result.id}",
              condition: { value: "{$event.result.id}" },
            },
          },
        ],
        onError: [
          {
            type: "showToast",
            params: {
              summary: "Ошибка",
              message: "{$event.error.message}",
              severity: "error",
            },
          },
        ],
        condition: { value: "{$state.goNextReceipt}" },
      },
    },
    {
      type: "refresh",
      params: { mode: "refresh" },
      condition: { value: "{$state.goNextReceipt}", not: true },
    },
  ],
  onError: [
    { type: "setProperty", params: { target: "state.saving", value: false } },
    {
      type: "showToast",
      params: {
        summary: "Не удалось сохранить чек",
        message: "{$event.error.message}",
        severity: "error",
      },
    },
  ],
};

// ───────────── прогон: событие кнопки в контексте команды ─────────────
(async () => {
  // Точный имитат вызова UI: commandExtraSources = {event, value}
  await executor.executeCommand("sendRequest", saveReceiptParams, {
    event: buttonEvent,
    value: true,
  });

  const patchCall = calls.find((c) => c.method === "PATCH");
  const nextCall = calls.find((c) => c.url.includes("/next/CHECKING"));
  const productsCall = calls.find((c) => c.url.includes("/products"));

  // 1. PATCH: тело JSON-строкой. Клиент шлёт аккумулятор продуктов как есть —
  //    массив [{id, gtin, is_promo}] собирает request-адаптер
  //    mgmt.receipt.patch.request на прокси (серверная сторона).
  let patchBody = null;
  let patchThrew = null;
  try {
    patchBody = JSON.parse(patchCall ? patchCall.body : "null");
  } catch (e) {
    patchThrew = e.message;
  }
  check(
    "flow: PATCH-тело JSON-сериализуемо, products-аккумулятор уходит",
    [
      patchThrew,
      patchBody && patchBody.products && patchBody.products["pos-1"],
      patchBody && patchBody.moderation_status,
    ],
    [null, { id: "pos-1", gtin: "0460000000001", is_promo: true }, "ACCEPTED"],
  );

  // 2. next-GET ушёл
  check(
    "flow: next-GET /next/CHECKING выполнен",
    [Boolean(nextCall), Boolean(nextCall && nextCall.url.includes(UUID))],
    [true, true],
  );

  // 3. (п.5) navigate по CRM id следующего чека
  check(
    "flow: navigate на /mgmt/receipts/{$event.result.id} — CRM id следующего чека",
    navigated,
    ["/mgmt/receipts/" + NEXT_ID],
  );

  // 3b. (обновление 01.12.26 №4) mergeUrlParams (хвост requestProducts)
  // записал URL таблицы продукции через pushState ДО navigate: navigate
  // идёт последним, иначе pushState в процессе незавершённого перехода
  // Next.js срезал его (URL дописывался, страница не менялась)
  check(
    "flow: mergeUrlParams записал URL products-таблицы через pushState",
    pushedUrls,
    ["/mgmt/receipts/" + UUID + "?first=0&rows=10&sortField=&sortOrder=1&search=&filters=%5B%5D"],
  );

  // 4. state.nextReceipt записан
  check(
    "flow: state.nextReceipt = {id} (адаптер next-ответа)",
    stateManager.getStateField("receipt", "nextReceipt"),
    { id: NEXT_ID },
  );

  // 5. (п.4) products-GET: query с event — JSON-сериализуем, fiber/DOM не утекли
  const productsUrl = productsCall ? productsCall.url : "";
  const query = productsUrl.split("?")[1] || "";
  const params = new URLSearchParams(query);
  const eventRaw = params.get("event");
  let eventParsed = null;
  let eventJsonThrew = null;
  try {
    eventParsed = JSON.parse(eventRaw || "null");
  } catch (e) {
    eventJsonThrew = e.message;
  }
  check(
    "flow: products-GET уходит (query построен без circular-исключения)",
    [Boolean(productsCall), eventJsonThrew],
    [true, null],
  );
  check(
    "flow: event в query — JSON-сериализуем, fiber/DOM не утекают",
    [
      Boolean(eventRaw),
      eventJsonThrew,
      eventParsed && JSON.stringify(eventParsed).includes("FakeFiber"),
      eventParsed && JSON.stringify(eventParsed).includes("__reactFiber"),
      eventParsed && JSON.stringify(eventParsed).includes("stateNode"),
    ],
    [true, null, false, false, false],
  );
  check(
    "flow: синтетическое событие кнопки в query — плоский снимок примитивов",
    [
      eventParsed && eventParsed.event && eventParsed.event.event,
      eventParsed && eventParsed.event && eventParsed.event.value,
    ],
    [{ type: "click" }, true],
  );

  // 6. dataFeedErrors пуст — useDataFeedErrors не покажет тост ошибки
  const dataFeedErrors = stateManager.getStateField("receipt", "dataFeedErrors");
  check(
    "flow: state.dataFeedErrors пуст (нет circular-ошибки → нет тоста)",
    dataFeedErrors === undefined || dataFeedErrors === null || dataFeedErrors.length === 0,
    true,
  );

  // 7. тостов об ошибке нет
  check("flow: onError-тосты не показывались", toasts, []);

  console.log(`\n  Итог: ${pass} OK, ${fail} FAIL`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => {
  console.error("  ❌ стенд упал:", e);
  process.exit(1);
});

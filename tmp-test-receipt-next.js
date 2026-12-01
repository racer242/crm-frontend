// tmp-test-receipt-next.js — стенд задачи 3 («Применить и перейти к следующему»):
//  1) config/adapters/mgmt.receipt.next.response.js — нормализация всех форм
//     ответа v2-эндпоинта (строка / receipt_id / конверт data / мусор → "");
//  2) config/system/api-routes.json — маршрут mgmt/receipts/[receipt_id]/next/[status]
//     (channel management, url без /api/v2 — {camp_id} даёт base_api_url кампании);
//  3) config/pages/crm-management/receipt.json — state, saveReceipt.onSuccess
//     (условный next-GET + navigate + тост ошибки), кнопка btnApplyAndNext
//     перед btnApply; резолв строки-шортката "saveReceipt" в onClick кнопки
//     (копия resolveShortcutCommands из useComponentBindings).
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = process.cwd();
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

// ─────────────── 1. адаптер mgmt.receipt.next.response ───────────────
const nextAdapterSrc = fs.readFileSync(
  path.join(ROOT, "config/adapters/mgmt.receipt.next.response.js"),
  "utf8",
);
const nextCtx = { console };
vm.createContext(nextCtx);
vm.runInContext(nextAdapterSrc, nextCtx);
const nextTransform = nextCtx.transform;

const UUID = "0a1b2c3d-4e5f-4a6b-8c9d-0e1f2a3b4c5d";
const PROMO_UUID = "9f8e7d6c-5b4a-4938-8271-6a5b4c3d2e1f";
check("next.response: голая строка UUID", nextTransform(UUID), { id: UUID });
check("next.response: {id} — CRM id", nextTransform({ id: UUID }), { id: UUID });
check(
  "next.response: {id, receipt_id} → CRM id приоритет (п.1 after_receipt_moderation-1)",
  nextTransform({ id: UUID, receipt_id: PROMO_UUID }),
  { id: UUID },
);
check("next.response: {receipt_id} fallback", nextTransform({ receipt_id: UUID }), {
  id: UUID,
});
check(
  "next.response: конверт {data: {id}}",
  nextTransform({ success: true, data: { id: UUID } }),
  { id: UUID },
);
check("next.response: конверт {data: строка}", nextTransform({ data: UUID }), {
  id: UUID,
});
check(
  "next.response: {receipt: {id}}",
  nextTransform({ receipt: { id: UUID } }),
  { id: UUID },
);
check("next.response: пусто → \"\"", nextTransform({}), { id: "" });
check("next.response: null → \"\"", nextTransform(null), { id: "" });
check(
  "next.response: мусор (текст ошибки в 200) → \"\"",
  nextTransform({ id: "Это последний чек в модерации" }),
  { id: "" },
);
// Обновление 01.12.26 №3: жёсткая проверка dashed-UUID отвергала реальный
// формат CRM id (число/hex без дефисов) → {id: ""} и navigate молча
// пропускался. Теперь «компактный id» проходит, мусор по-прежнему нет.
check(
  "next.response: число (CRM id) → строка",
  nextTransform({ id: 12345 }),
  { id: "12345" },
);
check(
  "next.response: hex без дефисов (CRM id)",
  nextTransform({ id: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" }),
  { id: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" },
);
check(
  "next.response: конверт {data: число} (раньше выпадал из обеих веток)",
  nextTransform({ data: 42 }),
  { id: "42" },
);
check("next.response: голая строка-число", nextTransform("42"), { id: "42" });
check("next.response: число 0 → \"\"", nextTransform({ id: 0 }), { id: "" });
check(
  "next.response: отрицательное число → \"\"",
  nextTransform({ id: -5 }),
  { id: "" },
);
check(
  "next.response: строка-заглушка \"null\" → \"\"",
  nextTransform({ id: "null" }),
  { id: "" },
);
check(
  "next.response: строка с пробелами/пунктуацией (текст ошибки) → \"\"",
  nextTransform({ id: "error: no next receipt" }),
  { id: "" },
);
check(
  "next.response: длинный мусор (>64) → \"\"",
  nextTransform({ id: "x".repeat(65) }),
  { id: "" },
);
check(
  "next.response: UUID с пробелами обрезается",
  nextTransform("  " + UUID + "  "),
  { id: UUID },
);

// ─────────────── 2. маршрут + реестр адаптеров ───────────────
const routes = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config/system/api-routes.json"), "utf8"),
);
const adaptersRegistry = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config/system/adapters.json"), "utf8"),
);
check("json: api-routes/adapters/страница валидны", true, true);

const nextRoute = routes.find(
  (r) => r.path === "mgmt/receipts/[receipt_id]/next/[status]",
);
check(
  "routes: next-маршрут — GET, management, относительный url без /api/v2",
  nextRoute && {
    method: nextRoute.method,
    channel: nextRoute.channel,
    url: nextRoute.url,
    adapter: nextRoute.adapter && nextRoute.adapter.response,
  },
  {
    method: "GET",
    channel: "management",
    url:
      "receipts/{$location.routeParams.receipt_id}/next/{$location.routeParams.status}",
    adapter: "mgmt.receipt.next.response",
  },
);
check(
  "routes: путь не пересекается, порядок не задет (next вставлен после GET деталей)",
  routes
    .filter((r) => /^mgmt\/receipts\/\[receipt_id\](\/|$)/.test(r.path))
    .map((r) => r.path + ":" + r.method),
  [
    "mgmt/receipts/[receipt_id]:GET",
    "mgmt/receipts/[receipt_id]/next/[status]:GET",
    "mgmt/receipts/[receipt_id]:PATCH",
    "mgmt/receipts/[receipt_id]:DELETE",
    "mgmt/receipts/[receipt_id]/products:GET",
    "mgmt/receipts/[receipt_id]/check:POST",
  ],
);
check(
  "registry: mgmt.receipt.next.response → файл существует",
  (() => {
    const entry = adaptersRegistry["mgmt.receipt.next.response"];
    const file = entry && entry.script && entry.script.replace("./", "");
    return file && fs.existsSync(path.join(ROOT, file));
  })(),
  true,
);
// ─────────────── 3. страница: state, onSuccess, кнопки ───────────────
const page = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config/pages/crm-management/receipt.json"), "utf8"),
);
check(
  "page: state.nextReceipt/goNextReceipt",
  {
    id: page.state.nextReceipt && page.state.nextReceipt.id,
    goNextReceipt: page.state.goNextReceipt,
  },
  { id: "", goNextReceipt: false },
);

const save = page.shortcuts.saveReceipt;
const patch = save.params.commands.find((c) => c.type === "sendRequest");
const onSuccess = patch.params.onSuccess;
const nextGet = onSuccess.find(
  (c) =>
    c.type === "sendRequest" &&
    typeof c.params.url === "string" &&
    c.params.url.indexOf("/next/CHECKING") >= 0,
);
check(
  "saveReceipt: next-GET в onSuccess (url, target, condition goNextReceipt внутри params)",
  nextGet && {
    url: nextGet.params.url,
    method: nextGet.params.method,
    target: nextGet.params.target,
    condition: nextGet.params.condition,
  },
  {
    url:
      "/api/mgmt/receipts/{$location.routeParams.receipt_id}/next/CHECKING",
    method: "GET",
    target: "state.nextReceipt",
    condition: { value: "{$state.goNextReceipt}" },
  },
);
const nextNavigate = nextGet.params.onSuccess[0];
check(
  "saveReceipt: navigate на следующий чек с защитой от пустого id",
  nextNavigate && {
    type: nextNavigate.type,
    url: nextNavigate.params.url,
    condition: nextNavigate.params.condition,
  },
  {
    type: "navigate",
    url: "/mgmt/receipts/{$event.result.id}",
    condition: { value: "{$event.result.id}" },
  },
);
const nextToast = nextGet.params.onError[0];
check(
  "saveReceipt: onError — тост с сообщением API ({$event.error.message})",
  nextToast && {
    type: nextToast.type,
    severity: nextToast.params.severity,
    message: nextToast.params.message,
  },
  {
    type: "showToast",
    severity: "error",
    message: "{$event.error.message}",
  },
);
const refreshCmd = onSuccess.find((c) => c.type === "refresh");
check(
  "saveReceipt: refresh пропускается при переходе (not goNextReceipt, внутри params)",
  refreshCmd && refreshCmd.params.condition,
  { value: "{$state.goNextReceipt}", not: true },
);
// GET шапки и requestProducts не задеты (идут после next-GET)
check(
  "saveReceipt: GET шапки + requestProducts на месте",
  [
    onSuccess.some(
      (c) =>
        c.type === "sendRequest" &&
        c.params.target === "state.receiptData" &&
        c.params.url ===
          "/api/mgmt/receipts/{$location.routeParams.receipt_id}",
    ),
    onSuccess.includes("requestProducts"),
  ],
  [true, true],
);
// Обновление 01.12.26 №4: navigate (next-GET) — ПОСЛЕДНИМ в onSuccess,
// после GET шапки и requestProducts (чей mergeUrlParams пишет URL через
// window.history.pushState): pushState в процессе незавершённого перехода
// Next.js срезал навигацию — URL дописывался параметрами таблицы
// продукции, страница оставалась прежним чеком
check(
  "saveReceipt: порядок onSuccess — navigate (next-GET) после requestProducts, перед refresh",
  onSuccess.map((c) =>
    typeof c === "string"
      ? c
      : c.type === "sendRequest"
        ? c.params.url.indexOf("/next/CHECKING") >= 0
          ? "next-GET"
          : "sendRequest"
        : c.type,
  ),
  [
    "setProperty",
    "setProperty",
    "setProperty",
    "setProperty",
    "sendRequest",
    "requestProducts",
    "next-GET",
    "refresh",
  ],
);
// Кнопки: btnApplyAndNext — primary ПЕРЕД btnApply (secondary)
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
function findComponentsPath(node, id, trail) {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      if (node[i] && node[i].id === id) return { array: node, index: i };
      const found = findComponentsPath(node[i], id, trail);
      if (found) return found;
    }
    return null;
  }
  if (node && typeof node === "object") {
    for (const key of Object.keys(node)) {
      const found = findComponentsPath(node[key], id, trail);
      if (found) return found;
    }
  }
  return null;
}
const nextBtn = findComponent(page.sections, "btnApplyAndNext");
const applyPath = findComponentsPath(page.sections, "btnApply", null);
check(
  "page: кнопка btnApplyAndNext — primary (без outlined), disabled @state.saving",
  nextBtn && {
    label: nextBtn.props.label,
    severity: nextBtn.props.severity,
    outlined: nextBtn.props.outlined,
    disabled: nextBtn.props.disabled,
  },
  {
    label: "Применить и перейти к следующему",
    severity: "success",
    outlined: undefined,
    disabled: "@state.saving",
  },
);
check(
  "page: btnApplyAndNext стоит перед btnApply (действие по умолчанию — первое)",
  applyPath && applyPath.array[applyPath.index - 1] === nextBtn,
  true,
);
check(
  "page: btnApply остался второстепенным (outlined, onClick saveReceipt + success-тост)",
  (() => {
    const b = findComponent(page.sections, "btnApply");
    return {
      outlined: b.props.outlined,
      onClick: b.events[0].commands.map((c) =>
        typeof c === "string" ? c : c.type,
      ),
      // condition тоста лежит внутри params (executeCommand читает params.condition)
      toastCondition: b.events[0].commands[1].params.condition,
    };
  })(),
  {
    outlined: true,
    onClick: ["saveReceipt", "showToast"],
    toastCondition: "{$state.sentSuccessfully}",
  },
);
const nextOnClick = nextBtn.events[0].commands;
check(
  "page: onClick btnApplyAndNext — флаг true → шорткат → сброс флага",
  nextOnClick.map((c) =>
    typeof c === "string" ? c : c.type + ":" + (c.params.target || ""),
  ),
  [
    "setProperty:state.goNextReceipt",
    "saveReceipt",
    "setProperty:state.goNextReceipt",
  ],
);
check(
  "page: флаг ставится true и сбрасывается в false",
  [nextOnClick[0].params.value, nextOnClick[2].params.value],
  [true, false],
);
// ─────────────── 4. резолв строки-шортката в onClick ───────────────
// Копия resolveShortcutCommands из src/engine/hooks/useComponentBindings.ts
function resolveShortcutCommands(commands, shortcutsMap) {
  return commands.map((cmd) => {
    if (typeof cmd === "string") {
      const resolved = shortcutsMap[cmd];
      if (!resolved) return null;
      return resolveShortcutObject(resolved, shortcutsMap);
    }
    if (typeof cmd === "object" && cmd !== null) {
      return resolveShortcutObject(cmd, shortcutsMap);
    }
    return cmd;
  });
}
// Рекурсивная обработка команды-объекта (27.11.26: резолвнутый шорткат
// тоже прогоняется через обработку — строки работают на любом уровне)
function resolveShortcutObject(cmd, shortcutsMap) {
  const result = { ...cmd };
  if (result.params) {
    for (const cbKey of ["onSuccess", "onError", "onConfirm", "onCancel"]) {
      if (result.params[cbKey] && Array.isArray(result.params[cbKey])) {
        result.params = {
          ...result.params,
          [cbKey]: resolveShortcutCommands(result.params[cbKey], shortcutsMap).filter(Boolean),
        };
      }
    }
    if (result.params.commands && Array.isArray(result.params.commands)) {
      result.params = {
        ...result.params,
        commands: resolveShortcutCommands(result.params.commands, shortcutsMap).filter(Boolean),
      };
    }
  }
  return result;
}
const resolved = resolveShortcutCommands(nextOnClick, page.shortcuts);
const resolvedSave = resolved[1];
check(
  "resolve: строка saveReceipt разворачивается в sequence с PATCH",
  resolvedSave && {
    type: resolvedSave.type,
    hasPatch: resolvedSave.params.commands.some(
      (c) => c.type === "sendRequest" && c.params.method === "PATCH",
    ),
  },
  { type: "sequence", hasPatch: true },
);
check(
  "resolve: вложенные callback'и next-GET — только объекты (строки во вложенных onSuccess/onError движком не резолвятся)",
  (() => {
    const nestedStrings = []
      .concat(nextGet.params.onSuccess, nextGet.params.onError)
      .filter((c) => typeof c === "string");
    return nestedStrings.length;
  })(),
  0,
);
// Условия при резолве сохраняются (не потерялись при копировании объектов)
const resolvedPatch = resolvedSave.params.commands.find(
  (c) => c.type === "sendRequest" && c.params.method === "PATCH",
);
const resolvedNextGet = resolvedPatch.params.onSuccess.find(
  (c) =>
    c.type === "sendRequest" &&
    typeof c.params.url === "string" &&
    c.params.url.indexOf("/next/CHECKING") >= 0,
);
check(
  "resolve: condition next-GET переживает резолв (внутри params)",
  resolvedNextGet && resolvedNextGet.params.condition,
  { value: "{$state.goNextReceipt}" },
);
check(
  "resolve: флаговые setProperty остались объектами вокруг шортката",
  [
    resolved[0].params.target + "=" + resolved[0].params.value,
    resolved[2].params.target + "=" + resolved[2].params.value,
  ],
  ["state.goNextReceipt=true", "state.goNextReceipt=false"],
);

console.log("\nPASS: " + pass + ", FAIL: " + fail);
process.exit(fail > 0 ? 1 : 0);




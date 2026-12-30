/**
 * Временный тест-стенд «Отозвать»/«Назначить» на карточке приза
 * /ops/prizes/[prize_id] (панель «Владелец»):
 *  1) JSON-валидность затронутых конфигов;
 *  2) api-routes: новый POST ops/users/[user_id]/prizes (§7.5, без
 *     адаптеров, channel instance), GET/DELETE не задеты, резолв путей;
 *  3) страница prize.json: state (has_owner/assignVisible/assignOwnerId/
 *     ownerActionSaving), шорткаты revokePrize/assignPrizeRequest/
 *     assignPrize (confirm-попапы, URL из state, refresh), кнопки панели
 *     «Владелец» (visible/disabled/onClick), секция ownerDialogSection
 *     с Dialog ввода UUID;
 *  4) адаптер stats.prize-details.execute.response.js: флаг has_owner
 *     (владелец есть/нет/пустой ответ).
 *
 * Запуск: node tests/prize-owner.js
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) {
    pass++;
    console.log("PASS " + name);
  } else {
    fail++;
    console.log("FAIL " + name);
  }
}

// Упрощённая реплика matchRoutePattern из src/app/api/[...route]/route.ts
function matches(patternPath, requestPath, routeMethod, requestMethod) {
  if (routeMethod !== requestMethod) return false;
  const p = patternPath.split("/").filter(Boolean);
  const r = requestPath.split("/").filter(Boolean);
  if (p.length !== r.length) return false;
  for (let i = 0; i < p.length; i++) {
    if (/^\[.+\]$/.test(p[i])) continue;
    if (p[i] !== r[i]) return false;
  }
  return true;
}

// Первый совпавший маршрут (роутер берёт первый) для метода+пути
function resolveRoute(routes, requestPath, method) {
  return routes.find((route) =>
    matches(route.path, requestPath, route.method || "GET", method),
  );
}

// _shared.js префиксуется к каждому адаптеру (как в DataAdapterEngine.applyJs)
const SHARED = fs.readFileSync(path.join(ROOT, "config/adapters/_shared.js"), "utf-8");
// ctx — контекст адаптера ({camp} из camps.json), как передаёт движок
function runAdapter(scriptPath, data, ctx) {
  const script = fs.readFileSync(scriptPath, "utf-8");
  const fn = new Function("data", "ctx", `${SHARED}; ${script}; return transform(data, ctx);`);
  return fn(data, ctx);
}

// ==================== 1) JSON ====================
const page = JSON.parse(fs.readFileSync(path.join(ROOT, "config/pages/promo-instance/prize.json"), "utf-8"));
const routes = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/api-routes.json"), "utf-8"));
check("json: prize.json и api-routes.json валидны", true);

// ==================== 2) api-routes ====================
const postAssign = routes.find(
  (r) => r.path === "ops/users/[user_id]/prizes" && r.method === "POST",
);
check(
  "routes: POST ops/users/[user_id]/prizes → /api/v1/crm/users/{user_id}/prizes (§7.5, channel instance, request-адаптер user-prizes.assign.request)",
  !!postAssign &&
    postAssign.url === "/api/v1/crm/users/{$location.routeParams.user_id}/prizes" &&
    postAssign.channel === "instance" &&
    !!postAssign.adapter &&
    postAssign.adapter.request === "user-prizes.assign.request" &&
    postAssign.adapter.response === undefined,
);
const getAssign = routes.find(
  (r) => r.path === "ops/users/[user_id]/prizes" && r.method === "GET",
);
check(
  "routes: GET призов участника не задет (prizes.get.request + user-prizes.response)",
  !!getAssign &&
    getAssign.adapter.request === "prizes.get.request" &&
    getAssign.adapter.response === "user-prizes.response",
);
const delRevoke = routes.find(
  (r) => r.path === "ops/users/[user_id]/prizes/[prize_id]" && r.method === "DELETE",
);
check(
  "routes: DELETE отзыва приза не задет (channel instance, без адаптеров, оба path-параметра)",
  !!delRevoke &&
    delRevoke.channel === "instance" &&
    delRevoke.adapter === undefined &&
    delRevoke.url ===
      "/api/v1/crm/users/{$location.routeParams.user_id}/prizes/{$location.routeParams.prize_id}",
);
check(
  "routes: резолв — POST /ops/users/{uuid}/prizes → новый маршрут (не перехватывается GET/PATCH/extra)",
  resolveRoute(routes, "/ops/users/abcdef00-1234-5678-9abc-def012345678/prizes", "POST")
    .method === "POST" &&
    resolveRoute(routes, "/ops/users/abcdef00-1234-5678-9abc-def012345678/prizes", "GET")
      .adapter.response === "user-prizes.response",
);
check(
  "routes: резолв — DELETE /ops/users/{uuid}/prizes/{prize_id} → маршрут отзыва",
  resolveRoute(routes, "/ops/users/u-1/prizes/p-1", "DELETE").path ===
    "ops/users/[user_id]/prizes/[prize_id]",
);

// ==================== 3a) state ====================
assertState: {
  const pd = page.state.prizeData;
  check(
    "page: state — has_owner=false в prizeData, assign*/ownerActionSaving дефолты",
    pd.has_owner === false &&
      page.state.assignVisible === false &&
      page.state.assignOwnerId === "" &&
      page.state.assignRaffleId === "" &&
      page.state.assignOwnerIdMissing === false &&
      page.state.ownerActionSaving === false &&
      page.state.saveResult === null,
  );
}
// ==================== 3b) шорткаты ====================
const rv = page.shortcuts.revokePrize;
const rvConf = rv.params.commands[0];
const rvSend = rvConf.params.onConfirm[1].params;
check(
  "shortcut revokePrize: sequence → confirm-popап (имя владельца, пул/баллы) → DELETE по URL из state",
  rv.type === "sequence" &&
    rvConf.type === "confirm" &&
    rvConf.params.message.includes("{$state.prizeData.full_name}") &&
    rvConf.params.message.includes("баллы") &&
    rvSend.url ===
      "/api/ops/users/{$state.prizeData.user_id}/prizes/{$location.routeParams.prize_id}" &&
    rvSend.method === "DELETE" &&
    rvSend.target === "state.saveResult" &&
    rvSend.data === undefined,
);
check(
  "shortcut revokePrize: saving true/false вокруг запроса, onSuccess тост+refresh",
  rvConf.params.onConfirm[0].type === "setProperty" &&
    rvConf.params.onConfirm[0].params.target === "state.ownerActionSaving" &&
    rvConf.params.onConfirm[0].params.value === true &&
    rvSend.onSuccess[0].type === "setProperty" &&
    rvSend.onSuccess[0].params.value === false &&
    rvSend.onSuccess[1].type === "showToast" &&
    rvSend.onSuccess[1].params.message === "Приз отозван у участника" &&
    rvSend.onSuccess[2].type === "refresh",
);
check(
  "shortcut revokePrize: onError тост с API-сообщением, onCancel пуст",
  rvSend.onError[0].type === "setProperty" &&
    rvSend.onError[0].params.value === false &&
    rvSend.onError[1].type === "showToast" &&
    rvSend.onError[1].params.message.includes("{$event.error.message}") &&
    JSON.stringify(rvConf.params.onCancel) === "[]",
);

const req = page.shortcuts.assignPrizeRequest;
const reqConf = req.params.commands[3];
check(
  "shortcut assignPrizeRequest: пустой UUID → warn-тост «Введите ID участника» при открытом попапе (флаг missing + condition), заполненный → confirm с фразой проверки, закрытие диалога в onConfirm",
  req.type === "sequence" &&
    req.params.commands[0].type === "setProperty" &&
    req.params.commands[0].params.target === "state.assignOwnerIdMissing" &&
    req.params.commands[0].params.value === true &&
    req.params.commands[1].type === "setProperty" &&
    req.params.commands[1].params.value === false &&
    req.params.commands[1].params.condition === "{$state.assignOwnerId}" &&
    req.params.commands[2].type === "showToast" &&
    req.params.commands[2].params.message === "Введите ID участника" &&
    req.params.commands[2].params.severity === "warn" &&
    req.params.commands[2].params.condition === "{$state.assignOwnerIdMissing}" &&
    reqConf.type === "confirm" &&
    reqConf.params.condition === "{$state.assignOwnerId}" &&
    reqConf.params.message.includes("{$state.assignOwnerId}") &&
    reqConf.params.message.includes("Проверьте правильность ID участника и ID розыгрыша") &&
    reqConf.params.onConfirm[0].type === "setProperty" &&
    reqConf.params.onConfirm[0].params.target === "state.assignVisible" &&
    reqConf.params.onConfirm[0].params.value === false &&
    JSON.stringify(reqConf.params.onConfirm[1]) === '"assignPrize"' &&
    JSON.stringify(reqConf.params.onCancel) === "[]",
);

const as = page.shortcuts.assignPrize;
const asSend = as.params.commands[1].params;
check(
  "shortcut assignPrize: saving → POST /api/ops/users/{assignOwnerId}/prizes c prize_id (routeParams) и raffle_id (state)",
  as.type === "sequence" &&
    as.params.commands[0].type === "setProperty" &&
    as.params.commands[0].params.target === "state.ownerActionSaving" &&
    as.params.commands[0].params.value === true &&
    asSend.url === "/api/ops/users/{$state.assignOwnerId}/prizes" &&
    asSend.method === "POST" &&
    asSend.target === "state.saveResult" &&
    asSend.data.prize_id === "{$location.routeParams.prize_id}" &&
    asSend.data.raffle_id === "{$state.assignRaffleId}",
);
check(
  "shortcut assignPrize: onSuccess тост «Приз назначен участнику»+refresh, onError с API-сообщением",
  asSend.onSuccess[0].type === "setProperty" &&
    asSend.onSuccess[0].params.value === false &&
    asSend.onSuccess[1].type === "showToast" &&
    asSend.onSuccess[1].params.message === "Приз назначен участнику" &&
    asSend.onSuccess[2].type === "refresh" &&
    asSend.onError[0].params.value === false &&
    asSend.onError[1].type === "showToast" &&
    asSend.onError[1].params.message.includes("{$event.error.message}"),
);
const cpSc = page.shortcuts.changePrizeStatus;
check(
  "shortcut changePrizeStatus не задет (classic POST статуса)",
  cpSc.type === "sequence" && cpSc.params.commands[0].type === "confirm",
);
check(
  "shortcuts: порядок revokePrize/assignPrizeRequest/assignPrize/changePrizeStatus",
  JSON.stringify(Object.keys(page.shortcuts)) ===
    JSON.stringify(["revokePrize", "assignPrizeRequest", "assignPrize", "changePrizeStatus"]),
);
// ==================== 3c) кнопки панели «Владелец» ====================
const mainLayout = page.sections.find((s) => s.id === "mainLayout");
const rightLayout = mainLayout.blocks[1].components[0];
const ownerPanel = rightLayout.props.components.find((c) => c.id === "participantPanel");
const comps = ownerPanel.props.components;
const goIdx = comps.findIndex((c) => c.id === "participantGoButton");
const rvBtn = comps[goIdx + 1];
const asBtn = comps[goIdx + 2];
check(
  "page: панель «Владелец» — порядок Перейти → Отозвать → Назначить, лишних нет",
  ownerPanel.props.header === "Владелец" &&
    goIdx !== -1 &&
    rvBtn.id === "btnRevokePrize" &&
    asBtn.id === "btnAssignPrize" &&
    comps[goIdx + 3] === undefined,
);
check(
  "page: «Отозвать» — visible=has_owner, disabled=saving, danger, onClick → revokePrize",
  rvBtn.visible === "@state.prizeData.has_owner" &&
    rvBtn.props.disabled === "@state.ownerActionSaving" &&
    rvBtn.props.label === "Отозвать" &&
    rvBtn.props.severity === "danger" &&
    JSON.stringify(rvBtn.events[0].commands) === '["revokePrize"]',
);
check(
  "page: «Назначить» — visible=user_go_disabled (владельца нет), onClick → сброс UUID/raffle_id + открытие диалога",
  asBtn.visible === "@state.prizeData.user_go_disabled" &&
    asBtn.props.disabled === "@state.ownerActionSaving" &&
    asBtn.props.label === "Назначить" &&
    asBtn.events[0].commands[0].params.target === "state.assignOwnerId" &&
    asBtn.events[0].commands[0].params.value === "" &&
    asBtn.events[0].commands[1].params.target === "state.assignRaffleId" &&
    asBtn.events[0].commands[1].params.value === "" &&
    asBtn.events[0].commands[2].params.target === "state.assignVisible" &&
    asBtn.events[0].commands[2].params.value === true,
);
check(
  "page: «Перейти» не задет (disabled=user_go_disabled, navigate на владельца)",
  comps[goIdx].props.disabled === "@state.prizeData.user_go_disabled" &&
    comps[goIdx].events[0].commands[0].params.url === "/ops/users/{$state.prizeData.user_id}",
);

// ==================== 3d) секция диалога ====================
const lastSection = page.sections[page.sections.length - 1];
const dlg = lastSection.blocks[0].components[0];
const dlgComps = dlg.props.components;
const inputComp = dlgComps[0].props.components[0];
const raffleComp = dlgComps[1].props.components[0];
const btnRow = dlgComps[3];
check(
  "page: ownerDialogSection последняя, Dialog visible/modal/closable, крестик (onHide) закрывает",
  lastSection.id === "ownerDialogSection" &&
    dlg.componentType === "Dialog" &&
    dlg.props.visible === "@state.assignVisible" &&
    dlg.props.modal === true &&
    dlg.props.closable === true &&
    dlg.props.header === "Назначение владельца" &&
    Array.isArray(dlg.events) &&
    dlg.events[0].type === "onHide" &&
    dlg.events[0].commands[0].type === "setProperty" &&
    dlg.events[0].commands[0].params.target === "state.assignVisible" &&
    dlg.events[0].commands[0].params.value === false,
);
check(
  "page: ввод UUID — InputText value=@state.assignOwnerId, onChange → setProperty {$event.value}",
  inputComp.componentType === "InputText" &&
    inputComp.props.value === "@state.assignOwnerId" &&
    inputComp.events[0].type === "onChange" &&
    inputComp.events[0].commands[0].type === "setProperty" &&
    inputComp.events[0].commands[0].params.target === "state.assignOwnerId" &&
    inputComp.events[0].commands[0].params.value === "{$event.value}",
);
check(
  "page: ввод ID розыгрыша (необязательный) — InputText value=@state.assignRaffleId, onChange → setProperty {$event.value}",
  raffleComp.componentType === "InputText" &&
    raffleComp.props.value === "@state.assignRaffleId" &&
    raffleComp.events[0].type === "onChange" &&
    raffleComp.events[0].commands[0].params.target === "state.assignRaffleId" &&
    raffleComp.events[0].commands[0].params.value === "{$event.value}",
);
check(
  "page: 4 ребёнка диалога (2 инпут-группы, подсказка, кнопки); подсказка + ряд кнопок LayoutGroup (Отмена закрывает, Далее → assignPrizeRequest)",
  dlgComps.length === 4 &&
    dlgComps[2].componentType === "Text" &&
    btnRow.componentType === "LayoutGroup" &&
    btnRow.props.components.length === 2 &&
    btnRow.props.components[0].props.label === "Отмена" &&
    btnRow.props.components[0].events[0].commands[0].params.target === "state.assignVisible" &&
    btnRow.props.components[0].events[0].commands[0].params.value === false &&
    btnRow.props.components[1].props.label === "Далее" &&
    JSON.stringify(btnRow.props.components[1].events[0].commands) === '["assignPrizeRequest"]',
);
check(
  "page: диалог отдельной секцией после mainLayout (секций — 3)",
  page.sections.findIndex((s) => s.id === "ownerDialogSection") === page.sections.length - 1 &&
    page.sections.length === 3,
);

// ==================== 3e) резолв строк-шорткатов (копия resolveShortcutCommands) ====================
// Копия resolveShortcutCommands/resolveShortcutObject из
// src/engine/hooks/useComponentBindings.ts (после правки 27.11.26 —
// рекурсивное разворачивание резолвнутого шортката)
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
check(
  "resolve: onClick «Далее» → confirm.onConfirm[0] — развёрнутый sequence assignPrize (POST+prize_id+toasts), не строка",
  (() => {
    const nextResolved = resolveShortcutCommands(
      btnRow.props.components[1].events[0].commands,
      page.shortcuts,
    );
    const conf = nextResolved[0] && nextResolved[0].params.commands[3];
    const closeCmd = conf && conf.params.onConfirm[0];
    const asSeq = conf && conf.params.onConfirm[1];
    return (
      !!closeCmd &&
      closeCmd.type === "setProperty" &&
      closeCmd.params.target === "state.assignVisible" &&
      closeCmd.params.value === false &&
      typeof asSeq === "object" &&
      asSeq.type === "sequence" &&
      asSeq.params.commands[1].type === "sendRequest" &&
      asSeq.params.commands[1].params.method === "POST" &&
      asSeq.params.commands[1].params.data.prize_id === "{$location.routeParams.prize_id}" &&
      JSON.stringify(asSeq.params.commands[1].params.onSuccess.map((c) => c.type)) ===
        '["setProperty","showToast","refresh"]'
    );
  })(),
);
check(
  "resolve: onClick «Отозвать» → revokePrize с confirm и DELETE внутри onConfirm",
  (() => {
    const r = resolveShortcutCommands(rvBtn.events[0].commands, page.shortcuts)[0];
    return (
      !!r &&
      r.type === "sequence" &&
      r.params.commands[0].type === "confirm" &&
      r.params.commands[0].params.onConfirm[1].type === "sendRequest" &&
      r.params.commands[0].params.onConfirm[1].params.method === "DELETE"
    );
  })(),
);

// ==================== 4) адаптер details ====================
const detRow = {
  id: "inst-1",
  values: {
    instance_id: "inst-1",
    prize_id: "p-1",
    user_id: "u-1",
    full_name: "Иван",
    status: "RECEIVED",
  },
};
const detOwner = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"), {
  rows: [detRow],
});
const detNoOwner = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"),
  { rows: [{ values: { instance_id: "i2", user_id: null } }] },
);
const detEmpty = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"),
  { rows: [] },
);
const detGarbage = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"),
  "garbage",
);
check(
  "adapter.details: владелец есть → has_owner=true (кнопка «Отозвать»), user_go_disabled=false",
  detOwner.has_owner === true && detOwner.user_go_disabled === false && detOwner.user_id === "u-1",
);
check(
  "adapter.details: владельца нет → has_owner=false (кнопка «Назначить»), user_go_disabled=true",
  detNoOwner.has_owner === false && detNoOwner.user_go_disabled === true,
);
check(
  "adapter.details: пусто/мусор → has_owner=false (обе кнопки скрыты)",
  detEmpty.has_owner === false && detGarbage.has_owner === false,
);


// ==================== 5) адаптер assign (raffle_id опциональный) ====================
const asAdp = path.join(ROOT, "config/adapters/user-prizes.assign.request.js")
const adaptersRegistry = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/adapters.json"), "utf-8"));
const a1 = runAdapter(asAdp, { prize_id: "p-1", raffle_id: "r-1" });
const a2 = runAdapter(asAdp, { prize_id: "p-1", raffle_id: "" });
const a3 = runAdapter(asAdp, { prize_id: "p-1", raffle_id: "   " });
const a4 = runAdapter(asAdp, { prize_id: "p-1", raffle_id: " r-1 " });
const a5 = runAdapter(asAdp, { prize_id: "p-1" });
check(
  "adapters: user-prizes.assign.request зарегистрирован, файл на диске",
  !!adaptersRegistry["user-prizes.assign.request"] &&
    fs.existsSync(path.join(ROOT, adaptersRegistry["user-prizes.assign.request"].script.replace("./", ""))),
);
check(
  "adapter.assign: raffle_id непустой — передаётся (trim по краям); пустой/пробельный — ключ отбрасывается (приз без розыгрыша)",
  a1.raffle_id === "r-1" &&
    a1.prize_id === "p-1" &&
    a2.raffle_id === undefined &&
    a3.raffle_id === undefined &&
    a4.raffle_id === "r-1" &&
    a5.raffle_id === undefined &&
    Object.keys(a5).length === 1,
);

console.log("");
console.log(`Итого: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);

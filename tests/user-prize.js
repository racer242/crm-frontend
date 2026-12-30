/**
 * Временный тест-стенд карточки приза участника
 * /ops/users/[user_id]/prizes/[prize_id] — аналог карточки приза
 * /ops/prizes/[prize_id] с отличиями (только «Отозвать», после отзыва —
 * navigate в список призов участника; «Назначить» нет; свободный приз
 * отображается как есть):
 *  1) JSON-валидность затронутых конфигов + регистрация страницы;
 *  2) api-routes: классический GET карточки удалён, POST статуса /
 *     execute-маршруты карточки / DELETE отзыва / GET списка призов
 *     участника не задеты, резолв путей;
 *  3) реестр адаптеров: prize.get.response удалён (и файл на диске),
 *     общие stats-ключи и user-prizes.assign.request на месте;
 *  4) страница user-prize.json: state (полные prizeData/prizeRaffle/
 *     prizeAct + userData для меню, без assign-набора), фиды (GET
 *     участника для меню + 3 execute), шорткаты revokePrize (DELETE по
 *     routeParams, navigate в список вместо refresh) и changePrizeStatus,
 *     секции (крошки/Menubar user.json/mainLayout без «Назначить»);
 *  5) резолв строк-шорткатов (копия resolveShortcutCommands);
 *  6) адаптер stats.prize-details.execute.response (общий с карточкой
 *     приза) — has_owner на трёх кейсах.
 *
 * Запуск: node tests/user-prize.js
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
const page = JSON.parse(fs.readFileSync(path.join(ROOT, "config/pages/promo-instance/user-prize.json"), "utf8"));
const routes = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/api-routes.json"), "utf8"));
const adapters = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/adapters.json"), "utf8"));
const crmConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "config/crm-config.json"), "utf8"));
check("json: все затронутые конфиги валидны", true);
check("crm-config: страница user-prize.json зарегистрирована", JSON.stringify(crmConfig).includes("pages/promo-instance/user-prize.json"));

// ==================== 2) api-routes ====================
check("routes: классический GET карточки удалён (потребителей больше нет)", resolveRoute(routes, "/ops/prizes/abc", "GET") === undefined);
check("routes: POST статуса не задет (classic)", resolveRoute(routes, "/ops/prizes/abc/status", "POST").path === "ops/prizes/[prize_id]/status");
const cardRoutes = routes.filter((r) => String(r.path).startsWith("ops/prizes-card/"));
check("routes: 3 execute-маршрута карточки не задеты (POST, query:true)", cardRoutes.length === 3 && cardRoutes.every((r) => r.method === "POST" && r.query === true));
const delRevoke = routes.find((r) => r.path === "ops/users/[user_id]/prizes/[prize_id]" && r.method === "DELETE");
check(
  "routes: DELETE отзыва не задет (channel instance, без адаптеров, оба path-параметра)",
  !!delRevoke &&
    delRevoke.channel === "instance" &&
    delRevoke.adapter === undefined &&
    delRevoke.url === "/api/v1/crm/users/{$location.routeParams.user_id}/prizes/{$location.routeParams.prize_id}",
);
const getList = routes.find((r) => r.path === "ops/users/[user_id]/prizes" && (r.method || "GET") === "GET");
check("routes: GET списка призов участника не задет (prizes.get.request + user-prizes.response)", !!getList && getList.adapter.request === "prizes.get.request" && getList.adapter.response === "user-prizes.response");
check(
  "routes: резолв — DELETE отзыва, POST статуса, GET участника (фид меню)",
  resolveRoute(routes, "/ops/users/u-1/prizes/p-1", "DELETE").path === "ops/users/[user_id]/prizes/[prize_id]" &&
    resolveRoute(routes, "/ops/users/u-1", "GET").path === "ops/users/[user_id]",
);

// ==================== 3) реестр адаптеров ====================
check("adapters: prize.get.response удалён из реестра и с диска", adapters["prize.get.response"] === undefined && !fs.existsSync(path.join(ROOT, "config/adapters/prize.get.response.js")));
const commonKeys = ["stats.prize-card.execute.request", "stats.prize-details.execute.response", "stats.prize-raffle.execute.response", "stats.prize-act.execute.response", "user-prizes.assign.request"];
check("adapters: общие stats-ключи и user-prizes.assign.request на месте (файлы на диске)", commonKeys.every((key) => !!adapters[key] && fs.existsSync(path.join(ROOT, adapters[key].script.replace("./", "")))))

// ==================== 4) структура страницы ====================
check("page: route/id/meta", page.route === "/ops/users/[user_id]/prizes/[prize_id]" && page.id === "user-prize" && page.meta.title === "Приз участника — CRM Platform");

const st = page.state;
check(
  "page: state.userData сохранён (маршруты меню user.json биндятся на state.userData.id)",
  !!st.userData && st.userData.id === "" && st.userData.full_name === "" && st.userData.email === "",
);
const pd = st.prizeData;
check(
  "page: state.prizeData — дефолты карточки (пусто/«—», has_owner=false)",
  !!pd && pd.id === "" && pd.prize_code === "—" && pd.status === "" && pd.status_severity === "secondary" && pd.price_rub === "—" && pd.user_id === "" && pd.user_id_label === "—" && pd.full_name === "—" && pd.user_go_disabled === true && pd.has_owner === false && pd.issued_at === null,
);
const so = st.statusOptions;
const soValues = Array.isArray(so) ? so.map((o) => o.value) : [];
check("page: state.statusOptions — 14 статусов без дублей", soValues.length === 14 && new Set(soValues).size === 14 && soValues[0] === "FREE" && soValues.includes("RECEIVED") && soValues.includes("READY_FOR_DELIVERY") && soValues.includes("DELETED"));
check("page: state.prizeRaffle/prizeAct/saveResult/ownerActionSaving", st.prizeRaffle.raffle_id === "" && st.prizeRaffle.raffle_name === "—" && st.prizeAct.act_state_label === "—" && st.prizeAct.act_file_present_label === "—" && st.saveResult === null && st.ownerActionSaving === false);
const stateJson = JSON.stringify(st);
check("page: state без assign-набора", !/assign/i.test(stateJson));

// ==================== 5) фиды ====================
const feeds = page.dataFeed || [];
check(
  "page: dataFeed — GET участника (меню) + 3 execute POST с instance_id из routeParams",
  feeds.length === 4 &&
    feeds[0].url === "/api/ops/users/{$location.routeParams.user_id}" &&
    feeds[0].method === "GET" &&
    feeds[0].target === "state.userData" &&
    feeds.slice(1).every((f) => f.method === "POST" && f.data && f.data.instance_id === "{$location.routeParams.prize_id}") &&
    feeds[1].target === "state.prizeData" && feeds[1].url === "/api/ops/prizes-card/details/execute" &&
    feeds[2].target === "state.prizeRaffle" && feeds[2].url === "/api/ops/prizes-card/raffle/execute" &&
    feeds[3].target === "state.prizeAct" && feeds[3].url === "/api/ops/prizes-card/act/execute",
);
check("page: классического GET карточки в фидах нет", !feeds.some((f) => f.url === "/api/ops/prizes/{$location.routeParams.prize_id}"));

// ==================== 6) шорткаты ====================
check("page: шорткаты — ровно revokePrize + changePrizeStatus", JSON.stringify(Object.keys(page.shortcuts)) === JSON.stringify(["revokePrize", "changePrizeStatus"]));
const rv = page.shortcuts.revokePrize;
const rvConf = rv.params.commands[0];
const rvSend = rvConf.params.onConfirm[1].params;
check(
  "shortcut revokePrize: confirm (имя владельца, пул/баллы) → saving=true → DELETE по user_id из routeParams",
  rv.type === "sequence" &&
    rvConf.type === "confirm" &&
    rvConf.params.message.includes("{$state.prizeData.full_name}") &&
    rvConf.params.message.includes("баллы") &&
    rvConf.params.onConfirm[0].type === "setProperty" &&
    rvConf.params.onConfirm[0].params.target === "state.ownerActionSaving" &&
    rvConf.params.onConfirm[0].params.value === true &&
    rvSend.url === "/api/ops/users/{$location.routeParams.user_id}/prizes/{$location.routeParams.prize_id}" &&
    rvSend.method === "DELETE" &&
    rvSend.target === "state.saveResult" &&
    rvSend.data === undefined,
);
check(
  "shortcut revokePrize: onSuccess — сброс saving, тост «Приз отозван у участника», navigate в список призов участника (без refresh)",
  rvSend.onSuccess.length === 3 &&
    rvSend.onSuccess[0].type === "setProperty" &&
    rvSend.onSuccess[0].params.value === false &&
    rvSend.onSuccess[1].type === "showToast" &&
    rvSend.onSuccess[1].params.message === "Приз отозван у участника" &&
    rvSend.onSuccess[2].type === "navigate" &&
    rvSend.onSuccess[2].params.url === "/ops/users/{$location.routeParams.user_id}/prizes" &&
    !JSON.stringify(rvSend.onSuccess).includes("refresh"),
);
check(
  "shortcut revokePrize: onError тост с API-сообщением + сброс saving, onCancel пуст",
  rvSend.onError.length === 2 &&
    rvSend.onError[0].type === "setProperty" &&
    rvSend.onError[0].params.value === false &&
    rvSend.onError[1].type === "showToast" &&
    rvSend.onError[1].params.message.includes("{$event.error.message}") &&
    JSON.stringify(rvConf.params.onCancel) === "[]",
);
const cp = page.shortcuts.changePrizeStatus;
const cpSend = cp.params.commands[0].params.onConfirm[0].params;
check(
  "shortcut changePrizeStatus без изменений (classic POST статуса)",
  cp.type === "sequence" &&
    cp.params.commands[0].type === "confirm" &&
    cpSend.url === "/api/ops/prizes/{$location.routeParams.prize_id}/status" &&
    cpSend.method === "POST" &&
    cpSend.data.status === "{$state.prizeData.status}" &&
    JSON.stringify(cpSend.onSuccess).includes("refresh"),
);

// ==================== 7) секции ====================
check("page: секции — ровно breadcrumbSection/menuSection/mainLayout (диалога назначения нет)", JSON.stringify(page.sections.map((s) => s.id)) === JSON.stringify(["breadcrumbSection", "menuSection", "mainLayout"]));
const bcrumb = page.sections.find((s) => s.id === "breadcrumbSection");
const bcrumbJson = JSON.stringify(bcrumb);
check(
  "page: крошки раздела участника — Участники → {full_name} → Призы → title",
  bcrumbJson.includes('{"label":"Участники","route":"/ops/users"}') &&
    bcrumbJson.includes('"label":"@state.userData.full_name"') &&
    bcrumbJson.includes('"route":"/ops/users/{@state.userData.id}"') &&
    bcrumbJson.includes('{"label":"Призы","route":"/ops/users/{@state.userData.id}/prizes"}') &&
    bcrumbJson.includes('"label":"@state.prizeData.title"'),
);
const menu = page.sections.find((s) => s.id === "menuSection");
const menuJson = JSON.stringify(menu);
check("page: Menubar раздела участника (user.json, активные пункты achievements/prizes)", menuJson.includes('"$ref":"../../menus/user.json"') && menuJson.includes('"activeItemId":"achievements"') && menuJson.includes('"activeSubitemId":"prizes"'));

const mainLayout = page.sections.find((s) => s.id === "mainLayout");
check("page: сетка col-8 (слева) / col-4 (справа)", JSON.stringify(mainLayout).includes('"cols":["col-12 lg:col-8","col-12 lg:col-4"]'));
const layoutJson = JSON.stringify(mainLayout);
check("page: в layout нет «Назначить»/диалога (никаких assign-артефактов)", !/assign/i.test(layoutJson) && !layoutJson.includes("pi pi-user-plus") && !layoutJson.includes("ownerDialog"));
const leftLayout = mainLayout.blocks[0].components[0];
const leftPanels = leftLayout.props.components.filter((c) => c.componentType === "Panel");
check("page: слева 2 панели — Информация о призе / Розыгрыш", leftLayout.componentType === "LayoutGroup" && leftPanels.length === 2 && leftPanels.map((p) => p.id).join() === "prizePanel,rafflePanel" && leftPanels[0].props.header === "Информация о призе" && leftPanels[1].props.header === "Розыгрыш");
const prizePanelJson = JSON.stringify(leftPanels[0]);
check(
  "page: «Информация о призе» — Обновить в хедере + поля",
  prizePanelJson.includes("prizeRefreshButton") && prizePanelJson.includes('"refresh"') && prizePanelJson.includes("@state.prizeData.prize_code") && prizePanelJson.includes("@state.prizeData.type_code") && prizePanelJson.includes("@state.prizeData.description") && prizePanelJson.includes("@state.prizeData.price_rub") && prizePanelJson.includes("@state.prizeData.points_cost") && prizePanelJson.includes("@state.prizeData.pool_status_label") && prizePanelJson.includes("@state.prizeData.catalog_active_label") && prizePanelJson.includes("@state.prizeData.catalog_is_removed_label") && prizePanelJson.includes("@state.prizeData.catalog_target_count") && prizePanelJson.includes("@state.prizeData.external_id_label") && prizePanelJson.includes('"componentType":"Image"') && prizePanelJson.includes("@state.prizeData.image_url"),
);
const raffleJson = JSON.stringify(leftPanels[1]);
check(
  "page: «Розыгрыш» скрыт без raffle_id + поля шанса/розыгрыша",
  leftPanels[1].visible === "@state.prizeRaffle.raffle_id" && raffleJson.includes("@state.prizeRaffle.chance_source_label") && raffleJson.includes("@state.prizeRaffle.chance_occurred_at") && raffleJson.includes("@state.prizeRaffle.place") && raffleJson.includes("@state.prizeRaffle.chances_linked_count") && raffleJson.includes("@state.prizeRaffle.raffle_name") && raffleJson.includes("@state.prizeRaffle.raffle_status_label") && raffleJson.includes("@state.prizeRaffle.drawn_at") && raffleJson.includes("@state.prizeRaffle.raffle_annul_reason") && raffleJson.includes("@state.prizeRaffle.raffle_chunks_received") && raffleJson.includes("@state.prizeRaffle.raffle_winners_declared") && raffleJson.includes('"url":"/ops/raffles/{$state.prizeRaffle.raffle_id}"') && raffleJson.includes("raffleGoButton"),
);

const rightLayout = mainLayout.blocks[1].components[0];
const rightPanels = rightLayout.props.components.filter((c) => c.componentType === "Panel");
check("page: справа 3 панели сверху вниз — Статус приза / Владелец / Акт", rightPanels.length === 3 && rightPanels.map((p) => p.id).join() === "controlPanel,participantPanel,actPanel" && rightPanels[0].props.header === "Статус приза" && rightPanels[1].props.header === "Владелец" && rightPanels[2].props.header === "Акт");
const controlJson = JSON.stringify(rightPanels[0]);
check("page: «Статус приза» — дропдаун из state.statusOptions + Применить → changePrizeStatus", controlJson.includes('"options":"@state.statusOptions"') && controlJson.includes('"value":"@state.prizeData.status"') && controlJson.includes('"optionLabel":"name"') && controlJson.includes('"optionValue":"value"') && controlJson.includes("applyStatusBtn") && controlJson.includes('"changePrizeStatus"'));
const ownerComps = rightPanels[1].props.components;
const partJson = JSON.stringify(rightPanels[1]);
check(
  "page: «Владелец» — поля из запроса prize-details",
  partJson.includes("@state.prizeData.user_id_label") && partJson.includes("@state.prizeData.participant_code") && partJson.includes("@state.prizeData.full_name") && partJson.includes("@state.prizeData.email") && partJson.includes("@state.prizeData.owner_phone") && partJson.includes("@state.prizeData.owner_status_label") && partJson.includes("@state.prizeData.owner_participant_status_label") && partJson.includes("@state.prizeData.owner_balance") && partJson.includes("@state.prizeData.owner_total_earned") && partJson.includes("@state.prizeData.owner_registered_at"),
);
const goIdx = ownerComps.findIndex((c) => c.id === "participantGoButton");
const rvBtn = ownerComps[goIdx + 1];
check(
  "page: панель «Владелец» — Перейти → Отозвать, «Назначить» нет (свободный приз отображается как есть)",
  goIdx !== -1 &&
    rvBtn.id === "btnRevokePrize" &&
    ownerComps[goIdx + 2] === undefined &&
    ownerComps[goIdx].props.disabled === "@state.prizeData.user_go_disabled" &&
    ownerComps[goIdx].events[0].commands[0].params.url === "/ops/users/{$state.prizeData.user_id}",
);
check(
  "page: «Отозвать» — visible=has_owner, disabled=saving, danger, onClick → revokePrize",
  rvBtn.visible === "@state.prizeData.has_owner" &&
    rvBtn.props.disabled === "@state.ownerActionSaving" &&
    rvBtn.props.label === "Отозвать" &&
    rvBtn.props.severity === "danger" &&
    JSON.stringify(rvBtn.events[0].commands) === '["revokePrize"]',
);
const actJson = JSON.stringify(rightPanels[2]);
check(
  "page: «Акт» — состояние/статус/файл/размер/загрузка",
  actJson.includes("@state.prizeAct.act_state_label") && actJson.includes("@state.prizeAct.act_status_label") && actJson.includes("@state.prizeAct.act_required_label") && actJson.includes("@state.prizeAct.act_scan_original_name") && actJson.includes("@state.prizeAct.act_scan_mime") && actJson.includes("@state.prizeAct.act_scan_size_text") && actJson.includes("@state.prizeAct.act_scan_uploaded_at") && actJson.includes("@state.prizeAct.act_file_present_label"),
);
const dateBinds = layoutJson.match(/"value":"@state\.prize(?:Data|Raffle|Act)\.[a-z_]+","dataType":"date"/g) || [];
const expectedDates = ["issued_at", "created_at", "chance_occurred_at", "raffle_collection_from", "raffle_collection_to", "raffle_start_at", "raffle_end_at", "raffle_publish_at", "drawn_at", "raffle_started_at", "raffle_finished_at", "raffle_last_chunk_at", "act_scan_uploaded_at", "owner_registered_at"];
check("page: 14 datetime-полей биндятся через dataType date", dateBinds.length === 14 && expectedDates.every((f) => dateBinds.some((b) => b.endsWith("." + f + '","dataType":"date"'))));

// ==================== 8) резолв строк-шорткатов (копия resolveShortcutCommands) ====================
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
  "resolve: onClick «Отозвать» → revokePrize с confirm и DELETE внутри onConfirm, onSuccess — navigate (не строка)",
  (() => {
    const r = resolveShortcutCommands(rvBtn.events[0].commands, page.shortcuts)[0];
    return (
      !!r &&
      r.type === "sequence" &&
      r.params.commands[0].type === "confirm" &&
      r.params.commands[0].params.onConfirm[1].type === "sendRequest" &&
      r.params.commands[0].params.onConfirm[1].params.method === "DELETE" &&
      r.params.commands[0].params.onConfirm[1].params.onSuccess[2].type === "navigate"
    );
  })(),
);
check(
  "resolve: onClick «Применить» → changePrizeStatus с classic POST статуса",
  (() => {
    const applyBtn = rightPanels[0].props.components.find((c) => c.id === "applyStatusBtn");
    const r = resolveShortcutCommands(applyBtn.events[0].commands, page.shortcuts)[0];
    return !!r && r.type === "sequence" && r.params.commands[0].params.onConfirm[0].params.url === "/api/ops/prizes/{$location.routeParams.prize_id}/status";
  })(),
);

// ==================== 9) общий адаптер details (обслуживает и эту страницу) ====================
const detOwner = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"), {
  rows: [{ id: "inst-1", values: { instance_id: "inst-1", user_id: "u-1", full_name: "Иван", status: "RECEIVED" } }],
});
const detNoOwner = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"), { rows: [{ values: { instance_id: "i2", user_id: null } }] });
const detEmpty = runAdapter(path.join(ROOT, "config/adapters/stats.prize-details.execute.response.js"), { rows: [] });
check("adapter.details: владелец есть → has_owner=true («Отозвать» видна), user_go_disabled=false", detOwner.has_owner === true && detOwner.user_go_disabled === false && detOwner.user_id === "u-1");
check("adapter.details: владельца нет → has_owner=false («Отозвать» скрыта — свободный приз), user_go_disabled=true", detNoOwner.has_owner === false && detNoOwner.user_go_disabled === true);
check("adapter.details: пусто → has_owner=false (панели «—»)", detEmpty.has_owner === false);

console.log("");
console.log(`Итого: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);





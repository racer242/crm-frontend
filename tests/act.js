/**
 * Временный тест-стенд карточки акта /ops/acts/[act_id]: перевод страницы с
 * классического REST (GET /api/ops/acts/[act_id]) на execute запрос
 * статистики act (POST ops/acts-card/execute →
 * /api/v1/crm/stats/query/act/execute; .prompts/act.md — «Карточка одного
 * акта»). Классический GET остаётся вторым фидом страницы — из него берётся
 * file_url бланка (прокси /api/ops/files/**), DELETE — для кнопки «Удалить».
 *
 * Проверяются: 1) JSON-валидность; 2) реестры (api-routes: литеральный POST
 * ops/acts-card/execute → stats/query/act/execute с query:true; classic
 * GET/DELETE карточки, GET списка и POST execute списка не задеты;
 * adapters.json: ключи stats.act.execute.* — request алиасится на
 * stats.prize-card.execute.request.js); 3) структура страницы (state ↔
 * adapter emptyState — паритет 68 ключей, dataFeed 2 фида, шорткат удаления,
 * крошки, сетка col-8/col-4, 3+2 панели, видимости, переходы, скачивание
 * бланка); 4) исполнение адаптеров как в DataAdapterEngine (UUID/мусор,
 * конверты, словари §5.4 + severity, источники шансов, готовность комплекта
 * §5.5, размеры, свободный экземпляр, пустой ответ → полный дефолт).
 *
 * Запуск: node tests/act.js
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

function main() {
  const pagePath = path.join(ROOT, "config/pages/promo-instance/act.json")

  // 1) JSON-валидность
  const page = JSON.parse(fs.readFileSync(pagePath, "utf-8"));
  const routes = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/api-routes.json"), "utf-8"));
  const adapters = JSON.parse(fs.readFileSync(path.join(ROOT, "config/system/adapters.json"), "utf-8"));
  const crmConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "config/crm-config.json"), "utf-8"));
  check("json: все затронутые конфиги валидны", true);

  // 2) Реестры
  const cardRoutes = routes.filter((r) => r.path.startsWith("ops/acts-card/"));
  check(
    "routes: 1 литеральный маршрут карточки POST query:true → stats/query/act/execute",
    cardRoutes.length === 1 &&
      cardRoutes[0].path === "ops/acts-card/execute" &&
      cardRoutes[0].method === "POST" &&
      cardRoutes[0].query === true &&
      cardRoutes[0].url === "/api/v1/crm/stats/query/act/execute",
  );
  check(
    "routes: адаптеры карточки — stats.act.execute.request/response",
    cardRoutes[0].adapter.request === "stats.act.execute.request" &&
      cardRoutes[0].adapter.response === "stats.act.execute.response",
  );
  check(
    "routes: classic GET/DELETE карточки акта не задеты (GET — скачивание бланка, DELETE — «Удалить»)",
    resolveRoute(routes, "/ops/acts/abc", "GET").path === "ops/acts/[act_id]" &&
      resolveRoute(routes, "/ops/acts/abc", "GET").adapter.response === "act.get.response" &&
      resolveRoute(routes, "/ops/acts/abc", "DELETE").path === "ops/acts/[act_id]" &&
      resolveRoute(routes, "/ops/acts/abc", "DELETE").method === "DELETE",
  );
  check(
    "routes: GET списка и POST execute списка не задеты",
    resolveRoute(routes, "/ops/acts", "GET").path === "ops/acts" &&
      resolveRoute(routes, "/ops/acts/execute", "POST").path === "ops/acts/execute",
  );
  check(
    "routes: /ops/acts-card/execute резолвится в свой маршрут",
    resolveRoute(routes, "/ops/acts-card/execute", "POST").path === "ops/acts-card/execute",
  );
  const reqKey = adapters["stats.act.execute.request"];
  const respKey = adapters["stats.act.execute.response"];
  check(
    "adapters: ключи stats.act.execute.* существуют и файлы на диске",
    !!reqKey && !!respKey && fs.existsSync(path.join(ROOT, reqKey.script.replace("./", ""))) && fs.existsSync(path.join(ROOT, respKey.script.replace("./", ""))),
  );
  check(
    "adapters: request алиасится на stats.prize-card.execute.request.js (контракты идентичны, §0)",
    !!reqKey && reqKey.script === adapters["stats.prize-card.execute.request"].script,
  );
  check(
    "adapters: act.get.response остался (classic GET/скачивание бланка)",
    !!adapters["act.get.response"] && fs.existsSync(path.join(ROOT, adapters["act.get.response"].script.replace("./", ""))),
  );
  check(
    "crm-config: страница act.json по-прежнему зарегистрирована",
    JSON.stringify(crmConfig).includes("pages/promo-instance/act.json"),
  );

  // 3) Структура страницы
  check(
    "page: route/id/meta",
    page.route === "/ops/acts/[act_id]" && page.id === "act" && page.meta.title === "Акт — CRM Platform",
  );
  const actState = page.state.act;
  check(
    "page: state.act — дефолты (пусто/«—»/secondary, свободный экземпляр)",
    actState.instance_id === "" &&
      actState.act_status_label === "—" &&
      actState.act_state === "" &&
      actState.act_state_label === "—" &&
      actState.act_state_severity === "secondary" &&
      actState.act_scan_original_name === "—" &&
      actState.act_scan_size_text === "—" &&
      actState.act_scan_uploaded_at === null &&
      actState.user_id === "" &&
      actState.user_go_disabled === true &&
      actState.full_name === "—" &&
      actState.agreement_label === "—" &&
      actState.docs_missing.length === 0 &&
      actState.docs_missing_text === "" &&
      actState.docs_ready === false &&
      actState.docs_ready_label === "Комплект не готов" &&
      actState.docs_ready_severity === "danger" &&
      actState.status_label === "—" &&
      actState.status_severity === "secondary" &&
      actState.raffle_id === "" &&
      actState.raffle_name === "—" &&
      actState.raffle_source_types_label === "—" &&
      actState.raffle_drawn_at === null,
  );
  check("page: state.actFile + saveResult", page.state.actFile.file_url === "" && page.state.saveResult === null);

  // Паритет ключей state.act ↔ адаптер emptyState (setStateField заменяет
  // объект ЦЕЛИКОМ — лишние/недостающие ключи недопустимы)
  const respSrc = fs.readFileSync(path.join(ROOT, "config/adapters/stats.act.execute.response.js"), "utf-8");
  const m = respSrc.match(/function emptyState\(\) \{\s*return \{([\s\S]*?)\};\s*\}/);
  const adapterKeys = [...m[1].matchAll(/^\s{4}([a-zA-Z_][a-zA-Z0-9_]*):/gm)].map((x) => x[1]);
  const pageKeys = Object.keys(actState);
  const onlyPage = pageKeys.filter((k) => !adapterKeys.includes(k));
  const onlyAdapter = adapterKeys.filter((k) => !pageKeys.includes(k));
  check(
    "page: state.act ↔ adapter emptyState — паритет ключей (68)",
    pageKeys.length === 68 && adapterKeys.length === 68 && onlyPage.length === 0 && onlyAdapter.length === 0,
  );

  const feeds = page.dataFeed || [];
  check(
    "page: dataFeed — POST execute → state.act + classic GET → state.actFile",
    feeds.length === 2 &&
      feeds[0].method === "POST" &&
      feeds[0].url === "/api/ops/acts-card/execute" &&
      feeds[0].target === "state.act" &&
      feeds[0].data.instance_id === "{$location.routeParams.act_id}" &&
      feeds[1].method === "GET" &&
      feeds[1].url === "/api/ops/acts/{$location.routeParams.act_id}" &&
      feeds[1].target === "state.actFile",
  );
  const sc = page.shortcuts.deleteAct;
  const send = sc.params.commands[1].params.onConfirm[0].params;
  check(
    "page: шорткат deleteAct без изменений (classic DELETE + навигация)",
    sc.type === "sequence" &&
      sc.params.commands[0].type === "setProperty" &&
      sc.params.commands[1].type === "confirm" &&
      send.url === "/api/ops/acts/{$location.routeParams.act_id}" &&
      send.method === "DELETE" &&
      send.target === "state.saveResult" &&
      JSON.stringify(send.onSuccess).includes("/ops/acts"),
  );
  const bcrumb = page.sections.find((s) => s.id === "breadcrumbSection");
  check(
    "page: крошки — Акты → @state.act.instance_id",
    JSON.stringify(bcrumb).includes('{"label":"Акты","route":"/ops/acts"}') &&
      JSON.stringify(bcrumb).includes('"label":"@state.act.instance_id"'),
  );

  const mainLayout = page.sections.find((s) => s.id === "mainLayout");
  check(
    "page: сетка col-8 (слева) / col-4 (справа)",
    JSON.stringify(mainLayout).includes('"cols":["col-12 lg:col-8","col-12 lg:col-4"]'),
  );
  const leftLayout = mainLayout.blocks[0].components[0];
  const leftPanels = leftLayout.props.components.filter((c) => c.componentType === "Panel");
  check(
    "page: слева 3 панели — Акт / Документы участника / Приз",
    leftLayout.componentType === "LayoutGroup" &&
      leftPanels.length === 3 &&
      leftPanels.map((p) => p.id).join() === "actPanel,docsPanel,prizePanel" &&
      leftPanels[0].props.header === "Информация об акте" &&
      leftPanels[1].props.header === "Информация о документах участника" &&
      leftPanels[2].props.header === "Информация о призе",
  );
  const actPanelJson = JSON.stringify(leftPanels[0]);
  check(
    "page: «Информация об акте» — Обновить в хедере + Tag состояния + метаданные скана",
    actPanelJson.includes("actRefreshButton") &&
      actPanelJson.includes('"refresh"') &&
      actPanelJson.includes("@state.act.act_state_label") &&
      actPanelJson.includes("@state.act.act_state_severity") &&
      actPanelJson.includes("@state.act.act_status_label") &&
      actPanelJson.includes("@state.act.act_scan_original_name") &&
      actPanelJson.includes("@state.act.act_scan_mime") &&
      actPanelJson.includes("@state.act.act_scan_size_text") &&
      actPanelJson.includes("@state.act.act_scan_uploaded_at"),
  );
  check(
    "page: «Бланк документа» — downloadFile из state.actFile.file_url + warn-тост при пустом URL",
    actPanelJson.includes('"url":"{$state.actFile.file_url}"') &&
      actPanelJson.includes('"severity":"warn"') &&
      actPanelJson.includes("Бланк отсутствует") &&
      actPanelJson.includes("downloadFile"),
  );
  const docsPanel = leftPanels[1];
  const docsPanelJson = JSON.stringify(docsPanel);
  check(
    "page: «Документы участника» скрыт без user_id; готовность — Tag + «Отсутствует»",
    docsPanel.visible === "@state.act.user_id" &&
      docsPanelJson.includes("@state.act.docs_ready_label") &&
      docsPanelJson.includes("@state.act.docs_ready_severity") &&
      docsPanelJson.includes("@state.act.docs_missing_text"),
  );
  check(
    "page: «Документы участника» — анкета (даты dataType date) + 4 скана, без stored_name",
    docsPanelJson.includes("@state.act.passport_series_number") &&
      docsPanelJson.includes("@state.act.passport_issued_by") &&
      docsPanelJson.includes("@state.act.passport_address") &&
      docsPanelJson.includes("@state.act.inn") &&
      docsPanelJson.includes("@state.act.snils") &&
      docsPanelJson.includes("@state.act.agreement_label") &&
      docsPanelJson.includes("@state.act.extended_updated_at") &&
      docsPanelJson.includes('"value":"@state.act.passport_issue_date","dataType":"date"') &&
      docsPanelJson.includes("Скан паспорта (основной)") &&
      docsPanelJson.includes("Скан паспорта (регистрация)") &&
      docsPanelJson.includes("Скан ИНН") &&
      docsPanelJson.includes("Скан СНИЛС") &&
      docsPanelJson.includes("@state.act.passport_main_uploaded_at") &&
      docsPanelJson.includes("@state.act.inn_scan_size_text") &&
      !docsPanelJson.includes("stored_name"),
  );

  const prizePanelJson = JSON.stringify(leftPanels[2]);
  check(
    "page: «Информация о призе» — краткая справка §6.18 + переход к призу",
    prizePanelJson.includes("@state.act.prize_code") &&
      prizePanelJson.includes("@state.act.prize_title") &&
      prizePanelJson.includes("@state.act.type_code") &&
      prizePanelJson.includes("@state.act.price_rub") &&
      prizePanelJson.includes("@state.act.points_cost") &&
      prizePanelJson.includes("@state.act.act_required_label") &&
      prizePanelJson.includes("@state.act.status_label") &&
      prizePanelJson.includes("@state.act.status_severity") &&
      prizePanelJson.includes("@state.act.pool_status_label") &&
      prizePanelJson.includes("@state.act.issued_at") &&
      prizePanelJson.includes("@state.act.external_id") &&
      prizePanelJson.includes("@state.act.created_at") &&
      prizePanelJson.includes("/ops/prizes/{$state.act.instance_id}"),
  );
  const rightLayout = mainLayout.blocks[1].components[0];
  const rightPanels = rightLayout.props.components.filter((c) => c.componentType === "Panel");
  check(
    "page: справа 2 панели — Участник / Розыгрыш",
    rightLayout.componentType === "LayoutGroup" &&
      rightPanels.length === 2 &&
      rightPanels.map((p) => p.id).join() === "participantPanel,rafflePanel" &&
      rightPanels[0].props.header === "Участник" &&
      rightPanels[1].props.header === "Розыгрыш",
  );
  const participantJson = JSON.stringify(rightPanels[0]);
  check(
    "page: «Участник» — поля + «Перейти» disabled у свободного экземпляра",
    participantJson.includes("@state.act.user_id") &&
      participantJson.includes("@state.act.participant_code") &&
      participantJson.includes("@state.act.full_name") &&
      participantJson.includes("@state.act.email") &&
      participantJson.includes("@state.act.phone") &&
      participantJson.includes("@state.act.owner_status_label") &&
      participantJson.includes("@state.act.owner_participant_status_label") &&
      participantJson.includes("@state.act.owner_registered_at") &&
      participantJson.includes('"disabled":"@state.act.user_go_disabled"') &&
      participantJson.includes("/ops/users/{$state.act.user_id}"),
  );
  const rafflePanel = rightPanels[1];
  const raffleJson = JSON.stringify(rafflePanel);
  check(
    "page: «Розыгрыш» скрыт без raffle_id + кратко + переход",
    rafflePanel.visible === "@state.act.raffle_id" &&
      raffleJson.includes("@state.act.raffle_name") &&
      raffleJson.includes("@state.act.raffle_type") &&
      raffleJson.includes("@state.act.raffle_status_label") &&
      raffleJson.includes("@state.act.raffle_source_types_label") &&
      raffleJson.includes("@state.act.raffle_drawn_at") &&
      raffleJson.includes("/ops/raffles/{$state.act.raffle_id}"),
  );
  const buttonsJson = JSON.stringify(page.sections.find((s) => s.id === "buttonsSection"));
  check(
    "page: «Удалить» без изменений (кнопка → шорткат deleteAct)",
    buttonsJson.includes("btnDelete") && buttonsJson.includes('"deleteAct"'),
  );

  // 4) Исполнение адаптеров

  // request (алиас = файл stats.prize-card.execute.request.js, §0)
  const reqScript = path.join(ROOT, adapters["stats.act.execute.request"].script.replace("./", ""));
  const UUID = "123e4567-e89b-12d3-a456-426614174000";
  const reqOk = runAdapter(reqScript, { instance_id: UUID });
  check(
    "adapter.request: UUID → page=1/limit=1 + INSTANCE_ID В КАВЫЧКАХ (lowercase)",
    reqOk.page === 1 &&
      reqOk.limit === 1 &&
      reqOk.replacements.INSTANCE_ID === "'" + UUID + "'" &&
      runAdapter(reqScript, { instance_id: UUID.toUpperCase() }).replacements.INSTANCE_ID === "'" + UUID + "'",
  );
  check(
    "adapter.request: мусор/пусто → пустой ключ (сервер 422, панели пустые)",
    runAdapter(reqScript, { instance_id: "not-a-uuid" }).replacements.INSTANCE_ID === "" &&
      runAdapter(reqScript, {}).replacements.INSTANCE_ID === "" &&
      runAdapter(reqScript, { instance_id: null }).replacements.INSTANCE_ID === "",
  );

  // response — полный акт
  const resp = path.join(ROOT, "config/adapters/stats.act.execute.response.js")
  const row = {
    values: {
      instance_id: "9f1c9b1e-1111-4222-8333-444455556666",
      user_id: "u-1",
      participant_code: "AV-001",
      full_name: "Иванов Иван",
      email: "i@x.ru",
      phone: "+7 900 000-00-00",
      owner_status: "blocked",
      owner_participant_status: "ANKET_REQUIRED",
      owner_registered_at: "2026-01-05T00:00:00+03:00",
      act_status: "ACT_UPLOADED",
      act_state: "APPROVED",
      act_scan_original_name: "act.pdf",
      act_scan_mime: "application/pdf",
      act_scan_size: 2048,
      act_scan_uploaded_at: "2026-03-01T09:00:00+03:00",
      agreement: true,
      inn: "7701",
      snils: "112-233",
      passport_series_number: "4509",
      passport_issue_date: "2020-05-01",
      passport_issued_by: "ОУФМС",
      passport_address: "Москва",
      extended_updated_at: "2026-02-10T00:00:00+03:00",
      passport_main_stored_name: "pm.bin",
      passport_main_original_name: "passport.jpg",
      passport_main_mime: "image/jpeg",
      passport_main_size: 1048576,
      passport_main_uploaded_at: "2026-02-11T00:00:00+03:00",
      passport_reg_stored_name: "pr.bin",
      passport_reg_original_name: "reg.jpg",
      passport_reg_mime: "image/jpeg",
      passport_reg_size: 5242880,
      passport_reg_uploaded_at: "2026-02-12T00:00:00+03:00",
      inn_scan_stored_name: "inn.bin",
      inn_scan_original_name: "inn.jpg",
      inn_scan_mime: "image/jpeg",
      inn_scan_size: 500,
      inn_scan_uploaded_at: "2026-02-13T00:00:00+03:00",
      snils_scan_stored_name: "snils.bin",
      snils_scan_original_name: "snils.jpg",
      snils_scan_mime: "image/jpeg",
      snils_scan_size: 600,
      snils_scan_uploaded_at: "2026-02-14T00:00:00+03:00",
      prize_id: "p-1",
      prize_code: "IPHONE",
      prize_title: "iPhone",
      type_code: "electronics",
      price_rub: 79990.5,
      points_cost: 1000,
      act_required: true,
      status: "DATA_NEEDED",
      pool_status: "removing",
      issued_at: "2026-03-02T00:00:00+03:00",
      external_id: "ext-1",
      created_at: "2026-03-01T00:00:00+03:00",
      raffle_id: "r-1",
      raffle_name: "Розыгрыш 1",
      raffle_type: "game_win",
      raffle_status: "IN_PROGRESS",
      raffle_source_types: "receipt, game_win, manual",
      raffle_drawn_at: "2026-03-05T00:00:00+03:00",
    },
  };
  const card = runAdapter(resp, { rows: [row] });
  check(
    "adapter.response: строка → карточка (ID, словари акта §5.4, размер)",
    card.instance_id === "9f1c9b1e-1111-4222-8333-444455556666" &&
      card.act_state_label === "Подтверждён" &&
      card.act_state_severity === "success" &&
      card.act_status_label === "Акт загружен" &&
      card.act_scan_original_name === "act.pdf" &&
      card.act_scan_mime === "application/pdf" &&
      card.act_scan_size_text === "2.0 КБ" &&
      card.act_scan_uploaded_at === "2026-03-01T09:00:00+03:00",
  );
  check(
    "adapter.response: участник — словари users, «Перейти» разблокирован",
    card.user_id === "u-1" &&
      card.user_go_disabled === false &&
      card.participant_code === "AV-001" &&
      card.full_name === "Иванов Иван" &&
      card.owner_status_label === "Заблокирован" &&
      card.owner_participant_status_label === "Анкета не заполнена" &&
      card.owner_registered_at === "2026-01-05T00:00:00+03:00",
  );

  check(
    "adapter.response: анкета — Да/Нет, DATE сырой, null → «—»",
    card.agreement_label === "Да" &&
      card.passport_issue_date === "2020-05-01" &&
      card.inn === "7701" &&
      card.snils === "112-233" &&
      card.passport_series_number === "4509" &&
      card.passport_issued_by === "ОУФМС" &&
      card.passport_address === "Москва" &&
      card.extended_updated_at === "2026-02-10T00:00:00+03:00",
  );
  check(
    "adapter.response: сканы — метаданные и размеры, *_stored_name НЕ наружу",
    card.passport_main_original_name === "passport.jpg" &&
      card.passport_main_mime === "image/jpeg" &&
      card.passport_main_size_text === "1.0 МБ" &&
      card.passport_reg_size_text === "5.0 МБ" &&
      card.inn_scan_size_text === "500 Б" &&
      card.snils_scan_size_text === "600 Б" &&
      card.snils_scan_uploaded_at === "2026-02-14T00:00:00+03:00" &&
      !JSON.stringify(card).includes("stored_name"),
  );
  check(
    "adapter.response: готовность комплекта §5.5 — всё заполнено",
    card.docs_ready === true &&
      card.docs_ready_label === "Комплект готов" &&
      card.docs_ready_severity === "success" &&
      card.docs_missing.length === 0 &&
      card.docs_missing_text === "",
  );
  const partial = runAdapter(resp, { rows: [{ values: { user_id: "u-2", passport_series_number: "4509", inn: "", snils: null, agreement: false, passport_main_stored_name: "pm.bin" } }] });
  check(
    "adapter.response: частичная анкета → docs_missing список/текст §5.5",
    partial.docs_ready === false &&
      partial.docs_ready_severity === "danger" &&
      partial.docs_ready_label === "Комплект не готов" &&
      partial.docs_missing.length === 9 &&
      partial.docs_missing_text.startsWith("Паспорт: дата выдачи") &&
      partial.docs_missing.includes("ИНН") &&
      partial.docs_missing.includes("СНИЛС") &&
      partial.docs_missing.includes("Согласие") &&
      !partial.docs_missing.includes("Скан паспорта (основной)") &&
      !partial.docs_missing.includes("Паспорт: серия и номер"),
  );
  check(
    "adapter.response: приз кратко §6.18 — словари «Призы» + Да/Нет + 0 не «—»",
    card.prize_title === "iPhone" &&
      card.prize_code === "IPHONE" &&
      card.type_code === "electronics" &&
      card.price_rub === 79990.5 &&
      card.points_cost === 1000 &&
      card.act_required_label === "Да" &&
      card.status_label === "Нужны данные" &&
      card.status_severity === "warning" &&
      card.pool_status_label === "К изъятию" &&
      card.issued_at === "2026-03-02T00:00:00+03:00" &&
      card.external_id === "ext-1" &&
      card.created_at === "2026-03-01T00:00:00+03:00" &&
      runAdapter(resp, { rows: [{ values: { points_cost: 0 } }] }).points_cost === 0,
  );
  check(
    "adapter.response: розыгрыш кратко — статус §5.4 + источники шансов",
    card.raffle_id === "r-1" &&
      card.raffle_name === "Розыгрыш 1" &&
      card.raffle_type === "game_win" &&
      card.raffle_status_label === "В процессе" &&
      card.raffle_source_types_label === "Чек, Выигрыш в игре, Ручной" &&
      card.raffle_drawn_at === "2026-03-05T00:00:00+03:00",
  );
  const prio = runAdapter(resp, { rows: [{ values: { act_state: "APPROVED", act_state_label: "Свое (API)", raffle_status: "DRAFT", raffle_status_label: "Мой статус" } }] });
  check(
    "adapter.response: серверный *_label приоритетен словарю",
    prio.act_state_label === "Свое (API)" && prio.raffle_status_label === "Мой статус",
  );
  const unknown = runAdapter(resp, { rows: [{ values: { act_state: "WEIRD", act_status: "WEIRD2", status: "ZZZ", pool_status: "wtf" } }] });
  check(
    "adapter.response: неизвестные коды сырыми, severity fallback secondary",
    unknown.act_state_label === "WEIRD" &&
      unknown.act_status_label === "WEIRD2" &&
      unknown.status_label === "ZZZ" &&
      unknown.pool_status_label === "wtf" &&
      unknown.act_state_severity === "secondary" &&
      unknown.status_severity === "secondary",
  );

  const free = runAdapter(resp, { rows: [{ values: { instance_id: "x", act_status: "PENDING", act_state: "NOT_REQUIRED", act_required: false, user_id: null, raffle_id: null, raffle_source_types: null } }] });
  check(
    "adapter.response: свободный экземпляр — ПД «—», участник скрыт, розыгрыш скрыт (§6.10/§6.15)",
    free.user_id === "" &&
      free.user_go_disabled === true &&
      free.full_name === "—" &&
      free.agreement_label === "—" &&
      free.inn === "—" &&
      free.docs_ready === false &&
      free.raffle_id === "" &&
      free.raffle_status_label === "—" &&
      free.raffle_source_types_label === "—" &&
      free.act_state_label === "Акт не требуется" &&
      free.act_state_severity === "secondary" &&
      free.act_status_label === "Ожидает" &&
      free.act_required_label === "Нет",
  );
  const empty = runAdapter(resp, { rows: [] });
  check(
    "adapter.response: пусто → полный дефолт (state заменяется целиком)",
    empty.instance_id === "" &&
      empty.act_state_label === "—" &&
      empty.act_state_severity === "secondary" &&
      empty.user_go_disabled === true &&
      empty.docs_missing.length === 0 &&
      empty.docs_ready === false &&
      empty.raffle_drawn_at === null,
  );
  check(
    "adapter.response: мусор → полный дефолт (тот же набор ключей)",
    JSON.stringify(Object.keys(runAdapter(resp, null))) === JSON.stringify(Object.keys(empty)),
  );
  check(
    "adapter.response: конверты {status:ok,data} и сырой массив",
    runAdapter(resp, { status: "ok", data: { rows: [row] } }).act_state_label === "Подтверждён" &&
      runAdapter(resp, [row.values]).full_name === "Иванов Иван",
  );
  check(
    "adapter.response: размеры Б/КБ/МБ/— (prize-act convention)",
    runAdapter(resp, { rows: [{ values: { act_scan_size: 500 } }] }).act_scan_size_text === "500 Б" &&
      runAdapter(resp, { rows: [{ values: { act_scan_size: 5242880 } }] }).act_scan_size_text === "5.0 МБ" &&
      runAdapter(resp, { rows: [{ values: {} }] }).act_scan_size_text === "—",
  );
  check(
    "adapter.response: NULL источники → «—», неизвестный код остаётся сырым",
    runAdapter(resp, { rows: [{ values: { raffle_source_types: null } }] }).raffle_source_types_label === "—" &&
      runAdapter(resp, { rows: [{ values: { raffle_source_types: "receipt, future_code" } }] }).raffle_source_types_label === "Чек, future_code",
  );

  // classic GET не задет — скачивание бланка через прокси
  const classic = runAdapter(path.join(ROOT, "config/adapters/act.get.response.js"), { status: "ok", data: { act_id: "a1", status: "APPROVED", file_url: "/upload/acts/1/scan.pdf" } });
  check(
    "adapter.classic: act.get.response не задет — file_url проксируется",
    classic.file_url === "/api/ops/files/upload/acts/1/scan.pdf" &&
      classic.file_url_raw === "/upload/acts/1/scan.pdf" &&
      classic.status_label === "Одобрен",
  );
}

main();
console.log("");
console.log(`Итого: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);

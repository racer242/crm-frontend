// tmp/gen-crm-theme.js — генератор собственной темы CRM из базовой lara-light-indigo.
//
// Дизайн-токены взяты из прототипа .prompts/promo-dashboard-source:
//   бренд #3300FF (hover #453FFF), фон страницы #E6F7FF, текст #0E0E1A,
//   вторичный текст #596377, рамки #D3E7F3 / поля #BED6E7,
//   радиусы: контролы 8px, карточки 20px, шрифт Onest.
//
// Запуск: node tmp/gen-crm-theme.js
// Результат: src/app/styles/crm-theme.css (НЕ редактировать вручную).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(
  ROOT,
  "node_modules/primereact/resources/themes/lara-light-indigo/theme.css",
);
const OUT = path.join(ROOT, "src/app/styles/crm-theme.css");

// ─────────────────────────── Карта замен hex ───────────────────────────
// Индиго-шкала → брендовая шкала Mage Digital (#3300FF).
const HEX_MAP = {
  // светлое брендовое семейство (подложки ховеров/выделения — как в прототипе)
  "#f7f7fe": "#f8f6ff",
  "#eef2ff": "#f3f0ff",
  "#dadafc": "#e9e3ff",
  "#e0e7ff": "#e9e3ff",
  "#c7d2fe": "#d0c3fb",
  "#bcbdf9": "#c4b5ff",
  "#b1b3f8": "#b0a0ff",
  "#a5b4fc": "#b3a6ff",
  "#9ea0f6": "#9c86ff",
  "#818cf8": "#7b54ff",
  "#8183f4": "#7e5fff",
  // primary
  "#6366f1": "#3300ff",
  // hover — светлее и ярче, как в прототипе (--crm-button-blue-hover)
  "#4f46e5": "#453fff",
  // глубокие состояния (pressed, highlight-text, tooltip) — по прототипу
  "#4338ca": "#3300ff",
  "#3730a3": "#2400b8",
  "#5457cd": "#4c33e8",
  "#4547a9": "#3b26d6",
  "#363885": "#2e1bb8",
  "#282960": "#241091",
  // нейтрали → голубо-подтоненные (прототип)
  "#f9fafb": "#f8fbfd",
  "#f3f4f6": "#f3f0ff",
  "#f6f9fc": "#f7f4ff",
  "#f8f8fa": "#f7fafd",
  "#f8f9fa": "#f7fafd",
  "#f7f8f9": "#f7fafd",
  "#f2f2f2": "#eef4f9",
  "#e5e7eb": "#d3e7f3",
  "#dfe7ef": "#d3e7f3",
  "#d1d5db": "#bed6e7",
  "#9ca3af": "#92a9c0",
  "#6b7280": "#596377",
  "#4b5563": "#0e0e1a",
  "#374151": "#0e0e1a",
  "#1f2937": "#0e0e1a",
  "#111827": "#0e0e1a",
};

// rgba-версии индиго (фокус-кольца, подложки ховеров текст-кнопок)
const RGBA_MAP = [[/\(99, 102, 241/g, "(51, 0, 255"]];

// Шрифт прототипа (Onest подключается через next/font в layout.tsx;
// при NEXT_PUBLIC_USE_SYSTEM_FONTS=true переменная не определена —
// срабатывает литеральный фолбэк "Onest", затем системные шрифты).
const FONT_STACK =
  'var(--font-onest, "Onest"), system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

// Точечные правки значений в :root после карты замен
// (шкала surface для PrimeFlex-утилит: text-500 → #596377, text-900 → #0e0e1a и т.д.)
const ROOT_OVERRIDES = [
  ["--surface-100: #f3f0ff;", "--surface-100: #e6f7ff;"],
  ["--surface-600: #0e0e1a;", "--surface-600: #4a5468;"],
  ["--surface-700: #0e0e1a;", "--surface-700: #39424f;"],
  ["--surface-800: #0e0e1a;", "--surface-800: #232b36;"],
  ["--gray-600: #0e0e1a;", "--gray-600: #4a5468;"],
  ["--gray-700: #0e0e1a;", "--gray-700: #39424f;"],
  ["--gray-800: #0e0e1a;", "--gray-800: #232b36;"],
  ["--surface-ground: #f8fbfd;", "--surface-ground: #e6f7ff;"],
];

// Строковые замены, которые обязаны сработать (контроль целостности)
const REQUIRED_AFTER = [
  "--primary-color: #3300ff;",
  "--text-color: #0e0e1a;",
  "--text-color-secondary: #596377;",
  "--highlight-bg: #f3f0ff;",
  "--highlight-text-color: #3300ff;",
  "--surface-border: #d3e7f3;",
  "--surface-ground: #e6f7ff;",
  "--font-family: " + FONT_STACK + ";",
  // кнопки/таблицы прототипа
  "padding: 9px 14px;\n    min-height: 40px;\n    font-weight: 600;",
  "padding: 7px 10px;",
  "padding: 12px 8px;",
  "font-size: 12px;\n    line-height: 16px;",
  "border: 1px solid #bed6e7;\n    font-weight: 500;",
  // скругления оверлеев (блок 7a)
  ".p-dialog {\n    border-radius: 20px;\n  }",
  "border-radius: 12px;",
  "border-radius: 8px;\n    overflow: hidden;",
];

// Остатки слейтовых secondary-кнопок, которых быть не должно
// (сами слейтовые переменные палитры --slate-* остаются — они не в правилах кнопок)
const FORBIDDEN_SECONDARY = [
  "rgba(100, 116, 139",
  "#475569",
  "#334155",
  "#e2e8f0",
];

// Остатки старой палитры, которых в результате быть не должно
const FORBIDDEN_AFTER = [
  "#6366f1",
  "#4f46e5",
  "#4338ca",
  "#eef2ff",
  "#c7d2fe",
  "#f7f7fe",
  "#dadafc",
  "#bcbdf9",
  "#9ea0f6",
  "#8183f4",
  "#5457cd",
  "#4547a9",
  "#363885",
  "#282960",
  "#4b5563",
  "#6b7280",
  "#e5e7eb",
  "#d1d5db",
  "#f3f4f6",
  "#f9fafb",
  "Inter var",
];

function replaceOnce(css, find, replace, label) {
  if (!css.includes(find)) {
    throw new Error("Не найден фрагмент для замены: " + label);
  }
  return css.replace(find, replace);
}

// Замена тела правила по селектору (первое вхождение "  .selector {").
// transform(body) получает содержимое между "{" и "}" и возвращает новое.
function replaceRuleBody(css, selector, transform) {
  const marker = "  " + selector + " {";
  const start = css.indexOf(marker);
  if (start < 0) throw new Error("Не найдено правило: " + selector);
  const openEnd = start + marker.length;
  const close = css.indexOf("\n  }", openEnd);
  if (close < 0) throw new Error("Не найден конец правила: " + selector);
  const body = css.slice(openEnd, close + 1);
  return css.slice(0, openEnd) + transform(body) + css.slice(close);
}

function generate() {
  let css = fs.readFileSync(SRC, "utf8");

  // 1. Убрать @font-face Inter (шрифт идёт через next/font; относительные
  //    пути ./fonts/*.woff2 в отдельном файле темы не работают)
  css = css.replace(
    /@font-face \{\n  font-family: "Inter var";[\s\S]*?\n\}\n/g,
    "",
  );

  // 2. Шрифтовая пара
  css = replaceOnce(
    css,
    'font-family: "Inter var", sans-serif;',
    "font-family: " + FONT_STACK + ";",
    "font-family в :root",
  );
  css = replaceOnce(
    css,
    '--font-family: "Inter var", sans-serif;',
    "--font-family: " + FONT_STACK + ";",
    "--font-family в :root",
  );

  // 3. Карта hex-замен
  for (const [from, to] of Object.entries(HEX_MAP)) {
    css = css.split(from).join(to);
  }

  // 4. rgba-варианты
  for (const [re, to] of RGBA_MAP) {
    css = css.replace(re, to);
  }

  // 5. Радиусы контролов 6px → 8px (прототип: --crm-radius 8px)
  css = css.replace(/(border-(?:[a-z-]*-)?radius: )6px\b/g, "$18px");

  // 6. Точечные патчи правил
  //    Карточка прототипа: белая, рамка #D3E7F3, без тени, радиус 20px
  css = replaceRuleBody(css, ".p-card", () =>
    [
      "",
      "    background: #ffffff;",
      "    color: #0e0e1a;",
      "    border: 1px solid #d3e7f3;",
      "    box-shadow: none;",
      "    border-radius: 20px;",
      "  ",
    ].join("\n"),
  );
  //    Статусы-метки — «пилюли» (прототип: .chip, border-radius 999px)
  css = replaceRuleBody(css, ".p-tag", (body) =>
    [
      "",
      "    display: inline-flex;",
      "    align-items: center;",
      "    justify-content: center;",
      "    gap: 0.25rem;",
      "  ",
    ].join("\n") +
      body.replace("border-radius: 8px;", "border-radius: 999px;"),
  );

  // ── 6a. Кнопки — размеры и начертание прототипа ──
  //    Основная (.crm-control/.crm-export): высота 40px, паддинги 9px 14px, вес 600
  css = replaceRuleBody(css, ".p-button", (body) =>
    body.replace(
      "padding: 0.75rem 1.25rem;",
      [
        "padding: 9px 14px;",
        "    min-height: 40px;",
        "    font-weight: 600;",
      ].join("\n"),
    ),
  );
  //    Компактная (.crm-control-compact): 12px, высота 32px, паддинги 7px 10px
  css = replaceRuleBody(css, ".p-button.p-button-sm", (body) =>
    body
      .replace("font-size: 0.875rem;", "font-size: 12px;\n    min-height: 32px;")
      .replace("padding: 0.65625rem 1.09375rem;", "padding: 7px 10px;"),
  );

  // ── 6b. Secondary-кнопки → нейтральный «ghost» прототипа
  //    (.crm-control: белая, рамка #BED6E7, текст ink, вес 500).
  //    В конфигах 83 таких кнопки (severity: secondary); слейтовые
  //    плашки lara в прототипе отсутствуют.
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary, .p-button-group.p-button-secondary > .p-button, .p-splitbutton.p-button-secondary > .p-button, .p-fileupload-choose.p-button-secondary",
    () =>
      [
        "",
        "    color: #0e0e1a;",
        "    background: #ffffff;",
        "    border: 1px solid #bed6e7;",
        "    font-weight: 500;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary:not(:disabled):hover, .p-button-group.p-button-secondary > .p-button:not(:disabled):hover, .p-splitbutton.p-button-secondary > .p-button:not(:disabled):hover, .p-fileupload-choose.p-button-secondary:not(:disabled):hover",
    () =>
      [
        "",
        "    background: #f3f0ff;",
        "    color: #0e0e1a;",
        "    border-color: #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary:not(:disabled):focus, .p-button-group.p-button-secondary > .p-button:not(:disabled):focus, .p-splitbutton.p-button-secondary > .p-button:not(:disabled):focus, .p-fileupload-choose.p-button-secondary:not(:disabled):focus",
    () => "\n    box-shadow: 0 0 0 0.15rem #d0c3fb;\n  ",
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary:not(:disabled):active, .p-button-group.p-button-secondary > .p-button:not(:disabled):active, .p-splitbutton.p-button-secondary > .p-button:not(:disabled):active, .p-fileupload-choose.p-button-secondary:not(:disabled):active",
    () =>
      [
        "",
        "    background: #e9e3ff;",
        "    color: #0e0e1a;",
        "    border-color: #bed6e7;",
        "  ",
      ].join("\n"),
  );

  //    Outlined/text-варианты secondary — та же нейтральная логика
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-outlined, .p-button-group.p-button-secondary > .p-button.p-button-outlined, .p-splitbutton.p-button-secondary > .p-button.p-button-outlined, .p-fileupload-choose.p-button-secondary.p-button-outlined",
    () =>
      [
        "",
        "    background-color: #ffffff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "    font-weight: 500;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-outlined:not(:disabled):hover, .p-button-group.p-button-secondary > .p-button.p-button-outlined:not(:disabled):hover, .p-splitbutton.p-button-secondary > .p-button.p-button-outlined:not(:disabled):hover, .p-fileupload-choose.p-button-secondary.p-button-outlined:not(:disabled):hover",
    () =>
      [
        "",
        "    background: #f3f0ff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-outlined:not(:disabled):active, .p-button-group.p-button-secondary > .p-button.p-button-outlined:not(:disabled):active, .p-splitbutton.p-button-secondary > .p-button.p-button-outlined:not(:disabled):active, .p-fileupload-choose.p-button-secondary.p-button-outlined:not(:disabled):active",
    () =>
      [
        "",
        "    background: #e9e3ff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-text, .p-button-group.p-button-secondary > .p-button.p-button-text, .p-splitbutton.p-button-secondary > .p-button.p-button-text, .p-fileupload-choose.p-button-secondary.p-button-text",
    () =>
      [
        "",
        "    background-color: transparent;",
        "    color: #0e0e1a;",
        "    border-color: transparent;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-text:not(:disabled):hover, .p-button-group.p-button-secondary > .p-button.p-button-text:not(:disabled):hover, .p-splitbutton.p-button-secondary > .p-button.p-button-text:not(:disabled):hover, .p-fileupload-choose.p-button-secondary.p-button-text:not(:disabled):hover",
    () =>
      [
        "",
        "    background: #f3f0ff;",
        "    border-color: transparent;",
        "    color: #0e0e1a;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-secondary.p-button-text:not(:disabled):active, .p-button-group.p-button-secondary > .p-button.p-button-text:not(:disabled):active, .p-splitbutton.p-button-secondary > .p-button.p-button-text:not(:disabled):active, .p-fileupload-choose.p-button-secondary.p-button-text:not(:disabled):active",
    () =>
      [
        "",
        "    background: #e9e3ff;",
        "    border-color: transparent;",
        "    color: #0e0e1a;",
        "  ",
      ].join("\n"),
  );
  //    …и вложенные кнопки SplitButton-secondary
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-outlined > .p-button",
    () =>
      [
        "",
        "    background-color: #ffffff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-outlined > .p-button:not(:disabled):hover",
    () => "\n    background: #f3f0ff;\n    color: #0e0e1a;\n  ",
  );
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-outlined > .p-button:not(:disabled):active",
    () => "\n    background: #e9e3ff;\n    color: #0e0e1a;\n  ",
  );
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-text > .p-button",
    () =>
      "\n    background-color: transparent;\n    color: #0e0e1a;\n    border-color: transparent;\n  ",
  );
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-text > .p-button:not(:disabled):hover",
    () => "\n    background: #f3f0ff;\n    border-color: transparent;\n    color: #0e0e1a;\n  ",
  );
  css = replaceRuleBody(
    css,
    ".p-splitbutton.p-button-secondary.p-button-text > .p-button:not(:disabled):active",
    () => "\n    background: #e9e3ff;\n    border-color: transparent;\n    color: #0e0e1a;\n  ",
  );

  // ── 6c. Таблицы прототипа (.tbl): th 500 12/16 на белом, td 12px 8px ──
  css = replaceRuleBody(
    css,
    ".p-datatable .p-datatable-thead > tr > th",
    (body) =>
      body
        .replace("padding: 1rem 1rem;", "padding: 8px;")
        .replace("font-weight: 700;", "font-weight: 500;")
        .replace(
          "color: #0e0e1a;",
          "color: #0e0e1a;\n    font-size: 12px;\n    line-height: 16px;",
        )
        .replace("background: #f8fbfd;", "background: #ffffff;"),
  );
  css = replaceRuleBody(
    css,
    ".p-datatable .p-datatable-tbody > tr > td",
    (body) => body.replace("padding: 1rem 1rem;", "padding: 12px 8px;"),
  );

  // ── 6d. Поля ввода — 40px прототипа (.crm-field: 9px 12px, высота 40px) ──
  css = replaceRuleBody(css, ".p-inputtext", (body) =>
    body.replace(
      "padding: 0.75rem 0.75rem;",
      "padding: 9px 12px;\n    min-height: 40px;",
    ),
  );

  // ── 6e. Outlined-кнопки → тот же нейтральный ghost прототипа.
  //    В прототипе два стиля кнопок: брендовая сплошная (.crm-export)
  //    и белая с рамкой #BED6E7 (.crm-control). Брендовых контурных нет.
  //    Семантические outlined-варианты (success/error/…) переопределяют
  //    цвет своими правилами ниже и остаются цветными.
  css = replaceRuleBody(css, ".p-button.p-button-outlined", () =>
    [
      "",
      "    background-color: #ffffff;",
      "    color: #0e0e1a;",
      "    border: 1px solid #bed6e7;",
      "    font-weight: 500;",
      "  ",
    ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-outlined:not(:disabled):hover",
    () =>
      [
        "",
        "    background: #f3f0ff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(
    css,
    ".p-button.p-button-outlined:not(:disabled):active",
    () =>
      [
        "",
        "    background: #e9e3ff;",
        "    color: #0e0e1a;",
        "    border: 1px solid #bed6e7;",
        "  ",
      ].join("\n"),
  );
  css = replaceRuleBody(css, ".p-button.p-button-outlined.p-button-plain", () =>
    "\n    color: #0e0e1a;\n    border-color: #bed6e7;\n  ",
  );

  // 7. Переопределения значений в :root (шкала surface для PrimeFlex)
  for (const [find, replace] of ROOT_OVERRIDES) {
    css = replaceOnce(css, find, replace, find);
  }

  // ── 7a. Дополнения: скругления панелей и оверлеев.
  //    Прототип оперирует радиусами 8px (контролы), 12px (меню,
  //    уведомления), 20px (карточки, диалоги). У lara ряд оверлеев
  //    радиуса не имеет вовсе.
  css +=
    "\n  /* Скругления оверлеев и панелей (прототип: пилюли, карточки 20px) */\n" +
    [
      "  .p-menu,\n  .p-tieredmenu,\n  .p-confirmpopup,\n  .p-toast .p-toast-message {\n    border-radius: 12px;\n  }",
      "  .p-dialog {\n    border-radius: 20px;\n  }",
      "  .p-panel {\n    border-radius: 20px;\n  }",
      "  .p-dropdown-panel,\n  .p-select-overlay,\n  .p-multiselect-overlay,\n  .p-autocomplete-overlay {\n    border-radius: 8px;\n    overflow: hidden;\n  }",
    ].join("\n\n") +
    "\n";

  // 8. Контроль целостности
  const missing = REQUIRED_AFTER.filter((s) => !css.includes(s));
  if (missing.length) {
    throw new Error("Отсутствуют обязательные фрагменты: " + missing.join(", "));
  }
  const leftovers = FORBIDDEN_AFTER.filter((s) => css.includes(s));
  if (leftovers.length) {
    throw new Error("Остатки старой палитры: " + leftovers.join(", "));
  }
  const secondaryLeftovers = FORBIDDEN_SECONDARY.filter((s) =>
    css.includes(s),
  );
  if (secondaryLeftovers.length) {
    throw new Error(
      "Остатки слейтовых secondary-кнопок: " + secondaryLeftovers.join(", "),
    );
  }

  // 9. Шапка-предупреждение и запись (LF)
  const header =
    "/* Mage Promo CRM — собственная тема, сгенерирована из lara-light-indigo\n" +
    " * скриптом tmp/gen-crm-theme.js по дизайн-токенам прототипа\n" +
    " * .prompts/promo-dashboard-source (бренд #3300FF, фон #E6F7FF, Onest).\n" +
    " * НЕ редактировать вручную — перегенерация: node tmp/gen-crm-theme.js */\n\n";
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, header + css.replace(/\r\n/g, "\n"), "utf8");
  console.log(
    "OK: " +
      path.relative(ROOT, OUT) +
      " (" +
      Math.round((header.length + css.length) / 1024) +
      " KB)",
  );
}

generate();


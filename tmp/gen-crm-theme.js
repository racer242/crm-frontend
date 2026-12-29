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

  // 7. Переопределения значений в :root (шкала surface для PrimeFlex)
  for (const [find, replace] of ROOT_OVERRIDES) {
    css = replaceOnce(css, find, replace, find);
  }

  // 8. Контроль целостности
  const missing = REQUIRED_AFTER.filter((s) => !css.includes(s));
  if (missing.length) {
    throw new Error("Отсутствуют обязательные фрагменты: " + missing.join(", "));
  }
  const leftovers = FORBIDDEN_AFTER.filter((s) => css.includes(s));
  if (leftovers.length) {
    throw new Error("Остатки старой палитры: " + leftovers.join(", "));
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


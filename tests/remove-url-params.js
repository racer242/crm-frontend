// tests/remove-url-params.js — стенд нового универсального format-правила
// RemoveUrlParams (src/core/FormatEngine.ts): удаление перечисленных
// query-параметров из URL-строки (снимок состояния «Модерации чеков» в
// localStorage сохраняется без пагинации и поиска). TS-файлы движка
// транспилируются на месте через typescript.transpileModule
// (tsx/ts-node в devDependencies нет); PathResolver нужен FormatEngine
// только для объектных правил — у RemoveUrlParams зависимости от него нет,
// но require("./PathResolver") в транспилированном файле резолвится, поэтому
// оба файла кладутся рядом во временную папку (mkdtemp) и удаляются после.
const fs = require("fs");
const path = require("path");
const os = require("os");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");

function transpile(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  return ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fmt-engine-"));
fs.writeFileSync(
  path.join(tmp, "FormatEngine.js"),
  transpile("src/core/FormatEngine.ts"),
);
fs.writeFileSync(
  path.join(tmp, "PathResolver.js"),
  transpile("src/core/PathResolver.ts"),
);
const { FormatEngine } = require(path.join(tmp, "FormatEngine.js"));
const engine = new FormatEngine();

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

const rule = {
  prop: "",
  type: "RemoveUrlParams",
  params: { props: ["first", "rows", "search"] },
};
const strip = (url) => engine.formatValue(url, rule);

// а) реальный кейс: пагинация и поиск вырезаны, фильтры и сортировка остались
check(
  "правило: first/rows/search вырезаны, filters/sort остались",
  strip(
    "/mgmt/receipts?filters=" +
      encodeURIComponent("[]") +
      "&first=20&rows=10&sortField=updated_at&sortOrder=-1&search=abc",
  ),
  "/mgmt/receipts?filters=" +
    encodeURIComponent("[]") +
    "&sortField=updated_at&sortOrder=-1",
);

// б) закодированный & (%26) внутри значения не ломает разбиение по "&"
check(
  "правило: закодированный %26 внутри значения безопасен",
  strip(
    "/mgmt/receipts?filters=" +
      encodeURIComponent([{ id: "x" }]) +
      "&search=a%26b",
  ),
  "/mgmt/receipts?filters=" + encodeURIComponent([{ id: "x" }]),
);

// в) query опустела → "?" убирается
check("правило: query опустела → без ?", strip("/mgmt/receipts?first=2"), "/mgmt/receipts");

// г) параметр без значения тоже удаляется
check("правило: параметр без значения удаляется", strip("/x?a=1&first&b=2"), "/x?a=1&b=2");

// д) повторные вхождения удаляются все
check("правило: повторные вхождения удаляются все", strip("/x?first=1&b=2&first=3"), "/x?b=2");

// е) ничего не удалено → строка как есть
check("правило: ничего не удалено → как есть", strip("/x?a=1&b=2"), "/x?a=1&b=2");

// ж) без "?" → как есть
check("правило: без query → как есть", strip("/mgmt/receipts"), "/mgmt/receipts");

// з) якорь не трогается
check("правило: якорь не трогается", strip("/x?a=1&rows=2#sec"), "/x?a=1#sec");

// и) не строка → без изменений
check("правило: число/null → как есть", [strip(123), strip(null)], [123, null]);
check("правило: undefined → как есть", typeof strip(undefined), "undefined");

// к) пустой список props → строка как есть (защита)
check(
  "правило: пустой props → как есть",
  engine.formatValue("/x?first=1", {
    prop: "",
    type: "RemoveUrlParams",
    params: { props: [] },
  }),
  "/x?first=1",
);

// л) values: параметр удаляется, только если декодированное значение совпало
// с дефолтом (снимок «Модерации чеков» не считает дефолтную сортировку и
// пустые фильтры изменением состояния)
const ruleDefaults = {
  prop: "",
  type: "RemoveUrlParams",
  params: {
    props: ["first", "rows", "search", "sortField", "sortOrder", "filters"],
    values: { sortField: "registration_date", sortOrder: "-1", filters: "[]" },
  },
};
const stripDefaults = (url) => engine.formatValue(url, ruleDefaults);

// л.1) дефолтные сортировка/фильтры вырезаны → снимок равен чистому pathname
check(
  "правило: дефолтные sort/filters вырезаны → чистый pathname",
  stripDefaults(
    "/mgmt/receipts?first=0&rows=10&sortField=registration_date&sortOrder=-1&search=%D1%82&filters=" +
      encodeURIComponent("[]"),
  ),
  "/mgmt/receipts",
);

// л.2) изменённая сортировка остаётся
check(
  "правило: изменённая сортировка остаётся",
  stripDefaults(
    "/mgmt/receipts?sortField=receipt_id&sortOrder=1&filters=" +
      encodeURIComponent("[]"),
  ),
  "/mgmt/receipts?sortField=receipt_id&sortOrder=1",
);

// л.3) непустые фильтры остаются
check(
  "правило: непустые фильтры остаются",
  stripDefaults("/mgmt/receipts?filters=" + encodeURIComponent([{ id: "x" }])),
  "/mgmt/receipts?filters=" + encodeURIComponent([{ id: "x" }]),
);

// л.4) безусловные ключи (first) удаляются всегда, даже если есть в values;
// дефолтные sort/filters вырезаются вместе с ними → чистый pathname
check(
  "правило: first/rows/search безусловно + дефолтные sort/filters → pathname",
  stripDefaults(
    "/mgmt/receipts?first=20&rows=10&search=x&sortField=registration_date&sortOrder=-1",
  ),
  "/mgmt/receipts",
);

// л.5) параметр без значения декодируется в "" и сравнивается с картой
check(
  "правило: параметр без значения не совпал с дефолтом → остался",
  stripDefaults("/mgmt/receipts?filters&sortField=registration_date"),
  "/mgmt/receipts?filters",
);

// л.6) битые %-последовательности — сравнение по сырому значению (не падает)
check(
  "правило: битый % в значении — сырая строка против дефолта",
  stripDefaults("/mgmt/receipts?sortField=%E0%A4%A"),
  "/mgmt/receipts?sortField=%E0%A4%A",
);

fs.rmSync(tmp, { recursive: true, force: true });

console.log("\nPASS: " + pass + ", FAIL: " + fail);
process.exit(fail > 0 ? 1 : 0);

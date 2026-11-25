/**
 * Request adapter for the receipt card stats query «Позиции чека» (POST
 * ops/receipts-card/products/execute →
 * /api/v1/crm/stats/query/receipt-products/execute;
 * SQL: .prompts/receipt.md — «Карточка одного чека», запрос 2).
 *
 * Fragment macros: every {{…}} of the report SQL stands for a whole SQL
 * condition / expression; the server substitutes the replacement values
 * into the SQL text and validates that every macro of the report has a
 * passed value — a macro without a key in replacements gives 422 («Не
 * переданы значения макросов»). Therefore the fragments are built HERE and
 * every key is ALWAYS present; an unused filter is an empty string.
 *
 *  - RECEIPT_ID — the receipt UUID IN QUOTES (§1; UUID_RE validated,
 *    invalid/empty → "" — the server 422 keeps the table empty);
 *  - ACCEPTED_FILTER — §3.5: the options filter «Акционный товар»
 *    (opts ["Не акционный", "Акционный"]) arrives as a boolean array
 *    aligned with opts (the FiltersPanel contract); positions map to the
 *    DB values 0/1 (§3.5 mapping — numeric, substituted WITHOUT quotes);
 *    nothing selected or everything selected → "" (§3.5: restricting to
 *    all is meaningless). A code-array echo (["0","1", 0, 1]) is tolerated;
 *  - SEARCH_FILTER — §3.6: LIKE over BIN_TO_UUID(ri.id), ri.name, ri.gtin,
 *    gp.name, gp.trade_item_category; % _ \ escaped, quotes doubled
 *    (local likePattern, same as stats.receipts.execute.request.js);
 *    empty/whitespace → "";
 *  - ORDER_BY / ORDER_DIR — the §3.4 mapping (alias → SQL expression),
 *    default accepted DESC (§3.4: зачтённые позиции сверху); an alias
 *    outside the map falls back to the default.
 *
 * Pagination: first/rows → page = Math.floor(first / limit) + 1 (§1: no
 * LIMIT/OFFSET in the report SQL). The engine sends sortField/sortOrder
 * (1/-1), not sort/direction — same convention as the receipts page.
 *
 * Output: { page, limit, replacements }. The route is marked query: true —
 * the entire result goes into the query.
 */
const MACRO_KEYS = [
  "RECEIPT_ID",
  "ACCEPTED_FILTER",
  "SEARCH_FILTER",
  "ORDER_BY",
  "ORDER_DIR",
];
const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

// §3.4: sort alias → SQL expression (the whitelist drives ORDER_BY)
const ORDER_MAP = {
  item_id: "ri.id",
  product_name: "ri.name",
  gtin: "ri.gtin",
  quantity: "ri.quantity",
  price_rub: "ri.price",
  sum_rub: "ri.price * ri.quantity",
  accepted: "ri.accepted",
  production_name: "gp.name",
  production_category: "gp.trade_item_category",
  production_is_active: "gp.is_active",
};
const DEFAULT_ORDER_BY = "ri.accepted";
const DEFAULT_ORDER_DIR = "DESC";

// §3.5: opts position → DB value (numbers are substituted without quotes)
const ACCEPTED_DB_VALUES = [0, 1];

// §3.6: searchable columns
const SEARCH_COLUMNS = [
  "BIN_TO_UUID(ri.id)",
  "ri.name",
  "ri.gtin",
  "gp.name",
  "gp.trade_item_category",
];

function transform(params = {}) {
  const { event = {}, ...base } = params || {};

  // 1. Merge: event overrides base only if the value is passed explicitly
  //    (same convention as stats.receipts.execute.request.js)
  const merged = { ...base };
  Object.keys(event).forEach((key) => {
    if (event[key] !== undefined) merged[key] = event[key];
  });

  // 2. Pagination: first/rows → page/limit (§1)
  const limit = Math.max(1, Number(merged.rows) || 10);
  const first = Math.max(0, Number(merged.first) || 0);
  const page = Math.floor(first / limit) + 1;

  // 3. Replacements — every key always present; "" = unused
  const replacements = {};
  MACRO_KEYS.forEach((key) => {
    replacements[key] = "";
  });

  const rawId = String(merged.receipt_id || "").trim();
  replacements.RECEIPT_ID = UUID_RE.test(rawId)
    ? "'" + rawId.toLowerCase() + "'"
    : "";

  // The SSR dataFeed resolves {$state.products.filters} into a raw JSON
  // string (params kept as strings) — parse it here, same hardening as
  // stats.receipts.execute.request.js
  let filters = merged.filters;
  if (
    !Array.isArray(filters) &&
    typeof filters === "string" &&
    filters.charAt(0) === "["
  ) {
    try {
      const parsed = JSON.parse(filters);
      filters = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      filters = [];
    }
  }
  if (!Array.isArray(filters)) filters = [];

  replacements.ACCEPTED_FILTER = acceptedFilter(
    filterValue(filters, "accepted"),
  );
  replacements.SEARCH_FILTER = searchFragment(merged.search);

  // 4. Sorting: whitelisted alias + direction; no/unknown sort → default
  const sortAlias =
    merged.sortField && ORDER_MAP[merged.sortField] ? merged.sortField : "";
  replacements.ORDER_BY = sortAlias ? ORDER_MAP[sortAlias] : DEFAULT_ORDER_BY;
  replacements.ORDER_DIR = sortAlias
    ? Number(merged.sortOrder) === -1
      ? "DESC"
      : "ASC"
    : DEFAULT_ORDER_DIR;

  // 5. Contract payload — page/limit + replacement fragments, nothing else
  return { page, limit, replacements };
}

function filterValue(filters, id) {
  const found = filters.find((f) => f && f.id === id);
  return found ? found.value : null;
}

// §3.5: boolean array aligned with opts ["Не акционный", "Акционный"] →
// "AND ri.accepted IN (0[, 1])"; nothing selected or everything selected →
// "" (§3.5: restricting to all options is meaningless). A code-array echo
// (["0","1", 0, 1]) is tolerated: the values pass through as DB values.
function acceptedFilter(value) {
  if (!Array.isArray(value)) return "";
  const isBoolArray = value.every((v) => typeof v === "boolean");
  const picked = isBoolArray
    ? value
        .map((on, index) => (on ? ACCEPTED_DB_VALUES[index] : null))
        .filter((v) => v !== null)
    : value
        .map((v) => Number(v))
        .filter((v) => v === 0 || v === 1);
  if (picked.length === 0 || picked.length === ACCEPTED_DB_VALUES.length) {
    return "";
  }
  return "AND ri.accepted IN (" + picked.join(", ") + ")";
}

// §3.6: "AND (col LIKE '%…%' OR …)" over the searchable columns;
// empty/whitespace-only input → "" (filter unused)
function searchFragment(value) {
  const pattern = likePattern(String(value || "").trim());
  if (!pattern) return "";
  return (
    "AND (" +
    SEARCH_COLUMNS.map(
      (column) => column + " LIKE '%" + pattern + "%'",
    ).join(" OR ") +
    ")"
  );
}

// The fragment is substituted into the SQL as text — sanitize the user input:
// backslash doubled first, then % and _ escaped for LIKE, single quotes
// doubled (same as stats.receipts.execute.request.js / §3.6 «% _ '»)
function likePattern(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_")
    .replace(/'/g, "''");
}


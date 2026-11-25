/**
 * Request adapter for the receipt card stats query (POST
 * ops/receipts-card/execute → /api/v1/crm/stats/query/receipt/execute;
 * SQL: .prompts/receipt.md — «Карточка одного чека», запрос 1 «Шапка чека»).
 *
 * ONE macro RECEIPT_ID = the receipt UUID IN QUOTES (the report SQL wraps
 * the value in UUID_TO_BIN({{RECEIPT_ID}}) itself — the substituted value is
 * the quoted string, §1; the macro name is exactly RECEIPT_ID — the server
 * rejects any other key set with VALIDATION_ERROR «Не переданы значения
 * макросов»), page = 1, limit = 1 always (§1: a card query, no pagination;
 * the macro is used twice — in the receipt lookup and in the items
 * aggregate).
 *
 * receipt_id comes from the page: the ops card passes the route parameter
 * ({$location.routeParams.receipt_id} — the promoinstance UUID), the
 * moderation card passes the UUID learned from the classic mgmt GET
 * ({$state.receiptData.receipt_id}, §5.2 of the mgmt spec — receipt_id is
 * the only receipt attribute CRM management stores). The value is validated
 * with UUID_RE (§1); invalid/empty → an empty key (the server answers 422,
 * the panels stay empty) — the prize-card convention (missing INSTANCE_ID →
 * empty key); the spec sample throws on an invalid UUID — the adapter
 * degrades instead of throwing, the card stays renderable.
 *
 * Output: { page: 1, limit: 1, replacements }. The route is marked
 * query: true — the entire result goes into the query.
 */
const RECEIPT_ID_KEY = "RECEIPT_ID";
const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function transform(params = {}) {
  // The macro is always present — a missing key gives 422
  const replacements = {};
  replacements[RECEIPT_ID_KEY] = "";
  const raw = String((params && params.receipt_id) || "").trim();
  if (UUID_RE.test(raw)) {
    replacements[RECEIPT_ID_KEY] = "'" + raw.toLowerCase() + "'";
  }
  return { page: 1, limit: 1, replacements };
}

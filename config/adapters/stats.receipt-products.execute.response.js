/**
 * Response adapter for the receipt card stats query «Позиции чека» (POST
 * ops/receipts-card/products/execute →
 * /api/v1/crm/stats/query/receipt-products/execute;
 * SQL: .prompts/receipt.md — «Карточка одного чека», запрос 2).
 *
 * Shape (§5.3): {rows: [{id, values}], pagination{page, limit, total_items},
 * filters} — row.id is the sequential number ((page-1)*limit + i + 1), NOT
 * a persistent key (the card table navigates nowhere; the product edit
 * dialog on the moderation card is keyed by gtin). The envelope forms are
 * handled like in the list/card adapters: {status:"ok", data}, {rows, meta},
 * {items, pagination}, legacy raw array.
 *
 * Columns and the filter definition are NOT returned: they are static per
 * the spec (§3.3 — 10 columns, all sortable; §3.5 — the single options
 * filter «Акционный товар») and live in the page state (state.products) —
 * the response must not reset the values filled in by the user (the
 * stats.receipts.execute.response convention: the server echo of filters is
 * not relied upon). Only value + pagination counters are mapped.
 *
 * Booleans (accepted, production_is_active) arrive as true/false with NULL
 * preserved (§5.1 — the serving layer converts TINYINT); money (price_rub,
 * sum_rub) arrives in rubles (ROUND(x / 100, 2)) — passed as is; NULL price
 * is a data gap, not a calculation error (§6.9).
 *
 * The accepted flag is additionally projected into accepted_icon /
 * accepted_severity — the check/cross icon of the «Зачтена как акционная»
 * column (the moderation card edit-dialog convention: is_promo_icon from the
 * classic products GET). accepted null → empty icon (the flag is unknown).
 */
function mapRowValues(values) {
  const out = values && typeof values === "object" ? values : {};
  return {
    ...out,
    accepted_icon:
      out.accepted === true
        ? "pi pi-check-circle"
        : out.accepted === false
          ? "pi pi-times-circle"
          : "",
    accepted_severity:
      out.accepted === true ? "success" : out.accepted === false ? "secondary" : "",
  };
}

function transform(source) {
  const payload = source && source.status === "ok" ? source.data : source;

  const empty = { value: [], totalRecords: 0, first: 0, rows: 10 };
  if (!payload || typeof payload !== "object") return empty;

  const mapRow = (r) =>
    mapRowValues(r && r.values && typeof r.values === "object" ? r.values : r);

  // §5.3 / §8 formats: rows[] with values{} — counters from meta or pagination
  if (Array.isArray(payload.rows)) {
    const rows = payload.rows.map(mapRow);
    const meta = payload.meta || {};
    if (
      meta.total_count !== undefined ||
      meta.first !== undefined ||
      meta.limit !== undefined
    ) {
      const limit = Number(meta.limit) || 10;
      return {
        value: rows,
        totalRecords: Number(meta.total_count) || 0,
        first: Number(meta.first) || 0,
        rows: limit,
      };
    }
    const pagination = payload.pagination || {};
    const page = Number(pagination.page) || 1;
    const limit = Number(pagination.limit) || 10;
    return {
      value: rows,
      totalRecords: Number(pagination.total_items) || rows.length,
      first: (page - 1) * limit,
      rows: limit,
    };
  }

  // Current format: items[] + pagination
  const page = payload.pagination?.page || 1;
  const limit = payload.pagination?.limit || 10;
  return {
    value: (payload.items || []).map(mapRow),
    totalRecords: payload.pagination?.total_items || 0,
    first: (page - 1) * limit,
    rows: limit,
  };
}

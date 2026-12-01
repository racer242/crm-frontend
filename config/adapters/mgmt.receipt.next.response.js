/**
 * Response adapter for "GET next receipt in the moderation queue"
 * (proxy route mgmt/receipts/[receipt_id]/next/[status] →
 * /api/v2/{camp_id}/receipts/{id}/next/{status} — the {camp_id} part comes
 * from the management channel base_api_url of the current campaign,
 * task 3 of .prompts/receipt-moderation-cor.md).
 *
 * The page needs ONE thing — the CRM id of the next receipt to navigate to:
 *   /mgmt/receipts/{id}.
 * ОБНОВЛЕНИЕ 01.12.26 (живая проверка, п.1
 * .prompts/after_receipt_moderation-1.md): бэкенд отдаёт CRM-идентификатор
 * чека полем `id`, а `receipt_id` — это ID чека промо-инстанса (navigate по
 * нему ведёт на чужой маршрут). Приоритет кандидатов: `id` → `receipt_id` →
 * `receipt.id` (fallback defensive — при обоих полях выбирается CRM `id`).
 * Форма нормализуется defensively — точная обёртка спекой не зафиксирована:
 *   - a bare UUID string;
 *   - { id: "…" };
 *   - { data: { id: "…" } } / { data: "…" } (envelope);
 *   - { success, data } wrappers.
 * No id found → { id: "" } (the navigate command is guarded by a truthy
 * condition, so an empty id can never navigate to the list page).
 *
 * @param {Object|string} source - Raw response of the backend
 * @returns {Object} { id: string }
 */
function transform(source) {
  let data = source;

  // Conventions of the management channel envelopes: unwrap success/data
  if (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    "data" in data
  ) {
    data = data.data;
  }

  let id = "";
  if (typeof data === "string") {
    id = data.trim();
  } else if (data && typeof data === "object") {
    const candidate =
      data.id ??
      data.receipt_id ??
      (data.receipt && data.receipt.id) ??
      "";
    id = String(candidate ?? "").trim();
  }

  // The manage id is a UUID — keep only dashed-hex shapes, everything else
  // (error texts leaked into 200 responses, numbers, garbage) → ""
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)) {
    id = "";
  }

  return { id };
}

/**
 * Response adapter for "GET next receipt in the moderation queue"
 * (proxy route mgmt/receipts/[receipt_id]/next/[status] →
 * /api/v2/{camp_id}/receipts/{id}/next/{status} — the {camp_id} part comes
 * from the management channel base_api_url of the current campaign,
 * task 3 of .prompts/receipt-moderation-cor.md).
 *
 * The page needs ONE thing — the id of the next receipt to navigate to:
 *   /mgmt/receipts/{receipt_id}.
 * The backend answers with an ERROR when there is no next receipt in the
 * queue (the page shows its message in a toast via sendRequest onError), so
 * a successful payload always carries an id. The shape is normalized
 * defensively — the exact envelope is not fixed by the spec:
 *   - a bare UUID string;
 *   - { receipt_id: "…" };
 *   - { data: { receipt_id: "…" } } / { data: "…" } (envelope);
 *   - { success, data } wrappers.
 * No id found → { receipt_id: "" } (the navigate command is guarded by a
 * truthy condition, so an empty id can never navigate to the list page).
 *
 * @param {Object|string} source - Raw response of the backend
 * @returns {Object} { receipt_id: string }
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

  let receiptId = "";
  if (typeof data === "string") {
    receiptId = data.trim();
  } else if (data && typeof data === "object") {
    const candidate =
      data.receipt_id ??
      data.id ??
      (data.receipt && data.receipt.receipt_id) ??
      "";
    receiptId = String(candidate ?? "").trim();
  }

  // The manage id is a UUID — keep only dashed-hex shapes, everything else
  // (error texts leaked into 200 responses, numbers, garbage) → ""
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(receiptId)) {
    receiptId = "";
  }

  return { receipt_id: receiptId };
}

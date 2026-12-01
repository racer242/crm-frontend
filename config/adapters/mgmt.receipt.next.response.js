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
 *   - a bare id string (UUID/число/любой компактный формат);
 *   - { id: "…" } / { id: 42 } (CRM id — число тоже валидно);
 *   - { data: { id: "…" } } / { data: "…" } / { data: 42 } (envelope —
 *     числовой конверт раньше выпадал из обеих веток и давал {id: ""});
 *   - { success, data } wrappers.
 * ОБНОВЛЕНИЕ 01.12.26 №3 (живая проверка — переход к следующему чеку всё
 * ещё не срабатывал): жёсткая проверка dashed-UUID отвергала реальный
 * формат CRM id (число/hex без дефисов) → адаптер возвращал {id: ""} и
 * navigate молча пропускался. Валидация теперь «компактный id»: только
 * латиница/цифры/_/- длиной 1..64 (UUID в любом виде, числа, слаги),
 * числовые значения ≤ 0 и «0»/«null»/«NaN»/«undefined» отбрасываются;
 * тексты ошибок, протёкшие в 200-ответ (кириллица, пробелы, пунктуация),
 * по-прежнему → "". No id found → { id: "" } (the navigate command is
 * guarded by a truthy condition, so an empty id can never navigate to the
 * list page).
 *
 * @param {Object|string|number} source - Raw response of the backend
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
  } else if (typeof data === "number" && Number.isFinite(data)) {
    id = String(data);
  } else if (data && typeof data === "object") {
    const candidate =
      data.id ??
      data.receipt_id ??
      (data.receipt && data.receipt.id) ??
      "";
    id = String(candidate ?? "").trim();
  }

  // Компактный id: латиница/цифры/_/- длиной 1..64 (UUID в любом виде,
  // числа, hex без дефисов, слаги). Числовые ≤ 0 («нет следующего чека»)
  // и служебные строки-заглушки → ""; всё остальное (тексты ошибок с
  // пробелами/кириллицей/пунктуацией, длинный мусор) тоже → "".
  const numericId = Number(id);
  const isNumeric = id !== "" && Number.isFinite(numericId);
  const isValidId =
    id !== "" &&
    /^[A-Za-z0-9_-]{1,64}$/.test(id) &&
    !(isNumeric && numericId <= 0) &&
    !["0", "null", "undefined", "NaN", "false"].includes(id);
  if (!isValidId) {
    id = "";
  }

  return { id };
}

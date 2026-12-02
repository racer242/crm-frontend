/**
 * Request-адаптер PATCH /api/receipts/[id] — модерация чека (канал management).
 *
 * Через один маршрут идут два НЕЗАВИСИМЫХ сценария (обновление 01.12.26 —
 * панели сохраняются раздельно, п.5/6 .prompts/after_receipt_moderation.md):
 * 1. Панель «Модерация» (шорткат saveReceipt, кнопки «Применить» /
 *    «Применить и перейти к следующему») — только то, что на панели:
 *    retail_chain_id, moderation_status, decline_reason + **products** —
 *    накопитель переключений тумблера «Акционный» в таблице продукции
 *    (state.receiptData.productsChanged:
 *    {position_id: {id, gtin, is_promo}} — только переключённые
 *    модератором позиции; пустой накопитель → ключ в тело не попадает);
 *    - is_promo: строго boolean (макросы из конфига могут прийти строкой
 *      "true"/"false");
 *    - product_status не отправляется: статус продукта вычисляется программно
 *      (из статуса чека и is_promo, «Изменение продукта чека» §4.3) и не
 *      принимается API.
 * 2. Панель «Фискальные данные» (шорткат saveFiscal, кнопка «Применить»):
 *    purchase_date (ГГГГ-ММ-ДД), purchase_time (ЧЧ:ММ), total_amount
 *    (рубли, число) и fiscal_data {fiscal_number, fiscal_document_number,
 *    fiscal_sign}. Правила нормализации:
 *  - пустая строка / undefined → ключ НЕ включается (пустое значение не должно
 *    затирать данные на бэке; бэкенд обязан принимать частичное тело —
 *    PATCH принимает purchase_date, purchase_time, total_amount,
 *    fiscal_data{...});
 *  - total_amount: строка с запятой → точка, приводится к Number; нечисловое
 *    → ключ не включается;
 *  - fiscal_data включается только если заполнено хотя бы одно подполе;
 *    пустые подполя в объект не попадают;
 *  - purchase_date/purchase_time передаются строкой как есть (валидация формата
 *    на бэке; фронт не чинит опечатки молча).
 *
 * Контракт PATCH api/receipts/{id} §5.4: products — опциональный массив
 * [{id, gtin, is_promo}] (обновление 01.12.26 по живой проверке: бэкенд
 * валидирует gtin — «products[0].gtin: Не указан GTIN позиции» — а поле
 * идентификации позиции называется именно `id`, п.2
 * .prompts/after_receipt_moderation-1.md). Значение id — id строки
 * products-GET (row.id, формат "pos-NNN": тумблер кладёт {#row._rowId} в
 * накопитель, обновление 02.12.26 — раньше уходил числовой position_id,
 * бэк такой id не сопоставлял); исторические формы (числовой position_id в
 * stored.id или в ключе накопителя) нормализуются как есть; пустое/
 * неразрешённое ({#row.…}) значение stored.id → fallback на ключ
 * накопителя. gtin берётся из строки таблицы в момент переключения тумблера
 * ({#row.gtin}); пустой/неразрешённый gtin ключ не включает.
 * @param {Object} data - Тело запроса из конфига (после разрешения макросов)
 * @returns {Object} Нормализованное тело запроса
 */
function transform(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;

  const out = { ...data };

  // Реквизиты чека (задача 4): пустые значения не отправляются
  const receiptFields = [
    "purchase_date",
    "purchase_time",
  ];
  receiptFields.forEach((field) => {
    const value = out[field];
    if (value === undefined || value === null || String(value).trim() === "") {
      delete out[field];
    }
  });

  // Сумма чека: рубли числом («590,30» → 590.3); пустое/нечисловое → не отправляем
  if (out.total_amount !== undefined) {
    const raw = String(out.total_amount ?? "").trim().replace(",", ".");
    const num = Number(raw);
    if (raw === "" || Number.isNaN(num)) {
      delete out.total_amount;
    } else {
      out.total_amount = num;
    }
  }

  // Фискальные данные: объект только из заполненных подконфликтов;
  // пустой объект целиком не отправляется
  if (out.fiscal_data && typeof out.fiscal_data === "object") {
    const fiscal = {};
    ["fiscal_number", "fiscal_document_number", "fiscal_sign"].forEach((key) => {
      const value = out.fiscal_data[key];
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        fiscal[key] = String(value).trim();
      }
    });
    if (Object.keys(fiscal).length > 0) {
      out.fiscal_data = fiscal;
    } else {
      delete out.fiscal_data;
    }
  }

  // products: накопитель тумблера «Акционный» приходит ОБЪЕКТОМ
  // {position_id: {id, gtin, is_promo}} (state.receiptData.productsChanged —
  // только переключённые модератором позиции; объект собирает onChange
  // тумблера, обновление 01.12.26) → конвертируется в массив
  // [{id, gtin, is_promo}]:
  //  - поле идентификации позиции на проводе — `id` (п.2
  //    .prompts/after_receipt_moderation-1.md: API принимает «id», не
  //    «position_id»); значение — id строки products-GET (row.id,
  //    формат "pos-NNN", тумблер кладёт {#row._rowId}, обновление
  //    02.12.26); пустое/неразрешённое ({#row.…}) значение → fallback
  //    на ключ накопителя (position_id) — позиция хотя бы
  //    идентифицируется, как до обновления;
  //  - gtin из строки таблицы на момент переключения ({#row.gtin}) —
  //    бэкенд валидирует gtin («Не указан GTIN позиции»);
  //  - пустой/неразрешённый ({#row.…} при null в строке) gtin → ключ
  //    не включается;
  //  - плоское boolean-значение (историческая форма накопителя) толерантно
  //    принимается без gtin;
  //  - пустой объект / отсутствие ключа → продукты в тело не попадают.
  if (
    out.products &&
    !Array.isArray(out.products) &&
    typeof out.products === "object"
  ) {
    out.products = Object.entries(out.products).map(([positionId, entry]) => {
      const stored = entry && typeof entry === "object" ? entry : {};
      const item = { id: String(positionId) };
      if (
        stored.id !== undefined &&
        stored.id !== null &&
        String(stored.id).trim() !== "" &&
        !String(stored.id).includes("{#")
      ) {
        item.id = String(stored.id).trim();
      }
      if (
        stored.gtin !== undefined &&
        stored.gtin !== null &&
        String(stored.gtin).trim() !== "" &&
        !String(stored.gtin).includes("{#")
      ) {
        item.gtin = String(stored.gtin).trim();
      }
      const isPromo =
        entry && typeof entry === "object" ? entry.is_promo : entry;
      item.is_promo =
        isPromo === true || String(isPromo ?? "").toLowerCase() === "true";
      return item;
    });
  }

  if (!Array.isArray(out.products) || out.products.length === 0) {
    if ("products" in out) delete out.products;
    return out;
  }

  const products = out.products
    .filter((p) => {
      const id = p && typeof p === "object" ? p.id ?? p.position_id : undefined;
      return (
        p &&
        typeof p === "object" &&
        id !== undefined &&
        id !== null &&
        String(id).trim() !== ""
      );
    })
    .map((p) => {
      const item = { id: String(p.id ?? p.position_id) };
      if (
        p.gtin !== undefined &&
        p.gtin !== null &&
        String(p.gtin).trim() !== ""
      ) {
        item.gtin = String(p.gtin).trim();
      }
      item.is_promo =
        p.is_promo === true ||
        String(p.is_promo ?? "").toLowerCase() === "true";
      return item;
    });

  if (products.length === 0) {
    const outEmpty = { ...out };
    delete outEmpty.products;
    return outEmpty;
  }

  return { ...out, products };
}
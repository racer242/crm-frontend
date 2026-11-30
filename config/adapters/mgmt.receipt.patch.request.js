/**
 * Request-адаптер PATCH /api/receipts/[id] — модерация чека (канал management).
 *
 * Через один маршрут идут два сценария:
 * 1. «Применить» / «Применить и перейти к следующему» (шорткат saveReceipt) —
 *    реквизиты чека (обновление 11.25, задача 4 «Изменение данных чека») +
 *    статус/сеть/комментарий/причина + **products** — накопитель переключений
 *    тумблера «Акционный» в таблице продукции
 *    (state.receiptData.productsChanged: {position_id: is_promo} — только позиции,
 *    переключённые модератором; пустой накопитель → ключ в тело не попадает);
 *    - is_promo: строго boolean (макросы из конфига могут прийти строкой
 *      "true"/"false");
 *    - product_status не отправляется: статус продукта вычисляется программно
 *      (из статуса чека и is_promo, «Изменение продукта чека» §4.3) и не
 *      принимается API.
 *
 * Реквизиты чека (задача 4): purchase_date (ГГГГ-ММ-ДД), purchase_time (ЧЧ:ММ),
 * total_amount (рубли, число) и fiscal_data {fiscal_number, fiscal_document_number,
 * fiscal_sign}. Правила нормализации:
 *  - пустая строка / undefined → ключ НЕ включается (пустое значение не должно
 *    затирать данные на бэке; бэкенд обязан принимать частичное тело —
 *    запрос на бэкенд а: PATCH принимает purchase_date, purchase_time,
 *    total_amount, fiscal_data{...});
 *  - total_amount: строка с запятой → точка, приводится к Number; нечисловое
 *    → ключ не включается;
 *  - fiscal_data включается только если заполнено хотя бы одно подполе;
 *    пустые подполя в объект не попадают;
 *  - purchase_date/purchase_time передаются строкой как есть (валидация формата
 *    на бэке; фронт не чинит опечатки молча).
 *
 * Контракт PATCH api/receipts/{id} §5.4: products — опциональный массив
 * [{position_id, is_promo}], сопоставление позиций по position_id (обновление
 * 30.11.26: ключ по gtin удалён — не все акционные продукты имеют gtin; ID
 * позиции в живых строках products приходит полем position_id, item_id нет).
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
  // {position_id: is_promo} (state.receiptData.productsChanged — только
  // переключённые модератором позиции) → конвертируется в массив
  // [{position_id, is_promo}]; идентификация позиции — только position_id
  // (обновление 30.11.26, ключ по gtin удалён: не все акционные продукты
  // имеют gtin; ID позиции в живых строках products — position_id);
  // пустой объект / отсутствие ключа → продукты в тело не попадают.
  if (
    out.products &&
    !Array.isArray(out.products) &&
    typeof out.products === "object"
  ) {
    out.products = Object.entries(out.products).map(
      ([positionId, isPromo]) => ({
        position_id: positionId,
        is_promo: isPromo,
      }),
    );
  }

  if (!Array.isArray(out.products) || out.products.length === 0) {
    if ("products" in out) delete out.products;
    return out;
  }

  const products = out.products
    .filter(
      (p) =>
        p &&
        typeof p === "object" &&
        p.position_id !== undefined &&
        p.position_id !== null &&
        String(p.position_id).trim() !== "",
    )
    .map((p) => {
      const item = { position_id: String(p.position_id) };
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
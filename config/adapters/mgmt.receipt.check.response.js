/**
 * Response-адаптер POST /api/receipts/[id]/check — проверка чека, канал management.
 *
 * Сервер присылает только результат проверки в decline_reason:
 * - чек принят: decline_reason == null;
 * - чек отклонён: decline_reason != null и содержит причину (§4.3).
 * Поле moderation_status в ответе — всегда ТЕКУЩИЙ статус чека (проверка его
 * не меняет), результата проверки в нём нет. Адаптер подменяет его на статус,
 * выведенный из decline_reason:
 * - decline_reason пуст (null / "") → "ACCEPTED";
 * - decline_reason заполнен → "REFUSED".
 * Остальные поля (success, message, fns_status, decline_reason) проходят как есть.
 *
 * Дополнительно (обновление «QR и карточка чека на статистике», 11.25) адаптер
 * отдаёт moderation_status_key — нормализованный ключ статуса для гейтов
 * видимости: REFUSED→rejected, ACCEPTED→accepted (словарь §4.1 ТЗ модерации).
 * Статус модерации загружается по ключу (dropdown привязан к
 * moderation_status), а гейт «Причина отклонения» сравнивается с ключом —
 * поэтому после автомодерации гейт срабатывает без перезагрузки страницы.
 *
 * @param {Object} data - Ответ сервера
 * @returns {Object} Ответ с moderation_status, соответствующим результату проверки
 */
function transform(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const declined =
    data.decline_reason !== undefined &&
    data.decline_reason !== null &&
    data.decline_reason !== "";
  const status = declined ? "REFUSED" : "ACCEPTED";
  return {
    ...data,
    moderation_status: status,
    moderation_status_key: declined ? "rejected" : "accepted",
  };
}
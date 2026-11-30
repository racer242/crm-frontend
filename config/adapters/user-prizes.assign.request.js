/**
 * Request-адаптер POST ops/users/[user_id]/prizes — назначить приз участнику
 * (канал instance, §7.5 CRM API).
 *
 * Тело из шортката assignPrize (карточка приза /ops/prizes/[prize_id]):
 *  - prize_id — UUID назначаемого приза (обязательный; приходит из
 *    routeParams — не трогаем);
 *  - raffle_id — НЕОБЯЗАТЕЛЬНЫЙ UUID розыгрыша (state.assignRaffleId):
 *    пустая строка / undefined / пробелы → ключ НЕ включается (приз
 *    назначается без розыгрыша — «raffle_id опционален»); непустое
 *    значение обрезается по краям (пробел в UUID дал бы 422).
 *
 * Прецедент — mgmt.receipt.patch.request («пустые поля не отправляются»).
 * @param {Object} data - Тело запроса из конфига (после разрешения макросов)
 * @returns {Object} Нормализованное тело запроса
 */
function transform(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;

  const out = { ...data };

  if (out.raffle_id !== undefined && out.raffle_id !== null) {
    const raffle = String(out.raffle_id).trim();
    if (raffle === "") {
      delete out.raffle_id;
    } else {
      out.raffle_id = raffle;
    }
  }

  return out;
}

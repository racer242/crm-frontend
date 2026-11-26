/**
 * Преобразует формат API (columns/rows/meta) в формат таблицы (value/flat columns)
 * @param {Object} source - Исходный ответ сервера
 * @returns {Object} Преобразованные данные
 */
/**
 * Подставляет читаемые названия вместо кодов: для каждого поля *_label
 * (fns_status_label, status_label, ...) переписывает значение базового кодового
 * поля, если оно есть в строке и лейбл непустой; дополнительно обрабатывает
 * историческую пару status_label → moderation_status. Сами *_label остаются
 * в строке; колонки продолжают ссылаться на кодовые поля — сортировка
 * и фильтры работают по кодам.
 * @param {Object} values - Плоские значения строки
 * @returns {Object} Те же значения с кодами, заменёнными на лейблы
 */
function applyLabels(values) {
  Object.keys(values).forEach((key) => {
    if (key.endsWith("_label")) {
      const base = key.slice(0, -"_label".length);
      if (base in values && hasText(values[key])) {
        values[base] = values[key];
      }
    }
  });
  if (hasText(values.status_label) && "moderation_status" in values) {
    values.moderation_status = values.status_label;
  }
  return values;
}

/**
 * Непустая строка/значение (не undefined, не null, не "").
 * @param {*} value - Проверяемое значение
 * @returns {boolean} true, если значение непустое
 */
function hasText(value) {
  return value !== undefined && value !== null && value !== "";
}

/**
 * Нормализация фильтров, приходящих с сервера: range-фильтр, чьё значение
 * покрывает весь opts-диапазон (предвыбор «от min до max»), фактически
 * не выбран — значение сбрасывается в undefined, чтобы фильтр не уходил
 * в запросы (PROMO_AMOUNT_FILTER «BETWEEN 0 AND max») и не показывался
 * чипом. Та же семантика на клиенте — isFilterActive
 * (src/engine/components/filtersUtils.ts). Частичные диапазоны («от null»,
 * «до max», поддиапазон) и фильтры без opts не затрагиваются.
 * @param {Array} filters - Фильтры из ответа API (FilterItem[])
 * @returns {Array} Те же фильтры с нормализованными range-значениями
 */
function normalizeFilters(filters) {
  if (!Array.isArray(filters)) return filters;
  return filters.map((f) => {
    if (
      f?.type === "range" &&
      Array.isArray(f.opts) &&
      f.opts.length >= 2 &&
      Array.isArray(f.value) &&
      f.value.length === 2 &&
      f.value[0] != null &&
      f.value[1] != null
    ) {
      const min = Number(f.opts[0]);
      const max = Number(f.opts[1]);
      const from = Number(f.value[0]);
      const to = Number(f.value[1]);
      const numeric =
        !Number.isNaN(min) &&
        !Number.isNaN(max) &&
        !Number.isNaN(from) &&
        !Number.isNaN(to);
      if (numeric && from <= min && to >= max) {
        return { ...f, value: undefined };
      }
    }
    return f;
  });
}

function transform(source) {
  // 1. Преобразуем колонки: id→field, title→header, оставляем sortable
  //    UUID-поля (§5.1 ТЗ: receipt_id, user_id) помечаем dataType:"uuid" —
  //    ячейки выводятся сокращённо (01a0...afef) на клиенте.
  //    Колонка user_id в таблицу не выводится — вместо неё кастомная
  //    кнопка-иконка «Участник» (переход на карточку участника).
  const UUID_FIELDS = ["receipt_id", "user_id"];
  const columns = (source.columns || [])
    .filter((col) => col.id !== "user_id")
    .map((col) => {
      const isUuid =
        UUID_FIELDS.includes(col.id) ||
        (col.type && String(col.type).toLowerCase().includes("uuid"));
      return {
        field: col.id,
        header: col.title || col.id,
        sortable: !!col.sortable,
        // Даты форматируются на клиенте (DataTableComponent: dataType === "date")
        dataType: isUuid
          ? "uuid"
          : col.type === "datetime" || col.type === "date"
            ? "date"
            : undefined,
        ...col.props,
      };
    });

  // 2. Преобразуем строки: из { values: {...} } в плоские объекты
  //    Даты остаются сырыми ISO — форматирование выполняется на клиенте.
  //    Кодовые статусы (fns_status, status/moderation_status) заменяются
  //    читаемыми названиями из *_label — см. applyLabels
  const value = (source.rows || []).map((row) => {
    const values = applyLabels({ ...(row.values || {}) });
    return {
      ...values,
      // Опционально: сохраняем ID строки, если он есть и нужен
      ...(row.id && { _rowId: row.id }),
    };
  });

  // 3. Преобразуем направление сортировки: asc→1, desc→-1
  const sortOrder = source.meta?.direction === "desc" ? -1 : 1;

  // 4. Формируем итоговый объект (filters: range-предвыбор «весь диапазон»
  //    с сервера нормализуется в value: undefined — см. normalizeFilters).
  //    Опции быстрых дропдаунов статусов: из мета фильтров списка +
  //    словари §4.1/§4.2 (_shared.js). Значения быстрых дропдаунов
  //    (moderation_quick / fns_quick) синхронизируются с эхо применённых
  //    фильтров: после любого ответа (запрос, панель, чипы, SSR-восстановление
  //    URL) дропдаун отражает фактический фильтр — единая модель с панелью
  //    и чипами.
  return {
    value,
    columns,
    filters: normalizeFilters(source.filters),
    moderation_quick_options: quickStatusOptions(
      source.filters,
      "moderation_status",
      MODERATION_STATUS_DICT,
    ),
    fns_quick_options: quickStatusOptions(
      source.filters,
      "fns_status",
      FNS_STATUS_DICT,
    ),
    moderation_quick: quickStatusValue(
      source.filters,
      "moderation_status",
      MODERATION_STATUS_DICT,
    ),
    fns_quick: quickStatusValue(
      source.filters,
      "fns_status",
      FNS_STATUS_DICT,
    ),
    totalRecords: source.meta?.total_count ?? value.length,
    rows: source.meta?.limit ?? value.length,
    first: source.meta?.first ?? 0,
    sortField: source.meta?.sort || null,
    sortOrder,
    search: source.search || null,
  };
}

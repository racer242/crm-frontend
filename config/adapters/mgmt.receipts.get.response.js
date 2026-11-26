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
 * Нормализация фильтров, приходящих с сервера (универсальная, по ФОРМЕ
 * значения, без привязки к конкретным id):
 *  - range-фильтр, чьё значение покрывает весь opts-диапазон (предвыбор
 *    «от min до max»), фактически не выбран — значение сбрасывается в
 *    undefined (PROMO_AMOUNT_FILTER «BETWEEN 0 AND max», не показывается
 *    чипом);
 *  - значение — boolean-массив без единого true («ничего не выбрано» в
 *    форме сервера, контракт FiltersPanel) — сбрасывается в undefined, как
 *    это делает на клиенте FiltersPanel (normalizeModel/isFilterActive):
 *    фильтр не уходит в следующие запросы и не показывается чипом.
 * Частичные диапазоны («от null», «до max», поддиапазон), boolean-массивы
 * с выбором и фильтры без opts не затрагиваются.
 * @param {Array} filters - Фильтры из ответа API (FilterItem[])
 * @returns {Array} Те же фильтры с нормализованными значениями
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
    // Boolean-массив без единого true — «ничего не выбрано» в форме сервера
    if (
      Array.isArray(f?.value) &&
      f.value.length > 0 &&
      f.value.every((item) => typeof item === "boolean") &&
      !f.value.some((item) => item === true)
    ) {
      return { ...f, value: undefined };
    }
    return f;
  });
}

/**
 * Универсальный источник опций для дропдаунов: для каждого options-фильтра
 * мета фильтров списка собирает его opts в map по id фильтра. opts —
 * строки как есть, в порядке сервера (null/пустые отбрасываются). Никакой
 * привязки к конкретным id: retail_chain и любые другие options-фильтры
 * попадают в map тем же механизмом. Фильтры не-options-типов
 * (period/range/checkbox) и фильтры без opts в map не попадают.
 * @param {Array} filters - Фильтры из ответа API
 * @returns {Object} Map: { [filterId]: string[] }
 */
function buildFilterOptions(filters) {
  const map = {};
  if (!Array.isArray(filters)) return map;
  filters.forEach((f) => {
    if (f && f.type === "options" && f.id && Array.isArray(f.opts)) {
      const opts = f.opts.filter(
        (opt) => opt !== undefined && opt !== null && opt !== "",
      );
      if (opts.length > 0) {
        map[f.id] = opts;
      }
    }
  });
  return map;
}

/**
 * Значение дропдауна статуса из эхо применённых фильтров: имя опции
 * (opts[позиция]) ПЕРВОГО выбранного пункта boolean-массива фильтра
 * `filterId`. Мульти-выбор панели → первый выбранный; ничего не выбрано /
 * фильтра нет / opts нет → "" (дропдаун пуст — плейсхолдер). Строковое
 * значение (если эхо пришло строкой) возвращается как есть.
 * @param {Array} filters - Фильтры из ответа API (после normalizeFilters)
 * @param {string} filterId - id options-фильтра (moderation_status/fns_status)
 * @returns {string} Имя опции или ""
 */
function dropdownValue(filters, filterId) {
  const filter = (Array.isArray(filters) ? filters : []).find(
    (item) => item && item.id === filterId,
  );
  const value = filter ? filter.value : undefined;
  if (Array.isArray(value)) {
    const position = value.findIndex((item) => item === true);
    if (
      position >= 0 &&
      filter &&
      Array.isArray(filter.opts) &&
      filter.opts[position] !== undefined &&
      filter.opts[position] !== null &&
      filter.opts[position] !== ""
    ) {
      return String(filter.opts[position]);
    }
    const firstText = value.find(
      (item) => typeof item === "string" && item !== "",
    );
    return firstText !== undefined ? firstText : "";
  }
  if (typeof value === "string" && value !== "") return value;
  return "";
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

  // 4. Формируем итоговый объект. Фильтры проходят с сервера как есть —
  //    кроме универсальной нормализации по ФОРМЕ значения (см.
  //    normalizeFilters: range «весь диапазон» и boolean-массив без
  //    единого true → value: undefined). filter_options — универсальный
  //    источник опций дропдаунов: opts всех options-фильтров по их id
  //    (например @state.receipts.filter_options.moderation_status).
  //    moderation_status_value / fns_status_value — значения дропдаунов
  //    статусов: имя опции первого выбранного пункта соответствующего
  //    фильтра панели (мульти-выбор → первый); пусто → "" (дропдаун пуст).
  const normalizedFilters = normalizeFilters(source.filters);
  return {
    value,
    columns,
    filters: normalizedFilters,
    filter_options: buildFilterOptions(source.filters),
    moderation_status_value: dropdownValue(normalizedFilters, "moderation_status"),
    fns_status_value: dropdownValue(normalizedFilters, "fns_status"),
    totalRecords: source.meta?.total_count ?? value.length,
    rows: source.meta?.limit ?? value.length,
    first: source.meta?.first ?? 0,
    sortField: source.meta?.sort || null,
    sortOrder,
    search: source.search || null,
  };
}

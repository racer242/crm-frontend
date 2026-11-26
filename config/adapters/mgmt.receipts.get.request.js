/**
 * Трансформирует состояние таблицы + событие в параметры API-запроса.
 * Фильтры проходят БЕЗ ПРЕОБРАЗОВАНИЙ: форма значений определяется сервером
 * (мета фильтров списка) — options-фильтры уходят boolean-массивами по
 * позициям opts (контракт FiltersPanel) ровно в том виде, в котором сервер
 * возвращает их в эхо, период/range — массивами, checkbox — скаляром.
 * Адаптер только парсит JSON-строку фильтров (SSR dataFeed: URL-параметры
 * приходят строками) и отбрасывает пустые значения и пустые массивы.
 * Единственное исключение — дропдаун «Статус модерации»: выбранное в нём
 * имя опции (moderation_status_value из state) на ЕГО собственном событии
 * подставляется в фильтр moderation_status как boolean-позиция opts
 * (см. applyModerationStatusValue; сырой набор фильтров приходит рядом
 * в filters_raw — формат вырезает opts из filters до адаптера). Остальные
 * события (панель/чипы/сортировка/пагинация/поиск/SSR) проходят без
 * изменений — мульти-выбор панели не трогается.
 * Никаких справочников и привязки к конкретным id — универсально.
 * first/rows/sortOrder приходят и числами (client state), и строками
 * (URL-параметры SSR dataFeed) — приводятся к числам.
 * @param {Object} params - Объект с полями состояния и вложенным event
 * @returns {Object} Параметры для GET-запроса к API
 */
function transform(params = {}) {
  const { event = {}, ...base } = params;

  // 1. Слияние: event переопределяет base только если значение передано явно
  const merged = {
    first: event.first !== undefined ? event.first : base.first,
    rows: event.rows !== undefined ? event.rows : base.rows,
    sortField: event.sortField !== undefined ? event.sortField : base.sortField,
    sortOrder: event.sortOrder !== undefined ? event.sortOrder : base.sortOrder,
    search: event.search !== undefined ? event.search : base.search,
    moderation_status_value: base.moderation_status_value,
    filters: base.filters,
    filters_raw: base.filters_raw,
  };

  // 2. Пагинация: first (индекс) → page (номер страницы); URL-параметры — строки
  const limit = Number(merged.rows ?? 10);
  const first = Number(merged.first ?? 0);
  const page = limit ? Math.floor(first / limit) : 0;

  // 3. Сортировка: 1/-1 → 'asc'/'desc'; sortOrder из URL приходит строкой "-1"
  const sort = merged.sortField || null;
  const direction = sort
    ? Number(merged.sortOrder) === -1
      ? "desc"
      : "asc"
    : null;

  // 4. Фильтры. База — компактный набор после формата (merged.filters:
  //    [{id, value}], name/type/opts вырезаны list-request-format'ом).
  //    Подстановка дропдауна «Статус модерации» работает на СЫРОМ наборе
  //    (merged.filters_raw — полный state-набор с opts, формат на это поле
  //    правил не имеет). Если подстановка сработала (только на событии
  //    дропдауна, см. applyModerationStatusValue — возвращает НОВЫЙ массив
  //    лишь при реальной подстановке) — moderation_status из неё заменяет
  //    соответствующий entry в базе, остальные фильтры базы сохраняются.
  const substituted = applyModerationStatusValue(
    merged.filters_raw,
    merged.moderation_status_value,
    event,
  );
  let effectiveFilters = merged.filters;
  if (substituted !== merged.filters_raw) {
    const mod = (Array.isArray(substituted) ? substituted : []).find(
      (f) => f && f.id === "moderation_status",
    );
    const base = Array.isArray(merged.filters) ? merged.filters : [];
    const entry = mod ? { id: mod.id, value: mod.value } : null;
    const index = base.findIndex((f) => f && f.id === "moderation_status");
    effectiveFilters =
      entry === null
        ? base.filter((f) => f && f.id !== "moderation_status")
        : index === -1
          ? [...base, entry]
          : base.map((f, i) => (i === index ? entry : f));
  }
  const filters = transformFilters(effectiveFilters).filter(
    (f) => !(Array.isArray(f?.value) && f.value.length === 0),
  );

  // 5. Итоговый объект (спецификация API: first, limit, sort, direction, search, filters)
  let a = {
    first,
    limit,
    sort,
    direction,
    search: merged.search || "",
    filters,
  };

  return a;
}

/**
 * Парсит вход фильтров: JSON-строка (SSR dataFeed) → массив, массив
 * проходит как есть. The URL: the SSR dataFeed resolves
 * {$location.params.filters} into a raw JSON string (getServerLocation
 * keeps params as strings), so a JSON-array string is parsed here — same
 * hardening as stats.receipts.execute / stats.users.execute request
 * adapters; the client path (array from state) and "everything deselected"
 * ([]) are untouched.
 */
function parseFilters(prFilters) {
  let filters = prFilters;
  if (
    !Array.isArray(filters) &&
    typeof filters === "string" &&
    filters.charAt(0) === "["
  ) {
    try {
      const parsed = JSON.parse(filters);
      filters = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      filters = [];
    }
  }
  return Array.isArray(filters) ? filters : [];
}

/**
 * Преобразует фильтры PrimeReact → формат API.
 * Значения проходят без изменений (их формы определяет сервер); адаптер
 * только отбрасывает фильтры без значения (undefined/null/"").
 */
function transformFilters(prFilters) {
  return parseFilters(prFilters)
    .filter(
      (f) => f?.value !== undefined && f?.value !== null && f?.value !== "",
    )
    .map(({ id, value, matchMode }) => {
      const result = { id, value };
      if (matchMode) result.matchMode = matchMode;
      return result;
    });
}

/**
 * Подстановка выбранного в дропдауне статуса в фильтр moderation_status:
 * имя опции (строка из opts) → boolean-массив с true на её позиции,
 * заменяющий value фильтра («смена в дропбоксе просто заменяет вывод»).
 *
 * Срабатывает ТОЛЬКО на событии самого дропдауна. Дискриминатор: у дропдауна
 * onChange event.value — строка, совпадающая с переданным
 * moderation_status_value (страница пишет оба из одного события). У остальных
 * событий подстановки нет:
 * - панель/чипы: event.value — массив фильтров (не строка) → мульти-выбор
 *   панели проходит как есть («дропбокс на него не влияет»);
 * - сортировка/пагинация: event.value отсутствует;
 * - поиск: event.value — строка, но не совпадает с moderation_status_value
 *   из state (тот синхронизирован response-адаптером с эхо фильтра), поэтому
 *   случайная подмена невозможна;
 * - SSR dataFeed: event нет вовсе.
 *
 * ВАЖНО: list-request-format вырезает name/type/opts из filters ДО адаптера,
 * поэтому подстановка выполняется на СЫРОМ наборе (filters_raw из state —
 * там есть opts с позициями сервера), а её результат подменяет только entry
 * moderation_status в компактной базе (см. transform).
 *
 * Возвращает ВХОД БЕЗ ИЗМЕНЕНИЙ (тот же референс), когда подстановка не
 * применилась: ddValue пусто/не строка, event.value не строка или не равен
 * ddValue, фильтра нет, opts нет, значения нет в opts. Новый массив — только
 * при реальной подстановке (по этому и различается факт подстановки в
 * transform).
 * @param {Array|string} rawFilters - Сырые фильтры state (С ОПТАМИ из эхо)
 * @param {string} ddValue - moderation_status_value из state
 * @param {Object} event - Событие запроса (sendRequest data: event)
 * @returns {Array|string} Фильтры (с подставленным значением или вход как есть)
 */
function applyModerationStatusValue(rawFilters, ddValue, event) {
  if (!ddValue || typeof ddValue !== "string") return rawFilters;
  if (!event || typeof event.value !== "string" || event.value !== ddValue) {
    return rawFilters;
  }
  const filters = parseFilters(rawFilters);
  const index = filters.findIndex((f) => f && f.id === "moderation_status");
  if (index === -1) return rawFilters;
  const filter = filters[index];
  if (!Array.isArray(filter.opts)) return rawFilters;
  const position = filter.opts.findIndex((opt) => String(opt) === ddValue);
  if (position === -1) return rawFilters;
  const next = filters.slice();
  next[index] = {
    ...filter,
    value: filter.opts.map((_, i) => i === position),
  };
  return next;
}



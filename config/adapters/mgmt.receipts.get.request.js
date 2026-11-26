/**
 * Трансформирует состояние таблицы + событие в параметры API-запроса.
 * Панельные options-фильтры статусов приходят boolean-массивами по позициям
 * opts (контракт FiltersPanel) — конвертируются в кодовые массивы §5.1
 * (словари §4.1/§4.2 из _shared.js); пустые (ничего не выбрано) не уходят
 * в запрос. Быстрые дропдауны статусов (moderation_quick / fns_quick)
 * подмешиваются в те же фильтры (вариант Б: дропдаун и панель работают
 * поверх одной модели). first/rows/sortOrder приходят и числами
 * (client state), и строками (URL-параметры SSR dataFeed) — приводятся
 * к числам.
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
    filters: base.filters,
    moderation_quick: base.moderation_quick,
    fns_quick: base.fns_quick,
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

  // 4. Фильтры: объект → массив; статусы — boolean-массивы → коды §4.1/§4.2;
  //    подмешивание быстрых дропдаунов; пустые кодовые массивы отбрасываются
  const filters = mergeQuickFilters(
    normalizeStatusFilters(transformFilters(merged.filters)),
    merged.moderation_quick,
    merged.fns_quick,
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
 * Преобразует фильтры PrimeReact → формат API
 */
function transformFilters(prFilters) {
  // The URL: the SSR dataFeed resolves {$location.params.filters} into a raw
  // JSON string (getServerLocation keeps params as strings), so a JSON-array
  // string is parsed here — same hardening as stats.receipts.execute /
  // stats.users.execute request adapters; the client path (array from state)
  // and "everything deselected" ([]) are untouched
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
  if (!Array.isArray(filters)) return [];

  return filters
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
 * Options-фильтры статусов: boolean-массив по позициям opts → кодовый массив
 * §4.1/§4.2 (значение запроса §5.1). Остальные фильтры (retail_chain и т.д.)
 * уходят как есть — их формы значений определяет сервер.
 */
function normalizeStatusFilters(filters) {
  return filters.map((f) => {
    if (f && f.id === "moderation_status") {
      return {
        ...f,
        value: optionsFilterToCodes(f.value, f.opts, MODERATION_STATUS_DICT),
      };
    }
    if (f && f.id === "fns_status") {
      return {
        ...f,
        value: optionsFilterToCodes(f.value, f.opts, FNS_STATUS_DICT),
      };
    }
    return f;
  });
}

/**
 * Быстрые дропдауны статусов (вариант Б): выбранный код подмешивается в
 * панельный фильтр — панель уже содержит фильтр → код добавляется в массив
 * (дедуп), фильтра нет → создаётся {id, value: [код]}. Пустой выбор
 * дропдауна ничего не меняет. Пустые кодовые массивы (ничего не выбрано
 * нигде) в запрос не попадают.
 */
function mergeQuickFilters(filters, moderationQuick, fnsQuick) {
  let out = attachQuick(
    filters,
    "moderation_status",
    moderationQuick,
    MODERATION_STATUS_DICT,
  );
  out = attachQuick(out, "fns_status", fnsQuick, FNS_STATUS_DICT);
  return out.filter((f) => !(Array.isArray(f?.value) && f.value.length === 0));
}

function attachQuick(filters, id, raw, dict) {
  const quick = String(raw ?? "").trim().toLowerCase();
  // код валидируется по словарю §4.1/§4.2: мусор из сохранённых состояний
  // (или чужие значения) в запрос не попадает
  if (!quick || !dict.some((item) => item.id === quick)) return filters;
  const index = filters.findIndex((f) => f && f.id === id);
  if (index === -1) {
    return filters.concat([{ id, value: [quick] }]);
  }
  const existing = filters[index];
  const values = Array.isArray(existing.value)
    ? existing.value.filter((v) => typeof v === "string" && v !== "")
    : [];
  if (!values.some((v) => String(v).toLowerCase() === quick)) {
    values.push(quick);
  }
  const next = filters.slice();
  next[index] = { ...existing, value: values };
  return next;
}



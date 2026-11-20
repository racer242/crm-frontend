# Справочник DataAdapterEngine CRM Platform

Система адаптеров для трансформации API-ответов в формат CRM.

---

## Что такое DataAdapterEngine

DataAdapterEngine — серверный модуль, применяющий адаптеры к данным API для преобразования в формат, совместимый с CRM.

**Ключевые особенности:**

- Работает **только на сервере**
- Два типа адаптеров: `replace`, `js`
- Рекурсивный обход данных
- Поддержка вложенных объектов и массивов

---

## Типы адаптеров

### Replace-адаптер

Словарная замена имён свойств и значений.

**Структура:**

```typescript
interface ReplaceAdapter {
  type: "replace";
  rules: Record<string, ReplaceRule>;
}

interface ReplaceRule {
  name?: string; // Новое имя свойства
  value?: any; // Новое значение (с поддержкой $value$)
}
```

**Как работает:**

1. Рекурсивно обходит все свойства объекта
2. Если свойство найдено в `rules`:
   - Имя заменяется на `rule.name`
   - Значение заменяется на `rule.value` (с макросом `$value$`)
   - Если `value` не задан — рекурсия вглубь
3. Если свойство не найдено — остаётся как есть, рекурсия

### Макрос `$value$`

Специальный макрос для подстановки исходного значения.

| Шаблон                                                   | Исходное значение | Результат                                               |
| -------------------------------------------------------- | ----------------- | ------------------------------------------------------- |
| `"$value$"`                                              | `"hello"`         | `"hello"`                                               |
| `"https://example.com/$value$"`                          | `"path"`          | `"https://example.com/path"`                            |
| `{ "type": "navigate", "params": { "url": "$value$" } }` | `"/users"`        | `{ "type": "navigate", "params": { "url": "/users" } }` |

**Поддержка вложенных объектов:**
Если `value` — объект, макрос `$value$` рекурсивно заменяется во всех строках.

### Примеры Replace-адаптера

**Базовый:**

```json
{
  "adapters": {
    "stats.replace": {
      "type": "replace",
      "rules": {
        "title": { "name": "label" },
        "count": { "name": "value" },
        "url": { "name": "command" }
      }
    }
  }
}
```

**Входные данные:**

```json
{ "title": "Users", "count": 42, "url": "/users" }
```

**Результат:**

```json
{ "label": "Users", "value": 42, "command": "/users" }
```

**С $value$ макросом:**

```json
{
  "adapters": {
    "menu.replace": {
      "type": "replace",
      "rules": {
        "title": { "name": "label" },
        "url": {
          "name": "command",
          "value": {
            "type": "navigate",
            "params": { "url": "$value$" }
          }
        }
      }
    }
  }
}
```

**Вход:** `{ "title": "Dashboard", "url": "/dashboard" }`

**Результат:**

```json
{
  "label": "Dashboard",
  "command": { "type": "navigate", "params": { "url": "/dashboard" } }
}
```

**Без value — рекурсия:**

```json
{
  "rules": {
    "data": { "name": "items" }
  }
}
```

**Вход:** `{ "data": { "name": "John", "age": 30 } }`

**Результат:** `{ "items": { "name": "John", "age": 30 } }`

---

### JS-адаптер

Произвольная трансформация данных через JavaScript.

**Структура:**

```typescript
interface JsAdapter {
  type: "js";
  script: string; // Путь к скрипту относительно public/
}
```

**Как работает:**

1. Загружает скрипт из `public/{scriptPath}`
2. Выполняет как функцию: `transform(data, ctx)` → transformedData (ctx — опциональный контекст исполнения, см. «Контекст адаптера (ctx)»)
3. Если `transform` не найден — ищет `exports.default` или `exports.transform`

### Требования к скрипту

Скрипт должен содержать функцию `transform(data, ctx)` (второй аргумент можно не объявлять — он игнорируется):

```javascript
function transform(data, ctx) {
  // Принимает исходные данные
  // Возвращает преобразованные
  return {
    items: data.items.map((item) => ({
      label: item.title,
      value: item.count,
    })),
  };
}
```

### Примеры JS-адаптера

**Конфигурация:**

```json
{
  "adapters": {
    "analytics.js": {
      "type": "js",
      "script": "adapters/analytics2menu.js"
    }
  }
}
```

**Файл `public/adapters/analytics2menu.js`:**

```javascript
function transform(data) {
  if (!data || !data.items) return [];
  return data.items.map((item) => ({
    label: item.title,
    command: { type: "navigate", params: { url: item.url } },
    badge: item.count || 0,
  }));
}
```

**Вход:**

```json
{
  "items": [
    { "title": "Users", "url": "/users", "count": 150 },
    { "title": "Orders", "url": "/orders", "count": 42 }
  ]
}
```

**Результат:**

```json
[
  {
    "label": "Users",
    "command": { "type": "navigate", "params": { "url": "/users" } },
    "badge": 150
  },
  {
    "label": "Orders",
    "command": { "type": "navigate", "params": { "url": "/orders" } },
    "badge": 42
  }
]
```

---

## Использование

### В dataFeed страницы

```json
{
  "dataFeed": [
    {
      "url": "/api/get-stats",
      "method": "GET",
      "target": "state",
      "adapter": "stats.replace"
    }
  ]
}
```

### В apiRoutes

```json
{
  "apiRoutes": [
    {
      "path": "get-stats",
      "url": "https://api.example.com/stats",
      "adapter": "analytics.js"
    }
  ]
}
```

---

## Алгоритм replace-адаптера

```
applyReplace(data, rules):
  Если null/undefined → вернуть как есть
  Если массив → применить к каждому элементу
  Если не объект → вернуть как есть

  result = {}
  Для каждого [key, value] в data:
    Если key есть в rules:
      targetKey = rule.name || key
      Если rule.value задан:
        result[targetKey] = replaceValueMacro(rule.value, value)
      Иначе:
        result[targetKey] = applyReplace(value, rules)
    Иначе:
      result[key] = applyReplace(value, rules)

  Вернуть result
```

---

## Обработка ошибок

| Ошибка                             | Описание                     |
| ---------------------------------- | ---------------------------- |
| `Unknown adapter type: xxx`        | Неизвестный тип адаптера     |
| `JS adapter script not found: xxx` | Скрипт не найден в `public/` |
| `JS adapter execution failed: xxx` | Ошибка выполнения скрипта    |

---

## Response-адаптеры (JS)

Response-адаптеры — это JS-скрипты в `config/adapters/`, которые преобразуют ответы API перед передачей в компонент.

### Общий файл `_shared.js`

Функции, общие для всех адаптеров, вынесены в `config/adapters/_shared.js`. Этот файл автоматически подгружается `DataAdapterEngine` перед выполнением любого JS-адаптера, поэтому его функции доступны во всех скриптах без дублирования.

**Доступные функции:**

| Функция                            | Описание                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `formatSum(sum)`                   | Копейки → «1 234,56 ₽» (промо-инстанс; null/пусто → «—»)                        |
| `formatRubles(value)`              | Рубли с копейками → «590,30 ₽» (канал CRM-управления; деления на 100 нет)       |
| `getApiTimezone()`                 | Пояс сервера API: `BITRIX_API_TIMEZONE` из `.env`, по умолчанию `Europe/Moscow` |
| `toZonedDateTime(value, timeZone)` | Date/ISO (Z/offset) → настенное время пояса в формате `YYYY-MM-DD HH:mm:ss`     |
| `toWallPeriodBound(value, edge, timeZone)` | Граница period-фильтра: `'YYYY-MM-DD'` → `'D 00:00:00'` (from) / `'D 23:59:59'` (to); Date/ISO — конверт `toZonedDateTime` (полночь пояса в to → конец дня) |
| `sqlString(value)`                 | Значение → одинарные кавычки для подстановки в SQL текстом (апострофы удваиваются) |
| `buildFileUrl(path, ctx)`          | Полный URL файла промоинстанса: `ctx.camp.crm_api_url` + путь (`pc.image`); готовый http(s) — как есть, нет базы/пути → `""` |

### Контекст адаптера (ctx)

Движок передаёт в скрипт второй аргумент `ctx = { camp: CampItem }` — объект
текущей кампании из `config/system/camps.json`, собранный на месте вызова
(`route.ts` — `currentCamp`; SSR — `executeServerDataFeeds(…, camp)` из
`page.tsx`). Адаптеры со старой сигнатурой `transform(data)` совместимы —
лишний аргумент игнорируется. Используется, например, хелпером `buildFileUrl`
для сборки URL файлов промоинстанса: адаптеры
`stats.prize-catalog.execute.response.js` и
`stats.prize-details.execute.response.js` строят `image_url`
(`crm_api_url` + `pc.image`); служебные
`image_source_url`/`catalog_image_source_url` для отображения картинки не
используются — наружу выводятся только текстом.

### Конвертация дат в пояс сервера (request-адаптеры статистики)

Даты `startDate`/`endDate` в `replacements` отчётов подставляются в текст SQL как есть (сервер кавычки не добавляет — обновление 08.10.26), поэтому они должны быть в поясе хранения данных сервера, а не в «универсальном» ISO-мгновении, и уходят закавыченными. Адаптеры `stats.execute.request.js` и `stats.export.request.js` конвертируют их через `toZonedDateTime(value, getApiTimezone())` и оборачивают в кавычки `sqlString(...)`.

**Пример:**

- Вход: `"2026-09-01T00:00:00.000Z"` (браузер отправил Date → JSON → ISO UTC)
- Выход (при `BITRIX_API_TIMEZONE=Europe/Moscow`): `"2026-09-01 03:00:00"`

**Правила:**

1. Пустое значение → `null` — ключ в `replacements` не включается (прежнее поведение «пустые даты не отправляются»)
2. Невалидная дата → возвращается как есть (запрос не ломается)
3. Невалидная таймзона в env (`Intl` бросает `RangeError`) → fallback `Europe/Moscow`
4. Строка собирается через `formatToParts` с `hourCycle: "h23"` — полночь всегда «00», а не «24»
5. Готовая строка оборачивается в одинарные кавычки (`sqlString`) — сервер подставляет значения в SQL текстом и кавычки сам не добавляет; `{{now}}` в SQL отчёта тоже пишется в кавычках (`'{{now}}'`)

**Использование в адаптере:**

```javascript
const start = toZonedDateTime(base.startDate, getApiTimezone());
if (start) {
  result.replacements.startDate = sqlString(start);
}
```

**Границы period-фильтров (`toWallPeriodBound`):**

Фильтры типа `period` («Период регистрации»/«Период покупки»/«Период обработки») работают с календарными днями: FiltersPanel передаёт date-only выбор Calendar (без времени) строкой `'YYYY-MM-DD'` — календарная дата вне поясов, пояс ОС оператора на границы не влияет. Адаптеры `stats.users.execute.request[.avito].js`, `stats.receipts.execute.request.js` и `stats.transactions.execute.request.avito.js` строят границы через `toWallPeriodBound(value, edge, getApiTimezone())` (`edge` — `"from"` или `"to"`):

1. `'YYYY-MM-DD'` → `from` → `'D 00:00:00'`, `to` → `'D 23:59:59'` — выбор «16.11 – 16.11» покрывает все сутки конечного дня (раньше to-граница была полуночью и весь последний день выпадал из выборки);
2. Date/ISO (серверные предвыборы, сохранённые URL до этого контракта) → конвертация `toZonedDateTime` как есть; полночь пояса в `edge: "to"` снапится на `'D 23:59:59'`;
3. явно выбранное время (showTime) уважается; пусто → `null` (ключ не включается); невалид → как есть.

**Реализация в `_shared.js`:**

```javascript
/**
 * Пояс сервера API промо-инстанса для дат подстановки статистических
 * отчётов (replacements.startDate/endDate). Настраивается переменной
 * окружения BITRIX_API_TIMEZONE, по умолчанию — Europe/Moscow.
 */
function getApiTimezone() {
  try {
    return (
      (typeof process !== "undefined" &&
        process.env &&
        process.env.BITRIX_API_TIMEZONE) ||
      "Europe/Moscow"
    );
  } catch (e) {
    return "Europe/Moscow";
  }
}

/**
 * Конвертирует дату (Date | ISO-строка с Z/offset | timestamp) в настенное
 * время заданного пояса в формате "YYYY-MM-DD HH:mm:ss".
 *
 * Пустое значение → null (адаптер не включает ключ в replacements).
 * Невалидная дата → возвращается как есть (не ломаем запрос).
 * Невалидный пояс → fallback на Europe/Moscow (Intl бросает RangeError).
 */
function toZonedDateTime(value, timeZone) {
  if (value === undefined || value === null || value === "") return null;

  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return value;

  const options = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    // h23 — чтобы полночь была "00", а не "24" (hour12: false недостаточно)
    hourCycle: "h23",
  };

  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: timeZone || getApiTimezone(),
    }).formatToParts(date);
  } catch (e) {
    parts = new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: "Europe/Moscow",
    }).formatToParts(date);
  }

  const get = (type) => {
    const p = parts.find((x) => x.type === type);
    return p ? p.value : "";
  };

  return (
    get("year") + "-" + get("month") + "-" + get("day") +
    " " + get("hour") + ":" + get("minute") + ":" + get("second")
  );
}

/**
 * Граница period-фильтра в настенном времени пояса API. edge: "from" —
 * нижняя граница, "to" — верхняя. Контракт FiltersPanel (period): date-only
 * выбор Calendar без времени передаётся строкой 'YYYY-MM-DD' — календарная
 * дата, вне поясов: from → 'D 00:00:00', to → 'D 23:59:59' (весь конечный
 * день включается). Полные значения (Date/ISO — серверные предвыборы,
 * сохранённые URL до этого контракта) конвертируются через toZonedDateTime
 * как есть; полночь пояса в edge "to" снапится на конец дня. Явно выбранное
 * время уважается. Пустое значение → null. Невалидная дата → как есть.
 */
function toWallPeriodBound(value, edge, timeZone) {
  if (value === undefined || value === null || value === "") return null;

  // Календарная дата 'YYYY-MM-DD' — без new Date (он читает такую строку
  // как UTC-полночь): день в поясе хранения начинается в 00:00:00 и
  // заканчивается в 23:59:59
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value + (edge === "to" ? " 23:59:59" : " 00:00:00");
  }

  const wall = toZonedDateTime(value, timeZone);
  if (
    edge === "to" &&
    typeof wall === "string" &&
    /^\d{4}-\d{2}-\d{2} 00:00:00$/.test(wall)
  ) {
    return wall.slice(0, 10) + " 23:59:59";
  }
  return wall;
}

/**
 * Оборачивает значение в одинарные кавычки для подстановки в SQL текстом.
 * Сервер подставляет значения макросов (replacements) в SQL как есть и
 * кавычки сам не добавляет (обновление 08.10.26). Апострофы удваиваются.
 */
function sqlString(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}
```

---

### Стандартный формат ответа

Большинство response-адаптеров используют функцию `transform(source)`, которая преобразует ответ API в формат таблицы:

```javascript
function transform(source) {
  // 1. Преобразуем колонки
  const columns = (source.columns || []).map((col) => ({
    field: col.id,
    header: col.title || col.id,
    sortable: !!col.sortable,
    ...col.props,
  }));

  // 2. Преобразуем строки
  const value = (source.rows || []).map((row) => ({
    ...row.values,
    ...(row.id && { _rowId: row.id }),
  }));

  // 3. Возвращаем итоговый объект
  return {
    value,
    columns,
    totalRecords: source.meta?.total_count ?? value.length,
    // ... другие поля
  };
}
```

---

## API

```typescript
// Главная функция (ctx — опциональный контекст исполнения, см.
// «Контекст адаптера (ctx)»)
function applyAdapter(
  data: any,
  adapter: Adapter,
  ctx?: Record<string, any>,
): Promise<any>;

// Внутренние функции
function applyReplace(data: any, rules: Record<string, ReplaceRule>): any;
function applyJs(
  data: any,
  scriptPath: string,
  ctx?: Record<string, any>,
): Promise<any>;
```

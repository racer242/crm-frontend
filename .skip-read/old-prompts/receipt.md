# Спецификация: карточка одного чека

Два запроса с одним параметром `{{RECEIPT_ID}}`:

| Запрос          | Что отдаёт                                                                           | Форма        |
| --------------- | ------------------------------------------------------------------------------------ | ------------ |
| 1. Шапка чека   | реквизиты, статусы, торговая точка, итоги, участник, модератор, шанс и розыгрыш      | одна строка  |
| 2. Позиции чека | товары чека со сверкой по справочнику GTIN; фильтр по акционности, поиск, сортировка | список строк |

**Почему два.** Число позиций переменное — от одной до нескольких десятков, развернуть их в фиксированные колонки нельзя. Позиции отдаются построчно, каждая позиция — строка результата. Все значения в обоих запросах скалярные, JSON-типов в выдаче нет.

---

## 1. Подстановка

| Макрос           | Смысл                    | Пример значения                          |
| ---------------- | ------------------------ | ---------------------------------------- |
| `{{RECEIPT_ID}}` | UUID чека (`receipt.id`) | `'01a11b99-9159-72ce-b727-f802e4d6bdd8'` |

```javascript
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!UUID_RE.test(raw)) throw new Error("Некорректный UUID чека");
return `'${raw}'`;
```

Запрос 1: `page = 1`, `limit = 1`, макрос используется дважды — в поиске чека и в агрегате по позициям.
Запрос 2: `page`/`limit` по правилу `page = Math.floor(first / limit) + 1`; в SQL нет `LIMIT`/`OFFSET`.

---

## 2. Запрос 1 — шапка чека

### 2.1. SQL

```sql
SELECT
    -- Реквизиты и сумма
    BIN_TO_UUID(r.id)                                AS receipt_id,
    r.fn,
    r.fp,
    r.fd,
    r.md5_hash,
    ROUND(r.sum / 100, 2)                            AS sum_rub,
    r.purchase_at,
    r.purchase_raw,

    -- Состояния
    r.status,
    r.fns_status,
    r.last_fns_check,
    r.refuse_reason,
    dr.name                                          AS refuse_reason_name,
    r.moderator_comment,
    r.moderated_at,

    -- Модератор
    BIN_TO_UUID(r.moderator_id)                      AS moderator_id,
    au.name                                          AS moderator_name,
    au.email                                         AS moderator_email,

    -- Торговая точка
    r.store_inn,
    r.store_name,
    r.region,
    r.city,

    -- Способ загрузки
    r.load_type,
    r.interface,

    -- Фото и сырой ответ ФНС
    (SELECT GROUP_CONCAT(jt.photo ORDER BY jt.ord SEPARATOR ' | ')
       FROM JSON_TABLE(r.photos, '$[*]'
            COLUMNS (ord FOR ORDINALITY, photo VARCHAR(500) PATH '$')) AS jt
    )                                                AS photos_list,
    r.raw_json,

    -- Итоги по позициям
    ROUND(COALESCE(ri_agg.items_sum, 0) / 100, 2)    AS items_sum_rub,
    COALESCE(ri_agg.promo_count, 0)                  AS promo_products_count,
    ROUND(COALESCE(ri_agg.promo_sum, 0) / 100, 2)    AS promo_products_amount,

    -- Участник
    BIN_TO_UUID(r.user_id)                           AS user_id,
    u.participant_code,
    u.email,
    u.phone,
    TRIM(CONCAT_WS(' ', u.last_name, u.first_name, u.third_name)) AS full_name,
    u.status                                         AS owner_status,
    u.created_at                                     AS owner_registered_at,

    -- Шанс и розыгрыш
    BIN_TO_UUID(rc.id)                               AS chance_id,
    rc.status                                        AS chance_status,
    rc.is_winning                                    AS chance_is_winning,
    rc.place                                         AS chance_place,
    BIN_TO_UUID(ra.id)                               AS raffle_id,
    ra.name                                          AS raffle_name,
    ra.type                                          AS raffle_type,
    ra.status                                        AS raffle_status,
    ra.drawn_at                                      AS raffle_drawn_at,

    r.created_at
FROM receipt r
LEFT JOIN `user` u          ON u.id = r.user_id
LEFT JOIN admin_user au     ON au.id = r.moderator_id
LEFT JOIN decline_reason dr ON dr.code = r.refuse_reason
LEFT JOIN raffle_chance rc  ON rc.source = 'receipt' AND rc.source_id = r.id
LEFT JOIN raffle ra         ON ra.id = rc.raffle_id
LEFT JOIN (
    SELECT
        receipt_id,
        SUM(price * quantity)                                        AS items_sum,
        SUM(CASE WHEN accepted = 1 THEN quantity ELSE 0 END)          AS promo_count,
        SUM(CASE WHEN accepted = 1 THEN price * quantity ELSE 0 END)  AS promo_sum
    FROM receipt_item
    WHERE receipt_id = UUID_TO_BIN({{RECEIPT_ID}})
    GROUP BY receipt_id
) ri_agg ON ri_agg.receipt_id = r.id
WHERE r.id = UUID_TO_BIN({{RECEIPT_ID}})
```

### 2.2. Соединения

| Соединение          | Ключ                         | Строк на строку чека |
| ------------------- | ---------------------------- | -------------------- |
| `user u`            | PRIMARY                      | 1                    |
| `admin_user au`     | PRIMARY                      | ≤1                   |
| `decline_reason dr` | UNIQUE `code`                | ≤1                   |
| `raffle_chance rc`  | UNIQUE `(source, source_id)` | ≤1                   |
| `raffle ra`         | PRIMARY                      | ≤1                   |
| `ri_agg`            | агрегат по одному чеку       | ≤1                   |

Строка чека не размножается. Условие `accepted = 1` находится **внутри** агрегата, а не в его `WHERE` — иначе сумма по всем позициям посчиталась бы только по акционным.

### 2.3. Колонки (JSON)

```json
[
  { "name": "receipt_id", "type": "string", "title": "ID чека" },
  { "name": "fn", "type": "string", "title": "ФН" },
  { "name": "fp", "type": "string", "title": "ФП" },
  { "name": "fd", "type": "string", "title": "ФД" },
  { "name": "md5_hash", "type": "string", "title": "Отпечаток дубля" },
  { "name": "sum_rub", "type": "number", "title": "Сумма чека, ₽" },
  { "name": "purchase_at", "type": "datetime", "title": "Дата покупки" },
  {
    "name": "purchase_raw",
    "type": "string",
    "title": "Дата как прислал клиент"
  },

  { "name": "status", "type": "string", "title": "Статус модерации" },
  { "name": "fns_status", "type": "string", "title": "Статус ФНС" },
  {
    "name": "last_fns_check",
    "type": "datetime",
    "title": "Последняя проверка ФНС"
  },
  { "name": "refuse_reason", "type": "string", "title": "Код причины отказа" },
  { "name": "refuse_reason_name", "type": "string", "title": "Причина отказа" },
  {
    "name": "moderator_comment",
    "type": "string",
    "title": "Комментарий модератора"
  },
  { "name": "moderated_at", "type": "datetime", "title": "Дата решения" },

  { "name": "moderator_id", "type": "string", "title": "ID модератора" },
  { "name": "moderator_name", "type": "string", "title": "Модератор" },
  { "name": "moderator_email", "type": "string", "title": "Email модератора" },

  { "name": "store_inn", "type": "string", "title": "ИНН торговой точки" },
  { "name": "store_name", "type": "string", "title": "Торговая точка" },
  { "name": "region", "type": "string", "title": "Регион" },
  { "name": "city", "type": "string", "title": "Город" },

  { "name": "load_type", "type": "string", "title": "Способ загрузки" },
  { "name": "interface", "type": "string", "title": "Интерфейс загрузки" },

  { "name": "photos_list", "type": "string", "title": "Фото чека" },
  {
    "name": "raw_json",
    "type": "string",
    "title": "Сырой ответ ФНС",
    "sensitive": true
  },

  { "name": "items_sum_rub", "type": "number", "title": "Сумма позиций, ₽" },
  {
    "name": "promo_products_count",
    "type": "number",
    "title": "Акционных товаров, шт."
  },
  {
    "name": "promo_products_amount",
    "type": "number",
    "title": "Сумма акционных, ₽"
  },

  { "name": "user_id", "type": "string", "title": "ID участника" },
  { "name": "participant_code", "type": "string", "title": "Код участника" },
  { "name": "email", "type": "string", "title": "Email" },
  { "name": "phone", "type": "string", "title": "Телефон" },
  { "name": "full_name", "type": "string", "title": "ФИО" },
  {
    "name": "owner_status",
    "type": "string",
    "title": "Статус учётной записи"
  },
  {
    "name": "owner_registered_at",
    "type": "datetime",
    "title": "Дата регистрации участника"
  },

  { "name": "chance_id", "type": "string", "title": "ID шанса" },
  { "name": "chance_status", "type": "string", "title": "Статус шанса" },
  {
    "name": "chance_is_winning",
    "type": "boolean",
    "title": "Шанс выигрышный"
  },
  { "name": "chance_place", "type": "number", "title": "Место в розыгрыше" },
  { "name": "raffle_id", "type": "string", "title": "ID розыгрыша" },
  { "name": "raffle_name", "type": "string", "title": "Розыгрыш" },
  { "name": "raffle_type", "type": "string", "title": "Тип розыгрыша" },
  { "name": "raffle_status", "type": "string", "title": "Статус розыгрыша" },
  { "name": "raffle_drawn_at", "type": "datetime", "title": "Дата розыгрыша" },

  { "name": "created_at", "type": "datetime", "title": "Дата загрузки чека" }
]
```

---

## 3. Запрос 2 — позиции чека

### 3.1. Подстановки

| Макрос                           | Смысл                            |
| -------------------------------- | -------------------------------- |
| `{{RECEIPT_ID}}`                 | UUID чека, с кавычками           |
| `{{ACCEPTED_FILTER}}`            | условие по акционности или пусто |
| `{{SEARCH_FILTER}}`              | условие поиска или пусто         |
| `{{ORDER_BY}}` / `{{ORDER_DIR}}` | сортировка из белого списка      |

### 3.2. SQL

```sql
SELECT
    BIN_TO_UUID(ri.id)                        AS item_id,
    ri.name                                   AS product_name,
    ri.gtin,
    ri.quantity,
    ROUND(ri.price / 100, 2)                  AS price_rub,
    ROUND(ri.price * ri.quantity / 100, 2)    AS sum_rub,
    ri.accepted,
    gp.name                                   AS production_name,
    gp.trade_item_category                    AS production_category,
    gp.is_active                              AS production_is_active
FROM receipt_item ri
LEFT JOIN gtin_production gp ON gp.gtin = ri.gtin
WHERE ri.receipt_id = UUID_TO_BIN({{RECEIPT_ID}})
  {{ACCEPTED_FILTER}}
  {{SEARCH_FILTER}}
ORDER BY {{ORDER_BY}} {{ORDER_DIR}}
```

`gp` — по уникальному `gtin`, не более одной строки на позицию. Сверка объясняет отказ: GTIN отсутствует в справочнике (`production_name IS NULL`) либо погашен (`production_is_active = 0`).

### 3.3. Колонки (JSON)

```json
[
  {
    "name": "item_id",
    "type": "string",
    "title": "ID позиции",
    "sortable": true
  },
  {
    "name": "product_name",
    "type": "string",
    "title": "Название",
    "sortable": true
  },
  { "name": "gtin", "type": "string", "title": "GTIN", "sortable": true },
  { "name": "quantity", "type": "number", "title": "Кол-во", "sortable": true },
  {
    "name": "price_rub",
    "type": "number",
    "title": "Цена единицы, ₽",
    "sortable": true
  },
  {
    "name": "sum_rub",
    "type": "number",
    "title": "Сумма, ₽",
    "sortable": true
  },
  {
    "name": "accepted",
    "type": "boolean",
    "title": "Зачтена как акционная",
    "sortable": true
  },
  {
    "name": "production_name",
    "type": "string",
    "title": "Название в справочнике",
    "sortable": true
  },
  {
    "name": "production_category",
    "type": "string",
    "title": "Категория в справочнике",
    "sortable": true
  },
  {
    "name": "production_is_active",
    "type": "boolean",
    "title": "GTIN активен в справочнике",
    "sortable": true
  }
]
```

### 3.4. Маппинг сортировки

```json
{
  "item_id": "ri.id",
  "product_name": "ri.name",
  "gtin": "ri.gtin",
  "quantity": "ri.quantity",
  "price_rub": "ri.price",
  "sum_rub": "ri.price * ri.quantity",
  "accepted": "ri.accepted",
  "production_name": "gp.name",
  "production_category": "gp.trade_item_category",
  "production_is_active": "gp.is_active"
}
```

```javascript
const DEFAULT_SORT = "accepted";

function buildOrderMacros(sort, direction, mapping) {
  const expr = sort && mapping[sort] ? mapping[sort] : mapping[DEFAULT_SORT];
  return { ORDER_BY: expr, ORDER_DIR: direction === 1 ? "ASC" : "DESC" };
}
```

Дефолт — `accepted DESC`: зачтённые позиции сверху.

### 3.5. Фильтр (JSON)

```json
[
  {
    "id": "accepted",
    "name": "Акционный товар",
    "type": "options",
    "opts": ["Не акционный", "Акционный"],
    "mapping": { "0": 0, "1": 1 }
  }
]
```

Значения маппинга числовые, подставляются без кавычек:

```javascript
const sel = value
  .map((v, i) => (v ? mapping[i] : null))
  .filter((v) => v !== null);
if (sel.length === 0 || sel.length === Object.keys(mapping).length) return "";
return `AND ri.accepted IN (${sel.join(", ")})`;
```

- Ничего не выбрано или выбрано всё → макрос пустой.
- «Акционный» → `AND ri.accepted IN (1)`.
- «Не акционный» → `AND ri.accepted IN (0)`.

### 3.6. Поиск

**Поля:** `item_id` (UUID позиции), `product_name`, `gtin`, `production_name`, `production_category`.

```javascript
if (!search || !search.trim()) return "";
const e = search.replace(/[%_']/g, "\\$&");
return `AND (
  BIN_TO_UUID(ri.id) LIKE '%${e}%' OR
  ri.name LIKE '%${e}%' OR
  ri.gtin LIKE '%${e}%' OR
  gp.name LIKE '%${e}%' OR
  gp.trade_item_category LIKE '%${e}%'
)`;
```

Сравнение регистронезависимое (`utf8mb4_unicode_ci`).

### 3.7. Примеры объектов макросов (JSON)

Только акционные позиции, по названию:

```json
{
  "RECEIPT_ID": "'01a11b99-9159-72ce-b727-f802e4d6bdd8'",
  "ACCEPTED_FILTER": "AND ri.accepted IN (1)",
  "SEARCH_FILTER": "",
  "ORDER_BY": "ri.name",
  "ORDER_DIR": "ASC"
}
```

Разбор незачтённых позиций с поиском:

```json
{
  "RECEIPT_ID": "'01a11b99-9159-72ce-b727-f802e4d6bdd8'",
  "ACCEPTED_FILTER": "AND ri.accepted IN (0)",
  "SEARCH_FILTER": "AND (BIN_TO_UUID(ri.id) LIKE '%монитор%' OR ri.name LIKE '%монитор%' OR ri.gtin LIKE '%монитор%' OR gp.name LIKE '%монитор%' OR gp.trade_item_category LIKE '%монитор%')",
  "ORDER_BY": "ri.name",
  "ORDER_DIR": "ASC"
}
```

Все позиции, дефолтная сортировка:

```json
{
  "RECEIPT_ID": "'01a11b99-9159-72ce-b727-f802e4d6bdd8'",
  "ACCEPTED_FILTER": "",
  "SEARCH_FILTER": "",
  "ORDER_BY": "ri.accepted",
  "ORDER_DIR": "DESC"
}
```

---

## 4. Фото чека

`photos` в БД — JSON-массив, в выдаче — скалярная строка с разделителем `|`, порядок сохраняется через `FOR ORDINALITY`. Публичных адресов файлов в таблице нет: URL собирает слой выдачи по маршруту приложения.

```javascript
receipt.photos = (receipt.photos_list ?? "")
  .split(" | ")
  .filter(Boolean)
  .map((name) => ({ name, url: renderRoute(RECEIPT_PHOTO_ROUTE, { name }) }));
```

Если диагностика (раздел 7) покажет, что в `photos` лежат готовые относительные пути, а не имена, — отдавать их как есть, без сборки маршрута.

---

## 5. Преобразование ответа

### 5.1. Типы значений

| Тип БД                                            | Тип в объекте       | Правило                                                                                                |
| ------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------ |
| `BINARY(16)`                                      | `string`            | `BIN_TO_UUID()` в SQL                                                                                  |
| `INT` (копейки: `sum`, `price`)                   | `number`            | /100, `ROUND(...,2)`                                                                                   |
| `INT` (количество, место)                         | `number`            | как есть                                                                                               |
| `TINYINT` (`accepted`, `is_active`, `is_winning`) | `boolean`           | `1`/`0` → `true`/`false`; **`NULL` сохраняется**                                                       |
| `DATETIME`                                        | `string`            | ISO-8601 `YYYY-MM-DDTHH:MM:SS+03:00`; даты МСК, без конвертации                                        |
| `JSON` в БД (`photos`)                            | `string`            | развёрнут в строку с разделителем                                                                      |
| `LONGTEXT` (`raw_json`, `moderator_comment`)      | `string`            | как есть                                                                                               |
| `VARCHAR` (enum)                                  | `string` + `_label` | `status_label`, `fns_status_label`, `chance_status_label`, `raffle_status_label`, `owner_status_label` |
| `NULL`                                            | `null`              | в JSON                                                                                                 |

### 5.2. Шапка — один объект

```javascript
const row = result.rows[0];
if (!row) return null; // чек не найден → 404

const receipt = transformRow(row); // ключи = columns[].name

receipt.moderator_label =
  receipt.moderator_name ?? receipt.moderator_email ?? null;
```

`meta` не формируется; `pagination.total_items` — только признак наличия записи.

### 5.3. Позиции — список

```javascript
rows = result.rows.map((row, i) => ({
  id: (pagination.page - 1) * pagination.limit + i + 1,
  values: transformRow(row),
}));

meta = {
  total_count: pagination.total_items,
  first: (pagination.page - 1) * pagination.limit,
  limit: pagination.limit,
  sort: request.sort,
  direction: request.direction === 1 ? "asc" : "desc",
};
```

`filters` возвращаются с текущими `value`, для `options` — с `opts` и `type`.

### 5.4. Словари

**`status`** (модерация): `CHECKING` — На проверке, `ACCEPTED` — Принят, `REFUSED` — Отклонён, `SUSPENDED` — Отложен, `NEED_PHOTO` — Требуется загрузка фото.

**`fns_status`**: `no_check` — Не проверен, `wait` — Ожидает ФНС, `wrong` — Не найден в ФНС, `correct` — Чек корректный.

**`chance_status`**: `FREE` — Свободен, `BOOKED` — Забронирован розыгрышем, `PLAYED` — Разыгран.

**`raffle_status`**: `DRAFT` — Черновик, `IN_PROGRESS` — В процессе, `COMPLETED` — Завершён, `PUBLISHED` — Опубликован, `ANNULLED` — Аннулирован.

**`owner_status`**: `active` — Активна, `blocked` — Заблокирована, `deleted` — Удалена.

`chance_is_winning` — трёхзначное по смыслу: `null` — ещё не разыгран, `true` — выигрышный, `false` — проигрышный. Не приводить `null` к `false`.

---

## 6. Нюансы

### Даты и реквизиты

1. **Две даты разные.** `purchase_at` — дата покупки с чека, по ней чек относится к периоду акции; `created_at` — момент загрузки в систему. Модерация идёт днями, расхождение нормально.
2. **Секунды обнуляются.** При регистрации участником `purchase_at` пишется с нулевыми секундами, а в ФНС уходит дословно. Для сверки с ФНС точность до минут.
3. **`purchase_raw` — диагностика неполадок.** Метка `Z` в конце означает, что клиент нормализовал время в UTC — такой чек в ФНС не найдётся. `NULL` у записей до 17.09.2026. Показывать рядом с `purchase_at`, при наличии `Z` — предупреждение.
4. **`md5_hash` = md5(fn.fd.fp)** — сумма и время в отпечаток не входят, дубли определяются только реквизитами.

### Статусы и решение

5. **Два статуса независимы:** `status` — решение модерации, `fns_status` — результат проверки в ФНС (её ведёт CRM). Комбинация «Принят + Не найден в ФНС» штатна и требует разбора.
6. **`refuse_reason` — код**, название из `decline_reason`. Соединение намеренно без фильтра `is_active`: у старого чека причина может быть погашена, название всё равно нужно показать.
7. **Модератор может быть пустым.** `moderator_id` — `ON DELETE SET NULL`, и для решений не из админки он не заполняется. `moderated_at` и `moderator_comment` при этом могут быть заполнены — это не рассогласование. `moderator_name` в `admin_user` — `DEFAULT NULL`, поэтому отображаемое имя собирается с подстановкой `email`.

### Две суммы и итоги

8. **`sum_rub` и `items_sum_rub` — разные источники.** Первая из реквизитов чека (`receipt.sum`, то, что ушло в ФНС), вторая — сумма `price × quantity` по всем позициям. Расхождение — диагностический признак: неполный разбор позиций, скидки, округления. В норме совпадают.
9. **`price` может быть `NULL`** (`DEFAULT NULL` в DDL). Такая позиция в `SUM(price * quantity)` не участвует — MySQL пропускает `NULL`, поэтому `items_sum_rub` окажется заниженной. Это отсутствие цены в данных, а не ошибка расчёта. В количестве акционных такая позиция при этом участвует.
10. **Итоги в шапке не зависят от фильтра и поиска позиций** — считаются по всему чеку. При активном фильтре сумма видимых строк может не совпадать с итогом в шапке; это не рассогласование.

### Позиции и сверка

11. **Фильтр по акционности работает по флагу сверки**, а не по наличию GTIN в справочнике. Комбинация «Не акционный» + заполненный `production_name` при `production_is_active = 1` — повод проверить логику сверки; `production_name IS NULL` объясняет отказ отсутствием товара в справочнике.
12. **Поиск по справочнику и позиции без GTIN.** У позиции с `gtin = NULL` поля `production_*` пустые, по ним она не найдётся — но найдётся по `product_name` и `item_id`. Это ожидаемо.

### Шанс и розыгрыш

13. **Пустой блок шанса — не ошибка.** Шанс появляется у принятого чека; у отклонённого или находящегося на проверке его нет — все `chance_*` и `raffle_*` будут `null`.
14. **Шанс может быть без розыгрыша.** `raffle_chance.raffle_id` nullable: шанс создан, но ещё не забронирован — `chance_*` заполнены, `raffle_*` пусты.
15. **`chance_place` сейчас `NULL`** в текущих данных — заполнится, когда CRM начнёт проставлять места.
16. **Связь чека с шансом** — по паре `(source='receipt', source_id = receipt.id)`. Следует из смысла `source_id`, но прямо в схеме не зафиксировано; проверка в разделе 7.

### Доступ и объём

17. **`raw_json` — сырой ответ ФНС**, объёмный и служебный: показывать в свёрнутом блоке, доступ — административной роли, в массовые выгрузки не включать.
18. **`photos_list` — служебные имена файлов**, наружу показываются превью по маршруту приложения, не имена.
19. **Персональные данные не входят.** `user_extended` и `user_documents` в карточку чека не подтягиваются — для разбора чека они не нужны.
20. **Дубли по реквизитам** при необходимости — отдельный запрос: `WHERE r.md5_hash = {{MD5_HASH}} AND r.id <> UUID_TO_BIN({{RECEIPT_ID}})`. В карточку не встроено, чтобы не тянуть второй список.
21. **`load_type` и `interface`** — способ и интерфейс загрузки; перечня значений в схеме нет, отдаются как есть.

---

## 7. Диагностика перед внедрением

**Структура `photos`** — массив строк или массив объектов:

```sql
SELECT BIN_TO_UUID(id) AS receipt_id, photos
FROM receipt
WHERE JSON_LENGTH(photos) > 0
LIMIT 5;
```

Если объекты — заменить путь в `JSON_TABLE` на нужный ключ, например `photo VARCHAR(500) PATH '$.name'`, и добавить остальные поля по тому же образцу.

**Связь чека и шанса** — подтверждение `source_id`:

```sql
SELECT
    BIN_TO_UUID(rc.id)        AS chance_id,
    BIN_TO_UUID(rc.source_id) AS source_id,
    BIN_TO_UUID(r.id)         AS matched_receipt_id,
    rc.status
FROM raffle_chance rc
LEFT JOIN receipt r ON r.id = rc.source_id
WHERE rc.source = 'receipt'
LIMIT 10;
```

Заполненный `matched_receipt_id` во всех строках — связь верна, соединение в запросе 1 корректно.

Меняем модерацию чека

Вернемся к странице модерации чека. /mgmt/receipts/[id]

ну плохо тут всё.

по порядку:

1. Список продуктов. Верни как было до твоих исправлений. Было хорошо, красиво, с полями, с фильтрами, с поиском, с сортировкой. Теперь ничего не работает. Ужасно. Какието кривые поля. Вернуть назад как было!

2. Информация о чеке. Вернуть назад как было! Никаких изменений здесь не делать! Было очень хорошо, стало - ужастно.

3. Панель "Модерация" - самая первая в правой части узких панелей.
   В этой панели ничего не меняем- все норм.

4. Ниже панели модерации - панель Участник. Ничего не меняем - норм

5. QR - переносим в Информация о чеке (а панель QR чека удаляем). Изменить порядок вывода полей (речь идет о порядке который мы вернули из того что было ранее - корректного).
   id чека (пром.), статус (переименовать в "статус модерации"), статус ФНС, Дата регистрации, Сумма акционных продуктов, ИНН магазина, Адрес магазина, QR, дата покупки (вместе со временем), сумма общая (переименовать сумма на чеке), фн, фд, фп

6. ниже панели участник - панель "Фото чека" - на нем фото в размере под панель, при нажатии - полноэкранный просмотр.

7. ниже - Редактировать фискальные данные - и тут поля ввода Дата на чеке, Время на чеке, Сумма на чеке, ФН, ФД, ФП, кнопка "применить".

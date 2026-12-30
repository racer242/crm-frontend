# CRM Platform — Metadata-Driven UI

Универсальная CRM-платформа с архитектурой **Metadata-Driven UI**, где вся структура, внешний вид и поведение приложения описываются в JSON-конфигурации, а не жёстко кодируются.

## Архитектура

Система состоит из трёх частей:

| Компонент                     | Описание                                                                    |
| ----------------------------- | --------------------------------------------------------------------------- |
| **Чертеж (Blueprint)**        | JSON-конфигурация (`config/crm-config.json`), описывающая всю структуру CRM |
| **Движок (Engine)**           | Next.js-приложение, читающее конфигурацию и строящее интерфейс              |
| **Источник данных (Backend)** | Поддержка двух каналов: управляющий бэкенд (JWT) и промо-инстансы (HMAC-SHA256 подпись) |

## Иерархия элементов

```
App (приложение)
 └── Page (страница)
      └── Section (секция)
           └── Block (блок)
                └── Component (компонент PrimeReact)
```

Каждый элемент имеет уникальный ID, состояние (state) и специфичные параметры.

## Технологический стек

- **Next.js 16** — App Router, динамический роутинг `[[...slug]]`, серверный рендеринг
- **TypeScript** — полная типизация
- **PrimeReact** — UI-компоненты (40+ типов)
- **PrimeFlex** — CSS-утилиты
- **PrimeIcons** — иконки
- **chart.js** — графики и диаграммы
- **$RefParser** — разрешение `$ref` в конфигурации
- **jose** — JWT верификация и создание токенов
- **crypto** — HMAC-SHA256 подпись запросов к промо-инстансам
- **1С Битрикс** — источник пользователей для авторизации
- Собственная тема **crm-theme** — генерируется скриптом `tmp/gen-crm-theme.js`
  из `lara-light-indigo` по дизайн-токенам прототипа (бренд #3300FF, фон #E6F7FF,
  шрифт Onest); прототипный слой — `src/app/styles/crm-prototype.css`.
  Типографика и контролы выровнены с прототипом: фиксированная база 14px,
  интерлайн 20px, кнопки 40px (compact 32px, вес 600/500), заголовки таблиц
  500 12/16, мелкий текст 12px; secondary-кнопки — нейтральный «ghost»
  (белая, рамка #BED6E7). Главное меню — тёмный рейл прототипа (#0E0E1A,
  белый SVG-логотип прототипа (блок 48×36, знак 28×27, отступы по периметру),
  рейл-плитки 80px: иконка сверху в плитке-боксе на всю ширину кнопки,
  подпись под ней (пункт ~62px), hover — подсветка бокса иконки,
  активный раздел — брендовая
  плитка только на иконке (лейбл белым под ней, строка прозрачна),
  без складывания; мобильная шторка — строковые пункты с плашкой на всю
  строку); топ-панель
  выровнена по контейнеру контента (max-width 1360px,
  те же горизонтальные отступы), выбор кампании — серое поле (#f8f9fc,
  как поиск прототипа) с поведением поля ввода: рамка #bed6e7, hover —
  брендовый бордер, открытое состояние — бордер + кольцо; попапы кампании
  и юзер-меню — панель как список выбора прототипа (радиус 8px, рамка
  #bed6e7, отступ 4px со всех сторон, зазор 4px под триггером, пункты
  36px со скруглением 4px, наведение/фокус — плашка #e9e3ff с брендовым
  текстом; в юзер-меню — аватар со сводкой); единый вид оверлеев-списков
  по всему приложению — дропдауны (Dropdown/MultiSelect/Select), popup-меню
  и подменю таб-меню используют ту же панель (радиус 8px, рамка #bed6e7,
  отступ 4px, зазор 4px под триггером, пункты 36px/4px с плашкой #e9e3ff
  при наведении/фокусе/выборе); ширина панелей — по стандартному алгоритму
  компонента (меню — по контенту, дропдаун — не уже триггера), пункты
  в одну строку; popup-меню топбара при смене брейкпоинта перепривязываются
  к видимой кнопке-триггеру, а не улетают в угол экрана;
  таб-меню — иконки брендовые, активный таб подсвечен праймари с инверсией
  текста/иконки (в т.ч. при наведении); скругления оверлеев: меню/тосты
  12px, диалоги/панели 20px, дропдауны 8px. Инфо-карточки страницы
  «Участник» — тона KPI-карточек прототипа (#36C0F7, #59D0D6, #D458FF,
  #FF739F; «Баллы»/«Призы» — общий #9378FF) с чернильным текстом #090911.
  Конфигурации страниц стилевых инструкций не содержат (кроме явных цветов
  карточек на странице «Участник» и состава меню navbar.json).

## Структура проекта

```
├── config/
│   ├── crm-config.json          # Главная конфигурация CRM (Blueprint)
│   ├── pages/                   # Конфигурации страниц (promo-instance/ — промо-инстанс, crm-management/ — CRM-управление)
│   ├── menus/                   # Конфигурации меню (navbar)
│   ├── adapters/                # JS-адаптеры данных
│   └── system/                  # Системные конфиги (api-routes, camps, adapters)
├── src/
│   ├── types/                   # Система типов (+ auth.ts)
│   ├── auth/                    # Сервисы авторизации (JWT, cookies, Bitrix API)
│   │   ├── constants.ts         # Cookie keys, lifetimes, protected/guest routes
│   │   ├── bitrixClient.ts      # HTTP клиент для 1С Битрикс
│   │   ├── tokenService.ts      # JWT верификация / декодирование через jose
│   │   ├── cookieService.ts     # Установка/удаление httpOnly cookies
│   │   ├── getServerUser.ts     # Серверный хелпер для Server Components
│   │   └── AuthContext.tsx      # React Context (AuthProvider + useAuth)
│   ├── core/                    # Ядро платформы (StateManager, CommandExecutor, MacroEngine, Linkage...)
│   ├── engine/                  # Рендер-движок (AppEngine, PageRenderer, ComponentRenderer...)
│   ├── utils/                   # Общие утилиты
│   ├── proxy.ts                 # Proxy (бывш. middleware) — проверка JWT, refresh, редиректы
│   └── app/
│       ├── layout.tsx           # Корневой layout с PrimeReactProvider + AuthProvider
│       ├── globals.css          # Минимальные CSS-reset
│       ├── [[...slug]]/page.tsx # Динамический роутер
│       ├── api/[...route]/route.ts     # API Router (проксирование запросов)
│       ├── api/auth/[...auth]/route.ts # Auth API (login, refresh, logout)
│       └── login/page.tsx       # Страница логина
└── docs/                        # Документация
```

---

## Конфигурация Next.js (`next.config.ts`)

- `output: "standalone"` — минимальный production-образ для Docker.
- `experimental.serverComponentsHmrCache: false` — отключает кэширование `fetch`-ответов в Server Components между HMR-обновлениями в dev. При включённом по умолчанию кэше `router.refresh()` (команда `refresh`, кнопки «Обновить», onSuccess-цепочки) получал те же закэшированные данные SSR-фидов — страница не обновлялась до полной перезагрузки (кэш очищается только навигацией или F5). Дополнительно SSR-фиды запрашиваются с `cache: "no-store"` (`src/core/DataFeedServerService.ts`).

---

# Ключевые возможности платформы

## 1. Система состояний (StateManager)

Каждый элемент имеет собственное состояние (`state`), доступное по пути: `dashboard.mainContent.statsCard.state.data`.

| Возможность                       | Описание                                 |
| --------------------------------- | ---------------------------------------- |
| `getState` / `getStateField`      | Чтение состояния (вложенные через точку) |
| `setState` / `setStateField`      | Полная замена / установка поля           |
| `mergeState`                      | Частичное обновление (shallow merge)     |
| `clearState` / `toggleStateField` | Очистка / переключение boolean           |
| `subscribe`                       | Подписка на изменения                    |

→ Полное описание: [docs/architecture-reference.md](docs/architecture-reference.md#statemanager--управление-состоянием)

## 2. Система линковки (Linkage)

Реактивная связь свойств компонентов с состояниями через формат `@ELEMENT_ID.state.PATH`.

| Формат                   | Описание                          |
| ------------------------ | --------------------------------- |
| `@ELEMENT_ID.state.PATH` | Линковка к state элемента         |
| `@state.PATH`            | Линковка к state текущей страницы |

Изменение state автоматически обновляет привязанные компоненты через хук `useComponentBindings`.

→ Полное описание: [docs/linkage-reference.md](docs/linkage-reference.md)

## 3. Система макросов (MacroEngine)

Динамическая подстановка данных в URL, команды, данные запросов.

**Формат:** `{$PREFIX.PATH.TO.FIELD}`

| Префикс                        | Описание                       | Сервер | Клиент |
| ------------------------------ | ------------------------------ | :----: | :----: |
| `{$ELEMENT_ID.state.PATH}`     | State элемента                 |   ✅   |   ✅   |
| `{$state.PATH}`                | State страницы                 |   ✅   |   ✅   |
| `{$config.PATH}`               | Конфиг приложения              |   ✅   |   ✅   |
| `{$location.*}`                | URL, slug, params, routeParams |   ✅   |   ✅   |
| `{$now.*}`                     | Дата/время                     |   ✅   |   ✅   |
| `{$todayStart}` / `{$todayEnd}` | Границы текущего дня (ISO)    |   ✅   |   ✅   |
| `{$currentWeekStart}` / `{$currentWeekEnd}` | Границы текущей недели Пн–Вс (ISO) |   ✅   |   ✅   |
| `{$math.*}`                    | random, GUID, UUID             |   ✅   |   ✅   |
| `{$device.*}` / `{$browser.*}` | Платформа, User-Agent          |   ✅   |   ✅   |
| `{$env.VAR}`                   | Переменные окружения           |   ✅   |   ✅   |

**Особенности:**

- Одиночный макрос сохраняет тип (Object, Boolean, Number, String)
- Несколько макросов в строке — конкатенация
- Рекурсивная подстановка (лимит `maxRecursion`)
- Обработка вложенных объектов и массивов

→ Полное описание: [docs/macros-reference.md](docs/macros-reference.md)

## 4. Система команд (CommandExecutor)

Команды привязываются к событиям компонентов (`onClick`, `onChange`, `onLoad`) и выполняют действия.

| Команда                                                                  | Описание                                  |
| ------------------------------------------------------------------------ | ----------------------------------------- |
| `setProperty` / `setState` / `mergeState`                                | Запись / замена / слияние state           |
| `setPathParams` / `mergePathParams` / `setPathParam` / `removePathParam` | Управление path-параметрами по индексу    |
| `clearState` / `toggleProperty`                                          | Очистка / переключение boolean            |
| `sendRequest`                                                            | HTTP-запрос к API                         |
| `showToast`                                                              | Toast-уведомление                         |
| `navigate`                                                               | Переход по URL                            |
| `confirm`                                                                | Диалог подтверждения (onConfirm/onCancel) |
| `sequence` / `delay`                                                     | Последовательность / пауза                |
| `log`                                                                    | Логирование                               |
| `setUrlParams` / `setUrlParam` / `removeUrlParam`                        | Управление URL параметрами                |
| `setToLocalStorage` / `getFromLocalStorage` / `removeFromLocalStorage`   | localStorage браузера (key/value/target)  |
| `refresh`                                                                | Обновление страницы                       |

**Источники данных:** `event.value`, `event.field`, `elementId.state.field`, `state.field`

**Целевые пути:** `state.field`, `elementId.state.field`, `field` (триггер)

→ Полное описание: [docs/commands-reference.md](docs/commands-reference.md)

## 5. Форматирование данных

Команды поддерживают форматирование через `format` в `params` (после макросов, перед записью в state).

| Тип             | Функция              | Входной тип          | Пример                     |
| --------------- | -------------------- | -------------------- | -------------------------- |
| `Date` / `Time` | `DateTimeFormat`     | Date, string, number | `"15 января 2025 г."`      |
| `Number`        | `NumberFormat`       | number               | `"1 234,56"`               |
| `Currency`      | `NumberFormat`       | number               | `"1 234,56 ₽"`             |
| `RelativeTime`  | `RelativeTimeFormat` | number               | `"вчера"`                  |
| `List`          | `ListFormat`         | string[]             | `"A, B и C"`               |
| `Plural`        | `PluralRules`        | number               | `"one"`, `"few"`, `"many"` |

Поддержка вложенных свойств: `data.amount`, `items.date`.

→ Полное описание: [docs/data-format-reference.md](docs/data-format-reference.md)

## 6. External API Data Feed

Загрузка данных из внешних API при загрузке страницы и по событиям.

| Режим                                           | Описание                            |
| ----------------------------------------------- | ----------------------------------- |
| **Server-side** (`dataFeed` в конфиге страницы) | Запросы API при загрузке на сервере |
| **Client-side** (`sendRequest` команда)         | Запросы API из событий              |
| **API Router** (`/api/[route]`)                 | Проксирование через сервер          |

**Формат запроса:**

```json
{
  "url": "URL/TO/API/ENDPOINT",
  "method": "GET/POST/PUT/PATCH/DELETE",
  "data": { "key": "value" },
  "target": "[ELEMENT_ID.]state[.PATH.TO.FIELD]",
  "adapter": "stats.replace"
}
```

**dataInit** — серверная инициализация state из URL/конфига (восстановление
UI-состояния списков при открытии страницы по ссылке: поиск, сортировка,
фильтры). Правила записей (`parse`, `priority`, `method`) исполняются на
сервере в page.tsx: merge-значения вливаются в результаты серверных фидов, и
в `initialDataFeed` клиент получает полностью готовую очередь на перезапись.
Опции: `parse: "json"` (URL-параметр — сырая строка → JSON; не-JSON остаётся
строкой), `priority: "feed"` (применить после фидов, поверх фидового state) и
`method: "merge"` (умный мердж с результатом фида, на который указывает
target: объекты — по ключам, массивы — join по полю `id`; параметра нет в
URL — дефолт не затирается). Данные таблицы при SSR-обновлении фильтруются
теми же значениями: request-адаптеры списков (`stats.*.execute.request`,
`mgmt.receipts.get.request`)
принимают `filters` и массивом, и JSON-строкой URL-параметра. Подробности —
`docs/config-reference.md` (§ dataInit).

Сохранение состояния списковых страниц (обновление 30.12.26): на всех
списковых страницах с фильтрами/сортировкой (Участники, Чеки, Модерация
чеков, Призы, Каталог призов, Акты, Сообщения, Отчёты, Запросы и списки
карточки участника — Чеки/Призы/Баллы участника) состояние фильтров и
сортировки сохраняется автоматически — URL-снимок в localStorage с ключом
`pageState_{$location.pathname}_{$cookie.camp_id}_{$cookie.user_data.id}`
(скоуп «страница + кампания + пользователь»); ручная схема с кнопками
«Сохранить состояние»/«Загрузить сохранённое» (`savedQuery`) удалена.
В шапке осталась одна кнопка «Сбросить сохранённое состояние»
(`pi pi-filter-slash`, видна при `@state.savedUrl`). Без сохранения:
«Статистика», карточки чеков и списки без фильтров/сортировки
(`raffles`, `user-acts`/`user-log`/`user-messages`/`user-products`/
`user-docs`) — сохранять нечего. См. `docs/config-reference.md`
(§ «Сохранение состояния списковых страниц»).

Механика схемы (введена на «Модерации чеков» 26.11.26, на все списковые
страницы распространена 30.12.26): **универсальная URL-схема**, единственный
источник истины — query-строка URL.
Любое изменение (чипы, панель фильтров, сортировка, пагинация, поиск) идёт
через шорткат `requestReceipts`: `sendRequest` → `mergeUrlParams` (pushState)
→ автосохранение: `state.savedUrl =
"{$location.pathname}{$location.search}"` с format-правилом `RemoveUrlParams`
(`props: ["first", "rows", "search", "sortField", "sortOrder", "filters"]` +
карта `values` с дефолтами страницы — универсальное правило движка,
data-format-reference §9: снимок в LS без пагинации и поиска, а сортировка и
фильтры вырезаются, только если равны дефолтам (иначе дефолтная сортировка,
которую mergeUrlParams пишет в URL при любом запросе, считалась бы
«изменённым состоянием»); живой URL не трогается — deep-link остаётся
полным) → guard `setProperty state.savedUrl =
""` с `condition {value, equals: "{$location.pathname}"}` — если после
зачистки снимок совпал с чистым pathname (в URL были только пагинация/поиск),
состояние считается пустым: поиск снимком не является, устаревшая запись LS
затирается пустой строкой и кнопка сброса не появляется →
`setToLocalStorage` с ключом
`pageState_{$location.pathname}_{$cookie.camp_id}_{$cookie.user_data.id}` —
весь URL целиком (кроме исключённых правилом параметров), без перечисления
полей «что сохранять»; кнопка сброса появляется сразу после первого изменения
фильтров или сортировки (не поиска). Restore ведёт на зачищенный URL —
SSR восстанавливает фильтры и сортировку, пагинация стартует с первой
страницы, поиск пуст. «Сбросить сохранённое состояние»
(`pi pi-filter-slash`, `visible: "@state.savedUrl"`): `removeFromLocalStorage`,
`savedUrl=""`, `navigate` на чистый `{$location.pathname}` — SSR отдаёт
дефолт, `state.receipts.*` (фильтры, сортировка, пагинация, поиск)
перезаписывается мерджем результата фида. Восстановление — `events.onLoad`
(5 команд): `setProperty pageStateKey` → `getFromLocalStorage` →
`state.savedUrl` → копия в `state.restoreUrl` (только при пустом URL-поиске —
deep-link приоритетен, а после restore-навигации URL всегда с параметрами) →
защитная очистка `restoreUrl`, если он совпал с действительным URL
(`condition {value, equals}`) → `navigate "{$state.restoreUrl}"` только при
непустом restoreUrl. Раньше navigate на тот же URL выполнялся повторно и
страница зацикливалась (Next в этой версии не дедуплицирует push того же
адреса). Дальше работает существующий deep-link-механизм: SSR пересчитывает
dataInit/фиды из сохранённой query-строки. Тостов нет (StrictMode в dev
дважды исполняет onLoad — оба navigate отсечены guard'ом — безвредно). Рядом с поиском — два дропдауна («Статус
модерации», «Статус ФНС», фиксированная ширина `w-14rem` — `"inline": "true"`
+ `flex-grow-0 flex-shrink-0` снимают движковый `field w-full`, тянется
только строка поиска `flex-1 min-w-0`) с `options` из
`@state.receipts.filter_options.moderation_status`/`...fns_status`:
response-адаптер строит универсальный map `filter_options` — opts **всех**
options-фильтров мета по их id, строки как есть в порядке сервера
(`retail_chain` и будущие options-фильтры — автоматически; опции plain-
строки, поэтому `optionLabel`/`optionValue` не задаются, `event.value` —
строка из opts). Оба дропдауна статусов проводятся (обновление 26.11.26):
`value: "@state.receipts.moderation_status_value"` /
`"@state.receipts.fns_status_value"` (в `state.receipts` инициализированы
`""`), `onChange` — `setProperty state.receipts.<id>_value ← event.value` →
шорткат `requestReceipts`, в data которого — `moderation_status_value`,
`fns_status_value` (state-значения) и `filters_raw` (тот же
`{$state.receipts.filters}`: формат вырезает `opts` из `filters` до
адаптера, а на `filters_raw` правил нет; в сам запрос поле не попадает —
адаптер формирует выход сам). Дисплей дропдауна идёт от эхо фильтра
панели, смена в дропдауне заменяет вывод своего фильтра; при мульти-выборе
панели дропдаун показывает первый выбранный и на мульти не влияет;
словари opts двух дропдаунов не пересекаются — событие одного не подставляет
другой. Никаких quick-ключей в
state и quick-хелперов в адаптерах нет.
Фильтры списка — универсальные, без
справочников: форма значений определяется сервером (options — boolean-
массивы по позициям opts, период/range — массивы, checkbox — скаляр);
request-адаптер `mgmt.receipts.get.request` пропускает значения БЕЗ
ПРЕОБРАЗОВАНИЙ (только парсит SSR JSON-строку фильтров и отбрасывает
пустые, приводит `first`/`rows`/`sortOrder` из URL-строк к числам;
единственное исключение — дропдауны статусов («Статус модерации»,
«Статус ФНС»): на СОБСТВЕННОМ событии дропдауна (`event.value` — строка,
равная `moderation_status_value`/`fns_status_value` из state) выбранное
имя опции подставляется в соответствующий фильтр как boolean-позиция opts
из `filters_raw`; словари opts не пересекаются — событие одного не
подставляет другой; события панели/чипов/сортировки/пагинации/поиска/SSR
проходят как есть — мульти-выбор панели не трогается),
response-адаптер возвращает фильтры как есть, кроме универсальной
нормализации по форме значения (`normalizeFilters`: boolean-массив без
единого true и range «весь диапазон» → `value: undefined` — как
`isFilterActive` на клиенте) и выводит `moderation_status_value` /
`fns_status_value` — имя опции первого выбранного пункта соответствующего
фильтра эхо (мульти-выбор → первый;
ничего не выбрано/фильтра нет → `""` — дропдаун пуст). Прежняя конвертация boolean → коды по
словарям §4.1/§4.2 удалена: словари не совпадали с реальными opts бэкенда,
выбор схлопывался в пустой массив и фильтр отбрасывался.

На карточке mgmt-чека — «Применить и перейти к следующему» (задача 3,
обновление 25.11.26): новая primary-кнопка `btnApplyAndNext` стоит перед
`btnApply` и открывает следующий чек из очереди модерации тем же
`saveReceipt`. В `state` — `goNextReceipt: false` и `nextReceipt:
{receipt_id: ""}`; `onClick` — `setProperty goNextReceipt=true` →
строка-шорткат `saveReceipt` → `setProperty goNextReceipt=false`. В
`saveReceipt.onSuccess` добавлен условный GET
`/api/mgmt/receipts/{$location.routeParams.receipt_id}/next/pending`
(маршрут `mgmt/receipts/[receipt_id]/next/[status]` в `api-routes.json`,
`channel: "management"` — `{camp_id}` в пути v2 даёт `base_api_url`
кампании из канала). Строковые ссылки на шорткаты резолвятся рекурсивно
на любом уровне — `resolveShortcutCommands` (27.11.26 разворачивает и внутренности резолвнутого шортката), внутри вложенных
callback'ов строки тоже резолвятся; next-GET оставлен инлайн (историческая форма конфига):
`onSuccess` — `navigate` на `/mgmt/receipts/{$event.result.receipt_id}`
с условием `{$event.result.receipt_id}`; адаптер
`mgmt.receipt.next.response` нормализует любую форму ответа (строка UUID /
`{receipt_id}` / конверт `data`) в `{receipt_id}` и пустоту/мусор в `""`,
поэтому navigate невозможен при пустом id. `onError` — тост
`{$event.error.message}` (ошибка эндпоинта означает «последний чек» —
сообщение бэкенда показывается как есть). Трейлинг `refresh` из
`saveReceipt.onSuccess` получил `condition {value:
"{$state.goNextReceipt}", not: true}` — SSR-перезапуск при переходе не
нужен, карточку перезагружает navigate.

Карточка mgmt-чека возвращена к рабочему виду (обновление 26.11.26, по
фидбэку; движок и адаптеры не тронуты — только `receipt.json`): список
продукции снова на классическом REST GET
`mgmt/receipts/{id}/products` — columns/filters приходят из
response-адаптера `mgmt.receipt-products.response` (`state.products.columns:
[]`), `requestProducts` — GET с `format: $ref list-request-format` +
`mergeUrlParams`; ленивая таблица с пагинацией/сортировкой/поиском/чипами/
дровером фильтров; попап редактирования продукта демонтирован — колонка
«Акционный» теперь `InputSwitch`: переключение пишет
`state.receiptData.productsChanged` ({position_id: is_promo} — только
переключённые позиции; идентификация по position_id — обновление 30.11.26,
gtin из цепочки тумблера убран: не все акционные продукты его имеют, а ID
позиции в живых строках products приходит полем `position_id`) и
обновляет строку в `state.products.value`
(по `_index` из response-адаптера) без перезагрузки списка; execute-фид
`ops/receipts-card/products/execute` со страницы снят (маршрут и
stats-адаптеры остаются зарегистрированными). Левая часть перегруппирована
в вертикальный `LayoutGroup` (`flex flex-column gap-3`) из панелей:
«Информация о чеке» (display-only, refresh-кнопка в шапке; Дата
регистрации, Статус модерации, Статус ФНС, Сумма акционных продуктов,
Количество акционных продуктов — из `receiptExtra.promo_products_count`
(mgmt-API счётчик не отдаёт, его даёт stats-фид), Причина отклонения) →
продукция без панели-обёртки (поиск/«Фильтры»/чипы/дровер/lazy-таблица —
перенесены verbatim) → «Фискальные данные» (QR, Дата покупки, Время
покупки, Сумма, ФН/ФД/ФП) → «Магазин» (ИНН, Адрес) → «Дополнительно»
(ID чека (пром.); кнопка «Перейти к чеку в Промо-инстанс» — navigate на
`/ops/receipts/{@state.receiptData.receipt_id}`; Способ загрузки
(`load_type`) и Интерфейс (`interface`) — из `receiptExtra`; Статус шанса
и Выигрышный — visible по `chance_id`; кнопка «Перейти к розыгрышу» —
visible по `raffle_id`). Панель «Шанс и розыгрыш» из правой колонки
удалена; правая колонка: «Модерация» → «Участник» (Код участника —
`receiptExtra.participant_code`) → «Фото чека» (`Image` с
`preview: true` — фото в размер панели, клик открывает полноэкранный
просмотр) → панель «Редактировать фискальные данные» (Дата/Время/Сумма на
чеке, ФН/ФД/ФП + «Применить» → существующий `saveReceipt`; PATCH task-4
нормализует поля адаптером) → «Модератор» → «Сырой ответ ФНС». «Применить»
и «Применить и перейти к следующему» шлют один `saveReceipt` — вместе со
статусом/сетью/реквизитами в PATCH уходят и переключённые продукты
(`products: {$state.receiptData.productsChanged}` — адаптер конвертирует
накопитель {position_id: is_promo} в массив `[{position_id, is_promo}]`
§5.4 (пустые position_id отбрасываются), пустой → ключ не отправляется; при
загрузке карточки накопитель сбрасывается заменой
`receiptData`).

Обновление 30.11.26 (по живой проверке — тумблер не переключался, записи
в state не было): идентификация позиции тумблера и накопителя переведена
с gtin на `position_id` (`visibleRow: "{#row.position_id}"`, ключ
`productsChanged.{#row.position_id}`, PATCH-адаптер шлёт
`[{position_id, is_promo}]`); в живых строках products ID позиции
называется именно `position_id` — варианта `item_id` в ответе нет
(диагностические логи показали: неразрешённый `{#row.item_id}` в target
писал мусорный вложенный ключ `{"{#row": {"item_id}": …}}` — литерал
режется PathResolver по точкам); response-адаптер products нормализует
`is_promo` в строго boolean (строка "false" иначе давала бы
truthy-checked); после подтверждения живой проверки диагностические
`log`-команды в onChange тумблера (row-токены `position_id`/`_index`/`gtin`,
вывод состава строки и резолв значений) и временные console-маркеры
`[cell-diag:*]` в `useComponentBindings`/`ComponentRenderer` удалены —
в `onChange` осталось два `setProperty` (накопитель + мгновенная строка).
Тумблер выровнен по центру ячейки таблицы: обёртка тумблера
(`renderInputSwitch` — `flex align-items-center`) получает `className`
`mb-0 w-full justify-content-center` — растягивается на ячейку и
центрирует сам `InputSwitch` по горизонтали (вертикально —
`align-items-center` обёртки + вертикальное выравнивание td по умолчанию).

Локализация по console-маркерам `[cell-diag:*]` (30.11.26, движок):
маркеры показали `raw: undefined` у всех ячеек — `props.value` отсутствовал
в дефе ещё до ячеечного резолва, значит «едок» — ВЫШЕ таблицы. Причина:
контейнеры (LayoutGroup/Panel/LabelledGroup/…) резолвят свои props через
`resolveDeep` вглубь, включая дефы детей в `props.components` (таблица
лежит в LayoutGroup → Panel), и подставляли литерал `{#row._index}` в путь
state → undefined, «съедая» value тумблера ещё до `splitTemplateProps`
таблицы. Фикс: `TEMPLATE_PROP_KEYS` в `useComponentBindings` расширен с
`customColumns` на все поддеревья дефов — `components`,
`headerComponents`, `tabs`: на каждом уровне дефы детей уходят из резолва,
доходят до ComponentRenderer сырыми и резолвятся собственным
`useComponentBindings` рендерящегося компонента (подписки и видимость
детей не меняются — каждый ребёнок подписывается сам; биндингов в шапках
вкладок нет — проверено по всем конфигам). Стенд `tmp-test-receipt-card.js`
дополнен двумя проверками исходника движка; смежные стенды и `tsc` зелёные.
Живая проверка подтвердила работу тумблера — диагностические маркеры
и `log`-команды удалены.

Обновление 01.12.26 — шесть замечаний после живой модерации чеков
(`.prompts/after_receipt_moderation.md`). (1) Переход из карточки
участника «Чеки приняты» (`config/pages/promo-instance/user.json`, StatCard
`activityReceipts`) снова фильтрует список чеков: navigate ведёт на полный
рабочий URL `/ops/users/{user_id}/receipts?status=ACCEPTED&first=0&rows=10&sortField=&sortOrder=1&search=&filters=%5B%7B%22id%22%3A%22moderation_status%22%2C%22value%22%3A%5Bfalse%2Ctrue%5D%7D%5D`
— страница `user-receipts.json` читает `filters` из URL (`dataInit` с
`parse: "json"`), percent-кодированный JSON декодируется URLSearchParams
автоматически; старый `?status=ACCEPTED` принцип фильтрации больше не
задавал. (2) «Не удалось сохранить чек … PointerEvent object could not be
cloned»: корень — `applyFormat`/`removeProps` в `FormatEngine` клонировали
значения через `structuredClone`, а в data запросов списков кладётся сам
объект события (`"event": "{$event}"` — намеренно: адаптер списка берёт из
него пагинацию); правила `list-request-format` («event», «event.value»)
натягиваются на объект события (remap пропсов в
`CommandExecutor.applyFormatToValue`), и `structuredClone` падал на
неклонируемом `originalEvent: PointerEvent` — PATCH к этому моменту уже
ушёл (статус на бэке менялся), а onSuccess-цепочка (next-GET, refresh) до
него не доходила, и показывался тост ошибки сохранения. Замена —
`cloneSafe`: рекурсивно копируются только plain-объекты/массивы/Date,
инстансы классов и DOM-объекты не клонируются (structuredClone на них
бросает DataCloneError по определению); семантика правил
(RemoveProps/PopIfHasNullProps, глубокая копия plain-структур) сохранена.
(3) «Применить и перейти к следующему»: литерал статуса очереди в URL
исправлен `pending` → `CHECKING` (словарь статусов бэкенда: CHECKING —
«На проверке»; живой ответ на `pending` — «Несуществующий статус.
• status»). (4) PATCH-адаптер `mgmt.receipt.patch.request` шлёт products
как `[{position_id, gtin, is_promo}]` — живой бэкенд валидирует gtin
(«products[0].gtin: Не указан GTIN позиции»); тумблер «Акционный» при
переключении кладёт в накопитель `productsChanged.{position_id}` объект
`{position_id, gtin, is_promo}` (`{#row.gtin}` из строки таблицы на момент
переключения; пустой/неразрешённый gtin адаптер в элемент не включает,
boolean-значения толерантны). (5) Панели сохраняются раздельно:
`saveReceipt` (кнопки «Применить»/«Применить и перейти к следующему»
панели «Модерация») шлёт только панельные поля — retail_chain_id,
moderation_status, decline_reason, products; новый шорткат `saveFiscal`
(кнопка «Применить» панели «Фискальные данные») — только purchase_date,
purchase_time, total_amount, fiscal_data (пустые поля нормализатор
адаптера убирает; успех — тост «Фискальные данные сохранены», ошибка —
«Не удалось сохранить фискальные данные»). (6) Стенды:
`tmp-test-receipt-card.js` дополнен проверками накопителя с gtin,
толерантности boolean, массива с gtin, состава data `saveReceipt`/
`saveFiscal`/next-CHECKING и четырьмя проверками cloneSafe (транспиляция
FormatEngine); `tmp-test-receipt-next.js` переведён на next/CHECKING;
все 18 рабочих стендов и `tsc --noEmit` зелёные.

Правки по живой проверке 01.12.26 №2 (`.prompts/after_receipt_moderation-1.md`).
(1) «Применить и перейти к следующему» ведёт на CRM-идентификатор чека:
бэкенд отвечает полем `id` (CRM), а `receipt_id` — это ID чека
промо-инстанса; адаптер `mgmt.receipt.next.response` теперь выбирает
`id` → `receipt_id` → `receipt.id` и возвращает `{id}`; state —
`nextReceipt: {id: ""}`, navigate — `/mgmt/receipts/{$event.result.id}`.
(2) products в PATCH — поле идентификации позиции называется `id` (не
`position_id`, API принимает «id»): тумблер кладёт в накопитель
`{id, gtin, is_promo}`, адаптер шлёт `[{id, gtin, is_promo}]`
(исторический `position_id` на входе нормализуется в `id`). (3) «Maximum
call stack size exceeded» при сохранении панели «Модерация»: первая версия
`cloneSafe` рекурсивно копировала и инстансы классов — onSuccess-команды
sendRequest получают ИСХОДНЫЙ event кнопки (`{...extraSources, result}` в
`CommandExecutor.executeSendRequest`), `requestProducts` кладёт его в data
products-GET (`"event": "{$event}"`), а React-синтетическое событие тянет
за собой циклический fiber-граф (child↔return, alternate↔alternate) —
бесконечная рекурсия клонирования падала в catch sendRequest и показывалась
как ошибка сохранения (PATCH при этом уже уходил). Теперь cloneSafe глубоко
копирует ТОЛЬКО plain-объекты/массивы (WeakSet с бэктрекингом от циклов),
инстансы классов остаются по ссылке без рекурсии, `removeProps` на
инстансах не мутирует оригинал. Стенды дополнены: fiber-цикл +
циклический plain-объект (cloneSafe), приоритет `id` над `receipt_id`
(next-адаптер), products `[{id, gtin, is_promo}]`; `tsc --noEmit` зелёный.

Правки по живой проверке 01.12.26 №3 (та же
`.prompts/after_receipt_moderation-1.md`, п.4/п.5 — после batch 2).
(4) «Converting circular structure to JSON → starting at object with
constructor 'rv' | property 'stateNode' → HTMLButtonElement --- property
'__reactFiber$…' closes the circle» на «Применить»/«Применить и перейти»:
после batch 2 инстансы классов оставались в data ПО ССЫЛКЕ, и
`JSON.stringify` в `buildUrlWithParams` (products-GET с `"event":
"{$event}"`) рвался о живой fiber-граф кнопки; тост прилетал из
`state.dataFeedErrors` (хук `useDataFeedErrors`). `cloneSafe` теперь для
инстансов классов возвращает плоский снимок примитивных own-свойств
(fiber/DOM-объекты и функции в снимок не включаются — адаптеры списков
читают только верхнеуровневые пропсы plain-событий таблицы
first/rows/sortField/…), а plain-объекты/массивы копируются глубоко с
WeakMap-memo: общие ссылки дают одну копию, циклы не роняют рекурсию и не
оставляют живых ссылок (результат всегда JSON-сериализуем). (5) Переход к
следующему чеку — механика подтверждена новым интеграционным стендом
`tmp-test-receipt-next-flow.js` (реальный `CommandExecutor` +
`StateManager` + `DataFeedService`, fetch замокан, событие кнопки —
синтетика с fiber-циклом и DOM-замыканием): PATCH уходит JSON-телом,
next-GET отрабатывает, navigate по `{$event.result.id}` срабатывает с CRM
id ДО products-GET (fiber-крах больше не прерывает onSuccess-цепочку),
`state.dataFeedErrors` пуст. Дополнительно `executeSendRequest` теперь
сливает `result` в `event` для onSuccess-команд и `error` — для onError
(прежде макросы `{$event.error.message}` в onError резолвились в пустоту,
сообщение доставлял только спец-фолбэк `executeShowToast`): при отказе
next-GET («нет следующего чека») тост показывает реальное сообщение
бэкенда. Тест: PATCH-тело JSON-сериализуемо, products-аккумулятор уходит
(массив `[{id, gtin, is_promo}]` собирает request-адаптер на прокси),
event-параметр products-GET — плоский снимок без fiber/DOM. Все стенды
зелёные, `tsc --noEmit` зелёный.

Дополнение к №3 (живая проверка — переход к следующему чеку всё ещё не
происходил): сервер отвечал корректно, но до фронта доходил
`{id: ""}` — адаптер `mgmt.receipt.next.response` жёстко требовал
dashed-UUID, а реальный CRM `id` имеет другой формат (число/hex без
дефисов); кроме того числовой конверт `{data: 42}` выпадал из обеих веток
unwrap'а и тоже давал пустоту. Валидация заменена на «компактный id»:
латиница/цифры/_/- длиной 1..64 (UUID в любом виде, числа, слаги);
числовые значения ≤ 0, служебные заглушки («0», «null», «undefined»,
«NaN», «false») и тексты ошибок (пробелы/кириллица/пунктуация) по-прежнему
дают `{id: ""}` — navigate охраняется условием. Диагностическая `log`-
команда в onSuccess next-GET удалена; стенд `tmp-test-receipt-next.js`
дополнен числом/hex-без-дефисов/конвертом-числа/отсечкой мусора,
`tmp-test-receipt-next-flow.js` прогоняется на числовом CRM id
(`navigate → /mgmt/receipts/4242`).

Правки №4 (живая проверка — переход инициируется, но страница не
менялась): navigate на 5543 стартовал (в консоли виден RSC-запрос с
`_rsc` — служебный параметр Next на payload навигации), но onSuccess-
цепочка продолжалась ПОСЛЕ navigate: requestProducts завершался
`mergeUrlParams`, который пишет адрес через `window.history.pushState`
(`…/mgmt/receipts/557?first=0&rows=10&…filters…` — pathname текущей
страницы + параметры state.products). Next патчит pushState и
синхронизирует router state с записью истории — внешний pushState в
процессе in-flight перехода срезал навигацию: RSC-payload 5543
отбрасывался, страница оставалась 557, а ответы GET шапки/products,
запрошенные для неё, перерисовывали те же данные. Решение — перестановка
в конфиге: условный next-GET (с navigate) перенесён в КОНЕЦ
`saveReceipt.onSuccess` — после GET шапки и requestProducts; все
pushState-записи завершаются до старта `router.push`, после navigate URL
никто не переписывает. Порядок зафиксирован проверкой в
`tmp-test-receipt-next.js` (navigate после requestProducts, перед
refresh); flow-стенд дополнен mergeUrlParams (pushState URL таблицы
продукции до navigate) и пагинацией в моке products-GET. Бонус: Back из
следующего чека возвращает на предыдущий с восстановленными параметрами
таблицы (HistorySync).

Итог №4 по живой проверке: запись URL убрана совсем — `mergeUrlParams`
удалён из шортката `requestProducts`. URL страницы больше не меняется ни
при сохранении, ни при пагинации/сортировке/фильтрах продукции; кнопка
«Назад» браузера ведёт в список чеков, а не на страницу чека. Параметры
таблицы живут только в state (`state.products`) и восстанавливаются
response-адаптером/начальным состоянием, navigate остаётся последним в
`saveReceipt.onSuccess`.

Правки №5 (живая проверка — id позиций в products): бэкенд не сопоставлял
отправляемый числовой position_id — в products уходило
`[{"id":"644",…}]`, тогда как строки products-GET идентифицируются полем
`id` вида `"pos-644"` (в плоской строке таблицы оно лежит в `_rowId`;
`position_id` в values — вспомогательный числовой дубликат). Тумблер
«Акционный» теперь кладёт в накопитель `productsChanged` (ключ по-прежнему
position_id — числовой и дедуп-safe) значение
`{id: "{#row._rowId}", gtin, is_promo}` — на проводе
`[{"id":"pos-644",…}]`. Fallback-цепочка сохранена: адаптер products-GET
при отсутствии row.id в строке даёт `_rowId = String(position_id)`,
PATCH-адаптер при пустом/неразрешённом (`{#row.…}`) stored.id берёт ключ
накопителя — худший случай равен прежнему проводу. gtin не тронут (пустой —
ключ в элемент не включается). Стенд `tmp-test-receipt-card.js`:
_rowId-фолбэк, накопитель с pos-id, фильтрация `{#row._rowId}` в id.

Правки №6 (живая проверка карточки 02.12.26 — ссылки панелей и фото): (1)
кнопки «Перейти к участнику» / «Перейти к чеку в Промо-инстанс» / «Перейти
к розыгрышу» вели на кривые адреса вида
`/ops/users/%7B@state.receiptData.user_id%7D`: в navigate-URL макросы
пишутся только `{$…}` (MacroEngine), а `{@state…}` — синтаксис биндингов
компонентов — в URL не разрешался и уезжал литералом; внесено при
переработке страницы под stats-карточку (`77d7239`), до неё ссылка на
участника была с корректным `$`. Исправлены все три URL
(`/ops/users/{$state.receiptData.user_id}`,
`/ops/receipts/{$state.receiptData.receipt_id}`,
`/ops/raffles/{$state.receiptExtra.raffle_id}`). (2) Панель «Фото чека»
показывала текст полей вместо картинки: таблица имела `columns: []`, а при
пустых колонках движок строит авто-колонки из ключей первой строки
(name/url/url_raw/n/label); задана явная колонка
`columns: [{"field": "photo"}]` — смёржится с customColumn `photo`
(`Image`, `src: {#row.url}`, `preview`) → единственный столбец с картинкой.
Стенд дополнен: запрет `{@…}` в url navigate/downloadFile-команд страницы,
проверка трёх переходов и столбца фото.

Правки №7 (по задаче 02.12.26 — попап фискальных данных): внизу панели
«Модерация» добавлена кнопка «Редактировать фискальные данные»
(`btnFiscalEditDialog`) — открывает полноэкранный попап
`fiscalEditDialog` (Dialog движка: `visible: @state.fiscalEditDialogVisible`,
`modal`, `width: 95vw`, `events.onHide` закрывает). Слева (`lg:col-5`) —
форма из шести полей (копия панельной, те же биндинги
`state.receiptData.*` — панель и попап всегда синхронны), справа
(`lg:col-7`, таблица с прокруткой `maxHeight: 72vh`) — все фото чека
крупно (Image `{#row.url}` с полноэкранным preview). Футер: «Отменить»
(закрывает попап) и «Применить» (шорткат `saveFiscal` + тост успеха по
`{$state.sentSuccessfully}`, `loading: @state.saving`). Закрытие после
сохранения — в `saveFiscal.onSuccess` добавлен `setProperty
state.fiscalEditDialogVisible = false`: при ошибке попап остаётся
открытым; для панельной кнопки присвоение — no-op. Старая панель
«Редактировать фискальные данные» сохранена. Стенд: state-дефолт, кнопка,
конфиг диалога, состав колонок, флаги `saveFiscal.onSuccess`.

Правки №8 (по задаче 03.12.26 — доработка попапа фискальных данных):
(1) в движок добавлен конфиг-компонент `Galleria` (`renderGalleria` в
ContainerComponents.tsx, регистрация в `ComponentRenderer.tsx`/
`components/index.ts`): item/thumbnail-шаблоны PrimeReact Galleria —
функции, в JSON-конфиге их не записать, поэтому renderGalleria строит их
из `srcField`/`altField`/`itemStyle`/`thumbStyle`, остальные пропсы
(`numVisible`, `circular`, `showItemNavigators`, …) пробрасывает как
есть, пустой `value` показывает `emptyMessage`; (2) фото в попапе
переведены с DataTable на Galleria (`dialogPhotosGalleria`): большое
активное фото + лента миниатюр в ряд со скроллом (`numVisible: 5`,
`circular`), клик по фото открывает полноэкранный preview (Image внутри
item-шаблона), высота фото фиксирована (`itemStyle.height: 55vh`, ширина
auto — размер ведёт высота, пропорции сохраняются, в отличие от прежнего
`width: 100%`), миниатюры `6vh`; фон всей области галереи —
`--surface-200` (`style` на корне), фон панельки миниатюр —
`--surface-400` через `pt.thumbnailContainer.style` (per-component, не
глобально); (3) панель «Редактировать фискальные
данные» (`receiptFiscalEditPanel`) удалена со страницы — форма осталась
только в попапе (панель и попап писали одно `state.receiptData.*`);
кнопка открытия попапа и шорткат `saveFiscal` без изменений. Стенд:
конфиг галереи, отсутствие панели, регистрация `renderGalleria`.

Правки движка под эту механику (27.11.26, по живой проверке): (1)
`useComponentBindings` не резолвит биндинги внутри `props.customColumns` на
уровне таблицы — поддерево уходит в DataTable raw, `{#row.*}` подставляет
`resolveRowBindings` по строке, и только затем ячеечный резолв читает
`@state.products.value.<N>.is_promo` (раньше таблица «съедала» @state-строку
с литералом `{#row._index}` до подстановки строки — тумблеры были всегда
выключены и не переключались); (2) `inline` у тогглов (InputSwitch/Checkbox/
RadioButton/Slider) вырезан из спреда на PrimeReact-компонент — булев
`inline` утекал в DOM и ронял гидратацию «non-boolean attribute `inline`»
(продукция рендерится SSR-фидом); в конфиге тумблера значение приведено к
строке (`"inline": "true"`).

Кнопки Back/Forward браузера также восстанавливают состояние списков:
URL-команды (`setUrlParams`/`mergeUrlParams`/…) пишут адрес через
`window.history.pushState` — без навигации (сервер не перезапускается),
поэтому клиентский компонент `HistorySync` (уровень root layout) на
`popstate` вызывает `router.refresh()` — Next перезапускает SSR страницы
по URL записи истории, и re-apply-эффект применяет свежий
`initialDataFeed` (обновление 12.10.26; listener живёт вне AppEngine —
при Back через границу страниц тот remount-ится и терял бы отложенный
refresh).

→ Полное описание: [docs/data-feed-reference.md](docs/data-feed-reference.md)

## 7. Адаптеры данных

Преобразуют ответы API в формат, пригодный для CRM.

| Тип       | Описание                                                   |
| --------- | ---------------------------------------------------------- |
| `replace` | Словарная замена имён свойств и значений (макро `$value$`) |
| `js`      | JS-скрипт `transform(data)` из `public/`                   |

**Пример replace:**

```json
{
  "title": { "name": "label" },
  "url": {
    "name": "command",
    "value": { "type": "navigate", "params": { "url": "$value$" } }
  }
}
```

**Пример JS:**

```javascript
// public/adapters/analytics2menu.js
function transform(data) {
  return data.items.map((item) => ({
    label: item.title,
    command: { type: "navigate", params: { url: item.url } },
  }));
}
```

→ Полное описание: [docs/data-adapter-reference.md](docs/data-adapter-reference.md)

## 8. API Router

Next.js API Route (`/api/[...route]`) проксирует запросы клиента к внешним API через сервер.

- Безопасность: внешние URL скрыты от клиента
- Разрешение макросов на сервере
- Применение адаптеров к ответам
- **Автоматическая инъекция access_token** — сервер читает `access_token` из httpOnly cookies и добавляет `Authorization: Bearer <token>` к исходящему запросу
- **Cookie не пересылаются во внешний API** — авторизация идёт через `Authorization` (management-канал) или HMAC-подпись (instance-канал); входной заголовок `Cookie` в исходящий запрос не попадает, чтобы не уносить сессионные cookies панели на хост кампании
- **Выбор кампании по cookie** — роутер берёт `camp_id` из cookies запроса (фолбэк — первая кампания `camps.json`); SSR-загрузка данных (`DataFeedServerService`) пересылает cookies во внутренний запрос в percent-encoding, поэтому серверные фиды тоже идут в выбранную кампанию
- Поддержка GET, POST, PUT, PATCH, DELETE

→ Полное описание: [docs/api-router-reference.md](docs/api-router-reference.md)

## 9. Авторизация (NextJS + 1С Битрикс)

Система авторизации использует **1С Битрикс** как источник пользователей и **JWT** для аутентификации сессий.

**Архитектура:**

- Все запросы к Битрикс идут **только с сервера** NextJS
- Токены хранятся исключительно в **httpOnly cookies**
- **Proxy** (`src/proxy.ts`) валидирует токен локально через `JWT_SECRET`
- Данные пользователя для UI читаются на сервере в `layout.tsx` и передаются в `AuthProvider`

**API эндпоинты:**

| Метод | Путь                | Описание                                      |
| ----- | ------------------- | --------------------------------------------- |
| POST  | `/api/auth/login`   | Принимает логин/пароль, устанавливает cookies |
| POST  | `/api/auth/refresh` | Обновляет токены через refresh_token          |
| POST  | `/api/auth/logout`  | Удаляет cookies, уведомляет Битрикс           |

**Ключевые файлы:**

| Файл                                  | Назначение                                         |
| ------------------------------------- | -------------------------------------------------- |
| `src/auth/constants.ts`               | Ключи cookies, время жизни, списки protected/guest |
| `src/auth/bitrixClient.ts`            | HTTP клиент с `X-Internal-Secret`                  |
| `src/auth/tokenService.ts`            | Верификация JWT через `jose`                       |
| `src/auth/cookieService.ts`           | Установка/удаление httpOnly cookies                |
| `src/auth/getServerUser.ts`           | Чтение пользователя из токена (Server Components)  |
| `src/auth/AuthContext.tsx`            | React Context (AuthProvider + useAuth)             |
| `src/proxy.ts`                        | Proxy — проверка/refresh токенов, редиректы        |
| `src/app/login/page.tsx`              | Страница логина                                    |
| `src/app/api/auth/[...auth]/route.ts` | Route handler для login/refresh/logout             |

**Переменные окружения:**

| Переменная               | Описание                                         |
| ------------------------ | ------------------------------------------------ |
| `BITRIX_API_URL`         | URL для API 1С Битрикс                           |
| `BITRIX_INTERNAL_SECRET` | Секретный ключ для внутренних запросов к Битрикс |
| `JWT_SECRET`             | Секрет для верификации JWT-токенов               |

→ Описание задачи: [.prompts/auth.md](.prompts/auth.md)

---

# Навигация

- **Sidebar** — боковая панель на уровне приложения, НЕ перезагружается при переходах
- **Desktop** — сворачивается до иконок кнопкой внизу
- **Mobile** — полноэкранное меню из кнопки «бургер»
- Активный раздел подсвечивается
- Поддержка кнопок «Назад/Вперёд» браузера

# Производительность

- Фильтрация подписок — компоненты обновляются только при изменении relevant binding-ов
- Исключены лишние ре-рендеры при вводе в поля
- `setStateField` для вложенных путей через точку

---

# Компоненты PrimeReact

### Формы

InputText, InputNumber, InputTextarea, Password, Dropdown, MultiSelect, AutoComplete, Calendar, Checkbox, RadioButton, InputSwitch, Slider, Rating, ColorPicker, FileUpload

### Кнопки

Button, SplitButton

### Данные

DataTable

### Панели

Card, Panel, Fieldset, Toolbar, TabView, Accordion

### Фильтры

**FiltersPanel** — выездная панель фильтров на основе PrimeReact Sidebar (Drawer). Управляется через состояние (`visible`, `value`), поддерживает 10 типов фильтров: checkbox, switch, range (мульти-слайдер), slider, text, number, date, period (диапазон дат), options (группа чекбоксов), radio (группа радио-кнопок). Кнопки «Применить» и «Очистить» в фиксированном нижнем блоке («Очистить» всегда активна). Фильтр считается выбранным, если его значение непустое и — для range с `opts` — не совпадает со всем диапазоном: такие значения при «Применить» нормализуются в `undefined` и не уходят в запросы/чипы (единая семантика `isFilterActive` в `src/engine/components/filtersUtils.ts`; серверный range-предвыбор «весь диапазон» гасится ещё в response-адаптере списка). Данные передаются как массив `FilterItem[]` через линковку `@state.filters`. Значения period — календарные даты `'YYYY-MM-DD'` (wall-дата вне поясов): выбор «16.11 – 16.11» покрывает все сутки конечного дня — request-адаптеры статистики строят `from = 'D 00:00:00'`, `to = 'D 23:59:59'` в поясе хранения данных (см. `toWallPeriodBound` в data-adapter-reference).

**ActiveFiltersBar** — горизонтальная панель с чипами активных фильтров. Отображается только если есть выбранные фильтры. Каждый чип имеет кнопку удаления. Слева — кнопка «Очистить все». Поддерживает все типы фильтров: название для checkbox/switch, «Название: значение» для text/number/slider/radio, «Название: мин – макс» для range/period, отдельные чипы для каждой выбранной опции в options. Удаление чипа генерирует `onChange` с обновлённой моделью.

### Меню

Menubar, Breadcrumb, Steps

### Графики

Chart (line, pie, bar, doughnut, radar, polarArea)

### Отображение

Avatar, Badge, Tag, Chip, Skeleton, ProgressBar, ProgressSpinner, Message, Divider, Timeline, Text, HTML

---

# Страницы

| Страница       | Маршрут                 | Описание                                                                                                          |
| -------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Dashboard**  | `/`                     | Карточки статистики, быстрые действия, таблица заказов, timeline активности                                       |
| **Statistics** | `/statistics`           | Фильтры по дате (неделя, диапазон), экспорт CSV, календари                                                        |
| **Users**      | `/users`, `/users/[id]` | Фильтры, таблица пользователей, профиль, прогресс, аватары. Поддерживает динамические маршруты с `[id]`-шаблонами |
| **Orders**     | `/orders`               | Вкладки (TabView), форма заказа, сообщения                                                                        |
| **Products**   | `/products`             | Поиск/фильтры, карточки товаров, таблица, форма редактирования                                                    |
| **Reports**    | `/reports`              | Фильтры дат, графики (line/pie), carousel, skeleton-заглушки                                                      |
| **Settings**   | `/settings`             | Steps, профиль, уведомления, безопасность, интеграции, FAQ (Accordion)                                            |
| **Components** | `/components`           | Демонстрация всех типов компонентов PrimeReact                                                                    |
| **Testing**    | `/stats/testing`        | Тестирование DataFeed, макросов, адаптеров и линковки                                                             |

Рабочие страницы CRM-конфигурации описываются в `config/crm-config.json` (`config/pages/promo-instance/`): участники, документы, акты, призы, чеки, покупки, сообщения, журнал событий и история баллов участника (`/ops/users/[user_id]/...`, журнал — `/ops/users/[user_id]/log`, баллы — `/ops/users/[user_id]/points/history` — «История начисления и списания баллов» с фильтром по типу операции; карточка чека участника, как и общая карточка чека, объединяет просмотр и модерацию — отдельная страница редактирования удалена; карточка участника показывает счётчики: чеков всего (список чеков участника) и принятых (список чеков с фильтрами user_id+status=ACCEPTED), продуктов, сообщений и призов — числа берутся из пагинации списков (limit=1, total_items), у счётчиков — кнопки-стрелки (StatCard `actionIcon`) с переходом на соответствующие списки участника (для принятых чеков — с фильтром status=ACCEPTED из URL), а также общие страницы операционного канала — чеки (`/ops/receipts` — с 09.10.26 основная страница списка чеков, переведена из эксперимента «Просмотр чеков v2» — см. ниже; карточка чека объединяет просмотр и модерацию — статус, причина отказа, сохранение/удаление), список призов (`/ops/prizes` — переведён с классического REST на execute запроса статистики `prizes` по образцу каталога: адаптер метаданных fallback-first — 23 колонки (ID экземпляра скрыт — навигация читает его из строк) и 7 фильтров спеки (чекбоксы has_owner/has_raffle — сверху панели; «Розыгрыш» в панели нет — динамический список розыгрышей приходит только серверными метаданными), пока бэкенд не отдаёт свои fields/filters (pool_status/status/act_status/raffle_status — options со строковыми кодами, issued_date — период по wall-границам «D 00:00:00»/«D 23:59:59» МСК), дефолтная сортировка — «Дата выдачи» по убыванию (sortField `issued_at` = DEFAULT_ORDER_BY адаптера), ленивая таблица с кнопкой-участником (`pi pi-user`, visibleRow по user_id, колонка без сортировки) и стрелкой на карточку приза по `instance_id` (клик строки — тоже карточка; selectionMode single), поиск по 11 полям с экранированием, статусы — метками §5.1 (серверный `*_label` приоритетен), белый список `PRIZES_SORTABLE_COLUMNS` в `_shared.js`; §13 дока «Дополнение. Система статистики»; карточка приза (`/ops/prizes/[prize_id]` — переведена с классического REST (GET карточки + GET владельца) на три execute запроса статистики `prize-details`/`prize-raffle`/`prize-act` по образцу списка: литеральные POST-маршруты `ops/prizes-card/*/execute` с одним request-адаптером (макрос `INSTANCE_ID` — UUID из routeParams в кавычках, `page=1`/`limit=1`), response-адаптеры отдают полные объекты state-панелей — слева «Информация о призе» (с кнопкой «Обновить») + «Розыгрыш» (скрыта, если шанса нет — `visible` по `raffle_id`), справа — узкая колонка сверху вниз: «Статус приза» (дропдаун из статических `statusOptions`, 14 статусов), «Владелец» (пришёл из details-запроса — второй GET больше не нужен) и «Акт»; смена статуса — прежний classic POST `/status`; панель «Владелец» получила действия: «Отозвать» (`btnRevokePrize`, видна при `has_owner` из details-адаптера) — confirm-попап → `revokePrize`: DELETE `/api/ops/users/{$state.prizeData.user_id}/prizes/{$location.routeParams.prize_id}` через существующий маршрут-прокси (§7.6, path-параметр `user_id` подставляется из URL) с тостом и `refresh`; «Назначить» (`btnAssignPrize`, видна только у приза без владельца) — диалог ввода UUID владельца и необязательного ID розыгрыша (секция `ownerDialogSection`: `assignOwnerDialog` visible ↔ `state.assignVisible`, InputText ↔ `state.assignOwnerId` и InputText ↔ `state.assignRaffleId` (необязательный), `onHide` закрывает) → «Далее»: пустой UUID — warn-тост «Введите ID участника» при открытом попапе, заполненный — второй попап-подтверждение («…Проверьте правильность ID участника и ID розыгрыша») → `assignPrize`: POST `/api/ops/users/{$state.assignOwnerId}/prizes` с `prize_id` из routeParams и необязательным `raffle_id` из state (пустой ключ отбрасывает request-адаптер `user-prizes.assign.request` — приз остаётся без розыгрыша) через **новый маршрут** `ops/users/[user_id]/prizes` (§7.5) с тостом и `refresh`; обе кнопки `disabled` по `state.ownerActionSaving`, ошибки — тостом с `{$event.error.message}`; §14 дока «Дополнение. Система статистики»), карточка приза участника (`/ops/users/[user_id]/prizes/[prize_id]` — переведена с классического REST на те же три execute запроса `prize-details`/`prize-raffle`/`prize-act` — полный аналог карточки приза с общими маршрутами и адаптерами: слева «Информация о призе» (с «Обновить») + «Розыгрыш» (visible по `raffle_id`), справа «Статус приза» (статические 14 options)/«Владелец»/«Акт»; от раздела участника — прежние breadcrumb «Участники → {full_name} → Призы → title» и Menubar `user.json` (GET `/api/ops/users/{user_id}` сохранён — маршруты меню биндятся на `state.userData.id`); **отличия от карточки приза**: кнопки «Назначить» и диалога нет — свободный приз отображается как есть (панели «—», «Отозвать» скрыт по `has_owner`), `revokePrize` — confirm → DELETE `/api/ops/users/{$location.routeParams.user_id}/prizes/{$location.routeParams.prize_id}` (ID владельца из роута) → тост «Приз отозван у участника» + **navigate** в список призов участника `/ops/users/{user_id}/prizes` вместо `refresh`; `changePrizeStatus` без изменений; классический GET карточки приза (§7.3) и адаптер `prize.get.response` удалены — потребителей не осталось; §14 дока «Дополнение. Система статистики»), каталог призов (`/ops/prize-catalog` — раздел «Призы» получил верхнее меню по образцу участника: `config/menus/prizes.json` («Призы» + «Каталог призов»), menuSection с Menubar первой секцией на обеих страницах раздела, `$ref` сиблингом в `menubar.props`; страница целиком на execute запроса статистики `prize-catalog`: адаптер метаданных fallback-first — 9 колонок таблицы и 2 options-фильтра из спеки, пока бэкенд не отдаёт свои fields/filters (6 popup-полей — ID приза, описание, картинки, даты — исключены из колонок на уровне адаптера и показываются в попапе); ленивая таблица с кнопкой-иконкой `pi pi-eye` в последней колонке — клик по строке или кнопке открывает попап Dialog со всеми 15 полями строки (selectionMode single — курсор-поинтер активных строк, как на остальных списках; даты — `dataType: date`, флаги — метками «Да»/«Нет») и картинкой из `image_url` (Image с превью, ширина 300, скрыта без URL; URL собирает response-адаптер — `crm_api_url` кампании из ctx + `image` через `buildFileUrl` `_shared.js`, служебный `image_source_url` показывается только текстом; карточек у призов каталога нет), фильтры с числовой картой 0/1 («Видимость участнику»/«Наличие в плане CRM», «ничего или всё → пусто»), поиск по 5 полям с экранированием, сортировка по карте §4 спеки с `price_rub` → `pc.price` (дефолт `created_at + DESC`, белый список `PRIZE_CATALOG_SORTABLE_COLUMNS` в `_shared.js`); §12 дока «Дополнение. Система статистики»), акты (`/ops/acts`, добавление и редактирование), розыгрыши (`/ops/raffles` — список, карточка со всеми полями API, панелью «Управление» (публикация, начало/завершение проведения, расчёт шансов, черновик, аннулирование, протокол), кнопкой «Редактировать» в низу панели «Информация о розыгрыше» под разделителем (активна по флагу `is_editable`) и панелью «Шансы розыгрыша» — lazy-таблица шансов выборки (§8.9) с колонками из фактических полей ответа; редактирование — форма из панелей «Параметры розыгрыша» (название, тип, типы источников шансов — MultiSelect) и «Даты розыгрыша» (сбор и публикация) по образцу карточки участника, источники шансов — MultiSelect) и сообщения обратной связи (`/ops/messages` — поиск + фильтр по теме из справочника `feedback_topics` (`ops/dictionaries/[name]` → `/api/v1/crm/dictionaries/[name]`); список с колонками дата/имя/e-mail отправителя/тема/сокращённое сообщение; по клику на строку открывается модальное окно со всеми данными сообщения: тема, код обращения, отправитель, статус доставки, дата, полный текст — с кнопками «Написать письмо» (mailto) и «Закрыть»). Скачивание и просмотр файлов (документы участника, фото чеков, бланк акта) идёт через универсальный файловый прокси `ops/files/**`: `/api/ops/files/<путь из ответа API>` → `{crm_api_url}/api/v1/crm/<путь>`; фото чеков и бланк акта переписываются на прокси в адаптерах (`receipt.get.response.js`, `act.get.response.js`), сырые пути сохраняются в `url_raw`/`file_url_raw`. Маршруты страниц и правила матчинга — [docs/config-reference.md](docs/config-reference.md), реестр API-роутов — `config/system/api-routes.json`. Страницы канала CRM-управления описаны в `config/pages/crm-management/` — модерация чеков (`/mgmt/receipts`, маршрут `mgmt/receipts` management-канала: `{base_api_url}/receipts`, адаптеры `mgmt.receipts.get.*`; карточка чека `/mgmt/receipts/[receipt_id]` объединяет просмотр и модерацию — панель «Модерация» (торговая сеть, статус, комментарий, кнопки «Автомодерация»/«Применить»), участник подгружается SSR-цепочкой `GET /api/ops/users/{$state.receiptData.user_id}`, отдельная страница редактирования удалена). Раздел «Статистика» (`config/pages/promo-instance/stats.json`, `stats-reports.json`, `stats-report.json`; меню `config/menus/stats.json` с переключением «Статистика»/«Управление отчетами») — страница работы с отчётами (`/ops/stats`: слева поиск и таблица только активных отчётов, выбор строки заполняет правую панель — название отчёта, параметры периода startDate/endDate, кнопки «Запустить»/«Выгрузить XLSX»; результат — lazy-таблица по колонкам отчёта), страница управления отчётами (`/ops/stats/reports`: таблица с поиском по названию и фильтром активности, кнопка «Создать отчёт» создаёт отчёт-заглушку и обновляет список) и страница отчёта (`/ops/stats/[report_id]`: название, флаг активности, SQL, JSON-редактор полей выдачи, кнопки «Запустить» (результат — в lazy-таблице, постранично), «Выгрузить XLSX» (file-маршрут `ops/stats/reports/[report_id]/export`, POST + `?format=xlsx`), «Сохранить» (PATCH), «Удалить»; выполнение — POST `ops/stats/reports/[report_id]/execute` с флагом `query: true` — page/limit уходят в query). Страница «Участники» (`/ops/users`) — бывший эксперимент «Список участников v2» (09.10.26: файл `users-v2.json` переименован в `users.json`, роут `/ops/users-v2` → `/ops/users`, прежний список участников сохранён в `.skip-read/backup/001/users.json`); построена целиком на execute запроса статистики: GET метаданных — тоже по ручному query_id (`GET /api/v1/crm/stats/query/{query_id}`, обновление 09.10.26 — заменил GET по UUID отчёта) — отдаёт колонки и фильтры с лейблами (статус участника, статус анкеты, согласие на рассылку, дата регистрации, баланс баллов — значения БД захардкожены в адаптерах), POST выполняет список через `POST /api/v1/crm/stats/query/{query_id}/execute` по ручному идентификатору (`query_id = users` — задаётся в поле «ID запроса» на странице «Запрос», где вместо копирования UUID теперь это поле) (§10 дока «Дополнение. Система статистики»); параметры запроса (сортировка, поиск) хранятся в отдельном объекте state.usersQuery — ответ execute затирает state.users целиком (адаптер возвращает только value/totalRecords/first/rows), поэтому не возвращаемые сервером sortField/sortOrder/search переживают ответ только там; onSort перед запросом пишет event.sortField/sortOrder в usersQuery (setProperty с вложенным путём — mergeState игнорирует поле пути), таблица привязана к @state.usersQuery.* — индикатор сортировки в заголовке колонки отображается и переключается, поиск не очищается после обновления списка (§10.4 дока «Дополнение. Система статистики»); значения для отображения подставляет response-адаптер execute: статусы участника/анкеты — словами (теми же, что в фильтрах), рассылка — иконкой (зелёная галочка/красный крестик, паттерн is_promo), сортировка и поиск работают по исходным кодам. Страница «Чеки» (`/ops/receipts`) — бывший эксперимент «Просмотр чеков v2» (09.10.26: файл `receipts-v2.json` переименован в `receipts.json`, id `receipts-v2` → `receipts`, роут `/ops/receipts-v2` → `/ops/receipts` — его же используют пункт navbar «Чеки» и хлебные крошки карточки чека; прежний список чеков на классическом эндпоинте сохранён в `.skip-read/backup/002/receipts.json`, его GET-роут `ops/receipts` остался в системе для счётчика принятых чеков на карточке участника) — список чеков целиком на execute запроса статистики по образцу users (свои адаптеры `stats.receipts.*` и state-ключи `receiptsList`/`receiptsQuery`): GET метаданных и выполнение — оба по ручному `query_id = receipts` (поле «ID запроса» страницы «Запрос»): GET `/api/v1/crm/stats/query/{query_id}` (обновление 09.10.26 — заменил GET по UUID отчёта) отдаёт колонки и фильтры, POST `ops/receipts/query/receipts/execute` выполняет список (нужен развёрнутый бэкендом роут `POST /api/v1/crm/stats/query/{query_id}/execute`); фильтры — «Статус модерации» и «Статус ФНС» (options: пусто или всё выбрано → ограничение не применяется), «Период регистрации» и «Период покупки» (period — настенное время пояса API строковыми литералами, без CONVERT_TZ), «Сумма акционных продуктов, ₽» (range — поля «От»/«До» без бегунка), «Есть акционные продукты» (checkbox); быстрый поиск — LIKE по ФН/ФП/ФД чека и коду, имени, фамилии, e-mail участника (спецсимволы экранируются); сортировка — по белому списку колонок SQL (`RECEIPTS_SORTABLE_COLUMNS` в `_shared.js`, дефолт `registration_date + DESC`), payload — только `page/limit/replacements` со всеми 13 ключами макросов; response-адаптер понимает форматы `{rows, meta}` и `{rows, pagination}` спеки и текущий `{items, pagination}`, лейблы статусов — серверный `<field>_label` в приоритете; кнопка в строке — карточка участника; последний столбец таблицы — иконка-стрелка (`pi pi-arrow-right`), она же переход по клику строки — на существующую карточку чека `/ops/receipts/{id}` (§11 дока «Дополнение. Система статистики»). Чеки участника (`/ops/users/[user_id]/receipts`) — тот же запрос `receipts` с макросом `USER_ID_FILTER` (id участника из роута); страница переведена на execute 09.10.26 (двойник «Чеков», кнопка «Найти чеки в модерации» сохранена), прежний вариант — в `.skip-read/backup/003/user-receipts.json` (§11.4 дока «Дополнение. Система статистики»). Список актов (`/ops/acts` — переведён с классического REST на execute запроса статистики `acts` по образцу призов: адаптер метаданных fallback-first — 32 колонки §3 и 17 фильтров §5.1 спеки «Акты получения призов» (экземпляры с `act_required = 1` или загруженным сканом акта; персональные данные — только признаки наличия; `instance_id` и служебные поля файла скрыты из таблицы — кнопка-стрелка и клик строки ведут на карточку акта по `instance_id`), пока бэкенд не отдаёт свои fields/filters; компоновка сохранена — кнопка-участник и стрелка на карточку акта на своих местах; request шлёт `{page, limit, replacements}` со всеми 23 макросами (act_status/prize — options, has_file и 11 флагов документов — options «Есть»/«Нет» tri-state «только Есть → IS NOT NULL / только Нет → IS NULL / оба или ни одного → без ограничения» с переименованиями — «Паспорт: Адрес регистрации», «Паспорт: скан основной», «Паспорт: скан регистрации», «ИНН: скан», «СНИЛС: скан», price — рубли→копейки, 2 периода — wall-границы, поиск по 10 полям — документы не включаются; фильтр «Акт требуется» убран — ключ `ACT_REQUIRED_FILTER` остаётся в replacements и всегда пуст), дефолт сортировки «Дата загрузки акта» DESC, белый список `ACTS_SORTABLE_COLUMNS` в `_shared.js`; лейблы статусов/сводного состояния и «Да»/«Нет» для всех 13 булевых колонок §3 (null/нет записи — «Нет») — в response-адаптере; §15 дока «Дополнение. Система статистики»). Карточка акта (`/ops/acts/[act_id]` — переведена с классического REST (GET карточки) на execute запроса статистики `act` по образцу карточки приза: литеральный POST `ops/acts-card/execute` → `/api/v1/crm/stats/query/act/execute` (`query: true`); request-адаптер — общий с карточкой приза (`stats.act.execute.request` алиасится на `stats.prize-card.execute.request.js` — контракты запросов идентичны §0: один макрос INSTANCE_ID в кавычках из `routeParams.act_id`, page=1/limit=1, мусорный UUID → пустой ключ — сервер отвечает 422, панели остаются пустыми), response-адаптер `stats.act.execute.response.js` собирает полный `state.act` (68 полей — акт + метаданные скана, участник (11), анкета ПД (8, «Да»/«Нет»/«—»), 4 скана × (файл/формат/размер/дата), приз кратко (7), розыгрыш кратко (6); лейблы §5.4 спеки — `act_state` с Tag-severity, `raffle_status`, `raffle_source_types` («code, code» → «Чек, Выигрыш в игре, …») + словари призов/участников, серверный `*_label` приоритетен; «Готовность комплекта» §5.5 — `docs_missing[]`/`docs_missing_text`/`docs_ready` считаются в адаптере; `*_stored_name` наружу не выводятся); скачивание бланка сохранено через классический GET — второй фид страницы (`act.get.response` → `state.actFile.file_url` через прокси `/api/ops/files/**`), кнопка «Скачать» с warn-тостом при пустом URL; панели: слева «Информация об акте» (обновление, Tag сводного состояния, метаданные скана), «Информация о документах участника» (visible по `user_id`; готовность комплекта Tag + «Отсутствует», анкета, 4 скана — даты через dataType date) и «Информация о призе» с переходом к призу по `instance_id`; справа «Участник» («Перейти» disabled у свободного экземпляра) и «Розыгрыш» (visible по `raffle_id`, переход); GET/DELETE карточки и шорткат «Удалить» не изменены; §16 дока «Дополнение. Система статистики»).

---

# Запуск

```bash
npm install
npm run dev       # Dev-сервер
npm run build     # Production-билд
```

### Docker

```bash
docker compose up -d          # Собрать и запустить на порту 3030
docker compose logs -f        # Смотреть логи
docker compose down           # Остановить
```

Приложение будет доступно на `http://localhost:3030`.

### HTTPS (production) — CentOS 7 / Bitrix

На production-сервере приложение доступно через nginx reverse proxy в Bitrix-окружении:

- **Публичный URL:** `https://dev.ssd26.srv08.ru:3003`
- **Внутренний порт контейнера:** 3000
- **Внутренний порт Docker (localhost):** 3030 (только для nginx)
- **nginx config:** `.skip-read/deploy/CentOS7/nginx-crm.conf` (одноразовая настройка, архивирована)
- **deploy script:** `scripts/deploy-remote.sh`
- **reconfigure script (update config only):** `scripts/deploy-remote-configure.sh`

**Настройка nginx на сервере (выполняется один раз):**

```bash
# 1. Копируем и активируем конфигурацию Nginx (файл в архиве .skip-read/deploy/CentOS7/)
sudo cp .skip-read/deploy/CentOS7/nginx-crm.conf /etc/nginx/bx/site_avaliable/
sudo ln -s /etc/nginx/bx/site_avaliable/nginx-crm.conf /etc/nginx/bx/site_enabled/nginx-crm.conf

# 2. Проверяем синтаксис и перезапускаем Nginx
sudo nginx -t && sudo systemctl reload nginx

# 3. Открываем внешний порт 3003 в файрволе
sudo firewall-cmd --zone=public --add-port=3003/tcp --permanent
sudo firewall-cmd --reload
```

**Схема подключения:**

```
Пользователь → https://dev.ssd26.srv08.ru:3003 → nginx (ssl) → http://127.0.0.1:3030 → Docker (порт 3000)
```

Порт 3030 контейнера привязан к `127.0.0.1` (localhost), поэтому недоступен извне напрямую — только через nginx.

**Конфигурация вне контейнера:**

- `config/` — конфигурация CRM и адаптеры (монтируется в `/app/config`)
- `messages/` — файлы локализации (монтируется в `/app/messages`)
- `.env.production` — переменные окружения

Для применения изменений в конфигурации достаточно перезапустить контейнер:

```bash
docker compose restart
```

**Удалённый деплой и обслуживание Docker (скрипты в папке `scripts/`):**

- `scripts/deploy-remote.sh` — сборка образа локально, отправка на сервер (образ + compose + `.env.production` + `config/` + `messages/`), `docker load` и `docker compose up -d --force-recreate`.
- `scripts/deploy-remote-configure.sh` — только конфигурация (compose, `.env.production`, `config/`, `messages/`) и `docker compose up -d --force-recreate`.
- `scripts/docker-logs.sh` — логи контейнера приложения **на сервере деплоя**: запуск без параметров → ssh-подключение (быстрый pre-check с понятным сообщением при недоступности) → `sudo docker logs -f crm-frontend`; выход — Ctrl+C. Локального режима нет: контейнер существует только на сервере — локально приложение лишь собирается в образ для отправки (`deploy-remote.sh`); константы сервера те же, что у деплой-скриптов, имя контейнера — в константах шапки скрипта.
- `scripts/docker-logs-clear.sh` — очистка лога приложения **на сервере деплоя**, запуск без параметров и без подтверждений: определяет путь json-лога контейнера (`sudo docker inspect --format '{{.LogPath}}'`), показывает размер до/после и делает `sudo truncate -s 0` именно файла (не `rm`: лог держится открытым дескриптором работающего контейнера — truncate освобождает место сразу и не ломает `docker logs`, а `rm` освободил бы место только при пересоздании контейнера). Причина: в `docker-compose.yml` нет секции `logging` (json-file без max-size) — лог растёт неограниченно; если sudo на сервере ограничен белым списком команд, `truncate` нужно в него добавить.
- `scripts/docker-cleanup-local.sh` — очистка кэша Docker на **локальной машине** (build-cache растёт здесь: образы собираются локально перед каждым деплоем). По умолчанию безопасно: `docker builder prune` + dangling-образы — контейнеры, сети, тома и тегированные образы не трогаются; `--deep` — плюс `docker system prune` (остановленные контейнеры, неиспользуемые сети и образы; тома — нет); `--volumes` — плюс тома (ОПАСНО: именованные тома ВСЕХ проектов, включая БД, запрашивает подтверждение); `--yes` — без подтверждения; `--dry-run` — только показать план (`docker system df` — read-only — выполняется и в dry-run). Показывает `docker system df` до и после.
- `scripts/docker-cleanup-remote.sh` — очистка Docker на **сервере деплоя** через ssh + `sudo docker` (те же константы сервера, что у деплой-скриптов). На сервере нет build-cache (образы приезжают через `docker load`), зато каждый перезагруженный деплой оставляет прошлый образ dangling — поэтому safe-режим это `docker image prune -f`. Флаги `--deep`/`--volumes`/`--yes`/`--dry-run` — те же, что у локального скрипта; dry-run печатает ssh-команды, не удаляя ничего.

Оба скрипта перед копированием **удаляют на сервере** `config/` и `messages/` — устаревшие файлы (переименованные/удалённые страницы, адаптеры) не накапливаются. `--force-recreate` обязателен: `up -d` без него не пересоздаёт контейнер при изменении только смонтированных файлов, и приложение продолжало бы работать со старым конфигом.

Файлы `.legacy`, `.skip-read`, `config` исключены из docker build context (`.dockerignore`). **`messages/` в контексте остаётся**: Turbopack при сборке сканирует эту папку для динамического импорта локалей в `src/i18n/request.ts` — без неё сборка падает с `Module not found`. В runner-образ ни `config`, ни `messages` не попадают — монтируются с хоста.

# Конфигурация

Все настройки в `config/crm-config.json` и переменных окружения (`.env`):

**Переменные окружения:**

| Variable                       | По умолчанию               | Описание                                                                                                                             |
| ------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `CONFIG_PATH`                  | `./config/crm-config.json` | Путь к главному конфигу CRM                                                                                                          |
| `NODE_ENV`                     | `development`              | Режим окружения                                                                                                                      |
| `DEBUG_MODE`                   | `false`                    | Включить отладочное логирование                                                                                                      |
| `NEXT_PUBLIC_BASE_URL`         | (пусто)                    | Базовый URL приложения (используется в макросах)                                                                                     |
| `PORT`                         | `3000`                     | Порт dev-сервера                                                                                                                     |
| `BITRIX_API_URL`               | (пусто)                    | URL для API 1С Битрикс (авторизация)                                                                                                 |
| `BITRIX_INTERNAL_SECRET`       | (пусто)                    | Секретный ключ для внутренних запросов к Битрикс. Если значение содержит спецсимволы, закодируйте его в Base64 с префиксом `Base64_` |
| `JWT_SECRET`                   | (пусто)                    | Секрет для верификации JWT-токенов. Если значение содержит спецсимволы, закодируйте его в Base64 с префиксом `Base64_`               |
| `BITRIX_API_TIMEZONE`          | `Europe/Moscow`            | Часовой пояс сервера API: пояс для дат подстановки статистических отчётов (`replacements`)                                           |
| `NEXT_PUBLIC_USE_SYSTEM_FONTS` | `false`                    | Пропустить загрузку Google Fonts (системные шрифты)                                                                                  |

**Параметры `config/crm-config.json`:**

| Раздел               | Описание                                          |
| -------------------- | ------------------------------------------------- |
| `title`              | Заголовок приложения                              |
| `navbar`             | Пункты навигации (label, icon, route, feature, header, separator) |
| `userMenu`           | Меню пользователя (профиль, выйти)                |
| `pages`              | Массив страниц с секциями, блоками и компонентами |
| `adapters`           | Адаптеры данных (replace, js)                     |
| `config`             | Конфигурация приложения (name, version, baseURL)  |
| `config.indexPageId` | ID страницы для маршру `/`                        |
| `config.baseURL`     | Базовый URL для API-запросов                      |
| `config.timeout`     | Таймаут запросов в мс                             |
| `config.features`    | Флаги функциональности                            |
| `config.apiRoutes`   | Маршруты API (path → url) с поддержкой макросов   |
| `config.camps`       | Список кампаний (id, name, URLs, подписи) с UI-фичами (`features`) |

**Фичи кампании** — карта `features` в записи `config/system/camps.json`
управляет видимостью UI: пунктов меню и любых элементов страниц (секция,
блок, компонент с полем `feature`). Отсутствующий ключ = включена; контроль
визуальный, маршруты не блокируются. Скрытые гейтом элементы исключаются из
DOM/SSR и не оставляют пустых ячеек в grid-раскладке — ряд сжимается.
Реестр: `user_docs`, `receipts`,
`products`, `prizes`, `points`, `messages`, `raffles`, `moderation` — разделы
модерации CRM-управления (в кампании
`avito_to_the_top` выключены `user_docs`, `receipts`, `products`, `prizes`,
`messages`, `moderation` — гейтуются пункты меню, счётчики карточки участника,
панель модерации чеков, секция «CRM-управление» navbar). Подробно — в `docs/config-reference.md` (раздел
«Фичи кампании»).

**Переключение кампании** — селектор в сайдбаре (`CampMenuSection`, под меню
навигации) записывает cookie `camp_id` и уводит на корневую страницу
(`window.location.replace("/")`): URL предыдущей кампании (карточки сущностей
с «чужими» ID, query-параметры списков, страницы, скрытые фича-гейтом
целевой кампании) под новой cookie давал бы несоответствие данных или 404 —
корень резолвится через `config.indexPageId` конфига выбранной кампании.
`replace` подменяет запись истории — Back не возвращает на адрес прежней
кампании.

**Конфигурации кампаний** — при старте строится реестр конфигов в памяти
(`Map<code, config>`, ключ — слаг `code` кампании из camps.json): кампания
без `config_patch` использует эталонный конфиг, с `config_patch` — клон
эталона с наложенной дельтой (объекты — слияние вглубь; массивы — матчинг по
`id`/`route`/`path`/`url`/`key`/`name`/`field` с добавлением новых; массив без
идентифицирующих полей — замена целиком (`commands`, `dataInit`); `null` —
удаление поля; `need_to_remove: true` — удаление элемента массива). Запрос
адресует конфиг своей кампании по cookie `camp_id` (`getConfigForCamp`:
id → code → реестр) — без переключения общего глобала, гонки между кампаниями
исключены; `$ref` в файле патча резолвятся относительно файла патча (тот же
`$RefParser`, что и для эталона). Первый патченный камп — «Авито 2026»
(`code: avito_to_the_top`; патч разбит на файлы через `$ref`-шим —
`patch.json` → `adapters.json` / `api-routes.json` / `menus/navbar.json` /
`pages.json` →
`pages/users-list.json` + `pages/user-card.json` + `pages/transactions-list.json` +
`pages/user-transactions.json`, см. `docs/config-reference.md`
→ «$ref-разделение патча»): страница «Участники» со своими адаптерами
users (поиск по стандартным полям реестра + `avito_id`/`telegram_id`),
dropdown-фильтры «Категория»/«Лига» из справочников с пунктом «Не назначено»
(сентинел `__none__` → SQL `col IS NULL OR col = ''`; статические api-маршруты
справочников с адаптером `dictionaries.response.avito`), обобщённые пункты
пар лиг `*_ML`/`*_ML_big` — «<имя без _big> (все)» с псевдо-кодом `pair:<base>`
(в запросе разворачивается в `IN ('base', 'base_big')`; агрегации пары —
место в рейтинге — общие на бэкенде), порядок блока поиска
«Поиск → Категория → Лига → Фильтры» (кнопка «Фильтры» переставлена в конец
через `need_to_remove` + повторное добавление), без колонки «Рассылка»;
карточка участника — 6 новых строк в «Профиле» (Avito ID, Telegram ID,
Категория, Лига, место в рейтинге, «Результат лучше, чем у») и таблица
«Задания» (lazy DataTable с сортировкой и пагинацией, URL-синхронизация;
9 колонок в фиксированном порядке задачи, кнопка-иконка «подробнее» в
последнем столбце — клик по строке или кнопке открывает попап деталей
задания с 14 полями в трёх блоках и «Да»/«Нет» для длительных заданий;
запросы `user-avito`/`user-avito-tasks` — `ops/users-v2/rating/execute`,
`ops/users-v2/tasks[/execute]`); страницы «Транзакции» — список кампании
`/ops/transactions` (поиск + FiltersPanel с определениями фильтров из спеки,
колонки из спеки пока сервер не отдаёт свои метаданные — fallback-first,
ленивая таблица без клика по строке) и транзакции участника
`/ops/users/[user_id]/transactions` (меню карточки, запрос
`user-transactions`); 4 literal-маршрута `ops/transactions[/execute]` /
`ops/user-transactions[/execute]` вместо generic users-query (по прецеденту
чеков); пункт navbar «Транзакции» (дельта-ключ `navbar` патча, append в конец
промо-группы) и пункт «Транзакции» в меню карточки («Достижения», camp-копия
`menus/user.json`); эталонный navbar: «Модерация чеков» — отдельная секция
«CRM-управление» в конце списка, после пунктов промо-группы (заголовок с
собственным гейтом `moderation`: filterNavItems не собирает заголовок с
непройденной фичей — иначе он приклеился бы к аппенденным патчем пунктам,
т.к. mergeArray аппендит их в конец массива) с гейтом по фиче `moderation` — секция видна
только кампаниям с разделами модерации;
см. §10.5–10.7 дока «Дополнение. Система статистики»). Подробно —
`docs/config-reference.md` (раздел «Конфигурации кампаний»).

→ Полное описание: [docs/config-reference.md](docs/config-reference.md)

---

# Справочники

## Компоненты

→ [docs/components-reference.md](docs/components-reference.md)

Полное описание всех реализованных компонентов системы: пропсы, события, типы фильтров, примеры конфигурации.

Движок передаёт MultiSelect и Panel стабильные DOM-id из `id` компонента в конфиге (`{id}-input` для скрытого инпута MultiSelect) — иначе PrimeReact генерирует их через `UniqueComponentId()`, чей счётчик различается между SSR и гидратацией, что даёт hydration-mismatch в React 19.

## Конфигурация

→ [docs/config-reference.md](docs/config-reference.md)

App, Page, Section, Block, Component, Command, LayoutConfig, ElementMeta.

## Макросы

→ [docs/macros-reference.md](docs/macros-reference.md)

14 типов макросов: state, config, location (включая routeParams для динамических маршрутов вида `[id]`; при конфликте шаблонов выбирается наиболее специфичный — см. [docs/config-reference.md](docs/config-reference.md)), now, session/localStorage, cookie, window, math, device/browser, env.

## Линковка

→ [docs/linkage-reference.md](docs/linkage-reference.md)

Реактивная привязка `@...`, binding-строки, подписка, отличие от макросов.

## Форматирование данных

→ [docs/data-format-reference.md](docs/data-format-reference.md)

7 типов: Date, Time, Number, Currency, RelativeTime, List, Plural.

## Команды

→ [docs/commands-reference.md](docs/commands-reference.md)

17 типов команд: setProperty, setState, sendRequest, showToast, navigate, confirm, sequence, URL params, refresh.

## Data Adapter

→ [docs/data-adapter-reference.md](docs/data-adapter-reference.md)

Replace-адаптер (макро `$value$`), JS-адаптер (`transform(data)`).

## Data Feed

→ [docs/data-feed-reference.md](docs/data-feed-reference.md)

DataFeedConfig, серверный/клиентский режимы, обработка ошибок.
Адаптер может быть строкой (response) или объектом `{ request: "...", response: "..." }` для трансформации данных до/после запроса.

## API Router

→ [docs/api-router-reference.md](docs/api-router-reference.md)

`/api/[...route]`, apiRoutes, безопасность, проброс заголовков.

## Архитектура

→ [docs/architecture-reference.md](docs/architecture-reference.md)

StateManager, ElementIndex, PathResolver, Component Rendering, Event System.

## Авторизация

→ [docs/auth-reference.md](docs/auth-reference.md)

## Стенды

`tests/*.js` — регрессионные стенды конфигов и движка (проверки без браузера,
прогон `node tests/<имя>.js`; cwd-независимы — работают из корня и из
tests/); упомянуты в CHANGELOG при каждом изменении. Устаревшие стенды
(проверяющие заменённые структуры) удаляются, актуальные — поддерживаются
зелёными.

# Справочник конфигурации CRM Platform

Полное описание всех параметров конфигурации с примерами.

---

## 1. App (Приложение)

Корневой элемент конфигурации. Определяет глобальные настройки приложения.

### Параметры

| Параметр   | Тип                   | Описание                                     | Обязательно |
| ---------- | --------------------- | -------------------------------------------- | ----------- |
| `id`       | `string`              | Уникальный ID приложения                     | ✅          |
| `type`     | `"app"`               | Тип элемента                                 | ✅          |
| `title`    | `string`              | Заголовок приложения (отображается в header) | ✅          |
| `state`    | `Record<string, any>` | Глобальное состояние приложения              | ❌          |
| `pages`    | `Page[]`              | Массив страниц                               | ✅          |
| `navbar`   | `NavbarConfig`        | Конфигурация боковой панели                  | ❌          |
| `userMenu` | `UserMenuConfig`      | Конфигурация меню пользователя               | ❌          |
| `adapters` | `Record<string, ...>` | Адаптеры данных (replace, js)                | ❌          |
| `config`   | `AppConfig`           | Конфигурация приложения                      | ✅          |

### Пример

```json
{
  "id": "crm",
  "type": "app",
  "title": "CRM Platform",
  "state": {},
  "navbar": { ... },
  "userMenu": { ... },
  "pages": [{ "$ref": "./pages/promo-instance/profile.json" }],
  "config": { ... }
}
```

> **Структура страниц**: страницы группируются по каналам/инстансам — `config/pages/promo-instance/` содержит операционные страницы промо-инстанса (участники, чеки, призы, каталог призов, акты, сообщения — оба списка призов и карточка приза работают на execute запросов статистики, см. доку «Дополнение. Система статистики» §12–14), `config/pages/crm-management/` — страницы канала CRM-управления (модерация чеков). В `pages` указывается полный относительный путь (`./pages/promo-instance/...`, `./pages/crm-management/...`). Значения `$ref` внутри файла страницы резолвятся **относительно самого файла**, поэтому при переносе страницы в подпапку её внутренние ссылки поднимаются на уровень выше: `../menus/user.json` → `../../menus/user.json`.

### NavbarConfig

| Параметр | Тип         | Описание              |
| -------- | ----------- | --------------------- |
| `id`     | `string`    | Уникальный ID навбара |
| `items`  | `NavItem[]` | Пункты навигации      |

### NavItem

| Параметр    | Тип                | Описание                                                      |
| ----------- | ------------------ | ------------------------------------------------------------- |
| `label`     | `string`           | Текст пункта                                                  |
| `icon`      | `string`           | CSS-класс иконки (например, `pi pi-home`)                     |
| `route`     | `string`           | Маршрут для перехода (например, `/dashboard`)                 |
| `feature`   | `string\|string[]` | Фича-гейт кампании (см. «Фичи кампании»)                      |
| `header`    | `string`           | Подзаголовок раздела (выделен, без перехода)                  |
| `separator` | `boolean`          | Показать разделитель                                          |

> **Подзаголовок (`header`)** — пункт-заголовок группы: рендерится компонентом PrimeReact `Divider` (`align="left"`, текст = значение `header`), команда перехода не навешивается, поэтому клик никуда не ведёт и пункт никогда не подсвечивается как активный. В свёрнутой панели (4rem) вместо текста выводится первая буква подзаголовка (по центру). Цвет текста приглушён PrimeFlex-классом `text-color-secondary` — кастомные CSS не используются. Приоритет над `route` и `separator`.

```json
"items": [
  { "header": "Промо-инстанс" },
  { "label": "Участники", "icon": "pi pi-users", "route": "/ops/users" },
  { "separator": true }
]
```

### AppConfig

| Параметр      | Тип                       | Описание                             |
| ------------- | ------------------------- | ------------------------------------ |
| `name`        | `string`                  | Имя приложения                       |
| `version`     | `string`                  | Версия приложения                    |
| `indexPageId` | `string`                  | ID страницы для маршру `/`           |
| `baseURL`     | `string`                  | Базовый URL для API-запросов         |
| `timeout`     | `number`                  | Таймаут запросов в мс                |
| `features`    | `Record<string, boolean>` | Флаги функциональности               |
| `apiRoutes`   | `ApiRouteConfig[]`        | Маршруты API (path → url)            |
| `camps`       | `CampItem[]`              | Список кампаний для мульти-кампаний  |
| `locale`      | `LocaleConfig`            | Настройки локали (default, fallback) |

> **Важно:** Поля `baseURL` и `timeout` находятся на уровне `config`, а не внутри вложенного `api` (структура плоская, см. пример ниже).

### Пример AppConfig

```json
{
  "config": {
    "name": "CRM Platform",
    "version": "1.0.0",
    "indexPageId": "dashboard",
    "baseURL": "http://localhost:3000",
    "timeout": 10000,
    "features": {
      "darkMode": true,
      "apiAccess": true
    },
    "apiRoutes": [
      {
        "path": "get-stats",
        "url": "https://api.example.com/{$config.baseURL}/mocks/stats.json"
      }
    ],
    "locale": {
      "default": "ru-RU",
      "fallback": "en-US"
    }
  }
}
```

### indexPageId

Специальный параметр для определения страницы, которая загружается при访问 `/` (корневой маршрут).

```json
{
  "config": {
    "indexPageId": "dashboard"
  }
}
```

При открытии `/` система находит страницу с `id: "dashboard"` и загружает её.

---

## 2. Page (Страница)

Страница приложения с уникальным маршрутом.

### Параметры

| Параметр   | Тип                   | Описание                              | Обязательно |
| ---------- | --------------------- | ------------------------------------- | ----------- |
| `id`       | `string`              | Уникальный ID страницы                | ✅          |
| `type`     | `"page"`              | Тип элемента                          | ✅          |
| `route`    | `string`              | Маршрут страницы (например, `/users`) | ✅          |
| `state`    | `Record<string, any>` | Начальное состояние страницы          | ❌          |
| `meta`     | `PageMeta`            | Метаданные (title, description)       | ❌          |
| `sections` | `Section[]`           | Секции страницы                       | ❌          |
| `dataFeed` | `DataFeedConfig[]`    | Запросы API при загрузке страницы     | ❌          |
| `access`   | `AccessControl`       | Контроль доступа                      | ❌          |

### Пример

```json
{
  "id": "dashboard",
  "type": "page",
  "route": "/",
  "state": {
    "loading": false,
    "initialized": true
  },
  "meta": {
    "title": "Dashboard — CRM Platform"
  },
  "dataFeed": [
    {
      "url": "/api/get-stats",
      "method": "GET",
      "target": "state.stats"
    }
  ],
  "sections": [ ... ]
}
```

### PageMeta

| Параметр      | Тип      | Описание                        |
| ------------- | -------- | ------------------------------- |
| `title`       | `string` | Заголовок страницы (HTML title) |
| `description` | `string` | Описание страницы               |

### AccessControl

| Параметр      | Тип        | Описание               |
| ------------- | ---------- | ---------------------- |
| `roles`       | `string[]` | Разрешённые роли       |
| `permissions` | `string[]` | Необходимые разрешения |

---

## 3. Section (Секция)

Секция страницы — контейнер для блоков с layout.

### Параметры

| Параметр  | Тип                       | Описание                                               | Обязательно |
| --------- | ------------------------- | ------------------------------------------------------ | ----------- |
| `id`      | `string`                  | Уникальный ID секции                                   | ✅          |
| `type`    | `"section"`               | Тип элемента                                           | ✅          |
| `state`   | `Record<string, any>`     | Состояние секции                                       | ❌          |
| `layout`  | `LayoutConfig`            | Конфигурация макета                                    | ❌          |
| `blocks`  | `Block[]`                 | Блоки внутри секции                                    | ❌          |
| `visible` | `boolean\|VisibilityRule` | Условие видимости                                      | ❌          |
| `feature` | `string\|string[]`        | Фича-гейт кампании (см. «Фичи кампании»)               | ❌          |
| `grid`    | `GridConfig`              | Грид-раскладка с обёртками для блоков (см. GridConfig) | ❌          |

### LayoutConfig

| Параметр         | Тип                                                     | Описание                      |
| ---------------- | ------------------------------------------------------- | ----------------------------- |
| `type`           | `"grid"`, `"flex"`, `"stack"`, `"custom"`               | Тип макета                    |
| `direction`      | `"row"`, `"column"`                                     | Направление flex-контейнера   |
| `gap`            | `number`, `string`                                      | Отступы между элементами      |
| `columns`        | `number`                                                | Количество колонок (для grid) |
| `rows`           | `number`                                                | Количество строк (для grid)   |
| `alignItems`     | `"start"`, `"center"`, `"end"`, `"stretch"`             | Выравнивание по вертикали     |
| `justifyContent` | `"start"`, `"center"`, `"end"`, `"between"`, `"around"` | Выравнивание по горизонтали   |

### GridConfig

Настройка грид-раскладки для секции. Если `grid` указан, каждый блок секции автоматически оборачивается в `<div>` с соответствующим col-классом. Секция получает классы `grid grid-nogutter` (дополнительно к `className`).

Используется вместо CSS-свойства `gap`, которое ломает расчёт ширины у PrimeFlex колонок. Вместо `gap` отступы задаются через padding на wrapper-ах блоков.

#### Параметры

| Параметр  | Тип        | Описание                                                                   | Обязательно |
| --------- | ---------- | -------------------------------------------------------------------------- | ----------- |
| `cols`    | `string[]` | Массив col-классов для каждого блока. Порядок соответствует порядку блоков | ✅          |
| `padding` | `string`   | PrimeFlex padding-класс для всех wrapper-ов (например `"px-1"`)            | ❌          |

#### Пример

```json
{
  "id": "mainLayout",
  "type": "section",
  "grid": {
    "cols": ["col-12 md:col-10", "col-12 md:col-2"],
    "padding": "px-1"
  },
  "blocks": [
    { "id": "left", "type": "block", ... },
    { "id": "right", "type": "block", ... }
  ]
}
```

В результате рендерится:

```html
<section class="grid grid-nogutter">
  <div class="col-12 md:col-10 px-1">
    <div class="block-content">...</div>
  </div>
  <div class="col-12 md:col-2 px-1">
    <div class="block-content">...</div>
  </div>
</section>
```

> **Важно:** При использовании `grid` не нужно указывать col-классы в `block.className` или `block.wrapper.className` — они задаются только в `grid.cols`.

### Единая панель списковой страницы (`crm-list-panel`, обновление 30.12.26)

Все списковые страницы собирают поиск, виджеты-фильтры и таблицу в ОДНУ
секцию-панель: `section.className = "crm-list-panel mb-5"` (белый фон,
скругление 20px, бордер `#d3e7f3`, паддинг 24px, gap 22px — прототипные
`.card`/`.adm-card`; CSS в `src/app/styles/crm-prototype.css`). Внутри —
вертикальный стек блоков: тулбар (`className: "w-full flex flex-column
gap-3 md:flex-row md:flex-wrap md:align-items-center"`: от брейкпоинта md —
одна строка «поиск `flex-1 min-w-0` + дропдауны (`inline`, `min-w-max`
+ `flex-grow-0`) + кнопки», ниже md — колонка: поиск на всю строку,
контролы переносятся; поиск + дропдауны + кнопка «Фильтры»), блок
активных фильтров (чипы + дровер `FiltersPanel` — там, где панель фильтров
есть; чипы `w-full min-w-0` занимают отдельную строку тулбар-стека только
при наличии активных фильтров) и таблица. Прежняя пара секций «фильтры» +
«таблица» слита в одну `<x>ListPanel` на всех списковых страницах
(Участники, Чеки, Модерация чеков, Призы, Каталог призов, Акты, Сообщения,
Розыгрыши, Статистика, Отчёты, Запросы, списки карточки участника и
кемп-страницы транзакций); **id блоков сохранены** — дельты кемпов и стенды
ссылаются на них, изменились только id секций. На «Статистике» (`stats.json`)
панельный класс висит на блоках (`reportsBlock`/`runBlock`/`resultBlock`) —
страница композитная (список отчётов + панель запуска + результат). На карточке
модерации чека (`crm-management/receipt.json`) блок «Продукты чека» (поиск +
чипы/дровер + таблица продуктов) собран в такую же панель через LayoutGroup
(`productsListPanel`, `className: "crm-list-panel"`) внутри левой колонки —
id компонентов сохранены; поиск приведён к списковому тулбару (`flex-1
min-w-0`, кнопка «Фильтры» `min-w-max flex-grow-0`).

### Подзаголовок страницы (`crm-page-subtitle`, обновление 30.12.26)

Под каждым заголовком страницы — серый подзаголовок-пояснение (как
`.adm-muted` в прототипе): секция `<x>Header` переведена на колонку
(`className: "flex flex-column mb-5"`), после блока `<x>Title` добавлен
блок `<x>Subtitle` с одним компонентом `Text` без `level` (рендерится в
`<p>`) и `className: "crm-page-subtitle"` — 12px/1.55, `#667085`,
отступ от заголовка 5px (CSS `crm-prototype.css`; правило
`section:has(.crm-page-subtitle) > div:first-child > h1 { margin-bottom: 0 }`
убирает дефолтный нижний отступ H1). Кнопки хедера (обновление, сброс
состояния) остаются на строке заголовка; подзаголовок наследуется
кемп-вариантами страниц через дельту. На user-acts кнопка «Добавить акт»
перенесена в `actsTitle` (как на остальных страницах — справа).

---

## 4. Block (Блок)

Блок — контейнер для компонентов с обёрткой.

### Параметры

| Параметр     | Тип                       | Описание                                        | Обязательно |
| ------------ | ------------------------- | ----------------------------------------------- | ----------- |
| `id`         | `string`                  | Уникальный ID блока                             | ✅          |
| `type`       | `"block"`                 | Тип элемента                                    | ✅          |
| `blockType`  | `string`                  | Тип блока (content, header, sidebar, и т.д.)    | ❌          |
| `state`      | `Record<string, any>`     | Состояние блока                                 | ❌          |
| `wrapper`    | `WrapperConfig`           | Настройки обёртки (Card, Panel, и т.д.)         | ❌          |
| `components` | `Component[]`             | Компоненты внутри блока                         | ❌          |
| `visible`    | `boolean\|VisibilityRule` | Условие видимости                               | ❌          |
| `feature`    | `string\|string[]`        | Фича-гейт кампании (см. «Фичи кампании»)        | ❌          |
| `grid`       | `GridConfig`              | Грид-раскладка для компонентов (см. GridConfig) | ❌          |

### WrapperConfig

| Параметр    | Тип       | Описание                                    |
| ----------- | --------- | ------------------------------------------- |
| `type`      | `string`  | Тип обёртки (card, panel, fieldset, и т.д.) |
| `header`    | `string`  | Заголовок обёртки                           |
| `collapsed` | `boolean` | Начальное состояние (свёрнут)               |

Для `wrapper.component: "Panel"` в `props` дополнительно поддерживается `headerComponents` — массив компонентов (по схеме Component), рендерящихся в правой части хедера панели (слот `icons` PrimeReact Panel); биндинги и события работают как у обычных компонентов блока. Пример: кнопка «Обновить» на панели «Профиль» страницы участника (`config/pages/promo-instance/user.json`).

---

##### GridConfig на уровне блока

Аналогично `grid` в секции, но работает на уровне компонентов внутри блока.

**Пример:**

```json
{
  "id": "statCards",
  "type": "block",
  "grid": {
    "cols": ["col-6 md:col-3", "col-6 md:col-3", "col-6 md:col-3", "col-6 md:col-3"],
    "padding": "p-2"
  },
  "components": [
    { "id": "card1", "componentType": "StatCard", ... },
    { "id": "card2", "componentType": "StatCard", ... }
  ]
}
```

Результат рендеринга:

```html
<div class="...">
  <div class="col-6 md:col-3 p-2">
    <StatCard ... />
  </div>
  <div class="col-6 md:col-3 p-2">
    <StatCard ... />
  </div>
  ...
</div>
```

> **Важно:** `GridConfig` описан в разделе [3. Section → GridConfig](#gridconfig). Тип переиспользуется, поэтому параметры `cols` и `padding` идентичны.

---

## 5. Component (Компонент)

UI-компонент PrimeReact.

### Параметры

| Параметр    | Тип                       | Описание                                   | Обязательно |
| ----------- | ------------------------- | ------------------------------------------ | ----------- |
| `id`        | `string`                  | Уникальный ID компонента                   | ✅          |
| `type`      | `ComponentType`           | Тип компонента (InputText, Button, и т.д.) | ✅          |
| `props`     | `Record<string, any>`     | Props компонента                           | ❌          |
| `value`     | `any`                     | Значение (с поддержкой линковки `@...`)    | ❌          |
| `events`    | `EventConfig[]`           | Обработчики событий                        | ❌          |
| `visible`   | `boolean\|VisibilityRule` | Условие видимости                          | ❌          |
| `feature`   | `string\|string[]`        | Фича-гейт кампании (см. «Фичи кампании»)   | ❌          |
| `className` | `string`                  | CSS-классы                                 | ❌          |
| `style`     | `Record<string, any>`     | Inline-стили                               | ❌          |

### ComponentType

| Категория       | Типы                                                                                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Формы**       | InputText, InputNumber, InputTextarea, Password, Dropdown, MultiSelect, AutoComplete, Calendar, Checkbox, RadioButton, InputSwitch, Slider, Rating, ColorPicker, FileUpload |
| **Кнопки**      | Button, SplitButton                                                                                                                                                         |
| **Данные**      | DataTable                                                                                                                                                                   |
| **Панели**      | Card, Panel, Fieldset, Toolbar, TabView, Accordion                                                                                                                          |
| **Меню**        | Menubar, Breadcrumb, Steps                                                                                                                                                  |
| **Графики**     | Chart                                                                                                                                                                       |
| **Отображение** | Avatar, Badge, Tag, Chip, Skeleton, ProgressBar, ProgressSpinner, Message, Divider, Timeline, Text                                                                          |

### EventConfig

| Параметр   | Тип         | Описание                        |
| ---------- | ----------- | ------------------------------- |
| `type`     | `string`    | Тип события (onClick, onChange) |
| `commands` | `Command[]` | Команды для выполнения          |

---

## 6. Command (Команда)

Действие, выполняемое при событии компонента.

### Параметры

| Параметр     | Тип                   | Описание              | Обязательно |
| ------------ | --------------------- | --------------------- | ----------- |
| `id`         | `string`              | Уникальный ID команды | ❌          |
| `type`       | `CommandType`         | Тип команды           | ✅          |
| `params`     | `Record<string, any>` | Параметры команды     | ✅          |
| `trigger`    | `CommandTrigger`      | Условия выполнения    | ❌          |
| `conditions` | `Condition[]`         | Условия-фильтры       | ❌          |
| `onSuccess`  | `Command[]`           | Команды при успехе    | ❌          |
| `onError`    | `Command[]`           | Команды при ошибке    | ❌          |

### CommandType

| Команда          | Описание                                                         |
| ---------------- | ---------------------------------------------------------------- |
| `setProperty`    | Запись значения из source в target                               |
| `setState`       | Полная замена состояния элемента                                 |
| `mergeState`     | Слияние данных с текущим состоянием                              |
| `clearState`     | Очистка состояния элемента                                       |
| `toggleProperty` | Инвертирование boolean-поля                                      |
| `sendRequest`    | HTTP-запрос к API с записью результата в state                   |
| `showToast`      | Показ Toast-уведомления                                          |
| `navigate`       | Переход по URL                                                   |
| `logout`         | Выход из системы: POST `/api/auth/logout`, очистка cookies, редирект на `/login` (кнопка «Выйти» профиля) |
| `confirm`        | Диалог подтверждения с ветвлением (onConfirm/onCancel)           |
| `delay`          | Пауза в последовательности команд (мс)                           |
| `sequence`       | Последовательное выполнение нескольких команд                    |
| `log`            | Логирование в консоль (info, warn, error, debug)                 |
| `setUrlParams`   | Заменяет все URL параметры                                       |
| `mergeUrlParams` | Обновляет/добавляет URL параметры (сохраняет существующие)       |
| `setUrlParam`    | Изменяет один URL параметр                                       |
| `removeUrlParam` | Удаляет URL параметр                                             |
| `setUrlQuery`    | Заменяет всю query-строку URL (данные перезагружает refresh)     |
| `setToLocalStorage` | Сохраняет значение в localStorage браузера (key/value с макросами) |
| `getFromLocalStorage` | Читает значение из localStorage в state (target); ключа нет — target не трогается |
| `removeFromLocalStorage` | Удаляет ключ из localStorage                           |
| `refresh`        | Обновление страницы (mode: `"refresh"`, `"replace"`, `"reload"`) |

> Примечание: режим `"refresh"` (по умолчанию) шлёт `router.refresh()` — Next.js перезапускает SSR-dataFeed страницы, и AppEngine повторно применяет свежие результаты фида в client state (сравнение по содержимому фида), поэтому содержимое страницы действительно обновляется. Несохранённые клиентские правки state сбрасываются на данные сервера — это ожидаемое поведение кнопки «Обновить». Для обновления отдельного блока данных без участия SSR используйте вложенный `sendRequest` GET в `onSuccess` (см. шорткат `saveReceipt` карточек чека). В dev-режиме это работает при отключённом `experimental.serverComponentsHmrCache` в `next.config.ts`: при включённом (по умолчанию) флаге Next кэширует ответы `fetch` SSR-фидов между HMR-обновлениями и `router.refresh()` возвращает прежние данные (кэш очищается только навигацией или полной перезагрузкой страницы).

> Примечание (обновление 12.10.26): URL-команды (`setUrlParams` / `mergeUrlParams` / `setUrlParam` / `removeUrlParam` и path-варианты) меняют адрес через `window.history.pushState` — «немая» подмена записи истории без навигации: сервер не перезапускается, состояние страницы обновляют клиентские команды. Обратное восстановление по кнопкам браузера Back/Forward обеспечивает клиентский компонент `HistorySync` уровня root layout (`src/engine/HistorySync.tsx`): на `popstate` он вызывает `router.refresh()` — Next перезапускает SSR страницы по URL записи истории, и свежий `initialDataFeed` применяется re-apply-эффектом (сравнение по содержимому отсекает no-op перезаписи). Listener обязан жить вне AppEngine: Next патчит `pushState` и прикрепляет к записи своё дерево (`__NA`), поэтому Back на такую запись восстанавливает дерево из клиентского кэша роутера с `initialDataFeed`, собранным для прежнего URL, а popstate при переходе через границу страниц обрабатывает ещё смонтированный старый AppEngine — его cleanup при размонтировании отменял бы отложенный refresh, и новый инстанс вешал listener уже после события. Команда `setUrlQuery`
(обновление 12.10.26) заменяет query-строку целиком тем же pushState-механизмом
— данные под новую query перезагружает следующая команда `refresh`. Макрос
`{$query}` читает полную query-строку (алиас `{$location.search}`),
`{$query.<имя>}` — отдельный параметр (алиас `{$location.query.<имя>}`).

### Сохранение состояния списковых страниц — URL-снимок в localStorage (обновление 30.12.26)

Все корневые списковые страницы с фильтрами/сортировкой и списковые страницы
карточки участника хранят состояние по единой URL-схеме (автосохранение
+ кнопка сброса, ниже — «Автосохранение URL»). Прежняя ручная схема с кнопками
«Сохранить» / «Загрузить» (`savedQuery`, тосты, `setUrlQuery` + `refresh`)
удалена 30.12.26 — она была только на `users` / `receipts` / `user-receipts`,
и все три переведены на URL-схему.

Страницы со схемой (ключ `pageState_{pathname}_{camp_id}_{user_data.id}`):

| Страница | Конфиг | Параметры снимка (values-карта RemoveUrlParams) |
| --- | --- | --- |
| Участники | `promo-instance/users.json` | `sortField`/`sortOrder`/`filters` (дефолты `""` / `"1"` / `"[]"`) |
| Чеки | `promo-instance/receipts.json` | `sortField`/`sortOrder`/`filters` (`""` / `"1"` / `"[]"`) |
| Модерация чеков | `crm-management/receipts.json` | `sortField`/`sortOrder`/`filters` (`registration_date` / `"-1"` / `"[]"`) |
| Призы | `promo-instance/prizes.json` | `sortField`/`sortOrder`/`filters` (`issued_at` / `"-1"` / `"[]"`) |
| Каталог призов | `promo-instance/prize-catalog.json` | `sortField`/`sortOrder`/`filters` (`""` / `"-1"` / `"[]"`) |
| Акты | `promo-instance/acts.json` | `sortField`/`sortOrder`/`filters` (`act_scan_uploaded_at` / `"-1"` / `"[]"`) |
| Чеки участника | `promo-instance/user-receipts.json` | `sortField`/`sortOrder`/`filters` (`""` / `"1"` / `"[]"`) |
| Сообщения | `promo-instance/messages.json` | `topic` (`""`) |
| Призы участника | `promo-instance/user-prizes.json` | `status`/`act_required` (`""` / `""`) |
| Баллы участника | `promo-instance/user-points-history.json` | `type` (`""`) |
| Отчёты (статистика) | `promo-instance/stats-reports.json` | `is_active` (`""`) |
| Запросы (SQL) | `promo-instance/queries.json` | `is_active` (`""`) |
| Транзакции (кемп avito) | `camps/avito_to_the_top/pages/transactions-list.json` | `sortField`/`sortOrder`/`filters` (`""` / `"-1"` / `"[]"`) |
| Транзакции участника (кемп avito) | `camps/avito_to_the_top/pages/user-transactions.json` | `sortField`/`sortOrder` (`""` / `"-1"`) |

Без сохранения состояния (по ТЗ): «Статистика» (`stats.json`), карточки чеков
(`receipt.json` обеих зон, `user-receipt.json`) и списки без фильтров/сортировки
(`raffles.json`, `user-acts/user-log/user-messages/user-products/user-docs`) —
сохранять нечего: единственное изменяемое состояние таких списков — поиск и
пагинация, а они снимком не являются (§ ниже).

#### Автосохранение URL — механика схемы (обновление 26.11.26, ролаут 30.12.26)

Механика одинакова на всех страницах таблицы выше; ниже — оригинальный
пример страницы модерации чеков (`crm-management/receipts.json`), схема
без перечисления полей:

1. `state`: `pageStateKey: ""`, `savedUrl: ""`, `restoreUrl: ""`,
   `receipts.moderation_status_value: ""`, `receipts.fns_status_value: ""`.
2. Автосохранение — последние три команды шортката `requestReceipts`
   (после `sendRequest` и `mergeUrlParams`, т.е. когда URL уже обновлён
   pushState'ом): `setProperty state.savedUrl =
   "{$location.pathname}{$location.search}"` с format-правилом
   `RemoveUrlParams`
   (`props: ["first", "rows", "search", "sortField", "sortOrder", "filters"]` +
   карта `values` с дефолтами страницы — универсальное
   правило движка, data-format-reference §9: снимок в LS без пагинации и
   поиска, а сортировка и фильтры вырезаются, только если равны дефолтам;
   живой URL не трогается — deep-link остаётся полным) → guard
   `setProperty state.savedUrl = ""` с `condition {value, equals:
   "{$location.pathname}"}` — если после зачистки снимок совпал с чистым
   pathname (в URL были только first/rows/search — например, ввели поиск),
   состояние считается пустым (поиск снимком не является — кнопка сброса
   не появляется; устаревшая запись LS затирается пустой строкой) →
   `setToLocalStorage`
   (`key: "{$state.pageStateKey}"`,
   `value: "{$state.savedUrl}"`). Условий на уровне команд нет (guard —
   отдельная условная команда): сохраняется
   URL целиком (кроме исключённых правилом параметров) при любом изменении
   (чипы, панель, сортировка, пагинация, поиск), кнопка сброса появляется
   сразу после первого изменения фильтров/сортировки. Location-макросы
   читаются заново на каждую
   команду (`createExtraSources`), поэтому `savedUrl` всегда актуален.
3. Кнопка «Сбросить сохранённое состояние» (`pi pi-filter-slash`) —
   `visible: "@state.savedUrl"` (строковый биндинг — truthiness). Клик:
   `removeFromLocalStorage` → `savedUrl=""` → `navigate
   {$location.pathname}` (чистый URL — реальная RSC-навигация, т.к. после
   любого изменения URL содержит параметры; SSR отдаёт дефолт, а
   `state.receipts.*` перезаписывается мерджем результата фида — фильтры/
   сортировка/пагинация/поиск сбрасываются). При уже чистом URL navigate
   дедуплицируется — безвредно (клиентский state и так дефолтный).
4. Восстановление — `events.onLoad`, 5 команд (PageRenderer исполняет
   onLoad-команды напрямую, без резолва строк-шорткатов — все команды
   объекты): `setProperty pageStateKey` → `getFromLocalStorage`
   (`target: state.savedUrl`; сохранения нет — target не трогается) →
   `setProperty state.restoreUrl = "{$state.savedUrl}"` с условием
   `{value: "{$location.search}", not: true}` (копия только при пустом
   URL-поиске — deep-link приоритетен; после restore-навигации URL всегда
   с параметрами, поэтому повторный onLoad не навигирует) → защитная
   очистка `restoreUrl` при совпадении с действительным URL
   (`condition {value: "{$state.restoreUrl}", equals:
   "{$location.pathname}{$location.search}"}` — **равенство** в объектном
   условии: движок сравнивает резолвы строково) → `navigate
   "{$state.restoreUrl}"` с условием `{$state.restoreUrl}` (пусто —
   переход пропускается; совпадает с текущим URL — отсечён guard'ом).
   Rationale: Next в этой версии не дедуплицирует push того же адреса —
   без сравнения restore-переход зацикливался (navigate → onLoad →
   navigate → …). Дальше работает существующий deep-link-механизм: SSR
   пересчитывает dataInit/фиды из сохранённой query-строки (§ dataInit),
   свежий `initialDataFeed` применяется re-apply-эффектом. Снимок сохранён
   без `first`/`rows`/`search` (format-правило `RemoveUrlParams`, п. 2) —
   после restore SSR восстанавливает фильтры и сортировку, пагинация
   стартует с первой страницы, поиск пуст.

Конвенция размещения условия: `condition` читается только из `params`
команды — `executeCommand` принимает `cmd.params`, а `executeSequence` /
`PageRenderer` / callback-массивы `sendRequest` передают именно его;
`condition` на уровне команды (рядом с `params`) молча игнорируется.
Формы: объект `{value, not, equals}` или строка внутри `params` (как в
тосте `btnApply` карточки чека). `equals` (обновление 26.11.26) — строгое
строковое сравнение резолва `value` с резолвом `equals` (результат —
true/false, инвертируется `not`); без него равенство двух значений в
конфиге не выразить. На странице все условия — внутри `params`.

React StrictMode в dev-режиме дважды исполняет эффект монтирования —
`onLoad` выполняется дважды, оба navigate дедуплицируются; в
production-сборке исполнение одинарное.

Фильтры списка — универсальные, без справочников и привязки к конкретным
id. Форма значений определяется сервером (мета фильтров списка): options —
boolean-массивы по позициям opts (контракт FiltersPanel), период/range —
массивы, checkbox — скаляр. Request-адаптер `mgmt.receipts.get.request`
пропускает значения БЕЗ ПРЕОБРАЗОВАНИЙ: только парсит JSON-строку фильтров
(SSR dataFeed: URL-параметры приходят строками) и отбрасывает пустые
значения и пустые массивы; приводит `first`/`rows`/`sortOrder` (строки из
URL-параметров) к числам. Единственное исключение — дропдауны статусов
(«Статус модерации», «Статус ФНС»): на СОБСТВЕННОМ событии дропдауна
(`event.value` — строка, равная переданному
`moderation_status_value`/`fns_status_value` из state; у панели/чипов
`event.value` — массив фильтров, у сортировки/пагинации `value` нет, поиск
не совпадает с state-значением, у SSR event нет вовсе) выбранное имя опции
подставляется в соответствующий фильтр (`moderation_status`/`fns_status`)
как boolean-массив с `true` на позиции opts из **сырого** набора
`filters_raw` (в data дублирует `{$state.receipts.filters}`: формат
вырезает `name`/`type`/`opts` из `filters` до адаптера, а на `filters_raw`
правил нет; в сам запрос поле не попадает — адаптер формирует выход сам).
Подстановка заменяет только entry своего фильтра в компактной базе;
словари opts двух дропдаунов не пересекаются — событие одного не подставляет
другой; при остальных событиях мульти-выбор панели не трогается.
Response-адаптер `mgmt.receipts.get.response`
возвращает фильтры как есть, кроме универсальной нормализации по ФОРМЕ
значения (`normalizeFilters`): boolean-массив без единого true
(«ничего не выбрано» в форме сервера) и range-значение, покрывающее весь
opts-диапазон, сбрасываются в `value: undefined` — так же, как это делает
на клиенте FiltersPanel (`isFilterActive`): фильтр не уходит в следующие
запросы и не показывается чипом. Прежняя конвертация boolean → коды по
словарям §4.1/§4.2 удалена: словари не совпадали с реальными opts бэкенда
(6 русскоязычных opts вместо 5 кодов спеки), lookup не находил совпадений,
выбор схлопывался в пустой массив и фильтр отбрасывался. Дополнительно
response-адаптер выводит `moderation_status_value` / `fns_status_value` —
значения дропдаунов статусов из эхо применённых фильтров: имя опции
(`opts[позиция]`) ПЕРВОГО выбранного пункта boolean-массива соответствующего
фильтра (мульти-выбор панели → первый выбранный); пусто / фильтра нет /
opts нет → `""` — дропдаун пуст (плейсхолдер).

Рядом с поиском — два дропдауна («Статус модерации», «Статус ФНС») —
`Dropdown` (`inline`, `showClear`, placeholder) с
`options: "@state.receipts.filter_options.moderation_status"` /
`"@state.receipts.filter_options.fns_status"` — опции берутся из ответа.
`filter_options` (строит response-адаптер) — универсальный map: opts
**всех** options-фильтров мета по их id, строки как есть, в порядке
сервера (`retail_chain` и будущие options-фильтры попадают автоматически;
не-options-типы и пустые opts — нет; `filters` пуст → `{}`). Опции —
plain-строки, поэтому `optionLabel`/`optionValue` не задаются, а
`event.value` при выборе — строка из opts (словарь сервера).
Оба дропдауна проводятся (обновление 26.11.26):
`value: "@state.receipts.moderation_status_value"` /
`"@state.receipts.fns_status_value"` (в `state.receipts` инициализированы
`""`), `onChange` — `setProperty state.receipts.<id>_value ← event.value` →
шорткат `requestReceipts`, в data которого — оба значения и `filters_raw`
(см. выше). Дисплей дропдауна идёт от эхо фильтра панели (смена в
дропдауне заменяет вывод своего фильтра; мульти-выбор панели → первый
выбранный, дропдаун на него не влияет; словари opts не пересекаются —
событие одного не подставляет другой).
Никаких quick-ключей в state и quick-хелперов в адаптерах нет.

#### «Применить и перейти к следующему» (задача 3 ТЗ, обновление 25.11.26)

Карточка mgmt-чека (`crm-management/receipt.json`) получает primary-кнопку
`btnApplyAndNext` («Применить и перейти к следующему», стоит перед `btnApply`)
— одним нажатием сохраняется решение и открывается следующий чек очереди:

1. `state`: `nextReceipt: {id: ""}` (обновление 01.12.26: переименование с
   `{receipt_id: ""}` — бэкенд отдаёт CRM-идентификатор полем `id`) и флаг
   `goNextReceipt: false`.
2. `onClick` кнопки: `setProperty goNextReceipt=true` → строка-шорткат
   `saveReceipt` → `setProperty goNextReceipt=false` (сброс выполняется
   всегда — даже после navigate цепочка прерывается переходом).
3. В `saveReceipt.onSuccess` добавлен условный GET
   `/api/mgmt/receipts/{$location.routeParams.receipt_id}/next/CHECKING`
   (обновление 01.12.26: очередь «На проверке» — значение из словаря
   статусов бэкенда; литерал `pending` бэкенд отвергал —
   «Несуществующий статус. • status»),
   `target: state.nextReceipt`, `condition {$state.goNextReceipt}`. Это
   инлайн-команда, не шорткат (конфиг остался в этой исторической форме):
    с 27.11.26 `resolveShortcutCommands` в `useComponentBindings`
   разворачивает строки-шорткаты рекурсивно — включая вложенные
   callback-массивы (`sendRequest.onSuccess/onError`, `confirm.onConfirm`)
   и внутренности резолвнутого шортката; раньше строка резолвилась только
   на верхнем уровне `onClick`, внутри callback'ов попадала в
   `CommandExecutor` сырой и падала «Command type not implemented:
   undefined». Маршрут `mgmt/receipts/[receipt_id]/next/[status]`
   (`api-routes.json`, `channel: "management"`): `{camp_id}` в пути v2
   даёт `base_api_url` канала кампании, правки движка не нужны.
   Позиция — обновление 01.12.26 №4: next-GET (с navigate) стоит В КОНЦЕ
   onSuccess — после GET шапки и `requestProducts`: хвост requestProducts
   (mergeUrlParams) пишет адрес через `window.history.pushState`, и
   внешний pushState в процессе незавершённого перехода Next.js срезал
   навигацию (URL дописывался параметрами таблицы продукции, страница
   оставалась прежним чеком); после переноса все pushState завершаются до
   старта `router.push`.
4. `onSuccess` next-GET: `navigate` на `/mgmt/receipts/{$event.result.id}`
   с `condition {$event.result.id}` — адаптер
   `mgmt.receipt.next.response` (ключ `mgmt.receipt.next.response` в
   `adapters.json`) нормализует любую форму ответа (голая строка UUID /
   `{id}` / `{receipt_id}` / конверт `{data: …}`) в `{id}`: бэкенд отдаёт
   CRM-идентификатор чека полем `id`, а `receipt_id` — это ID чека
   промо-инстанса (обновление 01.12.26, п.1
   .prompts/after_receipt_moderation-1.md — navigate по нему вёл на чужой
   маршрут; приоритет кандидатов `id` → `receipt_id` → `receipt.id`), а
   пустоту и тексты ошибок, протёкшие в 200-ответ, — в `""`, поэтому
   navigate при пустом id невозможен. Дополнение 01.12.26 №3: реальный
   CRM id — не dashed-UUID (число/hex без дефисов), прежняя жёсткая
   проверка UUID давала `{id: ""}` и navigate молча пропускался; валидация
   теперь «компактный id» — латиница/цифры/_/- длиной 1..64 (UUID в любом
   виде, числа, слаги), числовые ≤ 0 и заглушки «0»/«null»/«undefined»/
   «NaN»/«false» → `""`; числовой конверт `{data: 42}` раньше выпадал из
   unwrap-веток — теперь тоже распознаётся. `onError` — тост
   `{$event.error.message}`: ошибка эндпоинта означает «нет следующего
   чека» — сообщение бэкенда показывается без хардкода. Движок (обновление
   01.12.26 №3, `.prompts/after_receipt_moderation-1.md` п.4/п.5):
   `executeSendRequest` сливает `result` в `event` onSuccess-команд и
   `error` в `event` onError-команд (помимо прежнего верхнего уровня
   extraSources) — макросы `{$event.result.id}` /
   `{$event.error.message}` резолвятся сами; при отказе запроса ошибка
   пишется в `state.dataFeedErrors` и тостится хуком `useDataFeedErrors`
   (до фикса `cloneSafe` тостом всплывала «Converting circular structure
   to JSON» с fiber-графом кнопки: инстансы классов в data запросов теперь
   отдаются плоским JSON-сериализуемым снимком примитивных own-свойств).
5. Трейлинг-команды `saveReceipt.onSuccess` при переходе пропускаются:
   `refresh` получил `condition {value: "{$state.goNextReceipt}", not:
   true}` (GET шапки и `requestProducts` безвредны, их правки не касались)
   — SSR-перезапуск карточки не нужен, её перезагружает navigate.

#### Карточка mgmt-чека: продукция на REST, display-«Информация о чеке», фото с превью и «Редактировать фискальные данные» (обновление 26.11.26)

По фидбэку карточка `/mgmt/receipts/[id]` возвращена к рабочему виду
(движок и адаптеры не тронуты — только `crm-management/receipt.json`), после
чего левая часть перегруппирована в панели (обновление 27.11.26 — п. 4),
попап продукции заменён тумблером «Акционный» (п. 5 — тронуты и адаптеры
`mgmt.receipt.*`):

1. **Список продукции — классический REST.** `dataFeed` — GET
   `/api/mgmt/receipts/{$location.routeParams.receipt_id}/products` →
   `state.products`: response-адаптер маршрута
   (`mgmt.receipt-products.response`) возвращает `value/columns/filters/
   totalRecords`, поэтому в state `columns: []` и `filters: []` (колонки
   и фильтр приходят с сервера). Шорткат `requestProducts` — GET с
   `format: {"$ref": "../../system/list-request-format.json"}`; хвостовой
   `mergeUrlParams` удалён (обновление 01.12.26 №4 по живой проверке:
   запись URL через pushState меняла адрес страницы при сохранении/
   пагинации — Back вёл на страницу чека вместо списка; параметры таблицы
   живут только в state.products).
   Таблица lazy (`onPage`/`onSort` → `requestProducts`, rowsPerPageOptions),
   поиск `InputTextWithThrottle`, чипы `ActiveFiltersBar` и `FiltersPanel`
   — как до переделки; попап редактирования продукта заменён тумблером «Акционный» (см. п. 5)
   Execute-фид `ops/receipts-card/products/execute` со
   страницы снят (маршрут и stats-адаптеры остаются зарегистрированными —
   стенд `tmp-test-receipt-card.js` зелёный).
2. **«Информация о чеке» — display-only** (все поля `Text`/`Tag`,
   input'ы из панели убраны): **«Статус модерации»** (Tag; переименование
   с «Статус»), «Статус ФНС», Дата регистрации, Сумма акционных продуктов,
   «Количество акционных продуктов» (`receiptExtra.promo_products_count` —
   mgmt-API GET /receipts/{id} счётчик не отдаёт, значение приходит из
   stats-фида с «—»-фолбэком), «Причина отклонения» (visible по
   `show_decline_reason`). Строки
   «Отпечаток дубля (md5)», «Дата как прислал клиент» и Z-warning убраны
   (state-поля `receiptExtra` сохранены). QR, Дата/Время покупки, «Сумма»
   и ФН/ФД/ФП после перегруппировки живут в панели «Фискальные данные»,
   ИНН/Адрес — в панели «Магазин», ID чека (пром.) — в «Дополнительно»
   (см. п. 4).
3. **Правая колонка** (порядок): «Модерация» (первая, содержимое без
   изменений) → «Участник» (первой строкой добавлен «Код участника» —
   `receiptExtra.participant_code`) → **«Фото чека»** — DataTable
   без заголовков (`columns: [{"field": "photo"}]` — явная базовая колонка,
   смёрженная mergeCustomColumns с `customColumns`-колонкой `photo` с
   `Image`: `preview: true`, `imageStyle: {"width": "100%"}`,
   `src: "{#row.url}"` — фото в размер панели, клик открывает
   встроенный полноэкранный просмотр PrimeReact Image; download-кнопки
   убраны, `emptyMessage: "Фото отсутствуют"`. Обновление 02.12.26: было
   `columns: []` — при пустых колонках движок строит авто-колонки из ключей
   первой строки (name/url/url_raw/n/label), панель показывала текст полей
   вместо картинки; явная колонка даёт единственный столбец с Image) → **«Редактировать
   фискальные данные»** (панель `receiptFiscalEditPanel`: 6 полей
   `state.receiptData.*` с `onChange → setProperty` + кнопка «Применить» →
   `saveFiscal`) добавлялась правками №7 и удалена правками №8 (03.12.26):
   форма осталась только в попапе `fiscalEditDialog` (панель и попап писали
   одно состояние) — в правой колонке после «Фото чека» сразу «Модератор»
   → «Сырой ответ ФНС». PATCH task-4 уже нормализует реквизиты
   (`mgmt.receipt.patch.request`: пустые поля не отправляются, запятая →
   точка) — новых адаптеров и шорткатов не потребовалось. Панель
   `chanceRafflePanel` («Шанс и розыгрыш») из правой колонки удалена
   (raffle-поля уходят вместе с ней).
   **Попап фискальных данных (обновление 02.12.26, правки №7):** внизу
   панели «Модерация» кнопка `btnFiscalEditDialog` («Редактировать
   фискальные данные») ставит `state.fiscalEditDialogVisible = true`;
   диалог `fiscalEditDialog` (componentType `Dialog`, уровень страницы после
   `rawJsonPanel`): `visible` из state, `modal`, `width: 95vw`,
   `events.onHide` → закрытие (крестик/ESC/клик мимо). Внутри — grid-разметка:
   слева `col-12 lg:col-5` форма из шести LabelledGroup-полей (копия
   панельной, те же биндинги `state.receiptData.*` с `onChange → setProperty`
   — панель и попап пишут одно состояние и всегда синхронны), справа
   `col-12 lg:col-7` галерея `dialogPhotosGalleria` (componentType
   `Galleria`, правки №8): большое активное фото + лента миниатюр в ряд
   со скроллом — `value: @state.receiptExtra.photos`, `numVisible: 5`,
   `circular`, стрелки `showItemNavigators`; item-шаблон — Image с
   `preview` (клик открывает полноэкранный просмотр), высота фото
   `itemStyle.height: 55vh` и миниатюр `thumbStyle.height: 6vh` при
   `width: auto` — размер ведёт высота, пропорции сохраняются; фон всей
   области галереи — `--surface-200` (`style` на корне), фон панели
   миниатюр — `--surface-400` (PrimeReact PassThrough:
   `pt.thumbnailContainer.style`, поджат padding) — оба задаются
   в конфиге компонента, не глобально.
   item/thumbnail-шаблоны Galleria — функции, в JSON их не записать:
   `renderGalleria` (ContainerComponents.tsx) строит их из `srcField`/
   `altField`/`itemStyle`/`thumbStyle`, остальные пропсы пробрасывает
   в Galleria как есть, пустой `value` показывает `emptyMessage`;
   футер — «Отменить»
   (`setProperty visible=false`) и «Применить» (`saveFiscal` + тост успеха
   по `{$state.sentSuccessfully}`, `loading: @state.saving`). Закрытие при
   успехе — `setProperty state.fiscalEditDialogVisible = false` в
   `saveFiscal.onSuccess` (при ошибке попап остаётся открытым; для
   панельной кнопки — no-op).
4. **Перегруппировка левой части (обновление 27.11.26).** Плоский стек
   внутри `receiptDetailsBlock` заменён на вертикальный `LayoutGroup`
   `leftColumnLayout` (`className: "flex flex-column gap-3"`) из панелей
   `Panel` (`className: "w-full"`) — сверху вниз: **«Информация о чеке»**
   (refresh-кнопка `mgmtReceiptRefreshButton` из прежней wrapper-панели
   перенесена в `headerComponents`; строки см. п. 2) → **продукция без
   панели-обёртки** — поиск + кнопка «Фильтры» (`productsSearchLayout`),
   чипы активных фильтров + дровер (`productsActiveFilterLayout`),
   lazy-таблица (`productsTable`) перенесены из прежних секций verbatim
   (биндинги `state.products.*` не тронуты; секции
   `productsFilters`/`productsTableSection` из `sections` удалены;
   попап `productEditDialogSection` демонтирован — см. п. 5) →
   **«Фискальные данные»** (QR visible по `fiscal_qr_ready`; Дата покупки —
   `Text` `dataType: date` + `dateFormat: "DD.MM.YYYY"`; Время покупки —
   plain `Text` из `purchase_time` (бэнд отдаёт дату и время раздельно —
   две строки вместо composed-макроса одной строкой); «Сумма» — display из
   `total_amount_label`; ФН/ФД/ФП с `wrap-anywhere`) → **«Магазин»**
   (ИНН, Адрес) → **«Дополнительно»** (ID чека (пром.); НОВАЯ кнопка
   «Перейти к чеку в Промо-инстанс» — navigate
   `/ops/receipts/{$state.receiptData.receipt_id}`; «Способ загрузки»
   (`receiptExtra.load_type`) и «Интерфейс» (`receiptExtra.interface`) —
   из stats-фида, значения отдаются как есть (§21 .prompts/receipt.md);
   Статус шанса (Tag) и Выигрышный — строки шанса, visible по
   `chance_id`; кнопка «Перейти к розыгрышу» — navigate
   `/ops/raffles/{$state.receiptExtra.raffle_id}`, visible по `raffle_id`).
   Обновление 02.12.26: в navigate-URL макросы — только `{$…}` (MacroEngine);
   прежние `{@state…}` — синтаксис биндингов компонентов — в URL не
   разрешались и уезжали литералом (`/ops/users/%7B@state…%7D`); кнопка
   участника — `/ops/users/{$state.receiptData.user_id}`.
   В `state.receiptExtra` добавлены дефолты `promo_products_count`,
   `load_type`, `interface` ("—" — до прихода stats-фида).
5. **Тумблер «Акционный» вместо попапа (обновление 27.11.26).** В колонке
   `is_promo` таблицы продукции вместо бейджа — `InputSwitch`; попап
   `productEditDialogSection`, колонка `edit`, шорткаты
   `closeProductEdit`/`saveProduct` и state-ключи `productsEdit*`,
   `savingProduct`, `productSaveResult` удалены (−299 строк конфига).
   Тумблер виден у строк с `position_id` (`visibleRow: "{#row.position_id}"` —
   идентификация позиции только по ID позиции; обновление 30.11.26 — gtin
   из цепочки тумблера убран: не все акционные продукты его имеют, а ID
   позиции в живых строках products называется `position_id` — `item_id` в
   ответе нет), значение
   `"@state.products.value.{#row._index}.is_promo"` — `_index` строкам
   добавляет response-адаптер `mgmt.receipt-products.response` (заодно из
   фида убраны `is_promo_icon`/`is_promo_severity`; там же `is_promo`
   нормализуется в строго boolean — строка "false" иначе дала бы
   truthy-checked). `onChange` — два
   `setProperty`: `state.receiptData.productsChanged.{#row.position_id}` ←
   `event.value` (динамический `target` с `{#row.*}` резолвится
   `resolveRowBindings` по всему дереву кастом-колонки, включая
   `params.target` команд — сам `setProperty.target` макросами не
   обрабатывается) и `state.products.value.{#row._index}.is_promo` ←
   `event.value` (мгновенное отображение без перезагрузки списка).
   Обновление 01.12.26: накопитель `productsChanged` хранит для каждой
   переключённой позиции объект `{id, gtin, is_promo}` — тумблер
   пишет `value: {id: "{#row._rowId}", gtin: "{#row.gtin}",
   is_promo: "{$event.value}"}` (обновление 02.12.26: в `id` идёт API-id
   строки products-GET — row.id формата `"pos-644"`, response-адаптер
   кладёт его в плоскую строку как `_rowId`, при отсутствии row.id —
   фолбэк `String(position_id)`; раньше уходил числовой position_id,
   бэк его не сопоставлял; ключ накопителя остался position_id).
   gtin берётся из строки таблицы на момент переключения (живой бэкенд
   валидирует gtin каждой позиции — «products[0].gtin: Не указан GTIN
   позиции»; пустой/неразрешённый gtin адаптер в элемент не включает). Накопитель `productsChanged` лежит внутри
   `receiptData` намеренно: GET-фид шапки заменяет `receiptData` целиком —
   накопитель сбрасывается при загрузке карточки и переходе к следующему
   чеку (page-state переживает navigate), но переживает пагинацию/
   сортировку/поиск (они трогают только `state.products`). Сохранение —
   без отдельного запроса: кнопки «Применить» и «Применить и перейти» шлют
   штатный PATCH `saveReceipt`, в `data` добавлен
   `"products": "{$state.receiptData.productsChanged}"`; адаптер
   `mgmt.receipt.patch.request` конвертирует map → массив
   `[{id, gtin, is_promo: boolean}]` — поле идентификации позиции на проводе
   называется `id`, не `position_id` (обновление 01.12.26, п.2
   .prompts/after_receipt_moderation-1.md); значение `id` — API-id строки
   products-GET формата `"pos-NNN"` из stored.id (обновление 02.12.26:
   `{#row._rowId}` в тумблере), исторический числовой position_id на входе
   нормализуется в `id` как есть, пустое/неразрешённое (`{#row.…}`) значение
   → fallback на ключ накопителя; строки с пустым id
   отбрасываются; пустой/отсутствующий накопитель — ключ `products` в
   тело не попадает). Панели сохраняются раздельно (01.12.26):
   `saveReceipt` шлёт только панель «Модерация» (retail_chain_id,
   moderation_status, decline_reason, products), фискальная панель —
   отдельный шорткат `saveFiscal`: PATCH только purchase_date,
   purchase_time, total_amount, fiscal_data (пустые поля убирает
   нормализатор адаптера; тосты успеха/ошибки — свои).
   После перезагрузки списка тумблеры показывают серверные значения —
   несохранённые переключения остаются в map и уходят при ближайшем
   «Применить». В get-адаптере `mgmt.receipt.get.response` в выход добавлен
   дефолт `productsChanged: {}`.
   Движок (27.11.26, по живой проверке): `useComponentBindings` не резолвит
   биндинги внутри `props.customColumns` на уровне таблицы — поддерево
   уходит в DataTable raw (`splitTemplateProps`), `{#row.*}` подставляет
   `resolveRowBindings` по строке, затем ячейка резолвит
   `@state.products.value.<N>.is_promo` обычным порядком (раньше таблица
   «съедала» @state-строку с литералом `{#row._index}` до подстановки
   строки — значение навсегда undefined: тумблеры все выключены и не
   переключаются). Обновление 30.11.26 (локализация по `[cell-diag:*]`-
   маркерам): тот же «едок» оказался и уровнем выше — контейнеры
   (Panel/LayoutGroup/LabelledGroup/TabView/Accordion/Dialog) резолвят
   дефы детей, вложенные в их `props.components`/`tabs`/
   `headerComponents`; все эти поддеревья (вместе с `customColumns`)
   исключаются из резолва на каждом уровне (`TEMPLATE_PROP_KEYS` в
   `useComponentBindings`) — дефы детей доходят до ComponentRenderer
   сырыми и резолвятся собственным хуком рендерящегося компонента
   (подписки/видимость детей без изменений). Флаг `inline` тогглов вырезан
   из спреда на PrimeReact-компонент (булев пропс утекал в DOM и ронял
   гидратацию «non-boolean attribute `inline`» — таблица продукции
   попадает в серверный HTML через SSR-фид); в конфиге тумблера —
   `"inline": "true"`. Тумблер выровнен по центру ячейки: обёртка тумблера
   в `renderInputSwitch` — `flex align-items-center` + `className` из
   конфига (`mb-0 w-full justify-content-center`) — обёртка занимает
   ширину ячейки (`w-full`) и центрирует `InputSwitch` по горизонтали
   (`justify-content-center`).
6. **Карточка приза `/ops/prizes/[prize_id]`: действия с владельцем
   (обновление 27.11.26).** В панели «Владелец» две кнопки: «Отозвать»
   (`btnRevokePrize`, `visible: "@state.prizeData.has_owner"` — флаг добавлен
   в response-адаптер `stats.prize-details.execute.response` рядом с
   `user_go_disabled`, в `emptyState()` — `false`) — шорткат `revokePrize`:
   confirm → DELETE
   `/api/ops/users/{$state.prizeData.user_id}/prizes/{$location.routeParams.prize_id}`
   (существующий маршрут `ops/users/[user_id]/prizes/[prize_id]`, channel
   instance, без адаптеров; path-параметр `user_id` подставляется прокси из
   URL запроса) → тост + `refresh`; «Назначить» (`btnAssignPrize`,
   `visible: "@state.prizeData.user_go_disabled"` — только у приза без
   владельца) → диалог `assignOwnerDialog` (отдельная секция
   `ownerDialogSection` после `mainLayout`; `visible` ↔ `state.assignVisible`,
   `modal`/`closable`, `onHide` → `assignVisible=false`) с InputText
   (`value` ↔ `state.assignOwnerId`, `onChange` → `setProperty` со значением
   `"{$event.value}"`; второй InputText — необязательный
   `state.assignRaffleId`, «ID розыгрыша (необязательно)») и кнопками
   «Отмена» (закрыть) / «Далее»
   (`assignPrizeRequest`: флаг `assignOwnerIdMissing` — при пустом UUID
   warn-тост «Введите ID участника» и попап остаётся открытым — условные
   `setProperty`/`showToast`/`confirm` по truthiness-условию; при
   заполненном — confirm «…Проверьте правильность ID участника и ID
   розыгрыша», закрытие диалога и `assignPrize` в `onConfirm`) →
   `assignPrize`: POST
   `/api/ops/users/{$state.assignOwnerId}/prizes`, body
   `{prize_id: "{$location.routeParams.prize_id}",
   raffle_id: "{$state.assignRaffleId}"}` — **новый маршрут**
   `ops/users/[user_id]/prizes` POST → `/api/v1/crm/users/{…}/prizes`
   (§7.5; request-адаптер `user-prizes.assign.request` — пустой
   `raffle_id` ключ не попадает в тело: приз без розыгрыша; GET того же
   пути не задет) → тост + `refresh`. state: `has_owner` в
   `prizeData`, `assignVisible`/`assignOwnerId`/`assignRaffleId`/
   `assignOwnerIdMissing`/`ownerActionSaving`; обе
   кнопки `disabled: "@state.ownerActionSaving"` (сброс в onSuccess/onError);
   confirm-команда рендерится модальным ConfirmDialog (AppEngine); ошибки —
   тост с `{$event.error.message}` без `refresh` (данные не менялись).
7. **Карточка приза участника `/ops/users/[user_id]/prizes/[prize_id]` —
   аналог карточки приза (обновление 30.11.26).** Переведена с классического
   REST (GET карточки приза) на те же три execute-запроса
   `prize-details`/`prize-raffle`/`prize-act` — общие маршруты и адаптеры;
   `mainLayout` — копия карточки приза. От раздела участника — breadcrumb
   «Участники → {full_name} → Призы → title» и Menubar `user.json` (GET
   `/api/ops/users/{user_id}` сохранён: маршруты меню биндятся на
   `state.userData.id`). state — как у карточки приза без assign-набора
   (только `ownerActionSaving`); шорткаты `changePrizeStatus` (classic POST
   `/status`) и `revokePrize` — confirm → DELETE
   `/api/ops/users/{$location.routeParams.user_id}/prizes/{$location.routeParams.prize_id}`
   (ID владельца из роута — контекст страницы) → тост «Приз отозван у
   участника» + **navigate** `/ops/users/{user_id}/prizes` вместо `refresh`;
   кнопки «Назначить»/диалога нет — свободный приз отображается как есть
   (панели «—», «Отозвать» скрыт по
   `visible: "@state.prizeData.has_owner"`). Классический GET карточки приза
   `ops/prizes/[prize_id]` (§7.3) и адаптер `prize.get.response` удалены —
   потребителей не осталось (§14 дока «Дополнение. Система статистики»).


### Источники данных (source)

| Формат                    | Описание                        |
| ------------------------- | ------------------------------- |
| `"event.value"`           | Значение из события (eventData) |
| `"event.field.subfield"`  | Вложенное поле из eventData     |
| `"elementId.state.field"` | State другого элемента          |
| `"state.field"`           | State текущей страницы          |

### Целевые пути (target)

| Формат                    | Описание                           |
| ------------------------- | ---------------------------------- |
| `"state.field"`           | Запись в state страницы            |
| `"elementId.state.field"` | Запись в state указанного элемента |
| `"field"`                 | Запись в state компонента-триггера |

### Особые правила target

- `"state"` (без элемента) — корневой state страницы (pageId)
- `"state.field"` — поле в state страницы
- `"elementId.state.field"` — поле в state указанного элемента
- `"field"` (без "state") — state компонента-триггера

---

## 7. Data Feed

Загрузка данных из внешних API.

### DataFeedConfig

| Параметр   | Тип       | Описание                                   |
| ---------- | --------- | ------------------------------------------ |
| `url`      | `string`  | URL API-эндпоинта (с поддержкой макросов)  |
| `method`   | `string`  | HTTP-метод (GET, POST, PUT, PATCH, DELETE) |
| `data`     | `object`  | Данные запроса (с поддержкой макросов)     |
| `target`   | `string`  | Куда записать результат                    |
| `adapter`  | `string`  | ID адаптера для трансформации ответа       |
| `cache`    | `boolean` | Включить кэширование (пока не реализовано) |
| `cacheTTL` | `number`  | Время жизни кэша в мс                      |

### Адаптеры

Определяются в корне конфига (`adapters`):

| Тип       | Описание                                        |
| --------- | ----------------------------------------------- |
| `replace` | Словарная замена имён свойств и их значений     |
| `js`      | JS-скрипт для произвольной трансформации данных |

### dataInit

Серверная инициализация state значениями из URL/конфига. Выполняется в
`src/app/[[...slug]]/page.tsx`: правила записей исполняются на сервере —
merge-записи вливаются в результаты фидов (`buildInitialDataFeed`,
`src/utils/initialResult.ts`), и в `initialDataFeed` клиент получает
полностью готовую очередь из чистых записей на перезапись (StateManager
применяет её при создании, re-apply-эффект AppEngine — после
`router.refresh()`; про parse/priority/method клиент не знает):

```json
"dataInit": [
  { "source": "{$location.params.search}", "target": "state.page.search" },
  {
    "source": "{$location.params.sortOrder}",
    "target": "state.page.sortOrder",
    "parse": "json"
  },
  {
    "source": "{$location.params.filters}",
    "target": "state.report.filters",
    "parse": "json",
    "priority": "feed",
    "method": "merge"
  }
]
```

| Параметр   | Тип                     | По умолчанию | Описание                                                              |
| ---------- | ----------------------- | ------------ | --------------------------------------------------------------------- |
| `source`   | `string`                | —            | Строка с макросами (`{$location.params.search}`)                      |
| `value`    | `any`                   | —            | Статическое значение (если `source` не задан)                         |
| `target`   | `string`                | —            | Куда записать (`state.page.search`)                                   |
| `parse`    | `"json"`                | —            | Распарсить вычисленную строку как JSON (не-JSON остаётся строкой)     |
| `priority` | `"initial"` / `"feed"`  | `"initial"`  | Фаза применения: до серверных фидов / после них                       |
| `method`   | `"rewrite"` / `"merge"` | `"rewrite"`  | Перезаписать значение / слить с текущим                               |

Правила:

- `parse: "json"` нужен потому, что URL-параметры на сервере — сырые строки
  (`getServerLocation` их не парсит): `"{$location.params.sortOrder}"` даёт
  `"-1"`, а пропсу таблицы нужно число. Не-JSON значение (обычный поиск
  `05`) остаётся строкой — глобальный JSON-парс сломал бы числоподобные
  запросы;
- значение `undefined` (макрос не разрешился — параметра нет в URL) **не
  записывается**: дефолт из конфига страницы сохраняется;
- фазы применения (исполняются на сервере при сборке очереди): init-записи
  без `priority: "feed"` → dataFeed → init-записи с `priority: "feed"`.
  `priority: "feed"` — для значений, которые должны накладываться на state,
  заполненный фидами;
- `method: "merge"` — умный мердж на сервере (`buildInitialDataFeed` в
  `src/utils/initialResult.ts`): оверлей вливается через `mergeById` в
  результат фида, чей target — базовый путь target'а записи
  (`state.report.filters` → результат фида с target `state.report`, поле
  `filters`) — отдельная запись в очереди не нужна; если фида нет (не описан
  или упал) — мердж с дефолтом состояния страницы из конфига. Объекты —
  рекурсивно по ключам оверлея; массивы — join по полю `id` (записи оверлея
  накладываются на записи базы с тем же `id`, непарные записи оверлея
  отбрасываются, порядок базы сохраняется; пустая база поглощает оверлей);
  прочие значения — перезапись. Типовой кейс — фильтры из URL
  (`[{"id":…, "value":…}]`) поверх метаданных отчёта
  (`state.report.filters`: `[{id, name, type, opts, value}]`), которые
  metadata-адаптер пишет целиком; merge по `id` гарантирует, что протухший id
  из старой ссылки не создаст чип без имени. No-op (значение после применения
  совпало с текущим) запись не инициирует;
- восстановление UI-состояния списка из URL
  (`?search=…&sortField=…&sortOrder=…&filters=…`): `search`/`sortField` —
  без опций, `sortOrder` — `parse: "json"`, `filters` — `parse: "json"` +
  `priority: "feed"` + `method: "merge"`.

---

## 8. Общие типы

### ElementMeta

| Параметр      | Тип        | Описание              |
| ------------- | ---------- | --------------------- |
| `version`     | `string`   | Версия элемента       |
| `createdAt`   | `string`   | Дата создания (ISO)   |
| `updatedAt`   | `string`   | Дата обновления (ISO) |
| `author`      | `string`   | Автор                 |
| `description` | `string`   | Описание              |
| `tags`        | `string[]` | Теги                  |

### Condition

| Параметр    | Тип             | Описание                           |
| ----------- | --------------- | ---------------------------------- |
| `path`      | `string`        | Путь к проверяемому значению       |
| `operator`  | `string`        | Оператор (`==`, `!=`, `>`, и т.д.) |
| `value`     | `any`           | Значение для сравнения             |
| `logicalOp` | `"AND"`, `"OR"` | Логическая операция                |

### VisibilityRule

| Параметр         | Тип           | Описание               |
| ---------------- | ------------- | ---------------------- |
| `conditions`     | `Condition[]` | Условия видимости      |
| `defaultVisible` | `boolean`     | Видимость по умолчанию |

### Фичи кампании

Карта `features` в записи кампании (`config/system/camps.json`): ключ фичи →
`true`/`false`. Отсутствующий ключ = **включена**; скрытие элементов — явным
`false`. Контроль только визуальный: маршруты не блокируются, авторизация
остаётся ответственностью внешнего API. Клиенту передаются фичи только
текущей кампании (`currentCampFeatures` конфига приложения, SSR) — фичи
остальных кампаний и секреты остаются на сервере.

Актуальный реестр фич: `user_docs` (документы и акты), `receipts` (чеки),
`moderation` (разделы модерации CRM-управления), `products`, `prizes`,
`points`, `messages`, `raffles`.

Размечены гейтом: пункты navbar и группы меню карточки участника (по своим
фичам), счётчики-StatCard карточки участника (`receipts` ×2, `products`,
`prizes`, `messages`), панель «Модерация» на карточках чеков (`receipts`),
секция «CRM-управление» navbar («Модерация чеков», `moderation`). Секция
стоит В КОНЦЕ navbar, после пунктов промо-группы; заголовку секции задан
СОБСТВЕННЫЙ гейт `moderation`: `filterNavItems` не собирает заголовок с
непройденной фичей — иначе на кампании с выключенной модерацией заголовок
после фильтра приклеился бы к аппенденным патчем пунктам в конце массива
(mergeArray не вставляет в середину; pendingHeader сбрасывается следующим
прошедшим пунктом). Заголовки без фичи ведут себя как раньше.

Механизм `feature` — строка (одна фича) или массив («хотя бы одна включена»):

| Уровень                          | Где работает      | Поведение                                                                                                  |
| -------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Пункт navbar (`NavItem.feature`) | `AppEngine`       | Пункт исключается из меню; `header`-подзаголовок схлопывается, если вся его секция скрыта; заголовок с собственным гейтом не собирается при непройденной фиче                   |
| Пункт модели меню (Menu/Menubar/Breadcrumb/Steps) | `processMenuItems` | Пункт исключается; группа (`items`) без уцелевших детей скрывается целиком                        |
| Секция / блок / компонент (`BaseElement.feature`) | Рендереры         | Элемент не рендерится вовсе — нет ни в DOM, ни в SSR-выдаче; у компонента объединяется по AND с реактивным `visible` |

```json
// navbar.json — пункт меню, зависящий от фичи
{ "label": "Чеки", "icon": "pi pi-receipt", "route": "/ops/receipts", "feature": "receipts" }

// страница — панель, зависящая от фичи (при отключённой фиче не попадает в DOM)
{ "id": "moderationPanel", "type": "component", "feature": "receipts", "componentType": "Panel", "props": { "header": "Модерация" } }
```

Составные условия («фича И значение state») получаются вложенностью: блок
с `feature`, внутри компонент с обычным `visible: "@state..."` — уровни
перемножаются по AND.

В grid-раскладке (`grid.cols`) скрытые гейтом элементы исключаются **до**
раскладки: обёртка-колонка `<div className={colClass}>` не рендерится, колонки
назначаются по фактическому составу — ряд сжимается без пустых ячеек. Блок или
группа (LayoutGroup/LabelledGroup), у которой скрыты все дети, не выводится
целиком. Это работает только для статичных гейтов: динамическое скрытие по
реактивному `visible` происходит после раскладки — его ячейка остаётся.

### Конфигурации кампаний (config_patch)

При старте процесса конфигурация загружается один раз (`initApp`) и строится
**реестр конфигураций по кампаниям** — `Map<code, config>` в памяти (ключ —
слаг `code` из camps.json; для записей без `code` — `String(id)`):

- кампания **без** `config_patch` использует сам эталонный конфиг (клона нет;
  улучшения эталона автоматически приходят всем таким кампаниям);
- кампания **с** `config_patch` получает клон эталона (`structuredClone`),
  на который накладывается дельта; запросы этой кампании работают с
  модифицированным клоном.

Запрос адресует конфиг своей кампании по cookie `camp_id`
(`getConfigForCamp(campIdOrCode)`, O(1): число или число-строка — резолв
через список кампаний `id → code → реестр`, прочая строка — прямой адрес по
слагу `code`; неизвестный/пустой → конфиг первой кампании) — адресация по
реестру, никакого «переключения» общего глобала;
гонки между запросами разных кампаний исключены по построению. Конфиг
кампании передаётся по цепочке явно: `findPageByRoute` / `getPageConfigByRoute`
(необязательный параметр конфига), `executeServerDataFeeds(..., campConfig)` —
адаптеры и `apiRoutes` фидов берутся из конфига кампании.

Переключение кампании пользователем (селектор сайдбара, `CampMenuSection`)
записывает cookie `camp_id` и выполняет `window.location.replace("/")` —
переход на корень: `/` резолвится через `config.indexPageId` конфига
выбранной кампании, а URL предыдущей кампании (карточки сущностей с
«чужими» ID, query-параметры списков, страницы, скрытые фича-гейтом) под
новой cookie дал бы несоответствие данных, 404 или «мусорную» инициализацию
списков из URL. `replace` (а не `assign`) подменяет запись истории — Back не
возвращает на адрес прежней кампании.

Формы `config_patch` в записи кампании `config/system/camps.json`:

```json
{ "id": 21, "name": "Монарх Осень 2026", "config_patch": "camps/21/patch.json" },
{ "id": 22, "name": "Монарх Зима 2026", "config_patch": { "file": "camps/22/patch.json" } },
{ "id": 31, "name": "Авито 2026", "code": "avito_to_the_top",
  "config_patch": "camps/avito_to_the_top/patch.json" }
```

Путь к файлу дельты — относительно каталога `config/`; папка именуется по
слагу `code` кампании (рекомендуется `config/camps/<code>/patch.json`);
ошибка чтения файла дельты валит старт (fail fast) вместо тихой отдачи
недопatched-конфига.

В файле патча работают `$ref` — пути относительно **файла патча**, тот же
`$RefParser.dereference`, что и для эталона: например, шорткат патча
переиспользует эталонный формат списка —
`"$ref": "../../system/list-request-format.json"` из
`config/camps/<code>/patch.json` → `config/system/list-request-format.json`.
Инлайн-патч (объект прямо в camps.json) резолвится автоматически при
дереференсинге основного конфига. Неразрешённый литерал `$ref` в дельте был
бы опасен: объект `{"$ref": …}` при слиянии заменил бы уже разрешённое
значение эталона (например, массив правил `format` — и каждый `sendRequest`
падал бы в `applyFormatToValue`).

#### $ref-разделение патча

Когда дельта кампании растёт, файл патча можно разложить на части —
`patch.json` превращается в «шим» из включений, `$RefParser` разворачивает их
по месту ещё до наложения дельты, итоговая дельта не меняется:

```json
{
  "adapters": { "$ref": "./adapters.json" },
  "apiRoutes": { "$ref": "./api-routes.json" },
  "navbar": { "$ref": "./menus/navbar.json" },
  "pages": { "$ref": "./pages.json" }
}
```

Правила:

- `$ref` на **объект** внутри объекта — включение по месту ключа:
  `adapters.json` содержит объект записей реестра, ключи вливаются как будто
  они написаны в самом патче;
- `$ref` на **массив** внутри ключа — включение массива целиком
  (`api-routes.json` — массив дельт маршрутов);
- список страниц удобно собирать массивом элементов-ссылок — `pages.json`:
  `[ { "$ref": "./pages/users-list.json" }, { "$ref": "./pages/user-card.json" } ]`;
  `$ref` на **объект внутри массива** инлайнится как элемент (вложенности не
  возникает), а `$ref` на **массив внутри массива** использовать не надо —
  получится вложенный массив вместо элементов;
- пути `$ref` резолвятся относительно содержащего файла: в
  `pages/users-list.json` путь к общему формату — уже
  `../../../system/list-request-format.json` (три уровня вверх), не
  `../../system/…`, как из папки кампании;
- `$ref` **сиблингом** среди других ключей объекта (как в `menubar.props`
  страниц карточки — рядом с `activeItemId`/`pt`) — контент включения
  мержится в сам содержащий объект: `props.model` получает массив групп
  Menubar, соседние ключи сохраняются (объект `{model: {"$ref": …}}` дал бы
  объект вместо массива и сломал бы меню).

Семантика наложения дельты (`src/core/configMerge.ts → applyConfigDelta`):

| Дельта                                        | Действие                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| объект в объекте                              | слияние **вглубь** по цепочке ключей — заменяется именно тот вложенный объект, что указан (например `adapters["user.get.request"]`), соседние поля не трогаются |
| `null` в поле объекта                         | поле **удаляется**                                                       |
| элемент массива с идентификатором             | ищется в базовом массиве по первому найденному из `id` / `route` / `path` / `url` / `key` / `name` / `field`: найденный — обновляется по тем же правилам вглубь, ненайденный — **добавляется** в конец |
| `{ "id": …, "need_to_remove": true }`         | элемент массива **удаляется** (маркер в конфиг не копируется) |
| массив без идентифицирующих полей (`commands`…) | **полная замена родителя**: базовый массив целиком заменяется клоном дельтового (родитель указывается целиком, без каких-либо директив — неизменённые соседние поля дублируются в дельте); `need_to_remove`-маркеры в замене не копируются |
| примитив / несовпадение типов                 | полная замена; вставляемые значения клонируются (профили не делят ссылки с дельтой) |
| `undefined`                                   | «не трогать»                                                             |

`id` покрывает страницы/секции/блоки/компоненты/пункты меню, `path` —
api-routes, `url` — dataFeed (матч фида по адресу: можно дополнить `data`
фида, не дублируя остальное). Идентифицирующее поле должно быть в дельте
обязательно — иначе весь массив считается «заменой целиком».

Кампания без дельты — эталон используется напрямую, реестр не создаёт ни
одного клона; стартовый баннер показывает состав (ключи реестра — коды):
`Camps: 4 (patched: avito_to_the_top)` — при наличии patched-кампаний.

#### Пример — дельта кампании Авито 2026 (`config/camps/avito_to_the_top/`)

Кампания получает свои копии страницы «Участники» и карточки участника целиком
конфигурацией: дельта переключает скрипты адаптеров, дополняет страницу списка
и добавляет карточке блок рейтинга и таблицу «Задания». Патч разбит на файлы
через `$ref`-шим — `patch.json` содержит только включения (см. подраздел
«$ref-разделение патча» выше):

```json
{
  "adapters": { "$ref": "./adapters.json" },
  "apiRoutes": { "$ref": "./api-routes.json" },
  "navbar": { "$ref": "./menus/navbar.json" },
  "pages": { "$ref": "./pages.json" }
}
```

- `adapters.json` — объект записей реестра: замена `script` эталонных
  адаптеров users + новые адаптеры (`dictionaries.response.avito`, рейтинг и
  задания карточки с отдельным response, транзакции — два fallback-first
  адаптера метаданных, execute-response с лейблами и два request — 13 записей);
- `api-routes.json` — массив дельт маршрутов: статические справочники
  `dict_categories`/`dict_leagues` + перенос общего `ops/dictionaries/[name]`
  в конец, маршрут рейтинга `ops/users-v2/rating/execute` (запрос
  `user-avito`), задачи карточки `ops/users-v2/tasks` /
  `ops/users-v2/tasks/execute` (запрос `user-avito-tasks`; response —
  авито-копия общего адаптера с маппингом `is_continuous` → «Да»/«Нет») и
  транзакции `ops/transactions[/execute]` + `ops/user-transactions[/execute]`
  (запросы `transactions` / `user-transactions`; literal-префиксы вместо
  generic `ops/users-v2/query/[query_id]` — по прецеденту чеков);
- `navbar` — дельта navbar кампании: `menus/navbar.json` — фрагмент
  `{"items": [...]}` с одним пунктом «Транзакции» (`/ops/transactions`);
  пункты navbar индексируются по `route` — совпадений нет, пункт добавляется
  в конец промо-группы (механика mergeArray не вставляет в середину);
- `menus/user.json` — camp-копия меню карточки участника (полная копия
  эталона + пункт «Транзакции» в группе «Достижения»); подключается к
  карточке дельтой `menuSection` в `user-card.json` — в `menubar.props` `$ref`
  лежит сиблингом (контент мержится в сам объект props, `props.model`
  остаётся массивом групп; merge обновляет совпавшие группы идентично и
  аппендит пункт, активный пункт карточки остаётся `profile`) и используется
  напрямую страницей транзакций участника;
- `pages.json` — массив ссылок на файлы страниц: `[ { "$ref":
  "./pages/users-list.json" }, { "$ref": "./pages/user-card.json" },
  { "$ref": "./pages/transactions-list.json" },
  { "$ref": "./pages/user-transactions.json" } ]`.

Дельта страницы «Участники» (`pages/users-list.json`):

```json
{
  "id": "users",
      "state": { "usersQuery": { "category": "", "league": "" },
                 "avitoCategories": { "options": [] },
                 "avitoLeagues": { "options": [] } },
      "dataFeed": [
        { "url": "/api/ops/dictionaries/dict_categories", "method": "GET", "target": "state.avitoCategories" },
        { "url": "/api/ops/dictionaries/dict_leagues", "method": "GET", "target": "state.avitoLeagues" },
        { "url": "/api/ops/users-v2/query/users/execute",
          "data": { "category": "{$location.params.category}", "league": "{$location.params.league}" } }
      ],
      "dataInit": [ …эталонные 4 записи + category/league (замена целиком)… ],
      "shortcuts": { "requestUsers": { …commands целиком: эталонные 2 команды + category/league… } },
      "sections": [
        { "id": "usersListPanel", "blocks": [ { "id": "usersSearchBlock", "components": [
            { "id": "usersToggleFilters", "need_to_remove": true },
            { "id": "usersCategoryFilter", "type": "component", "componentType": "Dropdown",
              "props": { "options": "@state.avitoCategories.options", "value": "@state.usersQuery.category",
                         "placeholder": "Категория...", "showClear": true, "inline": "yes" },
              "events": [ { "type": "onChange", "commands": [
                { "type": "setProperty", "params": { "source": "event.value", "target": "state.usersQuery.category" } },
                "requestUsers" ] } ] },
            { "id": "usersLeagueFilter", …аналогично по league… },
            { "id": "usersToggleFilters", …полная копия из эталона: кнопка «Фильтры» уезжает в конец… } ] } ] },
        { "id": "usersTableBlock", "components": [
            { "id": "usersTable", "props": { "customColumns": [ { "field": "mailing", "need_to_remove": true } ] } } ] } ] }
      ]
}
```

Дельта карточки участника (`pages/user-card.json`) — блок рейтинга в
«Профиле» и таблица «Задания» под основной раскладкой:

```json
{
  "id": "user",
  "state": {
    "userRating": { "avito_id": "", "telegram_id": "", "category_name": "",
                    "league_name": "", "place": "", "better_than_percent": "",
                    "better_than_percent_label": "" },
    "taskReport": { "columns": [] },
    "tasks": { "value": [], "totalRecords": 0, "first": 0, "rows": 10 },
    "tasksQuery": { "sortField": "", "sortOrder": -1 },
    "tasksDialog": {}, "tasksDialogVisible": false
  },
  "dataFeed": [
    { "url": "/api/ops/users-v2/rating/execute", "method": "POST", "target": "state.userRating",
      "data": { "user_id": "{$location.routeParams.user_id}" } },
    { "url": "/api/ops/users-v2/tasks", "method": "GET", "target": "state.taskReport" },
    { "url": "/api/ops/users-v2/tasks/execute", "method": "POST", "target": "state.tasks",
      "data": { "user_id": "{$location.routeParams.user_id}",
                "first": "{$location.params.first}", "rows": "{$location.params.rows}",
                "sortField": "{$location.params.sortField}", "sortOrder": "{$location.params.sortOrder}" } }
  ],
  "dataInit": [ …восстановление сортировки из URL: sortField + sortOrder (parse: json)… ],
  "shortcuts": { "requestTasks": { …sendRequest (execute; event + user_id + first/rows/sortField/sortOrder) +
                                     mergeUrlParams (те же 4 значения без формата)… } },
  "sections": [
    { "id": "mainLayout", "blocks": [ { "id": "rightColumnBlock", "components": [
        { "id": "detailsTable", "props": { "value": [ …5 эталонных строк дословно (props.value —
            неиндексируемый массив, заменяется целиком) + 6 новых: Avito ID, Telegram ID,
            Категория, Лига, Место в рейтинге, «Результат лучше, чем у» →
            @state.userRating.better_than_percent_label… ] } } ] } ] },
    { "id": "userTasksSection", "type": "section", "blocks": [ { "id": "userTasksBlock",
      "wrapper": { "component": "Panel", "props": { "header": "Задания" } },
      "components": [
        { "id": "userTasksTable", "type": "component", "componentType": "DataTable",
          "props": { "value": "@state.tasks.value", "columns": "@state.taskReport.columns",
                     "totalRecords": "@state.tasks.totalRecords", "rows": "@state.tasks.rows",
                     "first": "@state.tasks.first", "sortField": "@state.tasksQuery.sortField",
                     "sortOrder": "@state.tasksQuery.sortOrder", "paginator": true, "lazy": true,
                     "selectionMode": "single", "rowsPerPageOptions": [5, 10, 25, 50],
                     "customColumns": [ { "field": "taskDetails", "header": "", "body": [
                       { "componentType": "Button", "props": { "icon": "pi pi-external-link", … },
                         "events": [ { "type": "onClick", "commands": [ …tasksDialogVisible ← true…
                         ] } ] } ] } ] },
          "events": [ { "type": "onPage", "commands": ["requestTasks"] },
                      { "type": "onSort", "commands": [ …setProperty sortField/sortOrder в tasksQuery,
                        "requestTasks"… ] },
                      { "type": "onRowClick", "commands": [ …tasksDialog ← event.data,
                        tasksDialogVisible ← true… ] } ] } ] } ] },
    { "id": "taskDialogSection", "type": "section", "blocks": [ { "id": "taskDialogBlock",
      "components": [
        { "id": "taskDialog", "type": "component", "componentType": "Dialog",
          "props": { "header": "@state.tasksDialog.task_code", "visible": "@state.tasksDialogVisible",
                     "modal": true, "closable": true, "components": [
            …заголовки трёх блоков Text + 14 LabelledGroup (Идентификация: task_id/task_code;
            Справочная информация: title/description/league_code/segment/start_date/finish_date/
            is_continuous; Состояние: display_status/status/assigned_at/accrued_at/updated_at —
            datetime-поля с dataType "date" форматирует DateCell; кнопка «Закрыть»)… ] },
          "events": [ { "type": "onHide", "commands": [ …tasksDialogVisible ← false… ] } ] } ] } ] }
  ]
}
```

Механика примера: адаптеры переключаются заменой `script` в записи реестра
`adapters` (копии с суффиксом `.avito.js` — поиск по стандартным полям
реестра + `bu.avito_id`/`bu.telegram_id`,
макросы `{{CATEGORY_FILTER}}`/`{{LEAGUE_FILTER}}`, `MAILING_FILTER` всегда пуст,
белый список сортировки `USERS_AVITO_SORTABLE_COLUMNS` в `_shared.js`); два
словарных фида добавляются в конец `dataFeed` (матч по `url`), execute-фид
находится по `url` и получает только новые ключи `data`; dropdown-фильтры
«Категория»/«Лига» — по паттерну страницы сообщений (`ops/dictionaries/[name]`);
колонка «Рассылка» удаляется из таблицы `need_to_remove` по `field` (колонка
метаданных фильтруется авито-адаптером ответа), динамические колонки
`category_name`/`league_name` приходят сами из `fields[]`. Справочники
«Категория»/«Лига» кампании идут через статические api-маршруты
`ops/dictionaries/dict_categories`/`dict_leagues` с адаптером
`dictionaries.response.avito` (эталонный transform + первым пунктом
«Не назначено» с сентинелом `AVITO_UNASSIGNED_CODE` из `_shared.js`; в
запросе участников сентинел превращается в `col IS NULL OR col = ''`; для
пар лиг `*_ML` / `*_ML_big` — общая агрегация рейтинга на бэкенде — после
каждого `_big` вставляется обобщённый пункт с лейблом «<имя без _big> (все)»
и псевдо-кодом `pair:<base>` (`AVITO_ML_PAIR_PREFIX`/`AVITO_ML_PAIR_SUFFIX`
из `_shared.js`; в запросе участников он разворачивается в
`col IN ('base', 'base_big')`, правило привязано к суффиксам кодов — в
справочниках без пар инъекций не бывает):
роутер берёт первый совпавший маршрут, поэтому общий
`ops/dictionaries/[name]` переносится в конец дельтой (`need_to_remove` +
полная копия записи) — остальные справочники пункт не получают. Перестановка
кнопки «Фильтры» в конец блока поиска делается тем же приёмом:
`need_to_remove` по `id` + полная копия компонента последним элементом
`components` (движок дельт умеет только update по идентификатору и append
в конец).

Карточка участника (`pages/user-card.json`) добавляется теми же средствами:
страница матчится по `id: "user"` — state вливается вглубь, три фида
добавляются в конец `dataFeed` по адресу, `dataInit`/`shortcuts` у эталонной
страницы отсутствуют — добавляются целиком, новая секция `userTasksSection`
добавляется в конец `sections` (ниже основной раскладки), а
`detailsTable.props.value` — неиндексируемый массив строк — заменяется
целиком (5 эталонных строк дословно + 6 новых); строка «Согласие на
рассылку» остаётся без изменений. Новые маршруты
`ops/users-v2/rating/execute`, `ops/users-v2/tasks`,
`ops/users-v2/tasks/execute` не пересекаются матрингом с generic-паттернами
`ops/users-v2/query/[query_id]` (другая длина пути / литеральный сегмент
`rating`/`tasks` ≠ `query`), поэтому просто добавляются в конец
`api-routes.json` без перестановки существующих.

Таблица «Задания» показывает 9 из 16 полей запроса — колонки строит
адаптер метаданных (`stats.users.tasks.report.response.avito.js`) в
фиксированном порядке задачи с её заголовками (независимо от порядка
`fields[]` сервера; отсутствующее поле просто пропускается — деградация до
обновления SQL бэкенда). Попап открывается и кликом по строке
(`onRowClick`: `state.tasksDialog ← event.data` + флаг видимости — паттерн
попапа журнала событий), и кнопкой-иконкой в последнем столбце
(`customColumns` с новым `field` добавляется в конец колонок; клик по кнопке
всплывает в обработчик строки — `ButtonComponent` не останавливает
пропагацию). Лейбл `is_continuous` («Да»/«Нет») готовит execute-response
адаптер задач (`stats.users.tasks.execute.response.avito.js` — авито-копия
общего `stats.users.execute.response` с mapRow); datetime-поля в попапе
форматируются `Text`'ом с `dataType: "date"` (DateCell).

---

## 9. Макросы

Формат: `{$PREFIX.PATH.TO.FIELD}`

| Префикс                    | Описание                        |
| -------------------------- | ------------------------------- |
| `{$ELEMENT_ID.state.PATH}` | State элемента                  |
| `{$state.PATH}`            | State страницы                  |
| `{$config.PATH}`           | Конфиг приложения               |
| `{$location.slug.N}`       | N-й сегмент пути после маршрута |
| `{$location.params.KEY}`   | Query-параметр URL              |
| `{$env.VAR}`               | Переменная окружения            |

### location.slug

При использовании fallback route matching, slug содержит сегменты пути после найденного маршрута.

**Пример:**

- URL: `/users/312`
- Page route: `/users`

### Соответствие маршрутов страниц

Маршрут страницы (`page.route`) может содержать динамические сегменты вида `[param]`. Поиск страницы по URL (`findPageByRoute`) работает так:

1. Точное совпадение URL с маршрутом какой-либо страницы.
2. Паттерн-матчинг по всем страницам: сегменты сверяются по очереди, `[param]` совпадает с любым сегментом и попадает в `{$location.routeParams.param}`.

Если одному URL подходит несколько шаблонов (например, `/ops/users/1/acts/add` подходит и шаблону карточки акта `/ops/users/[user_id]/acts/[act_id]`, и странице добавления `/ops/users/[user_id]/acts/add`), выбирается **наиболее специфичный** — шаблон с наибольшим числом совпавших статичных сегментов. Порядок регистрации страниц в `crm-config.json` на результат не влияет (используется только как тай-брейкер при равной специфичности).

---

## 10. Адресация элементов

### Формат пути

| Формат                  | Описание                |
| ----------------------- | ----------------------- |
| `ELEMENT_ID`            | Прямой доступ по ID     |
| `ELEMENT_ID.state`      | Полное state элемента   |
| `ELEMENT_ID.state.PATH` | Конкретное поле state   |
| `state.PATH`            | State текущей страницы  |
| `.state.PATH`           | State текущего элемента |

### Примеры

```
dashboard.mainContent.statsCard.state.data
state.loading
.state.value
```

# Карта экранов / hash-маршруты

Маршруты задаются хэшем URL, например `http://localhost:5173/#Main`.

| Hash | Раздел | Состояние / назначение |
|---|---|---|
| `#Main` | Дашборд | Сводный экран, показатели, фильтры |
| `#Exports` | Выгрузки | Создание выгрузки, без истории выгрузок |
| `#PdActs` | ПД и акты | Раздел с плашкой разработки |
| `#Promos` | Кампании | Список кампаний |
| `#Portfolio` | Портфолио | Список кейсов с CRUD |
| `#Cases` | Кейс | Страница кейса |
| `#Assistant` | Ассистент | Раздел с плашкой разработки |
| `#CatalogCampaigns` | Настройки → Кампании | Каталог, CRUD |
| `#CatalogCampaignEditor` | Редактор кампании | Создание/изменение |
| `#CatalogBrands` | Настройки → Бренды | CRUD, логотип |
| `#CatalogBrandEditor` | Редактор бренда | Создание/изменение |
| `#CatalogTypes` | Настройки → Типы кампаний | CRUD четырёх предустановленных типов и своих |
| `#CatalogTypeEditor` | Редактор типа кампании | Создание/изменение |
| `#Datasets` | Настройки → Датасеты | Реестр датасетов |
| `#DatasetEditor` | Редактор датасета | Поля, типы, обязательность, описание/семантика |
| `#DataImports` | Настройки → Датафиды | Реестр датафидов |
| `#FeedEditor` | Редактор датафида | Кампания, датасет, способ XLSX/CSV или API, журнал |
| `#Users` | Настройки → Пользователи | Реестр пользователей |
| `#UserEdit` | Редактор пользователя | Роль/права/кампании |
| `#CampaignSettings` | Настройки отдельной кампании | Служебные настройки кампании |
| `#Login` | Демо-вход | Экран логина |

Привязка маршрутов к React-компонентам находится в `src/app/main.js` рядом с `var rO = {}` / `bq(rO, {...})` и `var qG = [...]`.

## Важные места в коде

- `src/app/main.js`: `function DatasetsPage`, `function DatasetEditorPage`, `function DataImportsPage`, `function FeedEditorPage`, `function CampaignSettingsPage`.
- `src/modules/catalog.js`: `window.CRM_CATALOG`, исходные бренды/клиенты/кампании.
- `src/modules/portfolio-editor.js`: `window.CRM_PORTFOLIO_EDITOR`, CRUD кейсов.
- `src/modules/campaign-enhancements.js`: дополнительные действия страницы кампании.
- `src/modules/prototype-banners.js`: предупреждения о незавершённых разделах.
- `src/styles/10-sidebar-navigation.css`, `11-sidebar-gap-fix.css`: порядок/расположение бокового меню и смещения.

Ключи локального хранения, обнаруженные в прототипе: `mage.crm.catalog.v1`, `mage.crm.portfolioCases.v1`, `mage.crm.datasets.v1`, `mage.crm.dataImports.v1`, `mage.crm.campaign.datasets.v1`, `mage.crm.currentCampaign` и служебные `mage.crm.admin.*`.

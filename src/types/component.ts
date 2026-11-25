import { BaseElement, ElementPath } from "./base";
import { Command } from "./commands";
import { CalcOperation } from "./calc";

/** Типы компонентов PrimeReact */
export type ComponentType =
  // Формы
  | "InputText"
  | "InputNumber"
  | "InputTextarea"
  | "Password"
  | "InputMask"
  | "Dropdown"
  | "MultiSelect"
  | "AutoComplete"
  | "Calendar"
  | "Checkbox"
  | "RadioButton"
  | "RadioButtonGroup"
  | "InputSwitch"
  | "InputTextWithThrottle"
  | "InputTextWithButton"
  | "Slider"
  | "Rating"
  | "ColorPicker"
  | "FileUpload"
  // Кнопки
  | "Button"
  | "SplitButton"
  | "SpeedDial"
  // Данные
  | "DataTable"
  | "TreeTable"
  | "DataView"
  | "PickList"
  | "OrderList"
  | "Tree"
  | "Timeline"
  // Панели
  | "Card"
  | "Panel"
  | "Fieldset"
  | "Toolbar"
  | "Accordion"
  | "TabView"
  | "ScrollPanel"
  | "Divider"
  // Оверлеи
  | "Dialog"
  | "Sidebar"
  | "OverlayPanel"
  | "ConfirmDialog"
  | "Toast"
  // Меню
  | "Menubar"
  | "Menu"
  | "TieredMenu"
  | "Breadcrumb"
  | "Steps"
  | "TabMenu"
  | "PanelMenu"
  // Графики
  | "Chart"
  // Медиа
  | "Image"
  | "Galleria"
  | "Carousel"
  | "QrCode"
  // Сообщения
  | "Message"
  | "Messages"
  | "InlineMessage"
  // Разное
  | "ProgressBar"
  | "ProgressSpinner"
  | "Badge"
  | "Tag"
  | "Chip"
  | "Avatar"
  | "AvatarGroup"
  | "Skeleton"
  // Кастомные
  | "Text"
  | "HTML"
  | "Icon"
  | "Spacer"
  | "Container"
  // Фильтры
  | "FiltersPanel"
  | "ActiveFiltersBar"
  // Layout
  | "LayoutGroup"
  | "LabelledGroup"
  // Dashboard
  | "StatCard";

/** Привязка данных */
export interface DataBinding {
  source: ElementPath;
  target: string;
  transform?: TransformFunction;
  mode?: "one-way" | "two-way";
  debounce?: number;
}

/** Функция трансформации */
export type TransformFunction =
  | "identity"
  | "toString"
  | "toNumber"
  | "toBoolean"
  | "toDate"
  | "toArray"
  | "jsonParse"
  | "jsonStringify"
  | "uppercase"
  | "lowercase"
  | "trim"
  | "length"
  | "reverse"
  | "sort"
  | "filter"
  | "map"
  | "first"
  | "last"
  | "sum"
  | "average"
  | "min"
  | "max"
  | { custom: string };

/** Правило валидации */
export interface ValidationRule {
  type: ValidationType;
  message: string;
  params?: Record<string, any>;
}

/** Тип валидации */
export type ValidationType =
  | "required"
  | "email"
  | "url"
  | "pattern"
  | "min"
  | "max"
  | "minLength"
  | "maxLength"
  | "custom";

/** Обработчик события */
export interface EventHandler {
  type: EventType;
  commands: Command[];
  preventDefault?: boolean;
  stopPropagation?: boolean;
}

/** Тип события */
export type EventType =
  | "onClick"
  | "onChange"
  | "onFocus"
  | "onBlur"
  | "onSubmit"
  | "onSelect"
  | "onUpload"
  | "onRowClick"
  | "onRowSelect"
  | "onPageChange"
  | "onSort"
  | "onFilter"
  | "onExpand"
  | "onCollapse"
  | "onHide"
  | "onShow";

/** Компонент с поддержкой динамических привязок */
export interface Component extends BaseElement {
  type: "component";
  componentType: ComponentType;

  /** Основное значение компонента (может быть binding: "@form.state.username") */
  value?: any;

  /** Пропсы PrimeReact (любое поле может быть binding: "@config.theme") */
  props?: Record<string, any>;

  /** Привязки данных */
  bindings?: DataBinding[];

  /** Правила валидации */
  validation?: ValidationRule[];

  /** Команды (альтернатива events) */
  commands?: Command[];

  /** Обработчики событий */
  events?: EventHandler[];

  /**
   * Реактивная видимость компонента.
   * - boolean — статическое значение (true/false);
   * - string — binding (например, "@state.selectedReport.id"):
   *   разрешается через Linkage с подпиской на изменения; falsy → компонент не рендерится;
   * - CalcOperation — calc-выражение (например, equals/if над биндингами):
   *   выполняется через Linkage.resolveDeep, биндинги в params реактивны.
   */
  visible?: string | boolean | CalcOperation;

  className?: string;
  style?: React.CSSProperties;
}

/** Состояние компонента */
export interface ComponentState {
  value?: any;
  data?: any;
  loading?: boolean;
  disabled?: boolean;
  visible?: boolean;
  error?: string | null;
  [key: string]: any;
}

/**
 * FormatEngine - форматирование данных с использованием Intl API
 *
 * Поддерживаемые типы форматирования:
 * - Date: форматирование даты/времени
 * - Number: форматирование чисел
 * - Currency: форматирование валюты
 * - Time: форматирование времени
 * - RelativeTime: относительное время (вчера, завтра, etc.)
 * - List: форматирование списков
 * - Plural: правила множественных чисел
 * - RemoveProps: удаление свойств из объекта/массива объектов
 * - PopIfHasNullProps: удаление элементов массива с null/undefined свойствами
 * - RemoveUrlParams: удаление query-параметров из URL-строки
 */

import { PathResolver } from "./PathResolver";

export type FormatType =
  | "Date"
  | "Number"
  | "Currency"
  | "Time"
  | "RelativeTime"
  | "List"
  | "Plural"
  | "RemoveProps"
  | "PopIfHasNullProps"
  | "RemoveUrlParams";

export type FormatFunc =
  | "DateTimeFormat"
  | "NumberFormat"
  | "RelativeTimeFormat"
  | "ListFormat"
  | "PluralRules";

export interface RemovePropsParams {
  /** Массив путей к свойствам, которые нужно удалить */
  props: string[];
}

export interface PopIfHasNullPropsParams {
  /** Массив путей к свойствам для проверки на null/undefined */
  props: string[];
}

export interface RemoveUrlParamsParams {
  /** Массив имён query-параметров, которые нужно удалить из URL-строки */
  props: string[];
  /**
   * Карта «параметр → значение по умолчанию» (обновление 12.26): параметр
   * удаляется, только если его ДЕКОДИРОВАННОЕ значение совпадает с указанным
   * (снимок состояния не считает дефолтные сортировки/пустые фильтры
   * «изменённым состоянием»). Параметры из props, отсутствующие в карте,
   * удаляются безусловно (прежнее поведение); параметр без значения
   * декодируется в пустую строку и сравнивается с картой как есть.
   */
  values?: Record<string, string>;
}

export interface FormatRule {
  /** Путь к свойству (может быть вложенным, например "data.amount") */
  prop: string;
  /** Тип данных для форматирования */
  type: FormatType;
  /** Функция Intl для форматирования */
  func: FormatFunc;
  /** Опции форматирования */
  params?:
    | Intl.DateTimeFormatOptions
    | Intl.NumberFormatOptions
    | Intl.RelativeTimeFormatOptions
    | Intl.ListFormatOptions
    | Intl.PluralRulesOptions
    | RemovePropsParams
    | PopIfHasNullPropsParams
    | RemoveUrlParamsParams;
}

export interface LocaleConfig {
  default: string;
  fallback?: string;
  options?: {
    numberingSystem?: string;
    calendar?: string;
  };
}

/**
 * Создать Intl.DateTimeFormat с fallback
 */
function createDateTimeFormat(
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, options);
  } catch {
    return new Intl.DateTimeFormat("en-US", options);
  }
}

/**
 * Создать Intl.NumberFormat с fallback
 */
function createNumberFormat(
  locale: string,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat("en-US", options);
  }
}

/**
 * Создать Intl.RelativeTimeFormat с fallback
 */
function createRelativeTimeFormat(
  locale: string,
  options?: Intl.RelativeTimeFormatOptions,
): Intl.RelativeTimeFormat {
  try {
    return new Intl.RelativeTimeFormat(locale, options);
  } catch {
    return new Intl.RelativeTimeFormat("en-US", options);
  }
}

/**
 * Создать Intl.ListFormat с fallback
 */
function createListFormat(
  locale: string,
  options?: Intl.ListFormatOptions,
): Intl.ListFormat {
  try {
    return new Intl.ListFormat(locale, options);
  } catch {
    return new Intl.ListFormat("en-US", options);
  }
}

/**
 * Создать Intl.PluralRules с fallback
 */
function createPluralRules(
  locale: string,
  options?: Intl.PluralRulesOptions,
): Intl.PluralRules {
  try {
    return new Intl.PluralRules(locale, options);
  } catch {
    return new Intl.PluralRules("en-US", options);
  }
}

export class FormatEngine {
  private locale: string;

  constructor(locale: string = "ru-RU") {
    this.locale = locale;
  }

  /**
   * Получить текущую локаль
   */
  getLocale(): string {
    return this.locale;
  }

  /**
   * Установить локаль
   */
  setLocale(locale: string): void {
    this.locale = locale;
  }

  /**
   * Форматирование даты/времени
   */
  formatDateTime(
    value: Date | string | number,
    options?: Intl.DateTimeFormatOptions,
  ): string {
    const date = value instanceof Date ? value : new Date(value);
    return createDateTimeFormat(this.locale, options).format(date);
  }

  /**
   * Форматирование числа
   */
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
    return createNumberFormat(this.locale, options).format(value);
  }

  /**
   * Форматирование валюты
   */
  formatCurrency(
    value: number,
    currency: string = "RUB",
    options?: Intl.NumberFormatOptions,
  ): string {
    return createNumberFormat(this.locale, {
      style: "currency",
      currency,
      ...options,
    }).format(value);
  }

  /**
   * Форматирование относительного времени
   */
  formatRelativeTime(
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ): string {
    return createRelativeTimeFormat(this.locale, options).format(value, unit);
  }

  /**
   * Форматирование списка
   */
  formatList(values: string[], options?: Intl.ListFormatOptions): string {
    return createListFormat(this.locale, options).format(values);
  }

  /**
   * Определение множественного числа
   */
  selectPlural(value: number, options?: Intl.PluralRulesOptions): string {
    return createPluralRules(this.locale, options).select(value);
  }

  /**
   * Применить правила форматирования к объекту
   * Поддерживает вложенные свойства через PathResolver
   */
  applyFormat(
    data: Record<string, any>,
    rules: FormatRule[],
  ): Record<string, any> {
    const result = this.cloneSafe(data);

    for (const rule of rules) {
      const value = PathResolver.getValue(result, rule.prop);
      if (value !== undefined) {
        const formatted = this.formatValue(value, rule);
        PathResolver.setValue(result, rule.prop, formatted);
      }
    }

    return result;
  }

  /**
   * Применить форматирование к одному значению
   */
  formatValue(value: any, rule: FormatRule): string {
    switch (rule.type) {
      case "Date":
      case "Time":
        return this.formatDateTime(
          value,
          rule.params as Intl.DateTimeFormatOptions,
        );

      case "Number":
        return this.formatNumber(
          value,
          rule.params as Intl.NumberFormatOptions,
        );

      case "Currency": {
        const params = rule.params as Intl.NumberFormatOptions & {
          currency?: string;
        };
        return this.formatCurrency(value, params?.currency, params);
      }

      case "RelativeTime": {
        const params = rule.params as Intl.RelativeTimeFormatOptions & {
          unit?: Intl.RelativeTimeFormatUnit;
        };
        const unit = params?.unit || "day";
        return this.formatRelativeTime(value, unit, params);
      }

      case "List":
        if (Array.isArray(value)) {
          return this.formatList(value, rule.params as Intl.ListFormatOptions);
        }
        return String(value);

      case "Plural":
        return this.selectPlural(value, rule.params as Intl.PluralRulesOptions);

      case "RemoveProps": {
        const params = rule.params as RemovePropsParams;
        return this.removeProps(value, params?.props || []);
      }

      case "PopIfHasNullProps": {
        const params = rule.params as PopIfHasNullPropsParams;
        return this.popIfHasNullProps(value, params?.props || []);
      }

      case "RemoveUrlParams": {
        const params = rule.params as RemoveUrlParamsParams;
        return this.removeUrlParams(
          value,
          params?.props || [],
          params?.values,
        );
      }

      default:
        return String(value);
    }
  }

  /**
   * Безопасное «клонирование» значения для правил форматирования: результат
   * всегда JSON-сериализуем (данные уходят в query/body запросов через
   * JSON.stringify).
   * - plain-объекты и массивы копируются глубоко (WeakMap-memo: общие ссылки
   *   → одна копия, циклы не уводят рекурсию в бесконечность и не оставляют
   *   живых ссылок в копии);
   * - инстансы классов (React-синтетические события, fiber-узлы,
   *   DOM-элементы, PointerEvent) НЕ клонируются глубоко и НЕ оставляются
   *   по ссылке: их собственные графы цикличны и огромны —
   *   fiber.stateNode → HTMLButtonElement → __reactFiber$ → fiber даёт
   *   «Converting circular structure to JSON» на JSON.stringify,
   *   рекурсивное клонирование fiber-дерева — «Maximum call stack size
   *   exceeded». Возвращается плоский снимок СВОИХ примитивных свойств;
   *   объектные свойства не включаются. События попадают в data запросов
   *   списков («event»: «{$event}») и форматируются правилами
   *   list-request-format — адаптеры читают только верхнеуровневые пропсы
   *   plain-событий таблицы (first/rows/sortField/…), они копируются
   *   штатно.
   * - Date копируется как Date (JSON.stringify сериализует его сам).
   * (обновления 01.12.26, .prompts/after_receipt_moderation-1.md)
   */
  private cloneSafe<T>(value: T, memo: WeakMap<object, any> = new WeakMap()): T {
    if (value === null || typeof value !== "object") return value;
    if (value instanceof Date) return new Date(value.getTime()) as unknown as T;
    const cached = memo.get(value);
    if (cached !== undefined) return cached as T;
    if (Array.isArray(value)) {
      const copy: unknown[] = [];
      memo.set(value, copy);
      for (const item of value) copy.push(this.cloneSafe(item, memo));
      return copy as unknown as T;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const copy: Record<string, unknown> = {};
      memo.set(value, copy);
      for (const [key, item] of Object.entries(value as object)) {
        copy[key] = this.cloneSafe(item, memo);
      }
      return copy as unknown as T;
    }
    // Инстанс класса — плоский снимок примитивных own-свойств (см. выше)
    const snapshot: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as object)) {
      if (item === null) {
        snapshot[key] = null;
        continue;
      }
      const itemType = typeof item;
      if (
        itemType === "string" ||
        itemType === "number" ||
        itemType === "boolean"
      ) {
        snapshot[key] = item;
      } else if (item instanceof Date) {
        snapshot[key] = new Date(item.getTime());
      }
    }
    return snapshot as unknown as T;
  }

  /**
   * Удаляет перечисленные свойства из объекта или массива объектов
   * - Date → возвращает без изменений
   * - Не объект/не массив → возвращает без изменений
   * - Массив → применяет удаление ко всем элементам рекурсивно
   * - Объект → удаляет перечисленные свойства через PathResolver.deleteValue
   */
  private removeProps(value: any, props: string[]): any {
    // Date → вернуть без изменений
    if (value instanceof Date) return value;

    // Не объект и не массив → вернуть без изменений
    if (typeof value !== "object" || value === null) return value;

    // Массив → применить ко всем элементам
    if (Array.isArray(value)) {
      return value.map((item) => this.removeProps(item, props));
    }

    // Инстанс класса → по ссылке без мутаций: собственные графы таких
    // объектов цикличны/чужие (fiber, DOM), свойства не удаляем, чтобы
    // не трогать оригинал
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }

    // Объект → удалить перечисленные свойства
    const result = this.cloneSafe(value);

    for (const prop of props) {
      PathResolver.deleteValue(result, prop);
    }

    return result;
  }

  /**
   * Удаляет элементы массива, у которых хотя бы одно из указанных свойств равно null или undefined
   * - Если входное значение не массив → возвращает без изменений
   * - Для каждого элемента проверяет указанные свойства
   * - Если хотя бы одно свойство null/undefined → элемент удаляется
   */
  private popIfHasNullProps(value: any, props: string[]): any {
    // Не массив → вернуть без изменений
    if (!Array.isArray(value)) return value;

    // Фильтруем массив: оставляем только элементы, у которых ВСЕ указанные свойства не null/undefined
    return value.filter((item) => {
      // Проверяем каждое указанное свойство
      for (const prop of props) {
        const propValue = PathResolver.getValue(item, prop);
        // Если хотя бы одно свойство null или undefined → удаляем элемент
        if (propValue === null || propValue === undefined) {
          return false;
        }
      }
      // Все свойства имеют значения → оставляем элемент
      return true;
    });
  }

  /**
   * Удаляет перечисленные query-параметры из URL-строки
   * - Если входное значение не строка → возвращает без изменений
   * - Обрабатывается только query-часть (между "?" и "#" или концом строки),
   *   путь и якорь не трогаются
   * - Параметры сравниваются по ключу (часть до первого "="), удаляются все
   *   вхождения; значения URL-кодированы (сырых "&" внутри значений нет),
   *   поэтому разбиение query по "&" безопасно
   * - Параметр без значения ("?first") тоже удаляется
   * - values (обновление 12.26): параметр удаляется, только если его
   *   декодированное значение совпало с values[ключ] — так снимок состояния
   *   не принимает дефолтную сортировку/пустые фильтры за «изменение»;
   *   ключи не из values удаляются безусловно
   * - Если query опустела → "?" убирается; "?" нет → строка не меняется;
   *   если ни один параметр не удалён → строка возвращается как есть
   */
  private removeUrlParams(
    value: any,
    props: string[],
    values?: Record<string, string>,
  ): any {
    // Не строка → вернуть без изменений
    if (typeof value !== "string" || value === "" || props.length === 0) {
      return value;
    }

    const queryStart = value.indexOf("?");
    if (queryStart === -1) return value;

    const hashIndex = value.indexOf("#");
    const queryEnd = hashIndex === -1 ? value.length : hashIndex;
    const before = value.slice(0, queryStart);
    const query = value.slice(queryStart + 1, queryEnd);
    const after = value.slice(queryEnd);

    const kept = query
      .split("&")
      .filter((part) => {
        if (part === "") return true;
        const eq = part.indexOf("=");
        const key = eq === -1 ? part : part.slice(0, eq);
        if (!props.includes(key)) return true;
        const defaults = values?.[key];
        if (defaults === undefined) return false; // безусловно из props
        // декодированное значение сравнивается с дефолтом (часть после "=";
        // параметр без значения — пустая строка; битые %-последовательности —
        // сравнение по сырому значению)
        const raw = eq === -1 ? "" : part.slice(eq + 1);
        let decoded = raw;
        try {
          decoded = decodeURIComponent(raw);
        } catch {
          // оставляем сырое значение
        }
        return decoded !== defaults;
      })
      .join("&");

    // Ни один параметр не удалён → строка без изменений
    if (kept === query) return value;

    // Query опустела → "?" убирается
    return kept === "" ? before + after : `${before}?${kept}${after}`;
  }
}

"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.FormatEngine = void 0;
const PathResolver_1 = require("./PathResolver");
/**
 * Создать Intl.DateTimeFormat с fallback
 */
function createDateTimeFormat(locale, options) {
    try {
        return new Intl.DateTimeFormat(locale, options);
    }
    catch {
        return new Intl.DateTimeFormat("en-US", options);
    }
}
/**
 * Создать Intl.NumberFormat с fallback
 */
function createNumberFormat(locale, options) {
    try {
        return new Intl.NumberFormat(locale, options);
    }
    catch {
        return new Intl.NumberFormat("en-US", options);
    }
}
/**
 * Создать Intl.RelativeTimeFormat с fallback
 */
function createRelativeTimeFormat(locale, options) {
    try {
        return new Intl.RelativeTimeFormat(locale, options);
    }
    catch {
        return new Intl.RelativeTimeFormat("en-US", options);
    }
}
/**
 * Создать Intl.ListFormat с fallback
 */
function createListFormat(locale, options) {
    try {
        return new Intl.ListFormat(locale, options);
    }
    catch {
        return new Intl.ListFormat("en-US", options);
    }
}
/**
 * Создать Intl.PluralRules с fallback
 */
function createPluralRules(locale, options) {
    try {
        return new Intl.PluralRules(locale, options);
    }
    catch {
        return new Intl.PluralRules("en-US", options);
    }
}
class FormatEngine {
    constructor(locale = "ru-RU") {
        this.locale = locale;
    }
    /**
     * Получить текущую локаль
     */
    getLocale() {
        return this.locale;
    }
    /**
     * Установить локаль
     */
    setLocale(locale) {
        this.locale = locale;
    }
    /**
     * Форматирование даты/времени
     */
    formatDateTime(value, options) {
        const date = value instanceof Date ? value : new Date(value);
        return createDateTimeFormat(this.locale, options).format(date);
    }
    /**
     * Форматирование числа
     */
    formatNumber(value, options) {
        return createNumberFormat(this.locale, options).format(value);
    }
    /**
     * Форматирование валюты
     */
    formatCurrency(value, currency = "RUB", options) {
        return createNumberFormat(this.locale, {
            style: "currency",
            currency,
            ...options,
        }).format(value);
    }
    /**
     * Форматирование относительного времени
     */
    formatRelativeTime(value, unit, options) {
        return createRelativeTimeFormat(this.locale, options).format(value, unit);
    }
    /**
     * Форматирование списка
     */
    formatList(values, options) {
        return createListFormat(this.locale, options).format(values);
    }
    /**
     * Определение множественного числа
     */
    selectPlural(value, options) {
        return createPluralRules(this.locale, options).select(value);
    }
    /**
     * Применить правила форматирования к объекту
     * Поддерживает вложенные свойства через PathResolver
     */
    applyFormat(data, rules) {
        const result = structuredClone(data);
        for (const rule of rules) {
            const value = PathResolver_1.PathResolver.getValue(result, rule.prop);
            if (value !== undefined) {
                const formatted = this.formatValue(value, rule);
                PathResolver_1.PathResolver.setValue(result, rule.prop, formatted);
            }
        }
        return result;
    }
    /**
     * Применить форматирование к одному значению
     */
    formatValue(value, rule) {
        switch (rule.type) {
            case "Date":
            case "Time":
                return this.formatDateTime(value, rule.params);
            case "Number":
                return this.formatNumber(value, rule.params);
            case "Currency": {
                const params = rule.params;
                return this.formatCurrency(value, params?.currency, params);
            }
            case "RelativeTime": {
                const params = rule.params;
                const unit = params?.unit || "day";
                return this.formatRelativeTime(value, unit, params);
            }
            case "List":
                if (Array.isArray(value)) {
                    return this.formatList(value, rule.params);
                }
                return String(value);
            case "Plural":
                return this.selectPlural(value, rule.params);
            case "RemoveProps": {
                const params = rule.params;
                return this.removeProps(value, params?.props || []);
            }
            case "PopIfHasNullProps": {
                const params = rule.params;
                return this.popIfHasNullProps(value, params?.props || []);
            }
            case "RemoveUrlParams": {
                const params = rule.params;
                return this.removeUrlParams(value, params?.props || []);
            }
            default:
                return String(value);
        }
    }
    /**
     * Удаляет перечисленные свойства из объекта или массива объектов
     * - Date → возвращает без изменений
     * - Не объект/не массив → возвращает без изменений
     * - Массив → применяет удаление ко всем элементам рекурсивно
     * - Объект → удаляет перечисленные свойства через PathResolver.deleteValue
     */
    removeProps(value, props) {
        // Date → вернуть без изменений
        if (value instanceof Date)
            return value;
        // Не объект и не массив → вернуть без изменений
        if (typeof value !== "object" || value === null)
            return value;
        // Массив → применить ко всем элементам
        if (Array.isArray(value)) {
            return value.map((item) => this.removeProps(item, props));
        }
        // Объект → удалить перечисленные свойства
        const result = structuredClone(value);
        for (const prop of props) {
            PathResolver_1.PathResolver.deleteValue(result, prop);
        }
        return result;
    }
    /**
     * Удаляет элементы массива, у которых хотя бы одно из указанных свойств равно null или undefined
     * - Если входное значение не массив → возвращает без изменений
     * - Для каждого элемента проверяет указанные свойства
     * - Если хотя бы одно свойство null/undefined → элемент удаляется
     */
    popIfHasNullProps(value, props) {
        // Не массив → вернуть без изменений
        if (!Array.isArray(value))
            return value;
        // Фильтруем массив: оставляем только элементы, у которых ВСЕ указанные свойства не null/undefined
        return value.filter((item) => {
            // Проверяем каждое указанное свойство
            for (const prop of props) {
                const propValue = PathResolver_1.PathResolver.getValue(item, prop);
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
     * - Если query опустела → "?" убирается; "?" нет → строка не меняется;
     *   если ни один параметр не удалён → строка возвращается как есть
     */
    removeUrlParams(value, props) {
        // Не строка → вернуть без изменений
        if (typeof value !== "string" || value === "" || props.length === 0) {
            return value;
        }
        const queryStart = value.indexOf("?");
        if (queryStart === -1)
            return value;
        const hashIndex = value.indexOf("#");
        const queryEnd = hashIndex === -1 ? value.length : hashIndex;
        const before = value.slice(0, queryStart);
        const query = value.slice(queryStart + 1, queryEnd);
        const after = value.slice(queryEnd);
        const dropped = new Set(props);
        const kept = query
            .split("&")
            .filter((part) => {
            if (part === "")
                return true;
            const eq = part.indexOf("=");
            const key = eq === -1 ? part : part.slice(0, eq);
            return !dropped.has(key);
        })
            .join("&");
        // Ни один параметр не удалён → строка без изменений
        if (kept === query)
            return value;
        // Query опустела → "?" убирается
        return kept === "" ? before + after : `${before}?${kept}${after}`;
    }
}
exports.FormatEngine = FormatEngine;

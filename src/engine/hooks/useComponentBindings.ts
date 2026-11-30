"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Component, Command } from "@/types";
import { Linkage } from "@/core";

/**
 * Рекурсивно разрешает shortcut строки в командах.
 * Если команда — строка, заменяет на соответствующий shortcut из объекта
 * и рекурсивно обрабатывает его внутренности (вложенные callback'и и
 * sequence.commands — строки-ссылки работают на любом уровне).
 * Если команда — объект, рекурсивно обрабатывает его params.commands и
 * callback-массивы (onSuccess/onError/onConfirm/onCancel).
 */
function resolveShortcutCommands(
  commands: (string | Command)[],
  shortcutsMap: Record<string, Command>,
): (Command | null)[] {
  return commands.map((cmd): Command | null => {
    if (typeof cmd === "string") {
      // Строка — это ссылка на shortcut: разворачиваем и его внутренности
      const resolved = shortcutsMap[cmd];
      if (!resolved) return null;
      return resolveShortcutObject(resolved, shortcutsMap);
    }
    if (typeof cmd === "object" && cmd !== null) {
      return resolveShortcutObject(cmd, shortcutsMap);
    }
    return cmd as Command;
  });
}

/**
 * Рекурсивная обработка одной команды-объекта: callback-массивы
 * (onSuccess/onError/onConfirm/onCancel) и params.commands
 * (sequence/parallel) тоже прогоняются через резолв строк-шорткатов.
 */
function resolveShortcutObject(
  cmd: Command,
  shortcutsMap: Record<string, Command>,
): Command {
  const result: Command = { ...cmd };
  if (result.params) {
    // Проверяем callback поля которые могут содержать команды
    for (const cbKey of ["onSuccess", "onError", "onConfirm", "onCancel"]) {
      if (result.params?.[cbKey] && Array.isArray(result.params[cbKey])) {
        result.params = {
          ...result.params,
          [cbKey]: resolveShortcutCommands(
            result.params[cbKey] as (string | Command)[],
            shortcutsMap,
          ).filter(Boolean) as Command[],
        };
      }
    }
    // Обрабатываем params.commands для sequence/parallel команд
    if (result.params.commands && Array.isArray(result.params.commands)) {
      result.params = {
        ...result.params,
        commands: resolveShortcutCommands(
          result.params.commands,
          shortcutsMap,
        ).filter(Boolean) as Command[],
      };
    }
  }
  return result;
}
import { useComponentContext } from "../ComponentContext";
import { useCommandExecutor } from "./useCommandExecutor";

export interface ComponentBindings {
  resolvedProps: Record<string, any>;
  handleEvent: (eventType: string, eventValue: any) => void;
  /** Реактивная видимость компонента (config-level visible: boolean | binding | calc) */
  isVisible: boolean;
  /** Выполнить произвольный массив команд с поддержкой shortcut строк */
  executeCommands: (
    commands: (string | Command)[],
    eventValue?: any,
  ) => Promise<void>;
}

/**
 * Пропсы-шаблоны: поддеревья props, которые НЕ резолвятся на уровне
 * данного компонента — их биндинги резолвятся позже, у ТОГО компонента,
 * который реально рендерит содержимое поддерева.
 *
 * Зачем это нужно (два уровня одной проблемы, чек карточки приёма
 * `/mgmt/receipts/[id]`, тумблер «Акционный»):
 *
 * 1. Уровень таблицы: customColumns — per-row шаблоны колонок, внутри
 *    которых живут и {#row.*}-токены, и @state-биндинги (value тумблера
 *    "@state.products.value.{#row._index}.is_promo"). resolveDeep уровня
 *    таблицы не должен в них спускаться: он подставил бы литерал
 *    "{#row._index}" в путь state (такого пути нет) → undefined, и
 *    @state-строка была бы «съедена» до подстановки строки. Поэтому
 *    customColumns уходят в DataTable raw: сначала resolveRowBindings
 *    подставляет данные строки, затем ячеечный useComponentBindings
 *    резолвит @state-биндинги обычным порядком.
 *
 * 2. Уровень контейнеров: сам DataTable лежит внутри Panel/LayoutGroup
 *    как деф в props.components. resolveDeep уровня КОНТЕЙНЕРА спускался
 *    в дефы детей и «съедал» биндинг ещё ДО splitTemplateProps таблицы
 *    (литерал {#row._index} в state не существует → value undefined,
 *    тумблер всегда выключен и не переключается). Поэтому ВСЕ поддеревья
 *    с дефами компонентов — components, headerComponents, tabs, а также
 *    customColumns — исключаются из резолва на каждом уровне: деф доходит
 *    до ComponentRenderer сырым и резолвится собственным
 *    useComponentBindings рендерящегося компонента.
 *
 * Названия ключей совпадают с теми, по которым рендереры контейнеров
 * (ContainerComponents/LayoutComponents) достают дефы детей и отдают их
 * в ComponentRenderer. Побочных эффектов нет: дефы детей резолвятся тем
 * же хуком один раз и в правильном контексте (та же pageId/state).
 */
const TEMPLATE_PROP_KEYS = [
  "customColumns",
  "components",
  "headerComponents",
  "tabs",
] as const;

function splitTemplateProps(
  props: Record<string, any> | undefined,
): {
  templateProps: Record<string, any>;
  resolvableProps: Record<string, any>;
} {
  if (!props) return { templateProps: {}, resolvableProps: {} };
  const templateProps: Record<string, any> = {};
  const resolvableProps: Record<string, any> = {};
  let hasTemplates = false;
  for (const [key, value] of Object.entries(props)) {
    if ((TEMPLATE_PROP_KEYS as readonly string[]).includes(key)) {
      templateProps[key] = value;
      hasTemplates = true;
    } else {
      resolvableProps[key] = value;
    }
  }
  return hasTemplates
    ? { templateProps, resolvableProps }
    : { templateProps: {}, resolvableProps: props };
}

function mergeTemplateProps(
  resolved: Record<string, any>,
  templateProps: Record<string, any>,
): Record<string, any> {
  return Object.keys(templateProps).length
    ? { ...resolved, ...templateProps }
    : resolved;
}

export function useComponentBindings({
  component,
}: {
  component: Component;
}): ComponentBindings {
  const ctx = useComponentContext();

  const { stateManager, pageId } = ctx;

  // Единый экземпляр CommandExecutor для этого компонента
  const executor = useCommandExecutor({
    triggerComponentId: component.id || "",
  });

  // Создаём Linkage instance
  const linkage = useMemo(() => {
    if (!stateManager || !pageId) return null;
    return new Linkage(stateManager, pageId);
  }, [stateManager, pageId]);

  // Шаблонные поддеревья props (customColumns) выносим из резолва уровня
  // компонента — их биндинги живут на уровне строки таблицы (см.
  // splitTemplateProps выше).
  const { templateProps, resolvableProps } = useMemo(
    () => splitTemplateProps(component.props),
    [component.props],
  );

  // Собираем все binding-строки из props и config-level visible
  const allBindings = useMemo(() => {
    const bindings: (string | undefined)[] = [];

    const collectBindings = (obj: any) => {
      if (typeof obj === "string") {
        bindings.push(obj);
      } else if (Array.isArray(obj)) {
        obj.forEach(collectBindings);
      } else if (obj && typeof obj === "object") {
        for (const val of Object.values(obj)) {
          collectBindings(val);
        }
      }
    };

    // visible: строка-биндинг ИЛИ calc-объект (биндинги внутри params)
    if (typeof component.visible === "string") {
      bindings.push(component.visible);
    } else if (component.visible && typeof component.visible === "object") {
      collectBindings(component.visible);
    }

    if (component.props) {
      collectBindings(resolvableProps);
    }

    return bindings;
  }, [component.visible, resolvableProps]);

  // Синхронно разрешаем все линковки на этапе рендера (без useEffect)
  const initiallyResolved = useMemo(() => {
    if (!linkage) return component.props || {};
    return mergeTemplateProps(linkage.resolveDeep(resolvableProps) || {}, templateProps);
  }, [linkage, resolvableProps, templateProps, component.props]);

  // Инициализируем состояние сразу разрешёнными пропсами
  const [resolvedProps, setResolvedProps] =
    useState<Record<string, any>>(initiallyResolved);

  // Синхронизация состояния, если initiallyResolved изменился после первоначальной инициализации
  useEffect(() => {
    setResolvedProps(initiallyResolved);
  }, [initiallyResolved]);

  // Реактивная видимость компонента: boolean — как есть, строка — binding через
  // Linkage, объект — calc-выражение (resolveDeep выполняет операцию реактивно).
  // falsy-результат (undefined/null/""/false) → компонент не рендерится.
  const computeVisible = useCallback((): boolean => {
    if (component.visible === undefined) return true;
    if (typeof component.visible === "boolean") return component.visible;
    if (!linkage) return true;
    if (typeof component.visible === "string") {
      return Boolean(linkage.resolve(component.visible));
    }
    return Boolean(linkage.resolveDeep(component.visible));
  }, [component.visible, linkage]);

  const [isVisible, setIsVisible] = useState<boolean>(computeVisible);

  // Пересчёт при смене конфига visible или контекста линковки
  useEffect(() => {
    setIsVisible(computeVisible());
  }, [computeVisible]);

  // Подписка на изменения bindings через Linkage
  useEffect(() => {
    if (!linkage) return;

    const unsubscribe = linkage.subscribe(allBindings, () => {
      const propsWithValues = mergeTemplateProps(linkage.resolveDeep(resolvableProps) || {}, templateProps);
      setResolvedProps(propsWithValues);

      setIsVisible(computeVisible());
    });

    return unsubscribe;
  }, [linkage, allBindings, resolvableProps, templateProps, component.visible, computeVisible]);

  // /**
  //  * Выполнить команды из component.events по типу события
  //  */
  const handleEvent = useCallback(
    async (eventType: string, eventValue: any) => {
      if (!component.events || !executor) return;

      const eventHandlers = component.events.filter(
        (e) => e.type === eventType,
      );

      for (const handler of eventHandlers) {
        // Если в значении события есть тип и он равен типу обработчика, объединить команды
        let commands =
          eventValue?.type === handler.type
            ? [...handler.commands, ...eventValue?.commands]
            : handler.commands;

        // Рекурсивно резолвим все shortcut строки перед выполнением
        const shortcutsMap = ctx.shortcuts ?? {};
        const fullyResolved = resolveShortcutCommands(
          commands,
          shortcutsMap,
        ).filter(Boolean) as Command[];

        for (const resolvedCmd of fullyResolved) {
          await executor.executeCommand(
            resolvedCmd.type,
            resolvedCmd.params,
            eventValue,
          );
        }
      }
    },
    [component.events, executor, ctx.shortcuts],
  );

  // /**
  //  * Выполнить произвольный массив команд
  //  */
  const executeCommands = useCallback(
    async (commands: (string | Command)[], eventValue?: any) => {
      if (!executor) return;

      // Рекурсивно резолвим все shortcut строки перед выполнением
      const shortcutsMap = ctx.shortcuts ?? {};
      const fullyResolved = resolveShortcutCommands(
        commands,
        shortcutsMap,
      ).filter(Boolean) as Command[];

      for (const resolvedCmd of fullyResolved) {
        await executor.executeCommand(
          resolvedCmd.type,
          resolvedCmd.params,
          eventValue,
        );
      }
    },
    [executor, ctx.shortcuts],
  );

  return {
    resolvedProps,
    handleEvent,
    isVisible,
    executeCommands,
  };
}

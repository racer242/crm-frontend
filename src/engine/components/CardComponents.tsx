"use client";

import React from "react";
import { Card } from "primereact/card";
import { ComponentRendererProps } from "./types";

export function renderCard({
  component,
  props: { components, ...restProps },
  className,
  style,
}: ComponentRendererProps) {
  return <Card {...restProps} className={className || ""} style={style}></Card>;
}

export function renderStatCard({
  component,
  props: {
    title,
    subTitle,
    value,
    icon,
    iconColor,
    actionIcon,
    actionIconColor,
    titleClassName = "text-xl font-semibold line-height-1",
    subTitleClassName = "text-xs line-height-1",
    valueClassName = "text-4xl font-bold mt-4 line-height-1",
    iconClassName = "text-3xl",
    ...rest
  },
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  // Карточка с собственным фоном из конфигурации (например «Баллы»/«Призы»
  // на брендовом фоне): значение и иконка наследуют цвет карточки
  // (инверсия), иначе .crm-kpi-value красит значение в бренд —
  // на брендовом фоне оно сливается с фоном.
  const hasCustomBackground = !!(
    style &&
    typeof style === "object" &&
    (style as React.CSSProperties).backgroundColor
  );
  return (
    <Card
      className={(className || "") + " flex" + (actionIcon ? " relative" : "")}
      style={style}
      pt={{
        content: { className: "p-0 flex w-full" },
        body: { className: "flex w-full" },
      }}
      {...rest}
    >
      <div className="w-full flex align-items-stretch justify-content-between">
        <div className="h-full flex flex-column justify-content-between">
          <div className="flex flex-column gap-1">
            <div className={titleClassName}>{title}</div>
            {subTitle && <div className={subTitleClassName}>{subTitle}</div>}
          </div>
          <span
            className={`${valueClassName} crm-kpi-value`}
            style={hasCustomBackground ? { color: "inherit" } : undefined}
          >
            {value}
          </span>
        </div>
        {icon && (
          <i
            className={`${icon} ${iconClassName} ml-3${
              hasCustomBackground ? " crm-stat-icon-inherit" : ""
            }`}
            style={{
              color:
                iconColor ||
                (hasCustomBackground
                  ? "currentColor"
                  : "var(--primary-color)"),
            }}
          />
        )}
      </div>
      {/*
        Кнопка-переход в правом верхнем углу (actionIcon):
        кликабельна только она — сама карточка остаётся статичной.
        Команды берутся из component.events по onClick (handleEvent движка).
      */}
      {actionIcon && (
        <button
          type="button"
          className="stat-card-action"
          aria-label={`Перейти: ${title ?? ""}`}
          onClick={(e) => {
            e.stopPropagation();
            handleEvent("onClick", e);
          }}
        >
          <i
            className={actionIcon}
            style={{ color: actionIconColor || "var(--surface-400)" }}
          />
        </button>
      )}
    </Card>
  );
}

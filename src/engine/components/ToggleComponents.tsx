"use client";

import React from "react";
import { Checkbox } from "primereact/checkbox";
import { RadioButton } from "primereact/radiobutton";
import { InputSwitch } from "primereact/inputswitch";
import { Slider } from "primereact/slider";
import { Rating } from "primereact/rating";
import { ComponentRendererProps } from "./types";

export function renderCheckbox({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  // inline — движковый флаг компоновки обёртки, компоненту не принадлежит:
  // со спредом утекает в DOM (подробнее — комментарий в renderInputSwitch)
  const { inline, ...restProps } = props;
  const checkboxProps = {
    ...restProps,
    checked: props.value ?? props.checked ?? false,
  };

  return (
    <div
      className={`${inline ? "" : "field"} flex align-items-center ${className || ""}`}
    >
      <Checkbox
        {...checkboxProps}
        style={style}
        onChange={(e) => handleEvent("onChange", { value: e.checked })}
      />
      {props.label && <label className="ml-2">{props.label as string}</label>}
    </div>
  );
}

export function renderRadioButton({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  // inline — движковый флаг компоновки обёртки, компоненту не принадлежит:
  // со спредом утекает в DOM (подробнее — комментарий в renderInputSwitch)
  const { inline, ...restProps } = props;
  const radioButtonProps = {
    ...restProps,
    value: props.value,
  };
  const inputId = props.inputId;

  return (
    <div
      className={`${inline ? "" : "field"} flex align-items-center ${className || ""}`}
    >
      <RadioButton
        {...radioButtonProps}
        style={style}
        onChange={(e) => handleEvent("onChange", { value: e.value })}
      />
      {props.label && (
        <label htmlFor={inputId} className="ml-2 text-200">
          {props.label as string}
        </label>
      )}
    </div>
  );
}

export function renderInputSwitch({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  // inline — движковый флаг компоновки (снимает класс field у обёртки),
  // самому компоненту он не принадлежит: со спредом он утекает в DOM
  // (PrimeReact прокидывает неизвестные пропсы на корневой элемент), и
  // React в dev роняет гидратацию ошибкой
  // «Received true for a non-boolean attribute inline».
  const { inline, ...restProps } = props;
  const inputSwitchProps = {
    ...restProps,
    checked: props.value ?? props.checked ?? false,
  };

  return (
    <div
      className={`${inline ? "" : "field"} flex align-items-center ${className || ""}`}
    >
      <InputSwitch
        {...inputSwitchProps}
        className="flex-grow-0 min-w-max"
        style={style}
        onChange={(e) => handleEvent("onChange", { value: e.value })}
      />
      {props.label && (
        <label className="ml-2 mb-0 text-200">{props.label as string}</label>
      )}
    </div>
  );
}

export function renderSlider({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  // inline — движковый флаг компоновки обёртки, компоненту не принадлежит:
  // со спредом утекает в DOM (подробнее — комментарий в renderInputSwitch)
  const { inline, ...restProps } = props;
  const sliderProps = {
    ...restProps,
    value: props.value,
  };

  return (
    <Slider
      {...sliderProps}
      className={`${inline ? "" : "field"} w-full ${className || ""}`}
      style={style}
      onChange={(e) => handleEvent("onChange", { value: e.value })}
    />
  );
}

export function renderRating({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  return (
    <Rating
      {...props}
      className={className}
      style={style}
      onChange={(e) => handleEvent("onChange", { value: e.value })}
    />
  );
}

interface RadioOption {
  label: string;
  value: any;
  id?: string;
}

export function renderRadioButtonGroup({
  props,
  className,
  style,
  handleEvent,
}: ComponentRendererProps) {
  const {
    options,
    value,
    name,
    orientation = "vertical",
    ...restProps
  } = props;
  const groupOptions: RadioOption[] = options || [];
  const layoutClass =
    orientation === "horizontal"
      ? "flex flex-row gap-3"
      : "flex flex-column gap-3";

  return (
    <div className={`${layoutClass} ${className || ""}`} style={style}>
      {groupOptions.map((option, index) => {
        const inputId = `radio-${name}-${index}`;
        return (
          <div key={option.id || index} className="flex align-items-center">
            <RadioButton
              {...restProps}
              inputId={inputId}
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={(e) => handleEvent("onChange", { value: e.value })}
            />
            <label htmlFor={inputId} className="ml-2 text-200">
              {option.label}
            </label>
          </div>
        );
      })}
    </div>
  );
}

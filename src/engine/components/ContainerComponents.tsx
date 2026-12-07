"use client";

import React from "react";
import { TabView, TabPanel } from "primereact/tabview";
import { Accordion, AccordionTab } from "primereact/accordion";
import { Carousel } from "primereact/carousel";
import { Panel } from "primereact/panel";
import { Dialog } from "primereact/dialog";
import { Galleria } from "primereact/galleria";
import { Image } from "primereact/image";
import { ComponentRendererProps } from "./types";
import { ComponentRenderer } from "../ComponentRenderer";
import { Component } from "@/types";

export function renderTabView(
  renderProps: ComponentRendererProps & Record<string, any>,
) {
  const { props, className, style } = renderProps;
  const { tabs, ...restProps } = props;
  const tabList = tabs || [];

  const renderComponents = (components: Component[]) => (
    <div className="flex flex-column gap-3">
      {components
        .filter((c) => c !== null && c !== undefined)
        .map((comp) => (
          <ComponentRenderer key={comp.id} component={comp} />
        ))}
    </div>
  );

  return (
    <TabView className={`mb-4 ${className || ""}`} style={style} {...restProps}>
      {tabList.map((tab: any, index: number) => (
        <TabPanel key={tab.id || index} {...(tab.props || {})}>
          {tab.components ? renderComponents(tab.components) : null}
        </TabPanel>
      ))}
    </TabView>
  );
}

export function renderAccordion(
  renderProps: ComponentRendererProps & Record<string, any>,
) {
  const { props, className, style } = renderProps;
  const { tabs, activeIndex, ...restProps } = props;
  const tabList = tabs || [];

  const renderComponents = (components: Component[]) => (
    <div className="flex flex-column gap-3">
      {components
        .filter((c) => c !== null && c !== undefined)
        .map((comp) => (
          <ComponentRenderer key={comp.id} component={comp} />
        ))}
    </div>
  );

  return (
    <Accordion
      key={activeIndex}
      className={className || ""}
      style={style}
      activeIndex={activeIndex}
      {...restProps}
    >
      {tabList.map((tab: any, index: number) => (
        <AccordionTab key={tab.id || index} {...(tab.props || {})}>
          {tab.components ? renderComponents(tab.components) : null}
        </AccordionTab>
      ))}
    </Accordion>
  );
}

export function renderCarousel({
  props,
  className,
  style,
}: ComponentRendererProps) {
  const { components, value, ...restProps } = props;
  const carouselValue = value || [];

  return (
    <Carousel
      {...restProps}
      value={carouselValue}
      className={`mb-4 ${className || ""}`}
      style={style}
      itemTemplate={(item: any) => (
        <div className="p-4 text-center surface-800 border-round-md mx-2">
          <p className="font-bold text-100 mb-1">{item.name}</p>
          <p className="text-400 text-sm">Sales: {item.sales}</p>
        </div>
      )}
    />
  );
}

export function renderPanel(
  renderProps: ComponentRendererProps & Record<string, any>,
) {
  const { component, props, className, style } = renderProps;
  const {
    components,
    grid,
    containerClassName,
    headerComponents,
    ...restProps
  } = props;
  const componentList: Component[] = components || [];
  const gridConfig = grid;
  const containerClassNameValue: string =
    containerClassName || "flex flex-column gap-2";

  // headerComponents — JSON-компоненты в правой части хедера панели
  // (слот icons PrimeReact Panel): рендерятся тем же ComponentRenderer,
  // поэтому биндинги и события кнопок работают как в теле панели.
  const headerIconsNode =
    headerComponents && headerComponents.length > 0 ? (
      <div className="flex gap-2 align-items-center">
        {headerComponents
          .filter((c: any) => c !== null && c !== undefined)
          .map((c: any) => (
            <ComponentRenderer key={c.id} component={c} />
          ))}
      </div>
    ) : undefined;

  const renderComponents = () => {
    if (!componentList || componentList.length === 0) {
      return null;
    }

    if (gridConfig) {
      const gridContainerClass = [containerClassNameValue, "grid"]
        .filter(Boolean)
        .join(" ");
      return (
        <div className={gridContainerClass}>
          {componentList
            .filter((c) => c !== null && c !== undefined)
            .map((component) => {
              const index = componentList.indexOf(component);
              const colClass =
                (gridConfig.cols && gridConfig.cols[index]) || "";
              const wrapperClasses = [colClass, gridConfig.padding]
                .filter(Boolean)
                .join(" ");
              return (
                <div key={component.id} className={wrapperClasses}>
                  <ComponentRenderer component={component} />
                </div>
              );
            })}
        </div>
      );
    }

    return (
      <div className={containerClassNameValue}>
        {componentList
          .filter((c) => c !== null && c !== undefined)
          .map((component) => (
            <ComponentRenderer key={component.id} component={component} />
          ))}
      </div>
    );
  };

  // Если header не задан, добавляем класс к .p-panel-content через pt
  const panelProps = !restProps.header
    ? {
        ...restProps,
        pt: {
          ...restProps.pt,
          content: {
            className:
              `no-header-panel-content ${restProps.pt?.content?.className || ""}`.trim(),
          },
        },
      }
    : restProps;

  return (
    <Panel
      {...panelProps}
      // Стабильный id из конфига: PrimeReact строит contentId = id + "_content"
      // и aria-controls кнопки сворачивания; без id все панели страницы
      // получают одинаковый "null_content".
      id={restProps.id || component.id || undefined}
      icons={headerIconsNode}
      className={className}
      style={style}
    >
      {renderComponents()}
    </Panel>
  );
}

export function renderDialog(
  renderProps: ComponentRendererProps & Record<string, any>,
) {
  const { props, className, style, handleEvent } = renderProps;
  const { components, containerClassName, ...restProps } = props;
  const componentList: Component[] = components || [];
  const containerClassNameValue: string =
    containerClassName || "flex flex-column gap-3";

  const renderComponents = () => (
    <div className={containerClassNameValue}>
      {componentList
        .filter((c) => c !== null && c !== undefined)
        .map((component) => (
          <ComponentRenderer key={component.id} component={component} />
        ))}
    </div>
  );

  return (
    <Dialog
      className={className}
      style={style}
      {...restProps}
      onHide={() => handleEvent("onHide", {})}
    >
      {renderComponents()}
    </Dialog>
  );
}

// Конфиг-галерея изображений (PrimeReact Galleria). item/thumbnail-шаблоны
// Galleria — функции, в JSON-конфиге их не записать: renderGalleria строит
// их из srcField/altField/itemStyle/thumbStyle. Высота большого фото
// фиксируется itemStyle.height, ширина подстраивается пропорционально
// (width: auto) — наоборот по отношению к imageStyle width:100%. Клик по
// большому фото открывает полноэкранный preview (PrimeReact Image preview
// внутри item-шаблона). Пустой value → emptyMessage.
export function renderGalleria(
  renderProps: ComponentRendererProps & Record<string, any>,
) {
  const { props, className, style } = renderProps;
  const {
    value,
    srcField = "url",
    altField = "label",
    emptyMessage,
    itemStyle,
    thumbStyle,
    ...restProps
  } = props;
  const items: any[] = Array.isArray(value) ? value : [];

  if (items.length === 0) {
    return (
      <div className={className} style={style}>
        {emptyMessage ? (
          <span className="text-color-secondary text-sm">{emptyMessage}</span>
        ) : null}
      </div>
    );
  }

  const itemTemplate = (item: any) => (
    <div
      className="w-full flex justify-content-center align-items-center"
      style={{ height: itemStyle?.height }}
    >
      <Image
        src={String(item?.[srcField] ?? "")}
        alt={String(item?.[altField] ?? "")}
        preview
        imageStyle={itemStyle}
      />
    </div>
  );

  const thumbnailTemplate = (item: any) => (
    <img
      src={String(item?.[srcField] ?? "")}
      alt={String(item?.[altField] ?? "")}
      style={thumbStyle}
    />
  );

  return (
    <Galleria
      value={items}
      item={itemTemplate}
      thumbnail={thumbnailTemplate}
      className={className}
      style={style}
      {...restProps}
    />
  );
}

"use client";

import React from "react";
import { Skeleton } from "primereact/skeleton";
import { Chip } from "primereact/chip";
import { Avatar } from "primereact/avatar";
import { Badge } from "primereact/badge";
import { Tag } from "primereact/tag";
import { Image } from "primereact/image";
import { QRCodeSVG } from "qrcode.react";
import { ComponentRendererProps } from "./types";

export function renderSkeleton({
  props,
  className,
  style,
}: ComponentRendererProps) {
  return (
    <Skeleton {...props} className={`${className || ""} mb-2`} style={style} />
  );
}

export function renderChip({
  props,
  className,
  style,
}: ComponentRendererProps) {
  return (
    <Chip {...props} className={`${className || ""} mr-2 mb-2`} style={style} />
  );
}

export function renderAvatar({
  props,
  className,
  style,
}: ComponentRendererProps) {
  const { initials, ...restProps } = props;

  // Если задано initials, преобразуем в инициалы заглавными буквами
  let label = restProps.label;
  if (initials && typeof initials === "string") {
    label = initials
      .split(" ")
      .filter(Boolean)
      .map((word) => word[0].toUpperCase())
      .join("");
  }

  return (
    <Avatar
      {...restProps}
      label={label}
      className={className || ""}
      style={style}
    />
  );
}

export function renderBadge({
  props,
  className,
  style,
}: ComponentRendererProps) {
  return <Badge {...props} className={className || ""} style={style} />;
}

export function renderTag({ props, className, style }: ComponentRendererProps) {
  return <Tag {...props} className={className || ""} style={style} />;
}

export function renderImage({
  props,
  className,
  style,
}: ComponentRendererProps) {
  return (
    <Image
      {...props}
      className={className || ""}
      style={style}
      alt={props.alt || ""}
    />
  );
}

/**
 * QR-код (qrcode.react, SVG). Рендерится только при непустом value —
 * пустая/неполная строка QR-данных скрывает компонент вместе с visible.
 * Props: value (строка QR-данных), size (px, по умолчанию 128),
 * level ("L"|"M"|"Q"|"H", по умолчанию "M").
 */
export function renderQrCode({
  props,
  className,
  style,
}: ComponentRendererProps) {
  const { value, size = 128, level = "M", ...restProps } = props;
  const qrValue = typeof value === "string" ? value : String(value ?? "");
  if (!qrValue.trim()) return null;
  return (
    <QRCodeSVG
      {...restProps}
      value={qrValue}
      size={Number(size) || 128}
      level={level}
      className={className || ""}
      style={style}
    />
  );
}

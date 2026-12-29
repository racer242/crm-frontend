"use client";

import React, { useCallback, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { NavItem } from "@/types";
import { Menu } from "primereact/menu";
import { Divider } from "primereact/divider";
import { Sidebar } from "primereact/sidebar";
import { Button } from "primereact/button";
import { Image } from "primereact/image";

function buildMenuItems(
  items: NavItem[],
  pathname: string,
  onNavigate: (route: string) => void,
  collapsed: boolean,
) {
  return items.map((item) => {
    // Подзаголовок раздела: нет command — переход не выполняется.
    // Визуально выделен компонентом PrimeReact Divider, текст приглушён.
    // В свёрнутой панели вместо текста — первая буква.
    if (item.header) {
      return {
        template: collapsed ? (
          <Divider className="text-400">
            {item.header.trim().charAt(0).toUpperCase()}
          </Divider>
        ) : (
          <Divider align="left" className="text-400">
            {item.header}
          </Divider>
        ),
      };
    }
    if ((item as any).separator) {
      return { separator: true };
    }
    const active =
      item.route === "/"
        ? pathname === "/"
        : pathname === item.route || pathname.startsWith(item.route + "/");
    return {
      label: collapsed ? "" : item.label,
      icon: item.icon,
      command: () => onNavigate(item.route || "/"),
      // Активный пункт: брендовая плашка на тёмном рейле, инвертированный
      // текст/иконка (цвета — в .crm-sidebar-dark, crm-prototype.css).
      className: active ? "crm-nav-active" : undefined,
      style: active
        ? {
            background: "var(--primary-color)",
            color: "var(--primary-color-text)",
          }
        : undefined,
    };
  });
}

interface DashboardSidebarProps {
  items: NavItem[];
  title: string;
  mobileOpen: boolean;
  collapsed: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onCollapseChange: () => void;
}

/**
 * Главное меню — тёмный рейл прототипа (nav.crm-sidebar: фон #0E0E1A,
 * логотип вместо надписи, инвертированные цвета текстов).
 * Выбор кампании и юзер-меню перенесены в топ-панель (DashboardHeader).
 */
export const DashboardSidebar = React.memo(function DashboardSidebar({
  items,
  title,
  mobileOpen,
  collapsed,
  onMobileOpenChange,
  onCollapseChange,
}: DashboardSidebarProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";

  const handleNav = useCallback(
    (route: string) => {
      onMobileOpenChange(false);
      router.push(route);
    },
    [router, onMobileOpenChange],
  );

  const mobileItems = useMemo(
    () => buildMenuItems(items, pathname, handleNav, false),
    [items, pathname, handleNav],
  );
  const desktopItems = useMemo(
    () => buildMenuItems(items, pathname, handleNav, collapsed),
    [items, pathname, handleNav, collapsed],
  );

  return (
    <>
      {/* Мобильная шторка — та же тёмная тема, что и рейл */}
      <Sidebar
        visible={mobileOpen}
        onHide={() => onMobileOpenChange(false)}
        position="left"
        className="w-16rem crm-sidebar-dark"
        blockScroll
      >
        <div className="flex flex-column h-full">
          <div className="flex justify-content-center py-4 flex-shrink-0">
            <Image src="/favicon.png" alt={title} width="48" height="48" />
          </div>
          <Menu
            model={mobileItems}
            className="border-none w-full flex-shrink-0"
          />
        </div>
      </Sidebar>

      {/* Десктопный рейл */}
      <aside
        className={`crm-sidebar-dark hidden md:flex flex-column h-screen sticky top-0 z-4 transition-all transition-duration-300 ${
          collapsed ? "w-4rem" : "w-16rem"
        }`}
      >
        {/* Логотип вместо надписи (прототип: плитка 48×48, r14) */}
        <div className="flex align-items-center justify-content-center h-4rem flex-shrink-0">
          <Image src="/favicon.png" alt={title} width="48" height="48" />
        </div>

        <div className={`flex-shrink-0 p-1`}>
          <Menu model={desktopItems} className="border-none w-full" />
        </div>
        <div className="flex-1"></div>

        {/* Свернуть/развернуть рейл */}
        <div className="flex p-2">
          <Button
            icon={
              collapsed ? "pi pi-angle-double-right" : "pi pi-angle-double-left"
            }
            text
            onClick={onCollapseChange}
            aria-label="Collapse"
          />
        </div>
      </aside>
    </>
  );
});

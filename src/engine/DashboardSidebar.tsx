"use client";

import React, { useCallback, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { NavItem } from "@/types";
import { Menu } from "primereact/menu";
import { Divider } from "primereact/divider";
import { Sidebar } from "primereact/sidebar";

// Знак логотипа прототипа (компонент _G в main.js: svg 28×27,
// viewBox "0 0 23.84 23.35"); на тёмном рейле путь заливается белым
// (в прототипе — css .crm-sidebar-logo svg path { fill: white }).
const LOGO_PATH =
  "M10.7305 0.229489C11.4956 -0.0764389 12.3492 -0.0765538 13.1143 0.229489L20.3848 3.13769C22.4738 3.97332 23.8438 5.99707 23.8438 8.24707V15.1025C23.8438 17.3525 22.4738 19.3763 20.3848 20.2119L13.1143 23.1201C12.3491 23.4262 11.4956 23.426 10.7305 23.1201L3.45898 20.2119C1.36991 19.3763 0 17.3525 0 15.1025V8.24707C0 5.99707 1.36991 3.97332 3.45898 3.13769L10.7305 0.229489ZM7.79492 6.86035C7.16181 6.86035 6.64844 7.37372 6.64844 8.00683V15.7002C6.64865 16.0798 6.95634 16.3875 7.33594 16.3877H8.78711C9.16682 16.3877 9.47439 16.0799 9.47461 15.7002V11.915C9.93177 12.4444 10.4013 12.9573 10.8613 13.46C11.0385 13.6535 11.2145 13.8452 11.3877 14.0361C11.5156 14.1772 11.6963 14.2588 11.8867 14.2617C12.0771 14.2645 12.2605 14.1888 12.3926 14.0518C13.0634 13.3548 13.7258 12.6293 14.3652 11.8867V15.6963C14.3652 16.0761 14.673 16.3846 15.0527 16.3848H16.5068C16.8867 16.3848 17.1953 16.0762 17.1953 15.6963V8.00683C17.1953 7.37381 16.6818 6.8605 16.0488 6.86035H15.3564C15.0421 6.86046 14.7418 6.98971 14.5254 7.21777L11.9199 9.96289L9.31836 7.21777C9.10189 6.98941 8.80099 6.86035 8.48633 6.86035H7.79492Z";

/**
 * Логотип рейла по прототипу: блок 48×36 (a.crm-sidebar-logo с css-правилом
 * height:36px), внутри svg 28×27 с белой заливкой; отступ сверху 14px,
 * снизу 28px (margin-bottom 28 из css прототипа). В узком рейле 80px
 * блок центрируется.
 */
function RailLogo({
  title,
  onHome,
}: {
  title: string;
  onHome: () => void;
}) {
  return (
    <div
      className="flex align-items-center justify-content-center flex-shrink-0"
      style={{ paddingTop: 14, marginBottom: 28 }}
    >
      <button
        type="button"
        aria-label={title}
        onClick={onHome}
        style={{
          width: 48,
          height: 36,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          textDecoration: "none",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
        }}
      >
        <svg
          width="28"
          height="27"
          viewBox="0 0 23.84 23.35"
          aria-hidden="true"
        >
          <path d={LOGO_PATH} fill="#FFFFFF" />
        </svg>
      </button>
    </div>
  );
}

function buildMenuItems(
  items: NavItem[],
  pathname: string,
  onNavigate: (route: string) => void,
) {
  return items.map((item) => {
    // Подзаголовок раздела: нет command — переход не выполняется.
    // Визуально выделен компонентом PrimeReact Divider, текст приглушён.
    if (item.header) {
      return {
        template: (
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
      label: item.label,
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
  onMobileOpenChange: (open: boolean) => void;
}

/**
 * Главное меню по принципу прототипа (nav.crm-sidebar):
 * десктоп — узкий тёмный рейл 80px с плитками «иконка сверху, подпись
 * под ней» (наведение — подсветка, активный раздел — белые иконка и
 * подпись на брендовой плашке), без складывания; мобильная шторка —
 * горизонтальные пункты, как раньше.
 * Выбор кампании и юзер-меню — в топ-панели (DashboardHeader).
 */
export const DashboardSidebar = React.memo(function DashboardSidebar({
  items,
  title,
  mobileOpen,
  onMobileOpenChange,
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

  const menuItems = useMemo(
    () => buildMenuItems(items, pathname, handleNav),
    [items, pathname, handleNav],
  );

  return (
    <>
      {/* Мобильная шторка — та же тёмная тема, пункты в строку;
          ширина +10% к базовым 14.3rem */}
      <Sidebar
        visible={mobileOpen}
        onHide={() => onMobileOpenChange(false)}
        position="left"
        className="crm-sidebar-dark"
        style={{ width: "15.73rem" }}
        blockScroll
      >
        <div className="flex flex-column h-full">
          <RailLogo title={title} onHome={() => handleNav("/")} />
          <Menu
            model={menuItems}
            className="border-none w-full flex-shrink-0"
          />
        </div>
      </Sidebar>

      {/* Десктопный рейл-плитки 80px (прототип: nav.crm-sidebar 80px) */}
      <aside
        className="crm-sidebar-dark crm-sidebar-rail hidden md:flex flex-column h-screen sticky top-0 z-4 flex-shrink-0"
        style={{ width: "80px" }}
      >
        <RailLogo title={title} onHome={() => handleNav("/")} />

        <div className="flex-shrink-0 p-1">
          <Menu model={menuItems} className="border-none w-full" />
        </div>
      </aside>
    </>
  );
});

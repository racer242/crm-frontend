"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { UserMenuConfig } from "@/types";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "primereact/button";
import { Avatar } from "primereact/avatar";
import { Menu } from "primereact/menu";
import { DomHandler } from "primereact/utils";

interface TopbarCamp {
  id: number;
  name: string;
  current: boolean;
}

interface DashboardHeaderProps {
  title: string;
  userMenu?: UserMenuConfig;
  onMenuClick: () => void;
  camps?: TopbarCamp[];
  currentCampName?: string;
}

function initialsOf(name?: string): string {
  return (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

/**
 * Топ-панель прототипа (header.crm-topbar: белая, borderBottom #D3E7F3).
 * Слева — выбор кампании (выпадающий вниз список), справа — юзер-меню:
 * выпадает вниз, вверху крупный аватар со сводкой по пользователю,
 * ниже — пункты меню из конфигурации (userMenu.items).
 */
export function DashboardHeader({
  title,
  userMenu,
  onMenuClick,
  camps,
  currentCampName,
}: DashboardHeaderProps) {
  const { isAuthenticated, user, logout } = useAuth();
  const router = useRouter();
  const t = useTranslations("app");
  const campMenuRef = useRef<Menu>(null);
  const userMenuRef = useRef<Menu>(null);
  // Триггеры попапов в двух состояниях лэйаута (десктоп/мобильный):
  // при смене брейкпоинта CSS прячет одну кнопку и показывает другую
  const campDesktopRef = useRef<HTMLButtonElement>(null);
  const campMobileRef = useRef<HTMLButtonElement>(null);
  const userDesktopRef = useRef<HTMLButtonElement>(null);
  const userMobileRef = useRef<HTMLButtonElement>(null);
  // Открытое состояние триггера кампании: бордер + кольцо как у поля ввода
  const [campOpen, setCampOpen] = React.useState(false);
  const [userOpen, setUserOpen] = React.useState(false);

  const handleCampChange = useCallback((campId: number) => {
    // Cookie и переход на корень: URL прошлой кампании (карточки с id,
    // query-параметры, фича-гейты) невалидны для новой кампании.
    // replace() заменяет запись истории — Back не вернёт к чужой кампании.
    document.cookie = `camp_id=${campId}; path=/; max-age=31536000; SameSite=Lax`;
    window.location.replace("/");
  }, []);

  const campModel = useMemo(
    () =>
      (camps ?? [])
        .filter((c) => !c.current)
        .map((c) => ({
          label: c.name,
          command: () => handleCampChange(c.id),
        })),
    [camps, handleCampChange],
  );

  // Смена брейкпоинта переключает триггер попапа между десктопной и
  // мобильной кнопками (обе смонтированы, CSS прячет одну из них) —
  // панель теряет якорь и улетает в угол экрана. Перепривязываем её
  // к видимой кнопке.
  useEffect(() => {
    const reanchor = (
      menu: { current: Menu | null },
      desktop: { current: HTMLButtonElement | null },
      mobile: { current: HTMLButtonElement | null },
    ) => {
      const el = menu.current?.getElement();
      if (!el) return;
      const target = [desktop.current, mobile.current].find(
        (b) => b && b.offsetParent !== null,
      );
      if (!target) return;
      // show() перевязывает внутренний targetRef меню — re-anchoring
      // при скролле дальше остаётся на видимой кнопке
      menu.current?.show({
        currentTarget: target,
      } as unknown as React.SyntheticEvent);
      DomHandler.absolutePosition(el, target);
    };
    const onResize = () => {
      if (campOpen) reanchor(campMenuRef, campDesktopRef, campMobileRef);
      if (userOpen) reanchor(userMenuRef, userDesktopRef, userMobileRef);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [campOpen, userOpen]);

  const userDisplayName = user?.name ?? userMenu?.userName;
  const initials = initialsOf(userDisplayName);

  const userModel = useMemo(() => {
    if (!userMenu || !isAuthenticated) return [];
    const items = userMenu.items
      .filter((item) => !(item as { separator?: boolean }).separator)
      .map((item) => ({
        label: item.label,
        icon: item.icon,
        command: () => {
          if ((item as { action?: string }).action === "logout") {
            logout();
          } else {
            router.push(item.route || "/");
          }
        },
      }));
    // Сводка по пользователю + пункты меню
    return [
      {
        template: (
          <div className="flex gap-3 align-items-center p-2">
            <Avatar
              label={initials || "?"}
              shape="circle"
              className="crm-usermenu-avatar"
            />
            <div className="flex flex-column align-items-start">
              <span className="font-semibold">{userDisplayName}</span>
              <span className="text-xs text-500">
                {user?.role ?? userMenu?.userRole}
              </span>
              {user?.email && (
                <span className="text-xs text-500">{user.email}</span>
              )}
            </div>
          </div>
        ),
      },
      { separator: true },
      ...items,
    ];
  }, [userMenu, isAuthenticated, user, logout, router, initials, userDisplayName]);

  const handleAuthClick = useCallback(() => {
    router.push(isAuthenticated ? "/profile" : "/login");
  }, [isAuthenticated, router]);

  const hasCamps = !!camps && camps.length > 0;

  return (
    <header className="crm-topbar sticky top-0 z-4 flex align-items-center flex-none">
      {/* Контент панели выровнен по контейнеру страницы (max-width 1360px),
          горизонтальные отступы — как у секции контента */}
      <div className="crm-container w-full mx-auto flex flex-wrap align-items-center gap-2 px-4 md:px-6 lg:px-8">
        {/* Гамбургер — только мобильные (рейл скрыт) */}
        <Button
          icon="pi pi-bars"
          text
          rounded
          severity="secondary"
          className="md:hidden flex-none"
          onClick={onMenuClick}
          aria-label={t("menu")}
        />

      {/* Выбор кампании — выпадающий вниз список */}
      {hasCamps && (
        <>
          <button
            type="button"
            ref={campDesktopRef}
            className={`crm-topbar-camp hidden md:inline-flex flex-none${
              campOpen ? " crm-topbar-camp-open" : ""
            }`}
            onClick={(e) => {
              campMenuRef.current?.toggle(e);
              setCampOpen(true);
            }}
            aria-label={t("campaign")}
            aria-expanded={campOpen}
            aria-haspopup="menu"
          >
            <i className="pi pi-flag" />
            <span className="white-space-nowrap overflow-hidden text-ellipsis">
              {currentCampName}
            </span>
            <i className="pi pi-angle-down text-500" />
          </button>
          <button
            type="button"
            ref={campMobileRef}
            className={`crm-topbar-camp crm-topbar-camp-icon md:hidden flex-none${
              campOpen ? " crm-topbar-camp-open" : ""
            }`}
            onClick={(e) => {
              campMenuRef.current?.toggle(e);
              setCampOpen(true);
            }}
            aria-label={t("campaign")}
            aria-expanded={campOpen}
            aria-haspopup="menu"
          >
            <i className="pi pi-flag" />
          </button>
          <Menu
            model={campModel}
            popup
            ref={campMenuRef}
            className="crm-usermenu-popup"
            onHide={() => setCampOpen(false)}
          />
        </>
      )}

      {/* Заголовок — только мобильные (в прототипе .crm-topbar-title скрыт) */}
      <span className="md:hidden font-semibold text-lg white-space-nowrap overflow-hidden text-ellipsis">
        {title}
      </span>

      <div className="flex-1" />

      {isAuthenticated ? (
        <>
          {/* Юзер-меню — выпадает вниз: аватар + сводка + пункты */}
          <button
            type="button"
            ref={userDesktopRef}
            className="crm-topbar-user hidden md:inline-flex flex-none"
            onClick={(e) => userMenuRef.current?.toggle(e)}
            aria-label={t("profileMenu")}
          >
            <Avatar
              label={initials || "?"}
              shape="circle"
              className="crm-topbar-user-avatar"
            />
            <span className="flex flex-column align-items-start">
              <span className="font-semibold white-space-nowrap">
                {userDisplayName}
              </span>
              <span className="text-xs text-500 white-space-nowrap">
                {user?.role ?? userMenu?.userRole}
              </span>
            </span>
            <i className="pi pi-angle-down text-500" />
          </button>
          <button
            type="button"
            ref={userMobileRef}
            className="crm-topbar-user crm-topbar-user-icon md:hidden flex-none"
            onClick={(e) => userMenuRef.current?.toggle(e)}
            aria-label={t("profileMenu")}
          >
            <Avatar
              label={initials || "?"}
              shape="circle"
              className="crm-topbar-user-avatar"
            />
          </button>
          <Menu
            model={userModel}
            popup
            ref={userMenuRef}
            className="crm-usermenu-popup"
            onShow={() => setUserOpen(true)}
            onHide={() => setUserOpen(false)}
          />
        </>
      ) : (
        <Button
          icon="pi pi-sign-in"
          label={userMenu?.loginLabel}
          text
          onClick={handleAuthClick}
          className="flex-none"
          aria-label={t("login")}
        />
      )}
      </div>
    </header>
  );
}

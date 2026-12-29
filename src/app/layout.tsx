import type { Metadata } from "next";
import "./globals.css";

import { NextIntlClientProvider } from "next-intl";
import { getMessages, getLocale } from "next-intl/server";
import { PrimeReactProvider } from "primereact/api";
import { GlobalPreloader } from "@/components/GlobalPreloader";
import { HistorySync } from "@/engine/HistorySync";
import { AuthProvider } from "@/auth/AuthContext";
import { getServerUser } from "@/auth/getServerUser";

const useSystemFonts = process.env.NEXT_PUBLIC_USE_SYSTEM_FONTS === "true";

const fontVariables = useSystemFonts ? "" : getGoogleFontVariables();

function getGoogleFontVariables(): string {
  // Google Fonts may not be reachable in all environments.
  // Set NEXT_PUBLIC_USE_SYSTEM_FONTS=true in .env to skip Google Fonts.
  // Lazy-require to defer the fetch until build time if fonts are available.
  try {
    const { Onest, JetBrains_Mono } =
      require("next/font/google") as typeof import("next/font/google");
    const onest = Onest({
      variable: "--font-onest",
      subsets: ["latin", "cyrillic"],
      display: "swap",
      preload: true,
    });
    const jetbrainsMono = JetBrains_Mono({
      variable: "--font-jetmono",
      subsets: ["latin", "cyrillic"],
      display: "swap",
      preload: true,
    });
    return `${onest.variable} ${jetbrainsMono.variable}`;
  } catch {
    console.warn("Google Fonts unavailable, falling back to system fonts.");
    return "";
  }
}

export const metadata: Metadata = {
  other: {
    // Preload PrimeReact CSS to prevent FOUC
    "link:rel": "preload",
    "link:as": "style",
  },
};

const primeReactConfig = {
  ripple: true,
  unstyled: false,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getServerUser();
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={fontVariables || undefined}
      data-scroll-behavior="smooth"
    >
      <body>
        {/* Отключает bfcache — при возврате назад страница перезагружается */}
        <div
          style={{ display: "none" }}
          dangerouslySetInnerHTML={{
            __html: `<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" onload="performance.getEntriesByType('navigation')[0]?.type=='back_forward'&&location.reload()">`,
          }}
        />

        <GlobalPreloader />
        {/* Back/Forward: пересборка SSR-данных под URL записи истории */}
        <HistorySync />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <PrimeReactProvider value={primeReactConfig}>
            <AuthProvider initialUser={user}>{children}</AuthProvider>
          </PrimeReactProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

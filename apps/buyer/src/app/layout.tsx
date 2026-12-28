import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Khmer } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import { AppGate } from "@/components/AppGate";
import { t } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const khmer = Noto_Sans_Khmer({ subsets: ["khmer"], variable: "--font-khmer" });

// Only the ៛ sign, from Noto Sans Khmer (SIL Open Font License). It is drawn very small
// next to Latin digits, so it is enlarged here to be clear at body size.
const riel = localFont({
  src: "./fonts/riel.woff2",
  variable: "--font-riel",
  weight: "100 900",
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+17DB" },
    { prop: "size-adjust", value: "150%" },
  ],
});

export const metadata: Metadata = { title: t("app.name"), description: t("app.description") };

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Telegram's script writes styles on <html> before React starts.
    <html lang="km" className={`${riel.variable} ${inter.variable} ${khmer.variable}`} suppressHydrationWarning>
      <body>
        <AppGate>{children}</AppGate>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}

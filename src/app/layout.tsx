import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Khmer } from "next/font/google";
import Script from "next/script";
import { AppGate } from "@/components/AppGate";
import { copy } from "@/lib/copy";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const khmer = Noto_Sans_Khmer({ subsets: ["khmer"], variable: "--font-khmer" });

export const metadata: Metadata = { title: copy.appName, description: copy.description };

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Telegram's script writes styles on <html> before React starts.
    <html lang="en" className={`${inter.variable} ${khmer.variable}`} suppressHydrationWarning>
      <body>
        <AppGate>{children}</AppGate>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}

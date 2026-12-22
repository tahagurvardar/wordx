import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { BRAND } from "@/config/brand";
import { PREFERENCES_BOOT_SCRIPT } from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: BRAND.productName, template: `%s · ${BRAND.productName}` },
  description: "An original bilingual Turkish and English word puzzle game.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Keep the on-screen keyboard from covering the answer field on supporting browsers.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#10151d" },
    { media: "(prefers-color-scheme: light)", color: "#f4efe4" },
  ],
};

// Reading the per-request nonce makes every page dynamic, which the nonce-based CSP requires.
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-theme="dark" data-motion="system" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: PREFERENCES_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

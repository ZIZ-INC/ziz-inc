import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
export const metadata: Metadata = {
  icons: { icon: "/assets/logo-mark.png" },
  title: "ZIZ INC. — Digital IT Solutions",
  description:
    "Разработка сайтов, мобильных приложений, SaaS и AI-решений. От идеи до запуска. Получите коммерческое предложение ZIZ INC.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

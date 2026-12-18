import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "處方藥品紀錄簿", template: "%s｜處方藥品紀錄簿" },
  description: "處方動物用藥品進貨、銷售、批號追溯與紀錄簿管理系統",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import AppShell from "@/app/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Japanese Learning — Học tiếng Nhật mỗi ngày",
  description: "Góc học tiếng Nhật nhẹ nhàng: từ vựng, ngữ pháp, Kanji và luyện tập JLPT N5–N3.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}

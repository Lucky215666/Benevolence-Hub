import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import NoZoom from "./components/no-zoom";
import "./globals.css";

export const metadata: Metadata = { title: "捐赠人空间" };

// 禁止移动端双指缩放整页（iOS 需额外用脚本拦截手势，见 components/no-zoom.tsx）。
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;500;600;700;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <NoZoom />
        {children}
      </body>
    </html>
  );
}

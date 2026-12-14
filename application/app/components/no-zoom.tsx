"use client";

import { useEffect } from "react";

// 全局移动端交互修正：禁止双指缩放 + 解锁 iOS 的 :active 按压态。
// viewport 的 user-scalable=no 在 iOS Safari 10 之后会被忽略，
// 所以这里额外拦掉 Safari 专有的 gesturestart / gesturechange / gestureend 事件。
// 只拦双指手势，单指滚动与点击不受影响。
export default function NoZoom() {
  useEffect(() => {
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("gesturestart", prevent, { passive: false });
    document.addEventListener("gesturechange", prevent, { passive: false });
    document.addEventListener("gestureend", prevent, { passive: false });
    // iOS Safari 只有页面监听过 touchstart，可点元素的 :active 按压态才会跟着手指生效；
    // 挂一个空的被动监听解锁全站按压态（globals.css 里各卡片行的 :active 样式）。
    const unlockActive = () => {};
    document.addEventListener("touchstart", unlockActive, { passive: true });
    return () => {
      document.removeEventListener("gesturestart", prevent);
      document.removeEventListener("gesturechange", prevent);
      document.removeEventListener("gestureend", prevent);
      document.removeEventListener("touchstart", unlockActive);
    };
  }, []);

  return null;
}

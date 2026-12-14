"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

// 底部导航的流体高亮：一块连续的圆角底色从当前项滑到目标项。
// 用 left/right 两个边缘分别过渡——移动方向上的前缘快一步并轻微回弹，
// 尾缘慢半拍跟上，滑动中途整块被自然拉长；位置按当前项实际宽度计算，
// 快速连点时 CSS transition 从胶囊当前位置原地接续，不跳变。
export default function NavPill({ activeKey }: { activeKey: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  const place = useCallback((animate: boolean) => {
    const pill = ref.current;
    const nav = pill?.parentElement;
    if (!pill || !nav) return;
    const active = nav.querySelector<HTMLElement>("[aria-current]");
    if (!active) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    // 按当前项的实际位置换算左右两个边缘（offsetLeft 相对 padding 边，与 left/right 同坐标系）
    const left = active.offsetLeft;
    const right = nav.clientWidth - active.offsetLeft - active.offsetWidth;
    const settle = () => {
      pill.style.transition = "none";
      pill.style.left = `${left}px`;
      pill.style.right = `${right}px`;
      void pill.offsetWidth; // 让直接落位先生效，再恢复样式表过渡
      pill.style.transition = "";
    };
    // 首次挂载、窗口尺寸变化时直接就位，不播动画
    if (!animate || !pill.style.left) {
      settle();
      return;
    }
    // 方向按胶囊当前实际位置判断，动画中途切换也能正确接续
    const curLeft = Number.parseFloat(window.getComputedStyle(pill).left);
    pill.classList.toggle("to-left", left < curLeft);
    pill.classList.toggle("to-right", left >= curLeft);
    pill.style.left = `${left}px`;
    pill.style.right = `${right}px`;
  }, []);

  useLayoutEffect(() => {
    place(true);
    const sync = () => place(false);
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [activeKey, place]);

  return <span ref={ref} className="nav-pill" aria-hidden />;
}

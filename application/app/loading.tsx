// 路由级加载画面（全站兜底：登录跳转、返回首页、改密页等）。
// 页面数据在服务端实时组装，跳转通常要 1～2 秒；
// 跳转期间显示 转圈 + 吉祥物 + 文案，避免出现短暂的白屏。
import Image from "next/image";

export default function Loading() {
  return (
    <div className="shell">
      <div className="route-loading">
        <span className="spinner" aria-hidden />
        <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
        <p>正在加载…</p>
      </div>
    </div>
  );
}

// 活动列表跳转期间的加载画面。
import Image from "next/image";

export default function Loading() {
  return (
    <div className="shell">
      <div className="route-loading">
        <span className="spinner" aria-hidden />
        <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
        <p>加载中…</p>
      </div>
    </div>
  );
}

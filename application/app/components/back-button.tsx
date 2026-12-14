"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

// 活动页顶部返回按钮：from 参数标明来源（首页／我的），点返回回到对应视图；
// 没有来源标识（如直接打开链接）时退回上一页，无历史则回首页。
export default function BackButton({ label = "返回", from }: { label?: string; from?: string }) {
  const router = useRouter();
  const target =
    from === "profile" ? "/?tab=profile" : from === "home" ? "/" : "";
  return (
    <button
      type="button"
      className="back"
      onClick={() => {
        if (target) {
          router.push(target);
        } else if (window.history.length > 1) {
          router.back();
        } else {
          router.push("/");
        }
      }}
    >
      <ArrowLeft size={18} aria-hidden />
      {label}
    </button>
  );
}

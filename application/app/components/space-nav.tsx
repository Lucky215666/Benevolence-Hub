import Link from "next/link";
import { House, ReceiptText, UserRound } from "lucide-react";
import NavPill from "./nav-pill";

// 活动相关页面复用首页底部导航：首页／捐赠与发票／我的。
// 这三段在首页是组件内切换，这里是独立路由，用链接跳转。
export default function SpaceNav({ current }: { current: "home" | "history" | "profile" }) {
  const items = [
    { id: "home", label: "首页", icon: House, href: "/" },
    { id: "history", label: "捐赠与发票", icon: ReceiptText, href: "/?tab=history" },
    { id: "profile", label: "我的", icon: UserRound, href: "/?tab=profile" },
  ] as const;

  return (
    <nav aria-label="主导航">
      <NavPill activeKey={current} />
      {items.map(({ id, label, icon: Icon, href }) => (
        <Link key={id} href={href} aria-current={current === id ? "page" : undefined}>
          <Icon size={20} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

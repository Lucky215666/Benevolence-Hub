import { ShieldAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { changePassword } from "../actions";
import SubmitButton from "../components/submit-button";
import { findUserByAccount } from "../lib/data-store";
import { getDonorId } from "../lib/session";
import { maskPhone } from "../lib/password";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  current: "当前密码不正确，请重新输入。",
  confirm: "两次输入的新密码不一致。",
  weak: "新密码至少 8 位，且需同时包含字母和数字。",
  initial: "新密码不能与初始密码相同，请另设一个。",
};

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [donorId, params] = await Promise.all([getDonorId(), searchParams]);
  if (!donorId) redirect("/login?error=expired");
  const user = await findUserByAccount(donorId);
  if (!user) redirect("/login?error=expired");

  const error = params.error ? ERRORS[params.error] ?? "" : "";
  // needChange 为真表示首次登录被强制改密，否则是主动从「设置」进入的修改。
  const forced = user.needChange;

  return (
    <div className="shell">
      <main className="identity">
        <section className="hero">
          <Image className="login-logo" src="/brand/abc-logo.png" alt="ABC 好社会咨询社" width={459} height={175} priority />
          <p className="kicker">ABC 公益创投分社 · 捐赠人空间</p>
          <h1>
            {forced ? (
              <>
                设置一个
                <br />
                只属于你的<span className="mark">密码</span>。
              </>
            ) : (
              <>
                换一个新
                <br />
                <span className="mark">密码</span>，更安心。
              </>
            )}
          </h1>
          <p>
            {forced
              ? "你正在使用初始密码。为了保护你的捐赠信息，请先修改后再继续。"
              : "定期更新登录密码，保障你的捐赠信息与账户安全。"}
          </p>
        </section>

        <section className="panel identity-panel">
          <div className="identity-panel-icon" aria-hidden>
            <ShieldAlert size={26} />
          </div>
          <h2>修改密码</h2>
          <p className="login-note">
            当前账号：{user.account}
            {user.phone ? ` · ${maskPhone(user.phone)}` : ""}
          </p>
          <form className="login-form pwd-form" action={changePassword}>
            <label>
              当前密码
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                placeholder={forced ? "初始密码为手机号后 6 位" : "请输入当前密码"}
                required
              />
            </label>
            <label>
              新密码
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="至少 8 位，含字母和数字"
                required
              />
            </label>
            <label>
              确认新密码
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                placeholder="请再次输入新密码"
                required
              />
            </label>
            {error && <p className="login-error">{error}</p>}
            <SubmitButton buttonText="保存中…">
              {forced ? "保存并继续" : "保存修改"}
            </SubmitButton>
          </form>
          <Link className="identity-secondary" href={forced ? "/" : "/?tab=profile"}>
            {forced ? "稍后再说" : "返回个人中心"}
          </Link>
          <p className="login-hint">修改密码后，账户信息会即时更新。</p>
        </section>
      </main>
    </div>
  );
}

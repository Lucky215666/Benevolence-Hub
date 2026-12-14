import { AlertCircle, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { registerDonor, signIn, signInWithPhone } from "../actions";
import SubmitButton from "../components/submit-button";
import LoginTabs from "../components/login-tabs";
import PhoneField from "../components/phone-field";
import { fetchDemoAccounts, fetchDemoDonors, type DemoAccount } from "../lib/data-store";
import { getDonorId } from "../lib/session";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  account: "手机号或密码不正确，请重试。",
  phone: "请填写正确的 11 位手机号。",
  confirm: "两次输入的密码不一致，请重新确认。",
  weak: "密码至少 8 位，且需同时包含字母和数字。",
  exists: "该手机号已注册，请直接登录。",
  invalid: "身份无效，请重新选择。",
  expired: "登录状态已失效，请重新登录。",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; mode?: string }>;
}) {
  const [current, params] = await Promise.all([getDonorId(), searchParams]);
  const mode = params.mode === "register" ? "register" : "login";
  // expired 由页面顶部的醒目提示条承担，不再重复弹窗。
  const error = params.error && params.error !== "expired" ? ERRORS[params.error] ?? "" : "";

  let donors: string[];
  let accounts: DemoAccount[];
  try {
    [donors, accounts] = await Promise.all([fetchDemoDonors(), fetchDemoAccounts()]);
  } catch {
    return (
      <div className="shell">
        <main className="identity">
          <section className="panel identity-panel">
            <h1>暂时无法读取演示身份</h1>
            <p>演示数据读取失败，请稍后重试。</p>
            <Link className="identity-primary" href="/login">
              重新加载
            </Link>
          </section>
        </main>
      </div>
    );
  }

  // 两个表单面板常驻渲染，由 LoginTabs 客户端切换，避免切 Tab 触发整页重渲染。
  const loginPanel = (
    <>
      <h2>手机号登录</h2>
      <form className="login-form" action={signInWithPhone}>
        <PhoneField />
        <label>
          密码
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="请输入密码"
            required
          />
        </label>
        {error && <p className="login-error">{error}</p>}
        <SubmitButton buttonText="登录中…">
          进入我的空间
        </SubmitButton>
      </form>
      <p className="login-hint">
        首次登录的老朋友，初始密码见下方演示账号清单，登录后请及时修改。
      </p>
    </>
  );

  const registerPanel = (
    <>
      <h2>注册新账号</h2>
      <form className="login-form" action={registerDonor}>
        <PhoneField />
        <label>
          设置密码
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="至少 8 位，含字母和数字"
            required
          />
        </label>
        <label>
          确认密码
          <input
            name="confirm"
            type="password"
            autoComplete="new-password"
            placeholder="请再次输入密码"
            required
          />
        </label>
        <label>
          姓名（选填）
          <input name="name" placeholder="方便运营核对你的记录" />
        </label>
        {error && <p className="login-error">{error}</p>}
        <SubmitButton buttonText="注册中…">
          注册并进入
        </SubmitButton>
      </form>
      <p className="login-hint">注册后捐赠记录由机构录入，录入后刷新即可看到。</p>
    </>
  );

  return (
    <div className="shell">
      <main className="identity">
        <section className="hero">
          <Image className="login-logo" src="/brand/abc-logo.png" alt="ABC 好社会咨询社" width={459} height={175} priority />
          <p className="kicker">ABC 公益创投分社 · 捐赠人空间</p>
          <h1>
            先选一个身份，
            <br />
            再<span className="mark">一起</span>出发。
          </h1>
          <p>用手机号进入属于你的捐赠人空间，随时可以切换。</p>
        </section>

        {params.error === "expired" && (
          <div className="login-alert" role="status">
            <AlertCircle size={20} aria-hidden />
            <div>
              <strong>登录状态已失效</strong>
              <p>为了保护你的信息，请重新输入手机号和密码。</p>
            </div>
          </div>
        )}

        <section className="panel identity-panel">
          <LoginTabs
            initialMode={mode}
            loginPanel={loginPanel}
            registerPanel={registerPanel}
          />

          <div className="login-divider">或快速进入演示账号</div>
          <div className="login-list">
            {donors.map((donorId) => (
              <form key={donorId} action={signIn}>
                <input type="hidden" name="donor" value={donorId} />
                <SubmitButton className="login-option">
                  <span className="login-avatar" aria-hidden>
                    {donorId.slice(-1)}
                  </span>
                  <span>
                    <strong>{donorId}</strong>
                  </span>
                  {donorId === current ? <span className="tag ready">当前</span> : null}
                  <span className="login-arrow">
                    <ArrowRight size={16} aria-hidden />
                  </span>
                </SubmitButton>
              </form>
            ))}
          </div>

          {accounts.length > 0 && (
            <>
              <div className="login-divider">其他演示账号（手机号 + 初始密码）</div>
              <div className="demo-accounts">
                {accounts
                  .filter((item) => !donors.includes(item.account))
                  .map((item) => (
                    <div className="demo-account" key={item.account}>
                      <span className="demo-account-id">{item.account}</span>
                      <span className="demo-account-phone">{item.phone}</span>
                      <span className="demo-account-pass">{item.password}</span>
                    </div>
                  ))}
              </div>
            </>
          )}

          <p className="login-hint">
            以上账号与密码均为虚构的演示资料，仅用于界面演示；正式身份核验方案待确认。
          </p>
        </section>
      </main>
    </div>
  );
}

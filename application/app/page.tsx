import Link from "next/link";
import { redirect } from "next/navigation";
import DonorSpace from "./donor-space";
import { donorExists, fetchDonorData } from "./lib/data-store";
import { getDonorId } from "./lib/session";

// 每次请求实时组装内存中的演示数据。
export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    profile?: string;
    detail?: string;
    saved?: string;
    error?: string;
    nameSaved?: string;
    nameError?: string;
    phoneSaved?: string;
    phoneError?: string;
  }>;
}) {
  const [donorId, params] = await Promise.all([getDonorId(), searchParams]);
  // tab 可从外部链接进入（如活动页底部的「捐赠与发票」「我的」）。
  const initialTab =
    params.tab === "profile" ? ("profile" as const) : params.tab === "history" ? ("history" as const) : undefined;
  // 未登录不再强制跳登录页：落在首页（公益轮播为公开内容），个人数据页由空间内引导登录。
  if (!donorId) return <DonorSpace data={null} initialTab={initialTab} />;

  let data;
  try {
    data = await fetchDonorData(donorId);
  } catch {
    return (
      <div className="shell">
        <main>
          <section className="panel">
            <h1>数据加载失败</h1>
            <p>暂时无法读取演示数据，请稍后刷新重试。</p>
            <Link className="action" href="/">
              重新加载
            </Link>
            <Link className="action" href="/login">
              切换身份
            </Link>
          </section>
        </main>
      </div>
    );
  }

  // 仍在使用初始密码时，先要求修改密码（服务端强制，附件接口同样拦截）。
  if (data.needPasswordChange) redirect("/change-password");

  // 没有关联记录的新用户：先校验会话里的账号是否仍然存在，失效则回登录页。
  if (!data.records.length && !data.materials.length) {
    if (!(await donorExists(donorId))) redirect("/login?error=expired");
  }

  // 改密完成后带 ?tab=profile 回到个人中心；保存档案后带 ?profile=1 直接回到档案详情。
  const openProfile = params.profile === "1";
  // saved 带时间戳：保存成功后退出编辑态并展示新值；error 承载失败原因。
  const savedAt = params.saved ?? "";
  const saveError = params.error ?? "";
  // 姓名修改：detail=settings 直接打开设置页，nameSaved/nameError 承载结果提示。
  const openSettings = params.detail === "settings";
  const nameSavedAt = params.nameSaved ?? "";
  const nameError = params.nameError ?? "";
  // 手机号修改：结果提示与姓名同走设置页。
  const phoneSavedAt = params.phoneSaved ?? "";
  const phoneError = params.phoneError ?? "";
  return (
    <DonorSpace
      data={data}
      initialTab={initialTab}
      openProfile={openProfile}
      savedAt={savedAt}
      saveError={saveError}
      openSettings={openSettings}
      nameSavedAt={nameSavedAt}
      nameError={nameError}
      phoneSavedAt={phoneSavedAt}
      phoneError={phoneError}
    />
  );
}

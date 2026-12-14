import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { fetchDonorData, findActivityById } from "../../lib/data-store";
import { deadlineCountdown } from "../../lib/deadline";
import { getDonorId } from "../../lib/session";
import SignupForm from "../signup-form";
import SpaceNav from "../../components/space-nav";

export const dynamic = "force-dynamic";

export default async function ActivityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; done?: string; from?: string }>;
}) {
  const [{ id }, query, donorId] = await Promise.all([params, searchParams, getDonorId()]);
  // 活动详情与报名人档案并行拉取，减少点进活动后的等待时间。
  const [activity, data] = await Promise.all([
    findActivityById(id),
    donorId ? fetchDonorData(donorId) : Promise.resolve(null),
  ]);

  if (!activity) {
    return (
      <div className="shell">
        <main>
          <Link className="back" href={`/activity${query.from ? `?from=${query.from}` : ""}`}>
            <ArrowLeft size={18} />
            返回活动列表
          </Link>
          <section className="panel">
            <h1>活动不存在</h1>
            <p>该活动可能已下线，请查看其它活动。</p>
          </section>
        </main>
        <SpaceNav current="home" />
      </div>
    );
  }

  // 报名信息与联系方式都来自登录账号；未登录时只展示活动信息。
  const registered = Boolean(
    data?.registrations.some(
      (item) => item.activityId === activity.id && item.status !== "已取消",
    ),
  );
  // 状态色点：报名中绿 / 已截止红 / 等待报名开放橙；截止倒计时已过则不显示。
  const statusClass = activity.status === "报名中" ? "open" : activity.status === "已截止" ? "closed" : "wait";
  const countdown = deadlineCountdown(activity.deadline);

  return (
    <div className="shell">
      <main>
        <Link className="back" href={`/activity${query.from ? `?from=${query.from}` : ""}`}>
          <ArrowLeft size={18} />
          返回活动列表
        </Link>

        <section className="panel activity-head">
          <p className="kicker">{activity.time || "时间待定"}</p>
          <h1 className="detail-title">{activity.name || activity.id}</h1>
          {activity.intro ? <p className="activity-intro">{activity.intro}</p> : null}
          <dl>
            <div>
              <dt>活动编号</dt>
              <dd>{activity.id}</dd>
            </div>
            <div>
              <dt>活动状态</dt>
              <dd>
                <span className={`status-dot ${statusClass}`} aria-hidden />
                {activity.status || "未开放"}
              </dd>
            </div>
            {activity.deadline ? (
              <div>
                <dt>报名截止</dt>
                <dd>
                  {activity.deadline}
                  {countdown ? <span className="deadline-count">{countdown}</span> : null}
                </dd>
              </div>
            ) : null}
          </dl>
          {/* 活动配置了外部推文链接时，这里展示跳转按钮。 */}
          {activity.link ? (
            <a className="activity-tweet" href={activity.link} target="_blank" rel="noopener noreferrer">
              查看活动推文
              <ExternalLink size={13} aria-hidden />
            </a>
          ) : null}
        </section>

        {!donorId ? (
          <section className="panel identity-panel">
            <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
            <h2>登录后即可报名</h2>
            <p>报名需要填写你的联系方式与本季度关注的议题。</p>
            <Link className="identity-primary" href="/login">
              前往登录
            </Link>
          </section>
        ) : activity.status !== "报名中" ? (
          <section className="panel activity-done">
            <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
            <h2>{activity.status === "已截止" ? "该活动已截止报名" : "报名尚未开放"}</h2>
            <p>
              「{activity.name}」
              {activity.status === "已截止" ? "的报名通道已关闭。" : "还没开放报名，开放后可在这里提交。"}
              <br />
              欢迎看看其它正在开放的活动。
            </p>
            <Link className="identity-primary" href="/activity">
              查看全部活动
            </Link>
          </section>
        ) : (
          <SignupForm
            activity={activity}
            profile={data?.profile ?? emptyProfile}
            registered={registered}
            error={query.error ?? ""}
            done={query.done === "1"}
          />
        )}

        {/* 已报名且机构上传了社群二维码时，展示扫码入群入口。
            图片必须走 <img> 直连文件代理：代理要校验会话 Cookie，
            next/image 优化器在服务端拉图不带用户 Cookie 会被 401。 */}
        {donorId && registered && activity.communityQr ? (
          <section className="panel qr-panel">
            <h2>活动社群二维码</h2>
            <p>扫码加入「{activity.name}」的活动社群，第一时间获取活动通知。</p>
            <img
              className="community-qr"
              src={`/api/file?kind=activity-qr&id=${encodeURIComponent(activity.id)}`}
              alt="活动社群二维码"
              width={320}
              height={320}
            />
            <p className="qr-hint">二维码由机构上传，仅本活动报名成员可见。</p>
          </section>
        ) : null}
      </main>
      <SpaceNav current="home" />
    </div>
  );
}

const emptyProfile = {
  name: "",
  phone: "",
  email: "",
  idCard: "",
  wechat: "",
  gender: "",
  age: "",
  industry: "",
  firstBatch: "",
  location: "",
  interests: [] as string[],
  occupation: "",
  willingness: "",
};

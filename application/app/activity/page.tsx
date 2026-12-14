import { Fragment } from "react";
import Link from "next/link";
import Image from "next/image";
import { fetchActivities, fetchRegisteredActivityIds } from "../lib/data-store";
import { deadlineCountdown } from "../lib/deadline";
import { getDonorId } from "../lib/session";
import SpaceNav from "../components/space-nav";
import BackButton from "../components/back-button";

// 活动列表是公开内容，未登录也能看到有哪些活动在开放。
export const dynamic = "force-dynamic";

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; from?: string }>;
}) {
  const [params, donorId] = await Promise.all([searchParams, getDonorId()]);
  // 登录后并行取本人已报名的活动编号，用于列表上打「已报名」标记。
  const [activities, registeredIds] = await Promise.all([
    fetchActivities(),
    donorId ? fetchRegisteredActivityIds(donorId) : Promise.resolve(new Set<string>()),
  ]);
  const error = params.error ?? "";

  // 按状态分三块展示，顺序：报名中 → 等待报名开放（其余状态一律视为未开放）→ 已截止。
  const groups = [
    { key: "open", label: "报名中", items: activities.filter((a) => a.status === "报名中") },
    { key: "upcoming", label: "等待报名开放", items: activities.filter((a) => a.status !== "报名中" && a.status !== "已截止") },
    { key: "closed", label: "已截止", items: activities.filter((a) => a.status === "已截止") },
  ].filter((group) => group.items.length);

  return (
    <div className="shell">
      <main>
        <BackButton from={params.from} />

        <section className="hero">
          <p className="kicker">ABC 捐赠圈</p>
          <h1>
            一起，报名下一场
            <br />
            <span className="mark">好</span>活动。
          </h1>
          <p>每一次相遇，都是公益的另一种开始。</p>
        </section>

        {error === "closed" && <p className="profile-error">该活动已截止报名，请查看其它活动。</p>}
        {error === "duplicate" && <p className="profile-error">你已经报名过该活动，无需重复提交。</p>}
        {error === "activity" && <p className="profile-error">活动不存在或已下线。</p>}

        {groups.length ? (
          <ul className="records activity-list">
            {groups.map((group) => (
              <Fragment key={group.key}>
                <li className="year-divider">{group.label}</li>
                {group.items.map((activity) => {
                  const countdown = deadlineCountdown(activity.deadline);
                  return (
                    <li key={activity.id} className="activity-item">
                      <Link
                        className="activity-row"
                        href={`/activity/${encodeURIComponent(activity.id)}${params.from ? `?from=${params.from}` : ""}`}
                      >
                        {/* 行首状态色点：颜色与详情页一致（报名中绿/等待开放橙/已截止红）。 */}
                        <span
                          className={`status-dot ${group.key === "open" ? "open" : group.key === "closed" ? "closed" : "wait"}`}
                          aria-hidden
                        />
                        <span className="record-main">
                          <small className="record-date">{activity.time || "时间待定"}</small>
                          <strong>{activity.name || activity.id}</strong>
                          {/* 报名截止单独一行，后面带剩余时间（已过截止不显示）。 */}
                          {activity.deadline ? (
                            <small className="record-deadline">
                              报名截止 {activity.deadline}
                              {countdown ? ` · ${countdown}` : ""}
                            </small>
                          ) : null}
                        </span>
                        {/* 状态已由分组标题表达；报名中的行只区分本人 已报名／未报名。 */}
                        {group.key === "open" && donorId && (
                          <span className="record-side">
                            <span className={`tag ${registeredIds.has(activity.id) ? "done" : "muted"}`}>
                              {registeredIds.has(activity.id) ? "已报名" : "未报名"}
                            </span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </Fragment>
            ))}
          </ul>
        ) : (
          <section className="panel empty-notice">
            <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
            <p>暂无开放中的活动，请稍后再来看看。</p>
          </section>
        )}

        {!donorId && (
          <section className="panel identity-panel">
            <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
            <h2>登录后可提交报名</h2>
            <p>报名需要填写你的联系方式与本季度关注的议题。</p>
            <Link className="identity-primary" href="/login">
              前往登录
            </Link>
          </section>
        )}
      </main>
      <SpaceNav current="home" />
    </div>
  );
}

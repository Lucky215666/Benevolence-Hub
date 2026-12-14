"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { signUpEvent } from "../actions";
import SubmitButton from "../components/submit-button";
import {
  DONOR_TYPES,
  JOIN_TIMES,
  TOPIC_FIRST,
  TOPIC_SECOND,
  VALUE_NONE,
  VALUE_OPTIONS,
} from "../lib/event-options";
import type { Activity, DonorProfile } from "../lib/types";

type Props = {
  activity: Activity;
  profile: DonorProfile;
  registered: boolean;
  error: string;
  done: boolean;
};

// 报名表单：个人信息从「我的档案」带出并锁定，页面只收集本次问卷。
export default function SignupForm({ activity, profile, registered, error, done }: Props) {
  const [donorType, setDonorType] = useState("");
  const [joinTimes, setJoinTimes] = useState("");
  const [topicFirst, setTopicFirst] = useState("");
  const [topicSecond, setTopicSecond] = useState("");
  const [values, setValues] = useState<string[]>([]);
  const [valueOpen, setValueOpen] = useState(false);

  function toggleValue(item: string) {
    setValues((current) => {
      // 「都不需要」与其他价值选项互斥。
      if (item === VALUE_NONE) return current.includes(VALUE_NONE) ? [] : [VALUE_NONE];
      const rest = current.filter((value) => value !== VALUE_NONE);
      return rest.includes(item) ? rest.filter((value) => value !== item) : [...rest, item];
    });
  }

  // 五个问题全部作答后才允许提交。
  const complete = Boolean(donorType && joinTimes && topicFirst && topicSecond && values.length);

  const errorText =
    error === "required"
      ? "请把带星号的题目都选上。"
      : error === "values"
        ? "请至少选择一项希望获得的价值。"
        : error === "invalid"
          ? "填写的联系方式格式有误，请检查后重新提交。"
          : error === "phone"
            ? "该手机号已被其他账号使用。"
            : error === "profile"
              ? "请先到「我的档案」完善姓名、手机号、性别与所在城市，再来报名。"
              : error === "save"
                ? "提交失败，请稍后重试。"
                : error === "closed"
                  ? "该活动已截止报名。"
                  : error === "duplicate"
                    ? "你已经报名过该活动，无需重复提交。"
                    : "";

  // 锁定展示的个人信息，与问卷分开呈现。
  const lockedRows = useMemo(
    () => [
      { label: "姓名", value: profile.name },
      { label: "性别", value: profile.gender },
      { label: "手机号", value: profile.phone },
      { label: "邮箱", value: profile.email },
      { label: "微信号", value: profile.wechat },
      { label: "所在城市", value: profile.location },
    ],
    [profile],
  );

  if (registered || done) {
    return (
      <section className="panel activity-done">
        <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
        {/* 成功对勾：报名成功整页切换到本视图，原按钮已不在，用画出的对勾给明确的成功反馈。 */}
        <span className="done-check" aria-hidden>
          <svg viewBox="0 0 24 24">
            <path d="M5 12.5l4.6 4.6L19 7.4" />
          </svg>
        </span>
        <h2>{registered ? "你已报名该活动" : "报名已提交"}</h2>
        <p className="login-hint">以上均为演示资料，正式活动安排待机构确认。</p>
      </section>
    );
  }

  return (
    <form action={signUpEvent} className="panel signup-form">
      <input type="hidden" name="activityId" value={activity.id} />

      {errorText ? <p className="profile-error">{errorText}</p> : null}

      <section className="signup-locked">
        <h3>你的个人信息</h3>
        <p className="signup-locked-note">信息取自「我的档案」，报名时不可修改。如需变更请先到「我的档案」更新。</p>
        <dl className="signup-locked-rows">
          {lockedRows.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={value ? "" : "muted"}>{value || "未填写"}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="signup-questions">
        <h3>本次报名问卷</h3>

        <label className="signup-question">
          <span className="signup-question-title">
            您是哪类捐赠人 <i>*</i>
          </span>
          <select name="donorType" value={donorType} onChange={(event) => setDonorType(event.target.value)} required>
            <option value="">请选择</option>
            {DONOR_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="signup-question">
          <span className="signup-question-title">
            参与 ABC 捐赠圈次数 <i>*</i>
          </span>
          <select name="joinTimes" value={joinTimes} onChange={(event) => setJoinTimes(event.target.value)} required>
            <option value="">请选择</option>
            {JOIN_TIMES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="signup-question">
          <span className="signup-question-title">
            本季您最关注的议题 <i>*</i>
          </span>
          <select name="topicFirst" value={topicFirst} onChange={(event) => setTopicFirst(event.target.value)} required>
            <option value="">请选择</option>
            {TOPIC_FIRST.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="signup-question">
          <span className="signup-question-title">
            本季您第二关注的议题 <i>*</i>
          </span>
          <select name="topicSecond" value={topicSecond} onChange={(event) => setTopicSecond(event.target.value)} required>
            <option value="">请选择</option>
            {TOPIC_SECOND.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div className="signup-question">
          <span className="signup-question-title">
            您是否希望获得以下价值 <i>*</i>
          </span>
          <div className="signup-dropdown">
            <button
              type="button"
              className={`signup-select ${values.length ? "" : "is-empty"}`}
              aria-expanded={valueOpen}
              onClick={() => setValueOpen((open) => !open)}
            >
              {values.length ? values.join("、") : "请选择"}
            </button>
            {/* 面板始终挂载：收起时只隐藏，若从 DOM 移除会导致提交时丢失 values 字段。 */}
            <div className={`signup-dropdown-panel ${valueOpen ? "" : "is-hidden"}`}>
              {VALUE_OPTIONS.map((item) => (
                <label key={item} className="signup-dropdown-item">
                  <input
                    type="checkbox"
                    name="values"
                    value={item}
                    checked={values.includes(item)}
                    onChange={() => toggleValue(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
              <button type="button" className="signup-dropdown-close" onClick={() => setValueOpen(false)}>
                完成
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="profile-actions signup-actions">
        {/* 服务端动作要写报名记录并回写档案，
            提交期间按钮进入「提交中…」加载态并禁用，避免长时间无反馈被误以为没点上。 */}
        <SubmitButton buttonText="提交中…" className="action primary" disabled={!complete}>
          提交报名
        </SubmitButton>
      </div>
      <p className="login-hint">以上均为虚构演示资料，正式活动安排待机构确认。</p>
    </form>
  );
}

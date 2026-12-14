"use client";

import { ArrowLeft, Award, Briefcase, CalendarClock, CalendarDays, ChevronRight, Factory, FileSignature, FileText, Heart, HeartHandshake, House, IdCard, KeyRound, Link2, LogOut, Mail, MapPin, MessageCircle, Phone, Plus, ReceiptText, Settings, UserRound, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { changePhone, saveName, saveProfile, signOut } from "./actions";
import NavPill from "./components/nav-pill";
import ProfileSubmitButton from "./components/profile-submit";
import { batchKey, batchLabel, batchYear } from "./lib/batch";
import { maskIdCard } from "./lib/mask";
import type { DonationRecord, DonorData, DonorMaterial } from "./lib/types";

const impactSlides = [
  {
    label: "善意",
    src: "/impact/01-shan-yi-v3.jpg",
    alt: "善意：每一份爱心，都是改变的开始",
  },
  {
    label: "透明",
    src: "/impact/02-tou-ming-v3.jpg",
    alt: "透明：公开每一笔善款去向，让爱心有据可查",
  },
  {
    label: "同行",
    src: "/impact/03-tong-xing-v3.jpg",
    alt: "同行：携手走过成长之路，共同见证点滴改变",
  },
  {
    label: "改变",
    src: "/impact/04-gai-bian-v3.jpg",
    alt: "改变：汇聚点滴善款，成就真实而持续的改变",
  },
  {
    label: "希望",
    src: "/impact/05-xi-wang-v3.jpg",
    alt: "希望：播撒爱的种子，让未来拥有更多可能",
  },
] as const;

const tabs = [
  { id: "home", label: "首页", icon: House },
  { id: "history", label: "捐赠与发票", icon: ReceiptText },
  { id: "profile", label: "我的", icon: UserRound },
] as const;
type Tab = typeof tabs[number]["id"];
type Detail = { kind: "record"; record: DonationRecord } | { kind: "certificates" } | { kind: "journey" } | { kind: "registrations" } | { kind: "profile" } | { kind: "settings" } | null;

const INVOICE_OPTIONS = ["已开票", "未开票"];

// 材料分类的展示顺序，不在表里的类型排在后面按名称排。
const MATERIAL_TYPE_ORDER = ["证书", "项目报告", "捐赠协议", "委托协议", "发票", "其他"];

// 捐赠人端只区分「已开票 / 未开票」，其余办理细节留在内部。
function invoiceState(record: DonationRecord) {
  return record.invoiceStatus === "已开票" ? "已开票" : "未开票";
}

function progressTag(record: DonationRecord) {
  const label = invoiceState(record);
  return { label, tone: label === "已开票" ? "ready" : "wait" };
}

function progressSentence(record: DonationRecord) {
  return invoiceState(record) === "已开票" ? "发票已开出。" : "发票尚未开出。";
}

export default function DonorSpace({
  data,
  initialTab,
  openProfile,
  savedAt,
  saveError,
  openSettings,
  nameSavedAt,
  nameError,
  phoneSavedAt,
  phoneError,
}: {
  data: DonorData | null;
  initialTab?: Tab;
  openProfile?: boolean;
  savedAt?: string;
  saveError?: string;
  openSettings?: boolean;
  nameSavedAt?: string;
  nameError?: string;
  phoneSavedAt?: string;
  phoneError?: string;
}) {
  // data 为空表示游客：首页公开可看，个人数据页显示登录引导。
  const guest = !data;
  const donorId = data?.donorId ?? "";
  const donorName = data?.donorName ?? "";
  const records = data?.records ?? [];
  const materials = data?.materials ?? [];
  // 有效报名：已取消的不计入个人中心的已报名场次。
  const registrations = (data?.registrations ?? []).filter((item) => item.status !== "已取消");
  const activityById = new Map((data?.activities ?? []).map((item) => [item.id, item]));
  const [tab, setTab] = useState<Tab>(initialTab ?? "home");
  const [detail, setDetail] = useState<Detail>(null);
  // 我的档案：只读态与编辑态切换。
  const [editingProfile, setEditingProfile] = useState(false);
  // 账号信息：展开态 + 姓名/手机号各自的编辑态。
  const [accountOpen, setAccountOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  // 保存成功反馈：先在原按钮里画对勾停留约 1 秒，再退出编辑态回到只读视图。
  const [savedFlash, setSavedFlash] = useState<"profile" | "name" | "phone" | null>(null);
  // 新手机号输入受控：只留数字，边填边校验。
  const [phoneValue, setPhoneValue] = useState("");
  const phoneInputInvalid = phoneValue.length > 0 && !/^\d{11}$/.test(phoneValue);
  // 所在地：单选已有城市，或点「+」自填城市。
  const [locationChoice, setLocationChoice] = useState("");
  const [customCity, setCustomCity] = useState("");
  const [customCityOpen, setCustomCityOpen] = useState(false);
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [slideIndex, setSlideIndex] = useState(0);
  // 证书与材料页：分类切换 + 组内时间排序。
  const [materialCategory, setMaterialCategory] = useState("");
  const [materialDesc, setMaterialDesc] = useState(true);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const years = [...new Set(records.map((record) => batchYear(record.batch)).filter(Boolean))].sort().reverse();
  const visible = records.filter(
    (record) => (!year || batchYear(record.batch) === year) && (!status || invoiceState(record) === status),
  );
  const totalAmount = records.reduce((sum, record) => sum + (Number.isFinite(record.amount) && record.amount > 0 ? record.amount : 0), 0);
  const certificateCount = materials.filter((material) => (material.type ?? "").includes("证书") && material.fileAvailable).length;
  // 已登录但机构还没录入记录：首页照常浏览，捐赠记录与个人中心给「暂未关联」提示。
  const noRecords = !guest && records.length === 0 && materials.length === 0;

  // 捐赠经历：按项目归并，展示参加过的活动名称与参与年份。
  const journeyList = (() => {
    const map = new Map<string, { name: string; count: number; years: Set<string>; lastBatch: number }>();
    for (const record of records) {
      const name = record.project || "未命名项目";
      const item = map.get(name) ?? { name, count: 0, years: new Set<string>(), lastBatch: 0 };
      item.count += 1;
      if (record.batch) {
        const recordYear = batchYear(record.batch);
        if (recordYear) item.years.add(recordYear);
      }
      item.lastBatch = Math.max(item.lastBatch, batchKey(record.batch));
      map.set(name, item);
    }
    return [...map.values()].sort((a, b) => b.lastBatch - a.lastBatch);
  })();

  // 保存档案后跳回 /?tab=profile&profile=1，直接落到档案详情页。
  useEffect(() => {
    if (!openProfile || guest) return;
    setTab("profile");
    setDetail({ kind: "profile" });
  }, [openProfile, guest]);

  // 保存成功：对勾先在按钮里停留约 1 秒（画勾 + 轻弹 + 停留 0.6 秒），再退出编辑态回到只读视图。
  useEffect(() => {
    if (!savedAt) return;
    setSavedFlash("profile");
    const timer = window.setTimeout(() => {
      setSavedFlash(null);
      setEditingProfile(false);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [savedAt]);

  // 保存失败：保持编辑态并展示错误原因，便于用户直接修改重试。
  useEffect(() => {
    if (!saveError) return;
    setEditingProfile(true);
  }, [saveError]);

  // 姓名修改后跳回 ?tab=profile&detail=settings，直接落到设置页。
  useEffect(() => {
    if (!openSettings || guest) return;
    setTab("profile");
    setDetail({ kind: "settings" });
  }, [openSettings, guest]);

  // 姓名保存成功：对勾反馈后退出编辑态，回到只读展示新姓名。
  useEffect(() => {
    if (!nameSavedAt) return;
    setSavedFlash("name");
    const timer = window.setTimeout(() => {
      setSavedFlash(null);
      setEditingName(false);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [nameSavedAt]);

  // 手机号保存成功：对勾反馈后退出编辑态，只读行直接展示脱敏后的新手机号。
  useEffect(() => {
    if (!phoneSavedAt) return;
    setSavedFlash("phone");
    const timer = window.setTimeout(() => {
      setSavedFlash(null);
      setEditingPhone(false);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [phoneSavedAt]);

  // 保存失败回跳：服务端 redirect 会重挂载组件，本地编辑态随之丢失，
  // 依据 URL 参数恢复展开面板与对应表单，行内错误提示得以持久展示，用户只需改正后重试。
  useEffect(() => {
    if (guest) return;
    if (!nameError && !phoneError) return;
    setAccountOpen(true);
    if (nameError) setEditingName(true);
    if (phoneError) {
      setPhoneValue(data?.profile?.phone ?? "");
      setEditingPhone(true);
    }
  }, [guest, nameError, phoneError, data?.profile?.phone]);

  useEffect(() => {
    if (tab !== "home" || detail) return;
    const el = trackRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const cards = Array.from(el.children) as HTMLElement[];
      if (cards.length < 2) return;
      const step = el.clientWidth;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [tab, detail]);

  function syncSlide() {
    const el = trackRef.current;
    if (!el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - el.offsetLeft + card.offsetWidth / 2 - center);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    setSlideIndex(best);
  }

  function goToSlide(index: number) {
    const el = trackRef.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" });
  }

  // 我的活动报名：个人中心的入口只看本人报名历史，完整活动列表仍走首页入口。
  function myActivities() {
    if (!registrations.length) {
      return (
        <section className="panel identity-panel">
          <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
          <h2>还没有报名记录</h2>
          <p>你还没有报名过活动，去看看正在开放的活动吧。</p>
          <Link className="identity-primary" href="/activity?from=profile">
            浏览活动
          </Link>
        </section>
      );
    }
    const sorted = [...registrations].sort((a, b) => b.createdAt - a.createdAt);
    return (
      <ul className="records">
        {sorted.map((reg) => {
          const act = activityById.get(reg.activityId);
          const day = reg.createdAt ? new Date(reg.createdAt) : null;
          return (
            <li key={reg.id}>
              <Link className="activity-row" href={`/activity/${encodeURIComponent(reg.activityId)}?from=profile`}>
                <span className="activity-mark" aria-hidden>
                  <CalendarDays size={18} />
                </span>
                <span className="record-main">
                  <small className="record-date">
                    {day ? `${day.getFullYear()}年${day.getMonth() + 1}月${day.getDate()}日` : "报名时间未标注"} 报名
                  </small>
                  <strong>{reg.activityName || reg.activityId}</strong>
                  <small className="record-meta">
                    {[reg.id, act?.time ? `活动 ${act.time}` : "活动已下线"].filter(Boolean).join(" · ")}
                  </small>
                </span>
                <span className="record-side">
                  {act ? (
                    <span className={`tag ${act.status === "报名中" ? "ready" : "wait"}`}>{act.status || "未开放"}</span>
                  ) : (
                    <span className="tag muted">已下线</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  function navigate(next: Tab) {
    setTab(next);
    setDetail(null);
  }

  function money(value: number) {
    return Number.isFinite(value) && value > 0 ? `¥${value.toLocaleString("zh-CN")}` : "金额未标注";
  }

  function list(items: DonationRecord[], options?: { byYear?: boolean }) {
    let lastYear = "";
    return (
      <ul className="records">
        {items.map((record) => {
          const recordYear = batchYear(record.batch);
          const showYear = Boolean(options?.byYear && recordYear && recordYear !== lastYear);
          if (showYear) lastYear = recordYear;
          const tag = progressTag(record);
          return (
            <Fragment key={record.id}>
              {showYear && <li className="year-divider">{recordYear} 年</li>}
              <li>
                <button onClick={() => setDetail({ kind: "record", record })}>
                  <span className="record-main">
                    <small className="record-date">{batchLabel(record.batch)}</small>
                    <strong>{record.project || "捐赠记录"}</strong>
                  </span>
                  <span className="record-side">
                    <b className="record-amount">{money(record.amount)}</b>
                    <span className={`tag ${tag.tone}`}>{tag.label}</span>
                  </span>
                </button>
              </li>
            </Fragment>
          );
        })}
      </ul>
    );
  }

  function fileHref(kind: "record" | "material", id: string) {
    return `/api/file?donor=${encodeURIComponent(donorId)}&kind=${kind}&id=${encodeURIComponent(id)}`;
  }

  // 该笔捐赠对应的协议类材料：捐赠协议、委托协议等，关联记录编号指向本条记录（F07）。
  function agreementsFor(record: DonationRecord) {
    return materials.filter(
      (material) => (material.type ?? "").includes("协议") && material.relatedRecordId === record.id,
    );
  }

  // 项目报告按项目关联：报告挂在本项目任意一条捐赠记录下即可展示（F08）。
  function reportsFor(record: DonationRecord) {
    if (!record.project) return [];
    const projectRecordIds = new Set(
      records.filter((item) => item.project === record.project).map((item) => item.id),
    );
    return materials.filter(
      (material) => (material.type ?? "").includes("报告") && projectRecordIds.has(material.relatedRecordId),
    );
  }

  // 我的档案：基本信息（机构维护项只读，其余可自助编辑）与职业兴趣两组。
  function profileDetail() {
    const profile = data?.profile;
    const options = data?.profileOptions;
    const interests = profile?.interests ?? [];

    // 基本信息按常规个人信息顺序排列：姓名 → 手机号 → 邮箱 → 身份证号 → 微信号 → 性别 → 年龄 → 行业 → 首次捐赠批次。
    const basicRows = [
      { icon: UserRound, label: "姓名", value: profile?.name ?? "", editable: true },
      { icon: Phone, label: "手机号", value: profile?.phone ?? "", editable: false },
      { icon: Mail, label: "邮箱", value: profile?.email ?? "", editable: true },
      { icon: IdCard, label: "身份证号", value: maskIdCard(profile?.idCard ?? ""), editable: false },
      { icon: MessageCircle, label: "微信号", value: profile?.wechat ?? "", editable: true },
      { icon: Users, label: "性别", value: profile?.gender ?? "", editable: true },
      { icon: CalendarClock, label: "年龄", value: profile?.age ?? "", editable: true },
      { icon: Factory, label: "行业", value: profile?.industry ?? "", editable: true },
      { icon: CalendarDays, label: "首次捐赠批次", value: profile?.firstBatch ?? "", editable: false },
    ];

    if (editingProfile) {
      return (
        <form action={saveProfile} className="panel profile-card">
          {saveError ? (
            <p className="profile-error">
              {saveError === "invalid"
                ? "填写的格式有误，请检查姓名、邮箱、微信号、年龄与行业后再保存。"
                : "保存失败，请稍后重试。"}
            </p>
          ) : null}
          <p className="profile-section">基本信息</p>
          <div className="profile-field">
            <span className="profile-field-label">姓名</span>
            <input className="profile-text" name="name" defaultValue={profile?.name ?? ""} maxLength={20} placeholder="请输入姓名" />
          </div>
          <div className="profile-field">
            <span className="profile-field-label">手机号（登录账号，在「设置-账号信息」中修改）</span>
            <input className="profile-text" value={profile?.phone ?? ""} readOnly disabled tabIndex={-1} />
          </div>
          <div className="profile-field">
            <span className="profile-field-label">邮箱</span>
            <input className="profile-text" name="email" defaultValue={profile?.email ?? ""} maxLength={50} placeholder="用于接收通知" />
          </div>
          <div className="profile-field">
            <span className="profile-field-label">微信号</span>
            <input className="profile-text" name="wechat" defaultValue={profile?.wechat ?? ""} maxLength={30} placeholder="微信号" />
          </div>
          <div className="profile-field">
            <span className="profile-field-label">性别</span>
            <div className="profile-options">
              {options?.gender.map((item) => (
                <label key={item} className="profile-option">
                  <input type="radio" name="gender" value={item} defaultChecked={profile?.gender === item} />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="profile-field">
            <span className="profile-field-label">年龄</span>
            <input className="profile-text" name="age" defaultValue={profile?.age ?? ""} maxLength={20} placeholder="如 35 岁 / 30-40 岁" />
          </div>
          <div className="profile-field">
            <span className="profile-field-label">行业</span>
            <input className="profile-text" name="industry" defaultValue={profile?.industry ?? ""} maxLength={20} placeholder="所在行业" />
          </div>

          <p className="profile-section">职业与兴趣</p>
          <div className="profile-field">
            <span className="profile-field-label">所在地</span>
            <div className="profile-options">
              {options?.location.map((item) => (
                <label key={item} className="profile-option">
                  <input
                    type="radio"
                    name="location"
                    value={item}
                    checked={locationChoice === item}
                    onChange={() => {
                      setLocationChoice(item);
                      setCustomCity("");
                    }}
                  />
                  <span>{item}</span>
                </label>
              ))}
              {customCityOpen ? (
                <span className="profile-custom">
                  <input
                    name="locationCustom"
                    value={customCity}
                    maxLength={12}
                    placeholder="输入城市"
                    onChange={(event) => {
                      // 只允许汉字/字母/数字与 · - 空格，避免提交后才被服务端拒掉。
                      const next = event.target.value.replace(/[^\u4e00-\u9fa5A-Za-z0-9·\- ]/g, "");
                      setCustomCity(next);
                      setLocationChoice("");
                    }}
                  />
                  <button
                    type="button"
                    aria-label="关闭自填城市"
                    onClick={() => {
                      setCustomCityOpen(false);
                      setCustomCity("");
                    }}
                  >
                    <X size={12} aria-hidden />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="profile-option profile-option-add"
                  aria-label="自填城市"
                  onClick={() => setCustomCityOpen(true)}
                >
                  <Plus size={13} aria-hidden />
                </button>
              )}
            </div>
          </div>
          <div className="profile-field">
            <span className="profile-field-label">兴趣爱好</span>
            <div className="profile-options">
              {options?.interests.map((item) => (
                <label key={item} className="profile-option">
                  <input
                    type="checkbox"
                    name="interests"
                    value={item}
                    defaultChecked={interests.includes(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="profile-field">
            <span className="profile-field-label">职业</span>
            <div className="profile-options">
              {options?.occupation.map((item) => (
                <label key={item} className="profile-option">
                  <input
                    type="radio"
                    name="occupation"
                    value={item}
                    defaultChecked={profile?.occupation === item}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="profile-field">
            <span className="profile-field-label">参与意愿</span>
            <div className="profile-options">
              {options?.willingness.map((item) => (
                <label key={item} className="profile-option">
                  <input
                    type="radio"
                    name="willingness"
                    value={item}
                    defaultChecked={profile?.willingness === item}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="profile-actions">
            <ProfileSubmitButton success={savedFlash === "profile"}>保存</ProfileSubmitButton>
            <button type="button" className="action" onClick={() => setEditingProfile(false)}>
              取消
            </button>
          </div>
        </form>
      );
    }

    return (
      <section className="panel profile-card">
        {saveError ? (
          <p className="profile-error">
            {saveError === "invalid"
              ? "填写的格式有误，请检查姓名、邮箱、微信号、年龄与行业后再保存。"
              : "保存失败，请稍后重试。"}
          </p>
        ) : null}

        <p className="profile-section">基本信息</p>
        <dl className="profile-rows">
          {basicRows.map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <dt>
                <Icon size={14} aria-hidden />
                {label}
              </dt>
              <dd className={value ? "" : "muted"}>{value || "未填写"}</dd>
            </div>
          ))}
        </dl>

        <p className="profile-section">职业与兴趣</p>
        <dl className="profile-rows">
          <div>
            <dt>
              <MapPin size={14} aria-hidden />
              所在地
            </dt>
            <dd className={profile?.location ? "" : "muted"}>{profile?.location || "未填写"}</dd>
          </div>
          <div>
            <dt>
              <Briefcase size={14} aria-hidden />
              职业
            </dt>
            <dd className={profile?.occupation ? "" : "muted"}>{profile?.occupation || "未填写"}</dd>
          </div>
          <div>
            <dt>
              <HeartHandshake size={14} aria-hidden />
              参与意愿
            </dt>
            <dd className={profile?.willingness ? "" : "muted"}>{profile?.willingness || "未填写"}</dd>
          </div>
          <div className="profile-interests">
            <dt>
              <Heart size={14} aria-hidden />
              兴趣爱好
            </dt>
            <dd>
              {interests.length ? (
                <span className="profile-chips">
                  {interests.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </span>
              ) : (
                <span className="muted">未填写</span>
              )}
            </dd>
          </div>
        </dl>

        <p className="profile-note">修改手机号请前往「设置 - 账号信息」（需验证登录密码）；身份证号与首次捐赠批次由机构维护，如需变更请联系运营。</p>

        <div className="profile-actions">
          <button
            type="button"
            className="action primary"
            onClick={() => {
              // 自填过的城市不在候选列表里，此时直接进自填态。
              const known = options?.location.includes(profile?.location ?? "");
              setLocationChoice(known ? profile?.location ?? "" : "");
              setCustomCity(known ? "" : profile?.location ?? "");
              setCustomCityOpen(!known && Boolean(profile?.location));
              setEditingProfile(true);
            }}
          >
            编辑档案
          </button>
        </div>
      </section>
    );
  }

  // 机构还没录入捐赠记录时的统一提示。
  function emptyNotice() {
    return (
      <section className="panel empty-notice">
        <Image src="/mascot/mascot.webp" alt="" width={640} height={640} className="mascot" />
        <h2>暂未关联捐赠记录</h2>
        <p>
          当前账号（{donorId}
          {data?.donorPhone ? ` · ${data.donorPhone}` : ""}）还没有关联到捐赠记录。
          <br />
          机构录入记录后，刷新本页即可看到；
          <br />
          下一份好事，等你一起。
        </p>
      </section>
    );
  }

  // 发票汇总：票据可获取的捐赠记录也作为一种材料类型在「我的证书与材料」中展示（数据来自 01 表票据附件）。
  const invoiceItems: DonorMaterial[] = records
    .filter((record) => record.fileAvailable)
    .map((record) => ({
      id: record.id,
      type: "发票",
      relatedRecordId: record.id,
      status: "已开具",
      fileName: record.fileName || `${record.id} 捐赠票据`,
      fileAvailable: true,
      fileToken: "",
      link: "",
      batch: record.batch,
      project: record.project,
    }));

  // 材料按类型分组，组内按关联捐赠记录的批次排序（材料表本身没有时间字段）。
  const materialGroups = (() => {
    const map = new Map<string, DonorMaterial[]>();
    for (const material of [...materials, ...invoiceItems]) {
      const key = material.type || "其他材料";
      const list = map.get(key) ?? [];
      list.push(material);
      map.set(key, list);
    }
    // 无批次的材料（未关联记录）统一排在最后，不参与前后颠倒。
    const byBatch = (list: DonorMaterial[]) =>
      [...list].sort((a, b) => {
        const keyA = batchKey(a.batch);
        const keyB = batchKey(b.batch);
        if (!keyA && !keyB) return a.id.localeCompare(b.id);
        if (!keyA) return 1;
        if (!keyB) return -1;
        if (keyA === keyB) return a.id.localeCompare(b.id);
        return materialDesc ? keyB - keyA : keyA - keyB;
      });
    return [...map.entries()]
      .map(([name, list]) => ({ name, items: byBatch(list) }))
      .sort((a, b) => {
        const order = MATERIAL_TYPE_ORDER.indexOf(a.name);
        const other = MATERIAL_TYPE_ORDER.indexOf(b.name);
        if (order === -1 && other === -1) return a.name.localeCompare(b.name);
        if (order === -1) return 1;
        if (other === -1) return -1;
        return order - other;
      });
  })();

  function certificates() {
    if (noRecords) return emptyNotice();
    if (!materials.length && !invoiceItems.length) return <section className="panel"><p>暂无证书与材料。</p></section>;
    const visibleGroups = materialCategory
      ? materialGroups.filter((group) => group.name === materialCategory)
      : materialGroups;
    return (
      <>
        <div className="material-chips" role="tablist" aria-label="材料分类">
          <button
            type="button"
            role="tab"
            aria-selected={!materialCategory}
            className={`material-chip${materialCategory ? "" : " active"}`}
            onClick={() => setMaterialCategory("")}
          >
            全部 <em>{materials.length + invoiceItems.length}</em>
          </button>
          {materialGroups.map((group) => (
            <button
              key={group.name}
              type="button"
              role="tab"
              aria-selected={materialCategory === group.name}
              className={`material-chip${materialCategory === group.name ? " active" : ""}`}
              onClick={() => setMaterialCategory(group.name)}
            >
              {group.name} <em>{group.items.length}</em>
            </button>
          ))}
        </div>

        {visibleGroups.map((group) => (
          <section className="panel" key={group.name}>
            <div className="material-group-head">
              <h3 className="material-group-title">
                {group.name}
                <em>{group.items.length}</em>
              </h3>
              <button
                type="button"
                className="material-sort"
                onClick={() => setMaterialDesc((value) => !value)}
                aria-label={materialDesc ? "当前最新在前，点击改为最早在前" : "当前最早在前，点击改为最新在前"}
              >
                {materialDesc ? "最新在前" : "最早在前"}
              </button>
            </div>
            <ul className="materials">
              {group.items.map((material) => (
                <li key={material.id}>
                  <strong>{material.fileName || material.type || material.id}</strong>
                  <small>
                    {[batchLabel(material.batch), material.project, material.status]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {/* 附件与网页链接兼容：有附件走站内代理，有链接直接外跳（发票走记录票据接口）。 */}
                  {material.fileAvailable ? (
                    <a
                      className="action"
                      href={fileHref(material.type === "发票" ? "record" : "material", material.id)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      打开{material.type || "材料"}
                    </a>
                  ) : null}
                  {material.link ? (
                    <a className="action" href={material.link} target="_blank" rel="noreferrer">
                      网页
                    </a>
                  ) : null}
                  {!material.fileAvailable && !material.link ? <small>暂未提供。</small> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>
    );
  }

  function journey() {
    if (noRecords) return emptyNotice();
    if (!journeyList.length) return <section className="panel"><p>暂无捐赠经历。</p></section>;
    return (
      <section className="panel">
        <ul className="materials">
          {journeyList.map((item) => (
            <li key={item.name}>
              <strong>{item.name}</strong>
              <small>
                {[...item.years].sort().reverse().join(" / ")} 年 · 参与 {item.count} 次
              </small>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // 设置：账号信息与密码维护入口。
  function settings() {
    return (
      <>
        <h1>设置</h1>
        <section className="panel">
          <ul className="settings-list">
            <li>
              <Link className="settings-row" href="/change-password">
                <span className="settings-icon" aria-hidden>
                  <KeyRound size={18} />
                </span>
                <span className="settings-text">
                  <strong>修改密码</strong>
                  <small>更新登录密码，保障账户安全</small>
                </span>
                <ChevronRight className="settings-arrow" size={18} aria-hidden />
              </Link>
            </li>
            <li>
              {accountOpen ? (
                <div className="account-card">
                  <div className="account-head">
                    <span className="settings-text">
                      <strong>账号信息</strong>
                      <small>姓名可直接修改；换手机号需验证当前登录密码</small>
                    </span>
                    <button
                      type="button"
                      className="account-close"
                      onClick={() => {
                        setAccountOpen(false);
                        setEditingName(false);
                        setEditingPhone(false);
                      }}
                    >
                      收起
                    </button>
                  </div>

                  {editingName ? (
                    <form action={saveName}>
                      <label className="name-field">
                        <span>姓名</span>
                        <input
                          name="name"
                          defaultValue={donorName}
                          maxLength={20}
                          placeholder="请输入姓名（留空则显示账号编号）"
                          autoFocus
                        />
                      </label>
                      {nameError ? (
                        <p className="profile-error">
                          {nameError === "invalid" ? "姓名只能包含汉字、字母、数字，最多 20 个字符。" : "保存失败，请稍后重试。"}
                        </p>
                      ) : null}
                      <div className="name-actions">
                        <ProfileSubmitButton pendingText="保存中…" success={savedFlash === "name"}>保存</ProfileSubmitButton>
                        <button type="button" className="action" onClick={() => setEditingName(false)}>
                          取消
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="account-item">
                      <span className="account-item-text">
                        <strong>姓名</strong>
                        <small>{donorName || "未填写"}</small>
                      </span>
                      <button type="button" className="action" onClick={() => setEditingName(true)}>
                        修改
                      </button>
                    </div>
                  )}

                  {editingPhone ? (
                    <form action={changePhone}>
                      <label className="name-field">
                        <span>
                          新手机号
                          {phoneInputInvalid && <span className="name-field-hint">请填写11位数字</span>}
                        </span>
                        <input
                          name="phone"
                          inputMode="numeric"
                          autoComplete="tel"
                          maxLength={11}
                          placeholder="请输入 11 位新手机号"
                          required
                          value={phoneValue}
                          className={phoneInputInvalid ? "field-invalid" : undefined}
                          onChange={(event) => setPhoneValue(event.target.value.replace(/\D/g, ""))}
                        />
                      </label>
                      <label className="name-field">
                        <span>当前登录密码</span>
                        <input
                          name="current"
                          type="password"
                          autoComplete="current-password"
                          placeholder="修改手机号需验证密码"
                          required
                        />
                      </label>
                      {phoneError ? (
                        <p className="profile-error">
                          {phoneError === "invalid"
                            ? "请填写正确的 11 位手机号。"
                            : phoneError === "password"
                              ? "当前密码不正确，请重新输入。"
                              : phoneError === "exists"
                                ? "该手机号已被其他账号使用。"
                                : "保存失败，请稍后重试。"}
                        </p>
                      ) : null}
                      <div className="name-actions">
                        <ProfileSubmitButton pendingText="保存中…" success={savedFlash === "phone"}>确认修改</ProfileSubmitButton>
                        <button
                          type="button"
                          className="action"
                          onClick={() => {
                            setEditingPhone(false);
                            setPhoneValue("");
                          }}
                        >
                          取消
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="account-item">
                      <span className="account-item-text">
                        <strong>手机号</strong>
                        <small>{data?.donorPhone || "未填写"} · 用于登录</small>
                      </span>
                      <button
                        type="button"
                        className="action"
                        onClick={() => {
                          setPhoneValue(data?.profile?.phone ?? "");
                          setEditingPhone(true);
                        }}
                      >
                        修改
                      </button>
                    </div>
                  )}

                  <div className="account-item">
                    <span className="account-item-text">
                      <strong>账号</strong>
                      <small>{donorId} · 由机构维护，不可修改</small>
                    </span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="settings-row settings-row-button"
                  onClick={() => setAccountOpen(true)}
                >
                  <span className="settings-icon alt" aria-hidden>
                    <UserRound size={18} />
                  </span>
                  <span className="settings-text">
                    <strong>账号信息</strong>
                    <small>
                      姓名 {donorName || "未填写"} · 账号 {donorId}
                      {data?.donorPhone ? ` · ${data.donorPhone}` : ""}
                    </small>
                  </span>
                  <ChevronRight className="settings-arrow" size={18} aria-hidden />
                </button>
              )}
            </li>
            <li>
              <form action={signOut}>
                <button className="settings-row settings-row-danger" type="submit">
                  <span className="settings-icon danger" aria-hidden>
                    <LogOut size={18} />
                  </span>
                  <span className="settings-text">
                    <strong>退出登录</strong>
                    <small>退出当前账号，回到登录页</small>
                  </span>
                  <ChevronRight className="settings-arrow" size={18} aria-hidden />
                </button>
              </form>
            </li>
          </ul>
          <p className="login-hint">以上均为虚构资料，仅用于界面演示；正式身份核验方案待确认。</p>
        </section>
      </>
    );
  }

  function loginPrompt(title: string) {
    return (
      <section className="panel identity-panel">
        <UserRound size={28} aria-hidden />
        <h1>{title}</h1>
        <p>当前未登录。登录后即可查看你的捐赠记录、票据与证书材料。</p>
        <Link className="identity-primary" href="/login">
          前往登录
        </Link>
      </section>
    );
  }

  return (
    <div className="shell">
      <main>
        {detail && (
          <button className="back" onClick={() => setDetail(null)}>
            <ArrowLeft size={18} />
            返回
          </button>
        )}
        {detail?.kind === "record" ? (
          <>
            <h1>捐赠详情</h1>
            <section className="panel">
              <h2 className="detail-title">{detail.record.project || "未命名项目"}</h2>
              <p className="progress-note">{progressSentence(detail.record)}</p>
              <dl>
                <div>
                  <dt>捐赠批次</dt>
                  <dd>{batchLabel(detail.record.batch) || "未标注"}</dd>
                </div>
                <div>
                  <dt>记录编号</dt>
                  <dd>{detail.record.id}</dd>
                </div>
                <div>
                  <dt>捐赠金额</dt>
                  <dd>{money(detail.record.amount)}</dd>
                </div>
                <div>
                  <dt>开票状态</dt>
                  <dd>{invoiceState(detail.record)}</dd>
                </div>
              </dl>
              <h3>捐赠票据</h3>
              {detail.record.fileAvailable ? (
                <div className="file-chip">
                  <span className="fico">
                    <ReceiptText size={17} aria-hidden />
                  </span>
                  <span className="fname">
                    <strong>{detail.record.fileName || `${detail.record.id} 捐赠票据`}</strong>
                    <small>已开具</small>
                  </span>
                  <a className="action" href={fileHref("record", detail.record.id)} target="_blank" rel="noreferrer">
                    打开
                  </a>
                </div>
              ) : (
                <p>票据暂未提供。</p>
              )}
              <h3>捐赠协议</h3>
              {(() => {
                // 协议类材料全部展示：捐赠协议、委托协议等各占一条，标题用材料文件名区分。
                const agreements = agreementsFor(detail.record).filter((item) => item.fileAvailable || item.link);
                if (!agreements.length) return <p>协议暂未提供。</p>;
                return (
                  <div>
                    {agreements.map((agreement) => (
                      <div className="file-chip" key={agreement.id}>
                        <span className="fico">
                          <FileSignature size={17} aria-hidden />
                        </span>
                        <span className="fname">
                          <strong>{agreement.fileName || agreement.type || "捐赠协议"}</strong>
                          <small>{agreement.fileAvailable ? "可获取" : "网页版"}</small>
                        </span>
                        {agreement.fileAvailable ? (
                          <a className="action" href={fileHref("material", agreement.id)} target="_blank" rel="noreferrer">
                            打开
                          </a>
                        ) : null}
                        {agreement.link ? (
                          <a className="action" href={agreement.link} target="_blank" rel="noreferrer">
                            网页
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                );
              })()}
              <h3>项目报告</h3>
              {(() => {
                const reports = reportsFor(detail.record);
                // 附件与网页链接两种形式兼容：有附件走站内代理打开，有链接直接外跳，可并存。
                const available = reports.filter((report) => report.fileAvailable || report.link);
                if (!available.length) return <p>项目报告暂未提供。</p>;
                return (
                  <div>
                    {available.map((report) => (
                      <div className="file-chip" key={report.id}>
                        <span className="fico">
                          {report.fileAvailable ? <FileText size={17} aria-hidden /> : <Link2 size={17} aria-hidden />}
                        </span>
                        <span className="fname">
                          <strong>{report.fileName || "项目报告"}</strong>
                          <small>{report.fileAvailable ? "可获取" : "网页版"}</small>
                        </span>
                        {report.fileAvailable ? (
                          <a className="action" href={fileHref("material", report.id)} target="_blank" rel="noreferrer">
                            打开
                          </a>
                        ) : null}
                        {report.link ? (
                          <a className="action" href={report.link} target="_blank" rel="noreferrer">
                            网页
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </section>
          </>
        ) : detail?.kind === "certificates" ? (
          guest ? (
            loginPrompt("登录后查看证书与材料")
          ) : (
            <>
              <h1>我的证书与材料</h1>
              {certificates()}
            </>
          )
        ) : detail?.kind === "journey" ? (
          guest ? (
            loginPrompt("登录后查看捐赠经历")
          ) : (
            <>
              <h1>捐赠经历</h1>
              {journey()}
            </>
          )
        ) : detail?.kind === "registrations" ? (
          guest ? (
            loginPrompt("登录后查看我的活动")
          ) : (
            <>
              <h1>我的活动</h1>
              {myActivities()}
            </>
          )
        ) : detail?.kind === "profile" ? (
          guest ? (
            loginPrompt("登录后查看我的档案")
          ) : (
            <>
              <h1>我的档案</h1>
              {profileDetail()}
            </>
          )
        ) : detail?.kind === "settings" ? (
          guest ? (
            loginPrompt("登录后查看设置")
          ) : (
            settings()
          )
        ) : tab === "home" ? (
          <>
            <section className="carousel-section">
              <div className="carousel" ref={trackRef} onScroll={syncSlide} aria-label="捐赠人故事">
                {impactSlides.map((slide, index) => (
                  <article className="slide" key={slide.label}>
                    <Image
                      src={slide.src}
                      alt={slide.alt}
                      width={2500}
                      height={2000}
                      sizes="(max-width: 660px) 92vw, 640px"
                      priority={index === 0}
                    />
                  </article>
                ))}
              </div>
              <div className="carousel-dots">
                {impactSlides.map((slide, index) => (
                  <button
                    key={slide.label}
                    type="button"
                    aria-label={`查看${slide.label}`}
                    aria-current={slideIndex === index}
                    onClick={() => goToSlide(index)}
                  />
                ))}
              </div>
            </section>

            <div className="shortcuts">
              <button onClick={() => navigate("history")}>
                <HeartHandshake aria-hidden />
                <span className="label">查票据</span>
                <small>找到某次捐赠的票据</small>
              </button>
              <button onClick={() => setDetail({ kind: "certificates" })}>
                <Award aria-hidden />
                <span className="label">找证书</span>
                <small>查看证书与项目材料</small>
              </button>
            </div>

            <Link className="activity-entry" href="/activity?from=home">
              <span className="activity-entry-icon" aria-hidden>
                <CalendarDays size={19} />
              </span>
              <span className="settings-text">
                <strong>活动报名</strong>
                <small>报名下一场公益活动</small>
              </span>
              <ChevronRight className="settings-arrow" size={18} aria-hidden />
            </Link>
          </>
        ) : tab === "history" ? (
          guest ? (
            loginPrompt("登录后查看捐赠与发票")
          ) : noRecords ? (
            <>
              <h1>捐赠与发票</h1>
              {emptyNotice()}
            </>
          ) : (
          <>
            <h1>捐赠与发票</h1>
            <div className="filters">
              <label>
                年份
                <select value={year} onChange={(event) => setYear(event.target.value)}>
                  <option value="">全部年份</option>
                  {years.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>
                开票状态
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="">全部状态</option>
                  {INVOICE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {visible.length ? (
              list(visible, { byYear: true })
            ) : (
              <section className="panel">
                <p>没有符合筛选条件的记录。</p>
                <button className="action" onClick={() => { setYear(""); setStatus(""); }}>
                  清除筛选
                </button>
              </section>
            )}
          </>
          )
        ) : guest ? (
          loginPrompt("登录后查看个人中心")
        ) : (
          <>
            <section className="hero profile-banner">
              <p className="kicker">A BETTER COMMUNITY</p>
              <h1>
                一起，把<span className="mark">好事</span>做出来。
              </h1>
              <p>
                谢谢你，让善意抵达需要的地方。
                <br />
                a better community，从每一次同行开始。
              </p>
              <div className="hero-note" aria-hidden>
                <span>MAKE</span>
                <span>GOOD</span>
                <span>HAPPEN</span>
              </div>
            </section>
            <section className="identity-panel">
              <div className="identity-head">
                <span className="identity-avatar" aria-hidden>
                  {(donorName || donorId).slice(0, 1)}
                </span>
                <div className="identity-text">
                  <strong>{donorName || donorId}</strong>
                  {data?.donorPhone ? <span className="identity-phone">{data.donorPhone}</span> : null}
                </div>
              </div>
              <div className="stats">
                <div>
                  <b>{records.length}</b>
                  <span>累计捐赠次数</span>
                </div>
                <div>
                  <b>{certificateCount}</b>
                  <span>获得证书</span>
                </div>
                <div>
                  <b>{noRecords ? "¥0" : money(totalAmount)}</b>
                  <span>累计金额</span>
                </div>
              </div>
            </section>
            <div className="entry-grid">
              <button onClick={() => setDetail({ kind: "certificates" })}>
                <span className="entry-icon" aria-hidden>
                  <Award size={20} />
                </span>
                <strong>我的证书与材料</strong>
                <small>查看与下载</small>
              </button>
              <button onClick={() => setDetail({ kind: "journey" })}>
                <span className="entry-icon alt" aria-hidden>
                  <HeartHandshake size={20} />
                </span>
                <strong>捐赠经历</strong>
                <small>{journeyList.length} 个公益项目</small>
              </button>
              <button onClick={() => setDetail({ kind: "profile" })}>
                <span className="entry-icon third" aria-hidden>
                  <UserRound size={20} />
                </span>
                <strong>我的档案</strong>
                <small>个人信息与职业</small>
              </button>
              <button onClick={() => setDetail({ kind: "registrations" })}>
                <span className="entry-icon fourth" aria-hidden>
                  <CalendarDays size={20} />
                </span>
                <strong>我的活动</strong>
                <small>{registrations.length ? `已报名 ${registrations.length} 场` : "查看报名历史"}</small>
              </button>
            </div>
            <button className="settings-entry" onClick={() => setDetail({ kind: "settings" })}>
              <span className="settings-icon" aria-hidden>
                <Settings size={18} />
              </span>
              <span className="settings-text">
                <strong>设置</strong>
                <small>账号信息与密码</small>
              </span>
              <ChevronRight className="settings-arrow" size={18} aria-hidden />
            </button>
          </>
        )}
        <details className="help">
          <summary>需要帮助？</summary>
          <p>若记录或材料有疑问，可联系项目运营。正式联系渠道待确认。</p>
        </details>
      </main>
      <nav aria-label="主导航">
        <NavPill activeKey={tab} />
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => navigate(id)} aria-current={tab === id ? "page" : undefined}>
            <Icon size={20} aria-hidden />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

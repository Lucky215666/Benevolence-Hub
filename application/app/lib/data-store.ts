import { deflateSync } from "node:zlib";
import type {
  Activity,
  DonationRecord,
  DonorData,
  DonorMaterial,
  DonorProfile,
  Registration,
  UserRow,
} from "./types";
import { hashPassword, maskPhone } from "./password";
import { batchKey } from "./batch";

// 演示版数据层：全部业务数据驻留在服务进程内存中，重启后恢复为初始演示数据。
// 对上保持与正式数据层相同的函数签名，页面与服务端动作无需感知数据来源，
// 后续接入真实存储时只需替换本文件实现。

// 登录页一键快捷入口。只保留两个入口账号，其余账号在登录页以「手机号 + 初始密码」清单提示。
export const DEMO_DONOR_IDS = ["001", "002"] as const;

// 对外开放的演示账号手机号段：139000000xx。
const PUBLIC_PHONE_PATTERN = /^139000000\d{2}$/;

// 登录页展示的演示账号清单：账号编号 + 手机号 + 初始密码。
export type DemoAccount = { account: string; phone: string; password: string };

// 档案字段的可选值。
export type ProfileFieldOptions = {
  gender: string[];
  location: string[];
  interests: string[];
  occupation: string[];
  willingness: string[];
};

// 活动社群二维码附件信息。
export type QrAttachment = { name: string; token: string };

// ── 内存演示数据 ──────────────────────────────────────────────────────

// 用户行 = 登录凭证 + 完整档案字段；plainPassword 仅用于登录页演示清单展示。
type MockUser = UserRow & {
  email: string;
  idCard: string;
  wechat: string;
  gender: string;
  age: string;
  industry: string;
  firstBatch: string;
  location: string;
  interests: string[];
  occupation: string;
  willingness: string;
  plainPassword: string;
};

type MockRecord = DonationRecord & { donorId: string };
type MockMaterial = Omit<DonorMaterial, "batch" | "project"> & { donorId: string };

const store: {
  users: MockUser[];
  records: MockRecord[];
  materials: MockMaterial[];
  registrations: Registration[];
} = { users: [], records: [], materials: [], registrations: [] };

type SeedUser = Omit<MockUser, "password" | "plainPassword"> & { initialPassword: string };

const SEED_USERS: SeedUser[] = [
  {
    recordId: "mock-user-001",
    account: "001",
    name: "王雅琴",
    phone: "13900000001",
    needChange: false,
    email: "wangyaqin@example.com",
    idCard: "",
    wechat: "wangyq2024",
    gender: "女",
    age: "31-45",
    industry: "金融",
    firstBatch: "2025年春",
    location: "上海",
    interests: ["户外运动", "读书"],
    occupation: "企业管理者",
    willingness: "每次活动都参加",
    initialPassword: "000001",
  },
  {
    recordId: "mock-user-002",
    account: "002",
    name: "陈志远",
    phone: "13900000002",
    needChange: false,
    email: "",
    idCard: "",
    wechat: "chenzy_hz",
    gender: "男",
    age: "46-60",
    industry: "教育",
    firstBatch: "2025年秋",
    location: "杭州",
    interests: ["环保", "摄影"],
    occupation: "教师",
    willingness: "视情况参加",
    initialPassword: "000002",
  },
  {
    recordId: "mock-user-003",
    account: "003",
    name: "林晓萌",
    phone: "13900000003",
    needChange: true,
    email: "",
    idCard: "",
    wechat: "",
    gender: "女",
    age: "",
    industry: "",
    firstBatch: "2026年春",
    location: "",
    interests: [],
    occupation: "",
    willingness: "",
    initialPassword: "000003",
  },
  {
    recordId: "mock-user-004",
    account: "004",
    name: "周文彬",
    phone: "13900000004",
    needChange: true,
    email: "",
    idCard: "",
    wechat: "",
    gender: "男",
    age: "",
    industry: "",
    firstBatch: "2026年春",
    location: "苏州",
    interests: ["跑步"],
    occupation: "医生",
    willingness: "",
    initialPassword: "000004",
  },
];

const SEED_RECORDS: MockRecord[] = [
  // 001 王雅琴：老捐赠人，批次跨度大，票据齐全度不一。
  { donorId: "001", id: "J-001", project: "乡村儿童阅读计划", batch: "2025年春", amount: 1000, invoiceStatus: "已开票", fileName: "捐赠票据-J-001.pdf", fileAvailable: true, fileToken: "mock-ticket-J-001" },
  { donorId: "001", id: "J-002", project: "河流净滩行动", batch: "2025年春", amount: 500, invoiceStatus: "已开票", fileName: "捐赠票据-J-002.pdf", fileAvailable: true, fileToken: "mock-ticket-J-002" },
  { donorId: "001", id: "J-003", project: "乡村儿童阅读计划", batch: "2025年秋", amount: 1000, invoiceStatus: "已开票", fileName: "捐赠票据-J-003.pdf", fileAvailable: true, fileToken: "mock-ticket-J-003" },
  { donorId: "001", id: "J-004", project: "困境女性赋能计划", batch: "2025年秋", amount: 2000, invoiceStatus: "已开票", fileName: "捐赠票据-J-004.pdf", fileAvailable: true, fileToken: "mock-ticket-J-004" },
  { donorId: "001", id: "J-005", project: "乡村科学课堂", batch: "2026年春", amount: 1500, invoiceStatus: "已开票", fileName: "捐赠票据-J-005.pdf", fileAvailable: true, fileToken: "mock-ticket-J-005" },
  { donorId: "001", id: "J-006", project: "社区老人陪伴计划", batch: "2026年秋", amount: 800, invoiceStatus: "未开票", fileName: "", fileAvailable: false, fileToken: "" },
  // 002 陈志远。
  { donorId: "002", id: "J-007", project: "社区老人陪伴计划", batch: "2025年春", amount: 200, invoiceStatus: "已开票", fileName: "", fileAvailable: false, fileToken: "" },
  { donorId: "002", id: "J-008", project: "河流净滩行动", batch: "2025年秋", amount: 300, invoiceStatus: "已开票", fileName: "捐赠票据-J-008.pdf", fileAvailable: true, fileToken: "mock-ticket-J-008" },
  { donorId: "002", id: "J-009", project: "乡村儿童阅读计划", batch: "2026年春", amount: 500, invoiceStatus: "开票中", fileName: "捐赠票据-J-009.pdf", fileAvailable: true, fileToken: "mock-ticket-J-009" },
  { donorId: "002", id: "J-010", project: "困境女性赋能计划", batch: "2026年秋", amount: 1200, invoiceStatus: "未开票", fileName: "", fileAvailable: false, fileToken: "" },
  // 003 林晓萌：新捐赠人。
  { donorId: "003", id: "J-011", project: "乡村科学课堂", batch: "2026年春", amount: 600, invoiceStatus: "已开票", fileName: "捐赠票据-J-011.pdf", fileAvailable: true, fileToken: "mock-ticket-J-011" },
  { donorId: "003", id: "J-012", project: "乡村儿童阅读计划", batch: "2026年秋", amount: 400, invoiceStatus: "未开票", fileName: "", fileAvailable: false, fileToken: "" },
  // 004 周文彬。
  { donorId: "004", id: "J-013", project: "社区老人陪伴计划", batch: "2026年春", amount: 1000, invoiceStatus: "已开票", fileName: "捐赠票据-J-013.pdf", fileAvailable: true, fileToken: "mock-ticket-J-013" },
  { donorId: "004", id: "J-014", project: "乡村儿童阅读计划", batch: "2026年春", amount: 500, invoiceStatus: "已开票", fileName: "捐赠票据-J-014.pdf", fileAvailable: true, fileToken: "mock-ticket-J-014" },
  { donorId: "004", id: "J-015", project: "河流净滩行动", batch: "2026年秋", amount: 300, invoiceStatus: "开票中", fileName: "捐赠票据-J-015.pdf", fileAvailable: true, fileToken: "mock-ticket-J-015" },
  { donorId: "004", id: "J-016", project: "困境女性赋能计划", batch: "2026年秋", amount: 1000, invoiceStatus: "未开票", fileName: "", fileAvailable: false, fileToken: "" },
];

const SEED_MATERIALS: MockMaterial[] = [
  { donorId: "001", id: "M-001", type: "捐赠证书", relatedRecordId: "J-001", status: "已发放", fileName: "捐赠证书-J-001.pdf", fileAvailable: true, fileToken: "mock-doc-M-001", link: "" },
  { donorId: "001", id: "M-002", type: "捐赠协议", relatedRecordId: "J-001", status: "已签署", fileName: "捐赠协议-J-001.pdf", fileAvailable: true, fileToken: "mock-doc-M-002", link: "" },
  { donorId: "001", id: "M-003", type: "捐赠证书", relatedRecordId: "J-003", status: "已发放", fileName: "捐赠证书-J-003.pdf", fileAvailable: true, fileToken: "mock-doc-M-003", link: "" },
  { donorId: "001", id: "M-004", type: "捐赠证书", relatedRecordId: "J-005", status: "已发放", fileName: "捐赠证书-J-005.pdf", fileAvailable: true, fileToken: "mock-doc-M-004", link: "" },
  { donorId: "001", id: "M-005", type: "项目报告", relatedRecordId: "J-005", status: "已发布", fileName: "项目报告-乡村科学课堂-2026春.pdf", fileAvailable: true, fileToken: "mock-doc-M-005", link: "https://example.com/reports/science-class-2026" },
  { donorId: "002", id: "M-006", type: "捐赠证书", relatedRecordId: "J-008", status: "已发放", fileName: "捐赠证书-J-008.pdf", fileAvailable: true, fileToken: "mock-doc-M-006", link: "" },
  { donorId: "002", id: "M-007", type: "项目报告", relatedRecordId: "J-009", status: "已发布", fileName: "项目报告-乡村儿童阅读计划-2026春.pdf", fileAvailable: true, fileToken: "mock-doc-M-007", link: "https://example.com/reports/reading-plan-2026" },
  { donorId: "002", id: "M-008", type: "捐赠协议", relatedRecordId: "J-009", status: "已签署", fileName: "捐赠协议-J-009.pdf", fileAvailable: true, fileToken: "mock-doc-M-008", link: "" },
  { donorId: "003", id: "M-009", type: "捐赠证书", relatedRecordId: "J-011", status: "已发放", fileName: "捐赠证书-J-011.pdf", fileAvailable: true, fileToken: "mock-doc-M-009", link: "" },
  { donorId: "004", id: "M-010", type: "捐赠证书", relatedRecordId: "J-013", status: "已发放", fileName: "捐赠证书-J-013.pdf", fileAvailable: true, fileToken: "mock-doc-M-010", link: "" },
  { donorId: "004", id: "M-011", type: "捐赠协议", relatedRecordId: "J-013", status: "已签署", fileName: "捐赠协议-J-013.pdf", fileAvailable: true, fileToken: "mock-doc-M-011", link: "" },
  { donorId: "004", id: "M-012", type: "捐赠证书", relatedRecordId: "J-014", status: "已发放", fileName: "捐赠证书-J-014.pdf", fileAvailable: true, fileToken: "mock-doc-M-012", link: "" },
  { donorId: "004", id: "M-013", type: "项目报告", relatedRecordId: "J-013", status: "已发布", fileName: "", fileAvailable: false, fileToken: "", link: "https://example.com/reports/companion-2026" },
  { donorId: "004", id: "M-014", type: "捐赠证书", relatedRecordId: "J-015", status: "待发放", fileName: "", fileAvailable: false, fileToken: "", link: "" },
  { donorId: "004", id: "M-015", type: "项目报告", relatedRecordId: "J-008", status: "已发布", fileName: "项目报告-河流净滩行动-2025秋.pdf", fileAvailable: true, fileToken: "mock-doc-M-015", link: "" },
];

// 活动静态列表：覆盖报名中、已截止、即将开放等状态；社群二维码按 token 程序化生成。
const ACTIVITIES: Activity[] = [
  {
    id: "A-01",
    name: "2026冬季捐赠圈·项目答辩会",
    time: "2026年12月26日（周六）14:00-17:00",
    intro: "本季三个候选项目现场答辩，投票决定本季捐赠资金去向，欢迎所有捐赠人参加。",
    status: "报名中",
    deadline: "2026年12月20日",
    link: "https://example.com/activities/2026-winter",
    communityQr: true,
  },
  {
    id: "A-02",
    name: "2026秋季项目回访日",
    time: "2026年10月18日（周六）09:30-12:00",
    intro: "实地回访春季资助的乡村儿童阅读计划课堂，名额 20 人，先报先得。",
    status: "已截止",
    deadline: "2026年10月12日",
    link: "",
    communityQr: true,
  },
  {
    id: "A-03",
    name: "2027春季捐赠圈开放日",
    time: "2027年3月（具体时间待定）",
    intro: "新一年度捐赠圈启动，介绍全年议题与参与方式，可现场体验往季项目成果。",
    status: "即将开放",
    deadline: "2027年2月28日",
    link: "",
    communityQr: false,
  },
  {
    id: "A-04",
    name: "乡村科学课堂线上分享会",
    time: "2026年12月30日（周三）20:00-21:00",
    intro: "春季资助的科学课堂项目团队线上汇报进展，并解答捐赠人提问。",
    status: "报名中",
    deadline: "2026年12月28日",
    link: "https://example.com/activities/science-share",
    communityQr: false,
  },
];

const PROFILE_OPTIONS: ProfileFieldOptions = {
  gender: ["男", "女"],
  location: ["北京", "上海", "广州", "深圳", "杭州", "苏州", "成都", "重庆", "武汉", "西安"],
  interests: ["读书", "户外运动", "摄影", "环保", "跑步", "音乐", "亲子活动", "志愿服务"],
  occupation: ["教师", "医生", "企业管理者", "公务员", "自由职业", "学生", "退休", "其他"],
  willingness: ["每次活动都参加", "视情况参加", "仅关注项目进展", "暂不参加活动"],
};

// 首次访问时异步生成密码哈希（scrypt 较慢，只做一次）。
let seedPromise: Promise<void> | null = null;

function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      for (const { initialPassword, ...user } of SEED_USERS) {
        store.users.push({
          ...user,
          password: await hashPassword(initialPassword),
          plainPassword: initialPassword,
        });
      }
      store.records.push(...SEED_RECORDS);
      store.materials.push(...SEED_MATERIALS);
    })();
  }
  return seedPromise;
}

// ── 用户表（手机号登录）───────────────────────────────────────────────

function toUserRow(user: MockUser): UserRow {
  return {
    recordId: user.recordId,
    account: user.account,
    name: user.name,
    phone: user.phone,
    password: user.password,
    needChange: user.needChange,
  };
}

function toProfile(user: MockUser): DonorProfile {
  return {
    name: user.name,
    phone: user.phone,
    email: user.email,
    idCard: user.idCard,
    wechat: user.wechat,
    gender: user.gender,
    age: user.age,
    industry: user.industry,
    firstBatch: user.firstBatch,
    location: user.location,
    interests: [...user.interests],
    occupation: user.occupation,
    willingness: user.willingness,
  };
}

export async function getUserRows(): Promise<UserRow[]> {
  await ensureSeeded();
  return store.users.map(toUserRow);
}

export async function findUserByPhone(phone: string): Promise<UserRow | null> {
  if (!phone) return null;
  await ensureSeeded();
  const user = store.users.find((row) => row.phone === phone);
  return user ? toUserRow(user) : null;
}

export async function findUserByAccount(account: string): Promise<UserRow | null> {
  if (!account) return null;
  await ensureSeeded();
  const user = store.users.find((row) => row.account === account);
  return user ? toUserRow(user) : null;
}

// 报名流程一次读取同时拿登录行与完整档案。
// 档案数据仍以用户表为准，不接受浏览器传来的值，避免用户篡改。
export async function findUserWithProfile(
  account: string,
): Promise<{ user: UserRow; profile: DonorProfile } | null> {
  if (!account) return null;
  await ensureSeeded();
  const user = store.users.find((row) => row.account === account);
  if (!user) return null;
  return { user: toUserRow(user), profile: toProfile(user) };
}

// 账号编号取当前最大值 +1，服务端生成，不写死。
export async function nextAccountNumber(): Promise<string> {
  await ensureSeeded();
  const max = store.users.reduce((acc, row) => {
    const n = Number(row.account);
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 0);
  return String(max + 1).padStart(3, "0");
}

// 创建用户：返回 null 表示手机号已被注册，调用方按「手机号已被注册」处理。
export async function createUser(input: {
  name: string;
  phone: string;
  passwordHash: string;
  plainPassword: string;
}): Promise<UserRow | null> {
  await ensureSeeded();
  if (store.users.some((row) => row.phone === input.phone)) return null;
  const account = await nextAccountNumber();
  const user: MockUser = {
    recordId: `mock-user-${account}`,
    account,
    name: input.name,
    phone: input.phone,
    password: input.passwordHash,
    needChange: false,
    email: "",
    idCard: "",
    wechat: "",
    gender: "",
    age: "",
    industry: "",
    firstBatch: "",
    location: "",
    interests: [],
    occupation: "",
    willingness: "",
    plainPassword: input.plainPassword,
  };
  store.users.push(user);
  return toUserRow(user);
}

export async function updateUserPassword(
  recordId: string,
  passwordHash: string,
  needChange: boolean,
  plainPassword: string,
): Promise<void> {
  await ensureSeeded();
  const user = store.users.find((row) => row.recordId === recordId);
  if (!user) return;
  user.password = passwordHash;
  user.needChange = needChange;
  user.plainPassword = plainPassword;
}

// 更新用户姓名：按记录 id 精确写入「姓名」字段。
export async function updateUserName(recordId: string, name: string): Promise<void> {
  await ensureSeeded();
  const user = store.users.find((row) => row.recordId === recordId);
  if (!user) return;
  user.name = name;
}

// 更新登录手机号：捐赠数据全部通过「捐赠人ID」关联，改手机号不影响历史捐赠与材料归属。
export async function updateUserPhone(recordId: string, phone: string): Promise<void> {
  await ensureSeeded();
  const user = store.users.find((row) => row.recordId === recordId);
  if (!user) return;
  user.phone = phone;
}

// 会话里的编号可能因数据调整失效。
export async function donorExists(donorId: string): Promise<boolean> {
  if (!/^\d{3}$/.test(donorId)) return false;
  await ensureSeeded();
  return store.users.some((row) => row.account === donorId);
}

// ── 档案字段与档案更新 ────────────────────────────────────────────────

export async function getProfileOptions(): Promise<ProfileFieldOptions> {
  await ensureSeeded();
  return {
    gender: [...PROFILE_OPTIONS.gender],
    location: [...PROFILE_OPTIONS.location],
    interests: [...PROFILE_OPTIONS.interests],
    occupation: [...PROFILE_OPTIONS.occupation],
    willingness: [...PROFILE_OPTIONS.willingness],
  };
}

// 用户保存自己的档案：按记录 id 精确更新字段。
// 值为空字符串表示「本次不改这个字段」，保留用户原有值。
export async function updateUserProfile(
  recordId: string,
  profile: {
    name: string;
    email: string;
    wechat: string;
    gender: string;
    age: string;
    industry: string;
    location: string;
    interests: string[];
    occupation: string;
    willingness: string;
  },
): Promise<void> {
  await ensureSeeded();
  const user = store.users.find((row) => row.recordId === recordId);
  if (!user) return;
  user.interests = [...profile.interests];
  if (profile.name) user.name = profile.name;
  if (profile.email) user.email = profile.email;
  if (profile.wechat) user.wechat = profile.wechat;
  if (profile.gender) user.gender = profile.gender;
  if (profile.age) user.age = profile.age;
  if (profile.industry) user.industry = profile.industry;
  if (profile.location) user.location = profile.location;
  if (profile.occupation) user.occupation = profile.occupation;
  if (profile.willingness) user.willingness = profile.willingness;
}

// ── 捐赠记录与材料 ────────────────────────────────────────────────────

export async function fetchDonorData(donorId: string): Promise<DonorData> {
  await ensureSeeded();
  const user = store.users.find((row) => row.account === donorId) ?? null;

  const records: DonationRecord[] = store.records
    .filter((row) => row.donorId === donorId)
    .map((row) => ({
      id: row.id,
      project: row.project,
      batch: row.batch,
      amount: row.amount,
      invoiceStatus: row.invoiceStatus,
      fileName: row.fileName,
      fileAvailable: row.fileAvailable,
      fileToken: row.fileToken,
    }))
    .sort((a, b) => batchKey(b.batch) - batchKey(a.batch) || b.id.localeCompare(a.id));

  // 材料表没有时间与项目字段，按「关联记录编号」回查捐赠记录带出批次，用于分类内按批次排序。
  const recordById = new Map(records.map((record) => [record.id, record]));
  const materials: DonorMaterial[] = store.materials
    .filter((row) => row.donorId === donorId)
    .map((row) => {
      const linked = recordById.get(row.relatedRecordId);
      return {
        id: row.id,
        type: row.type,
        relatedRecordId: row.relatedRecordId,
        status: row.status,
        fileName: row.fileName,
        fileAvailable: row.fileAvailable,
        fileToken: row.fileToken,
        link: row.link,
        batch: linked?.batch ?? "",
        project: linked?.project ?? "",
      };
    });

  const activities: Activity[] = ACTIVITIES.map((item) => ({ ...item })).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  const registrations: Registration[] = store.registrations
    .filter((row) => row.donorId === donorId)
    .map((row) => ({ ...row }));

  return {
    donorId,
    donorName: user?.name ?? "",
    donorPhone: maskPhone(user?.phone ?? ""),
    needPasswordChange: user?.needChange ?? false,
    profile: user ? toProfile(user) : {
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
      interests: [],
      occupation: "",
      willingness: "",
    },
    profileOptions: {
      gender: [...PROFILE_OPTIONS.gender],
      location: [...PROFILE_OPTIONS.location],
      interests: [...PROFILE_OPTIONS.interests],
      occupation: [...PROFILE_OPTIONS.occupation],
      willingness: [...PROFILE_OPTIONS.willingness],
    },
    records,
    materials,
    activities,
    registrations,
  };
}

// ── 活动报名 ──────────────────────────────────────────────────────────

// 报名相关流程（重复校验、编号递增）都要整表数据：
// 导出一次读取的结果供同一次提交内复用。
export async function getRegistrationRows(): Promise<Registration[]> {
  await ensureSeeded();
  return store.registrations.map((row) => ({ ...row }));
}

// 报名编号：取当前最大值 +1，服务端生成；调用方已读过整表时直接复用。
function nextRegistrationNumber(knownRows: Registration[]): string {
  const max = knownRows.reduce((acc, row) => {
    const n = Number(row.id.replace(/^\D+/, ""));
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 0);
  return `R-${String(max + 1).padStart(3, "0")}`;
}

// 提交活动报名：姓名、联系方式等一律取自用户档案，报名页不允许修改这些字段，
// 避免出现与档案不一致的报名数据。返回 null 表示重复报名。
export async function createRegistration(
  input: {
    activityId: string;
    activityName: string;
    donorId: string;
    name: string;
    gender: string;
    phone: string;
    email: string;
    wechat: string;
    city: string;
    donorType: string;
    joinTimes: string;
    topicFirst: string;
    topicSecond: string;
    values: string[];
  },
  knownRows?: Registration[],
): Promise<string | null> {
  await ensureSeeded();
  const rows = knownRows ?? (await getRegistrationRows());
  const duplicated = rows.some(
    (row) =>
      row.donorId === input.donorId &&
      row.activityId === input.activityId &&
      row.status !== "已取消",
  );
  if (duplicated) return null;
  const id = nextRegistrationNumber(rows);
  store.registrations.push({
    id,
    donorId: input.donorId,
    activityId: input.activityId,
    activityName: input.activityName,
    status: "已报名",
    createdAt: Date.now(),
  });
  return id;
}

// 判断某人是否已报名某活动，避免重复提交；调用方已读过整表时直接复用。
export async function hasRegistration(
  donorId: string,
  activityId: string,
  knownRows?: Registration[],
): Promise<boolean> {
  const rows = knownRows ?? (await getRegistrationRows());
  return rows.some(
    (row) =>
      row.donorId === donorId &&
      row.activityId === activityId &&
      row.status !== "已取消",
  );
}

// 活动列表页用：某人已报名（排除已取消）的活动编号集合，用于「已报名」标记。
export async function fetchRegisteredActivityIds(donorId: string): Promise<Set<string>> {
  await ensureSeeded();
  return new Set(
    store.registrations
      .filter((row) => row.donorId === donorId && row.status !== "已取消")
      .map((row) => row.activityId),
  );
}

// 活动列表：公开内容，供未登录用户在首页看到活动信息。
export async function fetchActivities(): Promise<Activity[]> {
  return ACTIVITIES.map((item) => ({ ...item })).sort((a, b) => a.id.localeCompare(b.id));
}

// 按编号取单个活动。
export async function findActivityById(activityId: string): Promise<Activity | null> {
  const list = await fetchActivities();
  return list.find((item) => item.id === activityId) ?? null;
}

// 取活动社群二维码附件。文件 token 只在服务端流转，
// 供 /api/file 代理使用，不会出现在页面数据里。
export async function findActivityQr(activityId: string): Promise<QrAttachment | null> {
  const activity = ACTIVITIES.find((item) => item.id === activityId);
  if (!activity || !activity.communityQr) return null;
  return { name: `社群二维码-${activityId}.png`, token: `mock-qr-${activityId}` };
}

// ── 登录页演示身份 ────────────────────────────────────────────────────

// 登录页用：返回快捷入口账号。
export async function fetchDemoDonors(): Promise<string[]> {
  return [...DEMO_DONOR_IDS];
}

// 登录页演示账号清单：只收录手机号在公开演示号段（139000000xx）内的账号。
export async function fetchDemoAccounts(): Promise<DemoAccount[]> {
  await ensureSeeded();
  return store.users
    .filter((row) => PUBLIC_PHONE_PATTERN.test(row.phone))
    .map((row) => ({ account: row.account, phone: row.phone, password: row.plainPassword }))
    .sort((a, b) => a.account.localeCompare(b.account));
}

// ── 占位附件生成 ──────────────────────────────────────────────────────

// 附件不落盘：票据与材料按 token 程序化生成最小合法 PDF，社群二维码生成纯色 PNG。
// token 无对应内容时返回 404 响应，由 /api/file 转成错误提示页。

function buildPlaceholderPdf(title: string): Buffer {
  const asciiTitle = title.replace(/[^\x20-\x7E]/g, " ").slice(0, 80);
  const stream = [
    "BT /F1 18 Tf 72 760 Td (Donor Space Demo) Tj ET",
    `BT /F1 12 Tf 72 724 Td (${asciiTitle}) Tj ET`,
    "BT /F1 10 Tf 72 690 Td (This is a placeholder file generated for the demo.) Tj ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((content, index) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${index + 1} 0 obj\n${content}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function buildPlaceholderPng(size = 160): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  const row = Buffer.alloc(1 + size * 3);
  for (let x = 0; x < size; x += 1) {
    row[1 + x * 3] = 0x3b;
    row[2 + x * 3] = 0x82;
    row[3 + x * 3] = 0xf6;
  }
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// 服务端生成占位附件。调用方须先校验文件归属。
export async function downloadMedia(fileToken: string): Promise<Response> {
  if (fileToken.startsWith("mock-qr-")) {
    return new Response(new Uint8Array(buildPlaceholderPng()), {
      headers: { "Content-Type": "image/png" },
    });
  }
  if (fileToken.startsWith("mock-")) {
    return new Response(new Uint8Array(buildPlaceholderPdf(`Demo attachment: ${fileToken}`)), {
      headers: { "Content-Type": "application/pdf" },
    });
  }
  return new Response("file not found", { status: 404, headers: { "Content-Type": "text/plain" } });
}

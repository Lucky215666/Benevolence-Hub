"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  DEMO_DONOR_IDS,
  createRegistration,
  createUser,
  findActivityById,
  findUserByAccount,
  findUserByPhone,
  findUserWithProfile,
  getProfileOptions,
  getRegistrationRows,
  getUserRows,
  hasRegistration,
  updateUserName,
  updateUserPassword,
  updateUserPhone,
  updateUserProfile,
} from "./lib/data-store";
import type { UserRow } from "./lib/types";
import {
  DONOR_TYPES,
  JOIN_TIMES,
  TOPIC_FIRST,
  TOPIC_SECOND,
  VALUE_NONE,
  VALUE_OPTIONS,
} from "./lib/event-options";
import {
  hashPassword,
  initialPasswordFromPhone,
  isStrongPassword,
  isValidPhone,
  verifyLoginPassword,
} from "./lib/password";
import { DONOR_COOKIE } from "./lib/session";

async function setSession(donorId: string) {
  const store = await cookies();
  store.set(DONOR_COOKIE, donorId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

// ── 验密限流：防止对登录/改密/改手机号接口暴力试密码 ─────────────────
// 同一「手机号+IP」10 分钟内验密失败满 5 次后暂时锁定，锁定期间与密码
// 错误走同样的提示文案，不暴露锁定状态。计数存服务器内存，重启即清零；
// 正式多实例部署时需换成共享存储才能跨实例生效。
const LOGIN_FAILURE_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const loginFailures = new Map<string, number[]>();

async function limitKey(phone: string): Promise<string> {
  const store = await headers();
  const ip = store.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return `${phone}|${ip}`;
}

function loginLocked(key: string): boolean {
  const now = Date.now();
  const recent = (loginFailures.get(key) ?? []).filter((t) => now - t < LOGIN_FAILURE_WINDOW_MS);
  loginFailures.set(key, recent);
  return recent.length >= LOGIN_MAX_FAILURES;
}

function recordLoginFailure(key: string): void {
  const now = Date.now();
  const recent = (loginFailures.get(key) ?? []).filter((t) => now - t < LOGIN_FAILURE_WINDOW_MS);
  recent.push(now);
  loginFailures.set(key, recent);
  // 键数量过多时清理已过期条目，防止长期运行下内存缓慢膨胀。
  if (loginFailures.size > 2000) {
    for (const [k, list] of loginFailures) {
      if (list.every((t) => now - t >= LOGIN_FAILURE_WINDOW_MS)) loginFailures.delete(k);
    }
  }
}

// 密码验证统一入口：带失败限流。手机号不存在（user 为 null）同样计入
// 失败次数，避免借验密接口探测某个手机号有没有注册过。
async function verifyPasswordLimited(
  phone: string,
  password: string,
  user: UserRow | null,
): Promise<boolean> {
  const key = await limitKey(phone);
  if (loginLocked(key)) return false; // 锁定期间不再累计，10 分钟后自动解除
  if (!user || !(await verifyLoginPassword(password, user))) {
    recordLoginFailure(key);
    return false;
  }
  loginFailures.delete(key);
  return true;
}

export async function signIn(formData: FormData) {
  const donorId = String(formData.get("donor") ?? "").trim();
  if (!new Set<string>(DEMO_DONOR_IDS).has(donorId)) redirect("/login?error=invalid");
  await setSession(donorId);
  redirect("/");
}

// 手机号登录：失败文案统一，避免暴露手机号是否存在。
// 「初始密码待修改=是」的用户按手机号后 6 位校验（含管理员重置密码的场景）。
export async function signInWithPhone(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!isValidPhone(phone) || !password) redirect("/login?error=account");
  const user = await findUserByPhone(phone);
  if (!user || !(await verifyPasswordLimited(phone, password, user))) redirect("/login?error=account");
  await setSession(user.account);
  redirect("/");
}

// 新用户注册：手机号唯一，注册后在用户表中建档。
export async function registerDonor(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!isValidPhone(phone)) redirect("/login?mode=register&error=phone");
  if (password !== confirm) redirect("/login?mode=register&error=confirm");
  if (!isStrongPassword(password)) redirect("/login?mode=register&error=weak");
  const existing = await findUserByPhone(phone);
  if (existing) redirect("/login?mode=register&error=exists");
  const user = await createUser({ name, phone, passwordHash: await hashPassword(password), plainPassword: password });
  // 并发注册兜底：createUser 创建后回读发现重复手机号时撤销写入并返回 null。
  if (!user) redirect("/login?mode=register&error=exists");
  await setSession(user.account);
  redirect("/");
}

// 首次改密：必须校验旧密码，防止越权改密。
export async function changePassword(formData: FormData) {
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const donorId = await getSessionDonorId();
  if (!donorId) redirect("/login?error=expired");
  const user = await findUserByAccount(donorId);
  if (!user) redirect("/login?error=expired");
  if (!(await verifyPasswordLimited(user.phone, current, user))) redirect("/change-password?error=current");
  if (password !== confirm) redirect("/change-password?error=confirm");
  if (!isStrongPassword(password)) redirect("/change-password?error=weak");
  if (user.phone && password === initialPasswordFromPhone(user.phone)) {
    redirect("/change-password?error=initial");
  }
  await updateUserPassword(user.recordId, await hashPassword(password), false, password);
  // 强制改密（首次）回首页；主动修改则回到个人中心。
  redirect(user.needChange ? "/" : "/?tab=profile");
}

// 修改自己的姓名：写回用户表的「姓名」字段。
// 允许留空——留空后个人中心会回退显示账号编号。
export async function saveName(formData: FormData) {
  const donorId = await getSessionDonorId();
  if (!donorId) redirect("/login?error=expired");
  const user = await findUserByAccount(donorId);
  if (!user) redirect("/login?error=expired");
  // 仍在使用初始密码时先要求改密，避免未完成注册的账号直接改资料。
  if (user.needChange) redirect("/change-password");

  const name = String(formData.get("name") ?? "").trim();
  // 允许汉字、字母、数字与少量常用符号，最多 20 个字符。
  if (name && !/^[\u4e00-\u9fa5A-Za-z0-9·\-_ .]{1,20}$/.test(name)) {
    redirect("/?tab=profile&detail=settings&nameError=invalid");
  }
  try {
    await updateUserName(user.recordId, name);
  } catch (error) {
    console.error("修改姓名失败：", error);
    redirect("/?tab=profile&detail=settings&nameError=save");
  }
  redirect("/?tab=profile&detail=settings&nameSaved=" + Date.now());
}

// 修改登录手机号：必须验证当前密码；新手机号需合法且未被其他账号占用。
// 捐赠记录与材料全部按「捐赠人ID」关联，换手机号不影响历史数据归属。
export async function changePhone(formData: FormData) {
  const donorId = await getSessionDonorId();
  if (!donorId) redirect("/login?error=expired");
  // 用户表一次读齐：登录行与「新手机号是否被占用」共用同一份数据，
  // 省掉之前第二遍整表读取的往返耗时。
  const userRows = await getUserRows();
  const user = userRows.find((row) => row.account === donorId) ?? null;
  if (!user) redirect("/login?error=expired");
  // 仍在使用初始密码时先要求改密，与姓名、档案修改保持一致口径。
  if (user.needChange) redirect("/change-password");

  const phone = String(formData.get("phone") ?? "").trim();
  const current = String(formData.get("current") ?? "");
  if (!isValidPhone(phone)) redirect("/?tab=profile&detail=settings&phoneError=invalid");
  if (!(await verifyPasswordLimited(user.phone, current, user))) {
    redirect("/?tab=profile&detail=settings&phoneError=password");
  }
  if (phone !== user.phone) {
    const owner = userRows.find((row) => row.phone === phone) ?? null;
    if (owner && owner.account !== donorId) {
      redirect("/?tab=profile&detail=settings&phoneError=exists");
    }
  }
  try {
    await updateUserPhone(user.recordId, phone);
  } catch (error) {
    console.error("修改手机号失败：", error);
    redirect("/?tab=profile&detail=settings&phoneError=save");
  }
  redirect("/?tab=profile&detail=settings&phoneSaved=" + Date.now());
}

// 保存捐赠人自己的档案：只改自己名下的字段，值必须落在档案字段的选项内。
export async function saveProfile(formData: FormData) {
  const donorId = await getSessionDonorId();
  if (!donorId) redirect("/login?error=expired");
  // 登录行与档案字段选项互不依赖，并行读取减少一次串行往返。
  const [user, options] = await Promise.all([findUserByAccount(donorId), getProfileOptions()]);
  if (!user) redirect("/login?error=expired");
  // 仍在使用初始密码时先要求改密，避免未完成注册的账号直接写档案。
  if (user.needChange) redirect("/change-password");
  const pick = (field: string, allowed: string[]) => {
    const value = String(formData.get(field) ?? "").trim();
    return allowed.includes(value) ? value : "";
  };
  const interests = formData
    .getAll("interests")
    .map((item) => String(item).trim())
    .filter((item) => options.interests.includes(item));

  // 所在地：候选项走白名单；自填城市允许写入。
  // 自填值需限长并限制字符，避免写入无意义内容。
  const customCity = String(formData.get("locationCustom") ?? "").trim();
  const validCustomCity = /^[\u4e00-\u9fa5A-Za-z0-9·\- ]{1,12}$/.test(customCity) ? customCity : "";
  const location = validCustomCity || pick("location", options.location);

  // 联系方式与描述字段：邮箱、微信号、年龄、行业为自由文本，做格式与长度校验。
  // 手机号是登录标识，不在档案里改，只能走「设置-账号信息」并验证当前密码。
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const wechat = String(formData.get("wechat") ?? "").trim();
  const age = String(formData.get("age") ?? "").trim();
  const industry = String(formData.get("industry") ?? "").trim();
  const nameOk = !name || /^[\u4e00-\u9fa5A-Za-z0-9·\-_ .]{1,20}$/.test(name);
  const emailOk = !email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const wechatOk = !wechat || /^[\w-]{1,30}$/.test(wechat);
  const ageOk = !age || /^[\u4e00-\u9fa5A-Za-z0-9\-—~～ ]{1,20}$/.test(age);
  const industryOk = !industry || /^[\u4e00-\u9fa5A-Za-z0-9·\- ]{1,20}$/.test(industry);
  if (!nameOk || !emailOk || !wechatOk || !ageOk || !industryOk) {
    redirect("/?tab=profile&profile=1&error=invalid");
  }

  try {
    await updateUserProfile(user.recordId, {
      name,
      email,
      wechat,
      gender: pick("gender", options.gender),
      age,
      industry,
      location,
      interests,
      occupation: pick("occupation", options.occupation),
      willingness: pick("willingness", options.willingness),
    });
  } catch (error) {
    console.error("保存档案失败：", error);
    // 失败时带错误标记回到档案详情，页面给出行内提示，不静默失败。
    redirect("/?tab=profile&profile=1&error=save");
  }
  // saved 带时间戳：客户端据此退出编辑态并展示新值，
  // 否则表单会原样停留在编辑界面，用户以为没有保存成功。
  redirect(`/?tab=profile&profile=1&saved=${Date.now()}`);
}

// 提交活动报名：校验会话与选项白名单，写入报名记录。
export async function signUpEvent(formData: FormData) {
  const donorId = await getSessionDonorId();
  if (!donorId) redirect("/login?error=expired");

  const activityId = String(formData.get("activityId") ?? "").trim();
  // 三张表一次并行读齐（登录行+档案 / 活动 / 报名记录）：
  // 之前逐个串行整表读取，每次往返几百毫秒，叠起来提交要等好几秒。
  const [userBundle, activity, regRows] = await Promise.all([
    findUserWithProfile(donorId),
    findActivityById(activityId),
    getRegistrationRows(),
  ]);
  if (!userBundle) redirect("/login?error=expired");
  const { user, profile } = userBundle;
  if (user.needChange) redirect("/change-password");

  if (!activity) redirect("/activity?error=activity");

  // 活动已截止或草稿状态不接受报名。
  if (activity.status !== "报名中") redirect("/activity?error=closed");
  if (await hasRegistration(donorId, activityId, regRows)) redirect("/activity?error=duplicate");

  // 个人信息已锁定在「我的档案」，报名页不再采集，一律从档案读取。
  if (!profile.name || !profile.phone || !profile.gender) {
    redirect(`/activity/${encodeURIComponent(activityId)}?error=profile`);
  }

  const pick = (field: string, allowed: readonly string[]) => {
    const value = String(formData.get(field) ?? "").trim();
    return allowed.includes(value) ? value : "";
  };
  const donorType = pick("donorType", DONOR_TYPES);
  const joinTimes = pick("joinTimes", JOIN_TIMES);
  const topicFirst = pick("topicFirst", TOPIC_FIRST);
  const topicSecond = pick("topicSecond", TOPIC_SECOND);
  if (!donorType || !joinTimes || !topicFirst || !topicSecond) {
    redirect(`/activity/${encodeURIComponent(activityId)}?error=required`);
  }

  // 期望价值可多选，「都不需要」与其他项互斥。
  const selected = formData
    .getAll("values")
    .map((item) => String(item).trim())
    .filter((item) => (VALUE_OPTIONS as readonly string[]).includes(item));
  const values = selected.includes(VALUE_NONE) ? [VALUE_NONE] : selected;
  if (!values.length) redirect(`/activity/${encodeURIComponent(activityId)}?error=values`);

  let registrationId: string | null;
  try {
    // 复用开头读到的报名表数据生成报名编号；写入后仍会回读复查并发重复。
    registrationId = await createRegistration(
      {
        activityId,
        activityName: activity.name,
        donorId,
        name: profile.name,
        gender: profile.gender,
        phone: profile.phone,
        email: profile.email,
        wechat: profile.wechat,
        city: profile.location,
        donorType,
        joinTimes,
        topicFirst,
        topicSecond,
        values,
      },
      regRows,
    );
  } catch (error) {
    console.error("活动报名失败：", error);
    redirect(`/activity/${encodeURIComponent(activityId)}?error=save`);
  }
  // 并发报名兜底：createRegistration 创建后回读发现重复时撤销写入并返回 null。
  if (!registrationId) redirect(`/activity/${encodeURIComponent(activityId)}?error=duplicate`);
  redirect(`/activity/${encodeURIComponent(activityId)}?done=1`);
}

// 退出登录：清除会话 Cookie，回到登录页。
export async function signOut() {
  const store = await cookies();
  store.delete(DONOR_COOKIE);
  redirect("/login");
}

async function getSessionDonorId(): Promise<string> {
  const store = await cookies();
  return store.get(DONOR_COOKIE)?.value?.trim() ?? "";
}

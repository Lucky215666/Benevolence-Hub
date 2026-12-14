// 报名截止倒计时：截止时间是「2026年12月20日」形式的文本。
// 解析出日期后按东八区自然日计算剩余天数；解析失败或已过截止返回空串，
// 调用方只显示原日期文本。
const DAY_MS = 86400000;
const CN_OFFSET_MS = 8 * 3600 * 1000;

export function deadlineCountdown(text: string, now: number = Date.now()): string {
  const match = /(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(text);
  if (!match) return "";
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (!year || !month || !day) return "";
  // 截止日按东八区日历日理解；部署机时区不确定，显式按 +08:00 折算自然日再相减，
  // 避免服务器时区不同导致「今天/明天」差一天。
  const cnDay = (ms: number) => Math.floor((ms + CN_OFFSET_MS) / DAY_MS);
  const days = cnDay(Date.UTC(year, month - 1, day)) - cnDay(now);
  if (days < 0) return "";
  if (days === 0) return "今天截止";
  if (days === 1) return "明天截止";
  return `还有 ${days} 天`;
}

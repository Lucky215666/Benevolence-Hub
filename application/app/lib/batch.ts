// 批次维度：机构侧唯一键为「批次 + 议题」，没有精确到日的捐赠日期。
// 批次为单列文本，形如 2026年秋。前后端共用，服务端排序与前端展示保持同一口径。

export const QUARTER_ORDER = ["春", "夏", "秋", "冬"];

function quarterIndex(quarter: string): number {
  const index = QUARTER_ORDER.indexOf(quarter);
  return index === -1 ? QUARTER_ORDER.length : index;
}

// 从「2026年秋」解析年份与季度。无法解析时返回空值。
export function parseBatch(batch: string): { year: string; quarter: string } {
  const matched = (batch ?? "").trim().match(/^(\d{4})\s*年\s*(春|夏|秋|冬)/);
  if (!matched) return { year: "", quarter: "" };
  return { year: matched[1], quarter: matched[2] };
}

// 批次排序键：数值越大越新。无法解析时返回 0，排在最后。
export function batchKey(batch: string): number {
  const { year, quarter } = parseBatch(batch);
  const y = Number(year);
  if (!Number.isFinite(y) || y <= 0) return 0;
  return y * 10 + quarterIndex(quarter);
}

// 展示文案：2026年秋。缺值时原样返回。
export function batchLabel(batch: string): string {
  return (batch ?? "").trim();
}

// 批次所属年份，用于列表按年分组与年份筛选。
export function batchYear(batch: string): string {
  return parseBatch(batch).year;
}

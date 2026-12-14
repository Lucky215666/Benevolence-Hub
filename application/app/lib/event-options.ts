// 活动报名的候选项口径。
// 问卷题目与选项来自机构给定的报名表，服务端字段选项与这里保持一致。
// 服务端按这份白名单校验提交值，避免脏数据写进表里。

// 性别
export const EVENT_GENDERS = ["男", "女"] as const;

// 捐赠人类型
export const DONOR_TYPES = ["个体捐赠人", "组队捐赠人", "机构/团体捐赠人"] as const;

// 参与 ABC 捐赠圈次数
export const JOIN_TIMES = ["首次", "复捐", "中途退出", "未加入"] as const;

// 本季最关注的议题
export const TOPIC_FIRST = [
  "儿童心理健康教育",
  "困境儿童养育",
  "气候变化适应",
  "双碳",
  "0到3岁儿童早期发展",
  "女性发展",
  "动物保护",
  "普惠养老服务",
] as const;

// 本季第二关注的议题（机构原文里「双碳」一项写作「双碳：碳达峰，碳中和」）
export const TOPIC_SECOND = [
  "儿童心理健康教育",
  "困境儿童养育",
  "双碳：碳达峰，碳中和",
  "气候变化适应",
  "0到3岁儿童早期发展",
  "女性发展",
  "动物保护",
  "普惠养老服务",
] as const;

// 希望获得的价值（可多选，「都不需要」与其他项互斥）
export const VALUE_OPTIONS = [
  "用于抵税的捐赠发票",
  "捐赠资金在捐赠圈项目执行的4个月期间获得低风险的保值增值服务",
  "捐赠金额在捐赠出去时获得特定比例的配捐，撬动更多善款投入到捐赠圈最终所资助的项目中",
  "都不需要",
] as const;

export const VALUE_NONE = "都不需要";

// 报名状态（05 表）
export const SIGNUP_STATUS = ["已报名", "已确认", "已取消"] as const;

// 活动状态（04 表）
export const EVENT_STATUS = ["报名中", "已截止", "草稿"] as const;

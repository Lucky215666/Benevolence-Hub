export type DonationRecord = {
  id: string;
  project: string;
  // 批次维度：机构侧唯一键为「批次 + 议题」，没有精确到日的捐赠日期。
  // 批次为单列文本，形如 2026年秋。
  batch: string;
  amount: number;
  invoiceStatus: string;
  fileName: string;
  fileAvailable: boolean;
  fileToken: string;
};

export type DonorMaterial = {
  id: string;
  type: string;
  relatedRecordId: string;
  status: string;
  fileName: string;
  fileAvailable: boolean;
  fileToken: string;
  /** 网页版报告链接（公众号推文等），可为空；与附件兼容并存。 */
  link: string;
  // 材料表没有时间字段，批次与项目由关联的捐赠记录带出，用于分类内按批次排序。
  batch: string;
  project: string;
};

export type UserRow = {
  recordId: string;
  account: string;
  name: string;
  phone: string;
  password: string;
  needChange: boolean;
};

// 捐赠人档案：基本信息 + 描述字段。
// 基本信息按常规个人信息顺序排列，供「我的档案」集中展示。
export type DonorProfile = {
  name: string;
  phone: string;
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
};

// 档案字段的可选值，机构增删选项后刷新即生效。
export type ProfileOptions = {
  gender: string[];
  location: string[];
  interests: string[];
  occupation: string[];
  willingness: string[];
};

export type DonorData = {
  donorId: string;
  donorName: string;
  donorPhone: string;
  needPasswordChange: boolean;
  profile: DonorProfile;
  profileOptions: ProfileOptions;
  records: DonationRecord[];
  materials: DonorMaterial[];
  // 活动报名：可报名的活动列表与本人的报名记录。
  activities: Activity[];
  registrations: Registration[];
};

// 活动。
export type Activity = {
  id: string;
  name: string;
  time: string;
  intro: string;
  status: string;
  deadline: string;
  /** 外部介绍链接（公众号推文等），可为空。 */
  link: string;
  /** 机构是否上传了社群二维码附件。 */
  communityQr: boolean;
};

// 报名记录，只包含本人名下的记录。
export type Registration = {
  id: string;
  donorId: string;
  activityId: string;
  activityName: string;
  status: string;
  /** 报名时间（毫秒时间戳），用于报名历史按新到旧排序。 */
  createdAt: number;
};

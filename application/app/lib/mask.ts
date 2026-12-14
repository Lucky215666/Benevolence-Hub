// 脱敏展示工具：客户端组件也会用到，因此单独成文件，
// 不与使用 node:crypto 的密码模块耦合。

export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

// 身份证号只在本人档案里展示，中间打码，避免整串出现在屏幕上。
export function maskIdCard(idCard: string): string {
  if (!idCard || idCard.length < 8) return idCard;
  return `${idCard.slice(0, 4)}${"*".repeat(Math.max(idCard.length - 8, 0))}${idCard.slice(-4)}`;
}

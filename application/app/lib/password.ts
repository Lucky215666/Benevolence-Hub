import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// 密码哈希：scrypt + 随机盐，盐内嵌在存储串里，存储侧只存一列。
// 不用单次 SHA-256：初始密码只有 6 位数字，单次哈希可被秒级爆破。

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await scrypt(password, salt, KEY_LENGTH, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!password || !stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltHex, hashHex] = parts;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length === 0 || expected.length === 0) return false;
  let actual: Buffer;
  try {
    actual = await scrypt(password, salt, expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// 演示口径：初始密码取手机号后 6 位，登录后要求用户自行修改。
export function initialPasswordFromPhone(phone: string): string {
  return phone.slice(-6);
}

// 统一口令校验：「初始密码待修改=是」同时是管理员重置开关——
// 管理员把该开关改成「是」，即视为把密码重置为手机号后 6 位，
// 此时忽略密码列里的旧哈希，只接受手机号后 6 位；用户改密后该列自动回到「否」。
export async function verifyLoginPassword(
  input: string,
  user: { phone: string; password: string; needChange: boolean },
): Promise<boolean> {
  if (user.needChange) return !!user.phone && input === initialPasswordFromPhone(user.phone);
  return verifyPassword(input, user.password);
}

export function isValidPhone(phone: string): boolean {
  return /^1[3-9]\d{9}$/.test(phone);
}

// 新密码强度：至少 8 位，且同时包含字母与数字。
export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

// 脱敏工具放在 mask.ts，客户端组件也能引入。
export { maskPhone } from "./mask";

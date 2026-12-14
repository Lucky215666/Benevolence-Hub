"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

// 表单提交按钮。
// 服务端动作通常要 1～3 秒；提交期间按钮进入加载态并禁用，
// 防止重复点击。提交成功跳转后的「加载中」画面由路由级 loading 统一负责，
// 这里不再叠加全屏遮罩，避免登录/注册时出现两段重复的加载提示。
export default function SubmitButton({
  children,
  buttonText,
  className = "identity-primary",
  disabled = false,
}: {
  children: ReactNode;
  /** 提交期间按钮上显示的文案，不传则保留原内容。 */
  buttonText?: string;
  className?: string;
  /** 业务性禁用（如必填未答完），与提交中的自动禁用叠加。 */
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending || disabled} aria-busy={pending}>
      {pending && buttonText ? buttonText : children}
    </button>
  );
}

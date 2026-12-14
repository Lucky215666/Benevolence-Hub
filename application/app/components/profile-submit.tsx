"use client";

import { useFormStatus } from "react-dom";

// 档案保存按钮：提交期间显示「保存中」并禁用，避免用户以为点击无效。
// 保存成功后由父组件传入 success：原按钮里画一个对勾并轻轻弹一下，
// 停留约 0.6 秒后父组件再退出编辑态；原文案隐藏保留占位，按钮宽度全程不变。
export default function ProfileSubmitButton({
  children,
  pendingText = "保存中…",
  success = false,
}: {
  children: React.ReactNode;
  pendingText?: string;
  success?: boolean;
}) {
  const { pending } = useFormStatus();
  const done = success && !pending;
  return (
    <button
      type="submit"
      className={`action primary save-button${done ? " save-done" : ""}`}
      disabled={pending || done}
      aria-label={done ? "已保存" : undefined}
    >
      <span style={done ? { visibility: "hidden" } : undefined}>{pending ? pendingText : children}</span>
      {done && (
        <svg className="save-check" viewBox="0 0 24 24" aria-hidden>
          <path d="M5 12.5l4.6 4.6L19 7.4" />
        </svg>
      )}
    </button>
  );
}

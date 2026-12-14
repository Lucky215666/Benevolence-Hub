"use client";

import { useState, type ReactNode } from "react";

// 登录/注册 Tab 纯客户端切换：两个面板常驻（hidden 切换显示），
// 切换零请求，避免整页服务端重渲染重复拉取演示账号列表导致卡顿。
export default function LoginTabs({
  initialMode,
  loginPanel,
  registerPanel,
}: {
  initialMode: "login" | "register";
  loginPanel: ReactNode;
  registerPanel: ReactNode;
}) {
  const [mode, setMode] = useState(initialMode);
  return (
    <>
      <div className="login-tabs" role="tablist" aria-label="登录或注册">
        <button
          type="button"
          className={mode === "login" ? "login-tab active" : "login-tab"}
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => setMode("login")}
        >
          手机号登录
        </button>
        <button
          type="button"
          className={mode === "register" ? "login-tab active" : "login-tab"}
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => setMode("register")}
        >
          新用户注册
        </button>
      </div>
      <div hidden={mode !== "login"}>{loginPanel}</div>
      <div hidden={mode !== "register"}>{registerPanel}</div>
    </>
  );
}

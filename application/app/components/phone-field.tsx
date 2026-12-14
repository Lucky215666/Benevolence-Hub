"use client";

import { useState } from "react";

// 手机号输入：边填边校验，不足 11 位立即标红并在标签后提示。
export default function PhoneField({
  autoComplete = "tel",
  placeholder = "请输入 11 位手机号",
}: {
  autoComplete?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const invalid = value.length > 0 && !/^\d{11}$/.test(value);

  return (
    <label className="field">
      <span className="field-label">
        手机号
        {invalid && <span className="field-hint">请填写11位数字</span>}
      </span>
      <input
        name="phone"
        inputMode="numeric"
        autoComplete={autoComplete}
        maxLength={11}
        placeholder={placeholder}
        required
        value={value}
        aria-invalid={invalid}
        className={invalid ? "field-invalid" : undefined}
        onChange={(event) => {
          // 只保留数字，避免字母、符号混入。
          setValue(event.target.value.replace(/\D/g, ""));
        }}
      />
    </label>
  );
}

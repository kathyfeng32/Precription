"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ login: form.get("login"), password: form.get("password") }),
      });
      const body = (await response.json()) as { role?: "ADMIN" | "USER"; error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? "登入失敗");
      router.push(body.role === "ADMIN" ? "/dashboard" : "/books");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "登入失敗，請稍後重試");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <label>
        <span>登入帳號</span>
        <input name="login" autoComplete="username" minLength={3} maxLength={64} required placeholder="請輸入帳號" />
      </label>
      <label>
        <span>密碼</span>
        <input name="password" type="password" autoComplete="current-password" minLength={4} maxLength={128} required placeholder="請輸入密碼" />
      </label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="button button-primary button-block" disabled={pending} type="submit">
        {pending ? "登入處理中…" : "登入系統"}
      </button>
    </form>
  );
}

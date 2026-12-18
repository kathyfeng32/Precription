import { DomainError } from "@/domain/errors";

const attempts = new Map<string, number[]>();
const WINDOW_MS = 15 * 60 * 1000;
const LIMIT = 5;

export function checkLoginThrottle(key: string): void {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) throw new DomainError("RATE_LIMITED", "登入嘗試過於頻繁，請稍後再試");
  attempts.set(key, [...recent, now]);
}

export function clearLoginThrottle(key: string): void {
  attempts.delete(key);
}

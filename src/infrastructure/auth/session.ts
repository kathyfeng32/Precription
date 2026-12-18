import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, or } from "drizzle-orm";
import { appConfig } from "@/config/app";
import { db } from "@/data/db";
import { organizations, sessions, users } from "@/data/schema";
import type { Actor } from "@/application/ports";

export interface CurrentUser extends Actor {
  login: string;
  displayName: string;
  companyName: string | null;
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + appConfig.sessionTtlSeconds * 1000);
  await db.insert(sessions).values({ userId, tokenHash: tokenHash(token), expiresAt });
  const store = await cookies();
  store.set(appConfig.sessionCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(appConfig.sessionCookie)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(token)));
  store.delete(appConfig.sessionCookie);
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(appConfig.sessionCookie)?.value;
  if (!token) return null;
  const [row] = await db
    .select({
      userId: users.id,
      organizationId: users.organizationId,
      role: users.role,
      login: users.login,
      displayName: users.displayName,
      companyName: organizations.companyName,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(organizations, eq(users.organizationId, organizations.id))
    .where(and(
      eq(sessions.tokenHash, tokenHash(token)),
      gt(sessions.expiresAt, new Date()),
      eq(users.status, "ACTIVE"),
      or(eq(users.role, "ADMIN"), eq(organizations.status, "ACTIVE")),
    ))
    .limit(1);
  return row ?? null;
}

export const appConfig = {
  locale: "zh-TW",
  timeZone: "Asia/Taipei",
  quantityScale: 0,
  packageTypes: ["盒", "瓶"] as const,
  targetTypes: ["OWNER", "VET_CLINIC", "DEALER"] as const,
  defaultPageSize: 20,
  maxPageSize: 100,
  sessionCookie: "prescription_session",
  sessionTtlSeconds: 60 * 60 * 8,
} as const;

export type PackageType = (typeof appConfig.packageTypes)[number];
export type TargetType = (typeof appConfig.targetTypes)[number];

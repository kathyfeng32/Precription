import { hashPassword } from "@/infrastructure/auth/password";
import { eq } from "drizzle-orm";
import { drugs, organizations, users } from "./schema";
import { closeDatabase, db as database } from "./db";

async function main() {

const adminPasswordHash = await hashPassword("AdminTest123!");
const storePasswordHash = await hashPassword("StoreTest123!");
const trialStores = [
  { login: "BA002", displayName: "明誠店" },
  { login: "BC003", displayName: "台南崇德店" },
  { login: "BC001", displayName: "永康南工店" },
] as const;
const trialStorePasswordHashes = new Map(
  await Promise.all(trialStores.map(async (store) => [store.login, await hashPassword(store.login)] as const)),
);

await database.transaction(async (tx) => {
  await tx.insert(users).values({
    login: "admin",
    displayName: "系統管理者",
    passwordHash: adminPasswordHash,
    role: "ADMIN",
  }).onConflictDoUpdate({
    target: users.login,
    set: { displayName: "系統管理者", passwordHash: adminPasswordHash, role: "ADMIN", status: "ACTIVE", updatedAt: new Date() },
  });

  const [admin] = await tx.select({ id: users.id }).from(users).where(eq(users.login, "admin")).limit(1);

  const [demo] = await tx.select({ id: users.id }).from(users).where(eq(users.login, "demo")).limit(1);
  if (!demo) {
    const [organization] = await tx.insert(organizations).values({
      companyName: "示範動物用藥品行",
      businessAddress: "臺北市示範路 1 號",
      responsiblePerson: "王小明",
      sellerLicenseNo: "動藥販字第 DEMO-001 號",
    }).returning({ id: organizations.id });
    await tx.insert(users).values({
      organizationId: organization.id,
      login: "demo",
      displayName: "示範帳號",
      passwordHash: storePasswordHash,
      role: "USER",
    });
  } else {
    await tx.update(users).set({ passwordHash: storePasswordHash, status: "ACTIVE", updatedAt: new Date() }).where(eq(users.id, demo.id));
  }

  for (const store of trialStores) {
    const passwordHash = trialStorePasswordHashes.get(store.login)!;
    const [existingUser] = await tx
      .select({ id: users.id, organizationId: users.organizationId })
      .from(users)
      .where(eq(users.login, store.login))
      .limit(1);

    let organizationId = existingUser?.organizationId ?? null;
    if (!organizationId) {
      const [organization] = await tx.insert(organizations).values({
        companyName: store.displayName,
        businessAddress: "試行門市資料待補",
        responsiblePerson: "待補",
        sellerLicenseNo: "待補",
      }).returning({ id: organizations.id });
      organizationId = organization.id;
    } else {
      await tx.update(organizations).set({ companyName: store.displayName, status: "ACTIVE", updatedAt: new Date() }).where(eq(organizations.id, organizationId));
    }

    if (existingUser) {
      await tx.update(users).set({
        organizationId,
        displayName: store.displayName,
        passwordHash,
        role: "USER",
        status: "ACTIVE",
        updatedAt: new Date(),
      }).where(eq(users.id, existingUser.id));
    } else {
      await tx.insert(users).values({
        organizationId,
        login: store.login,
        displayName: store.displayName,
        passwordHash,
        role: "USER",
      });
    }
  }

  const creatorId = admin.id;
  await tx.insert(drugs).values([
    { productCode: "DEMO-A", name: "示範處方藥品 A", drugLicenseNo: "動物藥入字第 DEMO-A 號", supplierName: "示範藥品股份有限公司", createdBy: creatorId },
    { productCode: "DEMO-B", name: "示範處方藥品 B", drugLicenseNo: "動物藥製字第 DEMO-B 號", supplierName: "安心動藥有限公司", createdBy: creatorId },
  ]).onConflictDoNothing();
});

await closeDatabase();
console.log("Seed completed. admin, demo, BA002, BC003, and BC001 are ready.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

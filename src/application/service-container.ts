import "server-only";
import { DrizzleInventoryRepository } from "@/data/drizzle-inventory-repository";
import { InventoryService } from "./inventory-service";

export const inventoryService = new InventoryService(new DrizzleInventoryRepository());

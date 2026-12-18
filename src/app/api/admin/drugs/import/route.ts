import ExcelJS from "exceljs";
import { inArray } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, drugs } from "@/data/schema";
import { DomainError } from "@/domain/errors";
import { drugInput } from "@/domain/validation";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export const runtime = "nodejs";

const REQUIRED_HEADERS = ["品號", "藥品名稱", "許可證字號", "供應商名稱"] as const;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_ROWS = 1000;

export async function POST(request: Request) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx")) {
      throw new DomainError("VALIDATION_ERROR", "請選擇 .xlsx 格式的藥品匯入表");
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      throw new DomainError("VALIDATION_ERROR", "匯入檔案必須小於 5 MB 且不可為空檔");
    }

    const workbook = new ExcelJS.Workbook();
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    await workbook.xlsx.load(fileBuffer as unknown as ArrayBuffer);
    const worksheet = workbook.getWorksheet("藥品匯入") ?? workbook.worksheets[0];
    if (!worksheet) throw new DomainError("VALIDATION_ERROR", "匯入表中沒有可讀取的工作表");

    const columns = new Map<string, number>();
    worksheet.getRow(1).eachCell((cell, columnNumber) => columns.set(cell.text.trim(), columnNumber));
    const missingHeaders = REQUIRED_HEADERS.filter((header) => !columns.has(header));
    if (missingHeaders.length) {
      throw new DomainError("VALIDATION_ERROR", `匯入表缺少必填欄位：${missingHeaders.join("、")}`);
    }

    const importedRows: Array<{ rowNumber: number; productCode: string; name: string; drugLicenseNo: string; supplierName: string }> = [];
    const validationErrors: string[] = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const raw = {
        productCode: row.getCell(columns.get("品號")!).text.trim(),
        name: row.getCell(columns.get("藥品名稱")!).text.trim(),
        drugLicenseNo: row.getCell(columns.get("許可證字號")!).text.trim(),
        supplierName: row.getCell(columns.get("供應商名稱")!).text.trim(),
      };
      if (Object.values(raw).every((value) => !value)) return;
      const parsed = drugInput.safeParse(raw);
      if (!parsed.success) {
        const fields = Object.keys(parsed.error.flatten().fieldErrors).join("、");
        validationErrors.push(`第 ${rowNumber} 列：${fields || "欄位"}未正確填寫`);
        return;
      }
      importedRows.push({ rowNumber, ...parsed.data });
    });

    if (validationErrors.length) {
      throw new DomainError("VALIDATION_ERROR", validationErrors.slice(0, 10).join("；"), { totalErrors: validationErrors.length });
    }
    if (!importedRows.length) throw new DomainError("VALIDATION_ERROR", "匯入表中沒有藥品資料");
    if (importedRows.length > MAX_ROWS) throw new DomainError("VALIDATION_ERROR", `單次最多匯入 ${MAX_ROWS} 筆藥品`);

    assertNoDuplicates(importedRows, "productCode", "品號");

    const productCodes = importedRows.map((row) => row.productCode);
    const existing = await db
      .select({ productCode: drugs.productCode })
      .from(drugs)
      .where(inArray(drugs.productCode, productCodes));
    const existingCodes = new Set(existing.map((row) => row.productCode));
    const conflicts = importedRows
      .filter((row) => existingCodes.has(row.productCode))
      .map((row) => `第 ${row.rowNumber} 列品號「${row.productCode}」已存在`);
    if (conflicts.length) throw new DomainError("CONFLICT", conflicts.slice(0, 10).join("；"), { totalConflicts: conflicts.length });

    await db.transaction(async (tx) => {
      await tx.insert(drugs).values(importedRows.map((row) => ({
        productCode: row.productCode,
        name: row.name,
        drugLicenseNo: row.drugLicenseNo,
        supplierName: row.supplierName,
        createdBy: actor.userId,
      })));
      await tx.insert(auditLogs).values({
        actorUserId: actor.userId,
        action: "DRUGS_IMPORTED",
        resourceType: "drug_import",
        requestId: requestIdentifier,
        afterJson: { count: importedRows.length, productCodes },
      });
    });

    return Response.json({ data: { importedCount: importedRows.length }, requestId: requestIdentifier }, { status: 201 });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}

function assertNoDuplicates<T extends { rowNumber: number }>(rows: T[], key: keyof T, label: string) {
  const seen = new Map<unknown, number>();
  for (const row of rows) {
    const value = row[key];
    const firstRow = seen.get(value);
    if (firstRow) throw new DomainError("VALIDATION_ERROR", `第 ${row.rowNumber} 列${label}與第 ${firstRow} 列重複`);
    seen.set(value, row.rowNumber);
  }
}

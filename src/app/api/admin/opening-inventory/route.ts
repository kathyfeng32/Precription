import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, books, drugs, organizations, purchases, users } from "@/data/schema";
import { DomainError } from "@/domain/errors";
import {
  OPENING_INVENTORY_HEADERS,
  openingInventoryRowInput,
  openingInventoryRowKey,
  type OpeningInventoryRowInput,
} from "@/domain/opening-inventory";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_ROWS = 2000;

type ParsedRow = OpeningInventoryRowInput & { rowNumber: number; sourceReference: string };

export async function POST(request: Request) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const mode = new URL(request.url).searchParams.get("mode") === "commit" ? "commit" : "validate";
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx")) {
      throw new DomainError("VALIDATION_ERROR", "請選擇 .xlsx 格式的期初庫存匯入表");
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      throw new DomainError("VALIDATION_ERROR", "匯入檔案必須小於 5 MB 且不可為空檔");
    }

    const parsedRows = await parseWorkbook(file);
    const analysis = await analyzeRows(parsedRows);
    if (mode === "validate") {
      return Response.json({ data: analysis.summary, requestId: requestIdentifier });
    }

    const result = await db.transaction(async (tx) => {
      const activeBookRows = await tx
        .select({ id: books.id, organizationId: books.organizationId, drugId: books.drugId, licenseNo: books.drugLicenseNoSnapshot })
        .from(books)
        .where(and(
          inArray(books.organizationId, [...new Set(analysis.rows.map((row) => row.organizationId))]),
          inArray(books.drugId, [...new Set(analysis.rows.map((row) => row.drug.id))]),
          eq(books.status, "ACTIVE"),
        ));
      const bookByKey = new Map(activeBookRows.map((book) => [bookKey(book.organizationId, book.drugId, book.licenseNo), book.id]));

      const sourceReferences = analysis.rows.map((row) => row.sourceReference);
      const existingPurchaseRows = await tx
        .select({ sourceReference: purchases.sourceReference })
        .from(purchases)
        .where(inArray(purchases.sourceReference, sourceReferences));
      const existingReferences = new Set(existingPurchaseRows.flatMap((row) => row.sourceReference ? [row.sourceReference] : []));

      let createdBookCount = 0;
      let importedCount = 0;
      let skippedCount = 0;
      for (const row of analysis.rows) {
        if (existingReferences.has(row.sourceReference)) {
          skippedCount += 1;
          continue;
        }
        const key = bookKey(row.organizationId, row.drug.id, row.drugLicenseNo);
        let bookId = bookByKey.get(key);
        if (!bookId) {
          const [createdBook] = await tx.insert(books).values({
            organizationId: row.organizationId,
            drugId: row.drug.id,
            drugNameSnapshot: row.drug.name,
            drugLicenseNoSnapshot: row.drugLicenseNo,
            supplierNameSnapshot: row.drug.supplierName,
            createdBy: actor.userId,
          }).returning({ id: books.id });
          bookId = createdBook.id;
          bookByKey.set(key, bookId);
          createdBookCount += 1;
        }
        await tx.insert(purchases).values({
          bookId,
          purchaseDate: row.snapshotDate,
          lotNo: row.lotNo,
          packageType: row.packageType,
          quantity: row.quantity,
          remainingQuantity: row.quantity,
          supplierNameSnapshot: row.drug.supplierName,
          entryType: "OPENING_BALANCE",
          sourceReference: row.sourceReference,
          createdBy: actor.userId,
        });
        importedCount += 1;
      }

      await tx.insert(auditLogs).values({
        actorUserId: actor.userId,
        action: "OPENING_INVENTORY_IMPORTED",
        resourceType: "opening_inventory_import",
        requestId: requestIdentifier,
        afterJson: {
          importedCount,
          createdBookCount,
          skippedCount,
          licenseMismatchCount: analysis.summary.licenseMismatchCount,
        },
      });
      return { importedCount, createdBookCount, skippedCount };
    });

    return Response.json({ data: { ...analysis.summary, ...result }, requestId: requestIdentifier }, { status: 201 });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}

async function parseWorkbook(file: File): Promise<ParsedRow[]> {
  const workbook = new ExcelJS.Workbook();
  const fileBuffer = Buffer.from(await file.arrayBuffer());
  await workbook.xlsx.load(fileBuffer as unknown as ArrayBuffer);
  const worksheet = workbook.getWorksheet("期初庫存匯入") ?? workbook.worksheets[0];
  if (!worksheet) throw new DomainError("VALIDATION_ERROR", "匯入表中沒有可讀取的工作表");

  const columns = new Map<string, number>();
  worksheet.getRow(1).eachCell((cell, columnNumber) => columns.set(cell.text.trim(), columnNumber));
  const missingHeaders = OPENING_INVENTORY_HEADERS.filter((header) => !columns.has(header));
  if (missingHeaders.length) {
    throw new DomainError("VALIDATION_ERROR", `匯入表缺少必填欄位：${missingHeaders.join("、")}`);
  }

  const rows: ParsedRow[] = [];
  const validationErrors: string[] = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const raw = {
      storeLogin: cellText(row.getCell(columns.get("門市登入帳號")!)),
      productCode: cellText(row.getCell(columns.get("品號")!)),
      drugLicenseNo: cellText(row.getCell(columns.get("藥證字號")!)),
      lotNo: cellText(row.getCell(columns.get("批號")!)),
      quantity: cellQuantity(row.getCell(columns.get("期初數量")!)),
      packageType: cellText(row.getCell(columns.get("包裝類別")!)),
      snapshotDate: cellDate(row.getCell(columns.get("盤點基準日")!)),
    };
    if (Object.values(raw).every((value) => !value)) return;
    const parsed = openingInventoryRowInput.safeParse(raw);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => issue.message).join("、");
      validationErrors.push(`第 ${rowNumber} 列：${messages}`);
      return;
    }
    const key = openingInventoryRowKey(parsed.data);
    rows.push({ rowNumber, ...parsed.data, sourceReference: createHash("sha256").update(`OPENING|${key}`).digest("hex") });
  });

  if (validationErrors.length) {
    throw new DomainError("VALIDATION_ERROR", validationErrors.slice(0, 15).join("；"), { totalErrors: validationErrors.length });
  }
  if (!rows.length) throw new DomainError("VALIDATION_ERROR", "匯入表中沒有期初庫存資料");
  if (rows.length > MAX_ROWS) throw new DomainError("VALIDATION_ERROR", `單次最多匯入 ${MAX_ROWS} 筆期初庫存`);

  const seen = new Map<string, number>();
  for (const row of rows) {
    const key = openingInventoryRowKey(row);
    const firstRow = seen.get(key);
    if (firstRow) {
      throw new DomainError("VALIDATION_ERROR", `第 ${row.rowNumber} 列與第 ${firstRow} 列為相同門市、品號、藥證、批號及盤點日，請先合併數量`);
    }
    seen.set(key, row.rowNumber);
  }
  return rows;
}

async function analyzeRows(rows: ParsedRow[]) {
  const storeLogins = [...new Set(rows.map((row) => row.storeLogin))];
  const productCodes = [...new Set(rows.map((row) => row.productCode))];
  const [storeRows, drugRows] = await Promise.all([
    db.select({
      login: users.login,
      userStatus: users.status,
      organizationId: organizations.id,
      organizationStatus: organizations.status,
      companyName: organizations.companyName,
    }).from(users).innerJoin(organizations, eq(users.organizationId, organizations.id)).where(inArray(users.login, storeLogins)),
    db.select({
      id: drugs.id,
      productCode: drugs.productCode,
      name: drugs.name,
      currentLicenseNo: drugs.drugLicenseNo,
      supplierName: drugs.supplierName,
      status: drugs.status,
    }).from(drugs).where(inArray(drugs.productCode, productCodes)),
  ]);
  const storeByLogin = new Map(storeRows.map((store) => [store.login, store]));
  const drugByCode = new Map(drugRows.map((drug) => [drug.productCode, drug]));
  const errors: string[] = [];

  const resolvedRows = rows.flatMap((row) => {
    const store = storeByLogin.get(row.storeLogin);
    const drug = drugByCode.get(row.productCode);
    if (!store) errors.push(`第 ${row.rowNumber} 列：找不到門市登入帳號「${row.storeLogin}」`);
    else if (store.userStatus !== "ACTIVE" || store.organizationStatus !== "ACTIVE") errors.push(`第 ${row.rowNumber} 列：門市「${row.storeLogin}」目前未啟用`);
    if (!drug) errors.push(`第 ${row.rowNumber} 列：找不到品號「${row.productCode}」`);
    else if (drug.status !== "ACTIVE") errors.push(`第 ${row.rowNumber} 列：品號「${row.productCode}」目前已封存`);
    return store && drug && store.userStatus === "ACTIVE" && store.organizationStatus === "ACTIVE" && drug.status === "ACTIVE"
      ? [{ ...row, organizationId: store.organizationId, companyName: store.companyName, drug }]
      : [];
  });
  if (errors.length) throw new DomainError("VALIDATION_ERROR", errors.slice(0, 15).join("；"), { totalErrors: errors.length });

  const activeBookRows = await db.select({
    organizationId: books.organizationId,
    drugId: books.drugId,
    licenseNo: books.drugLicenseNoSnapshot,
  }).from(books).where(and(
    inArray(books.organizationId, [...new Set(resolvedRows.map((row) => row.organizationId))]),
    inArray(books.drugId, [...new Set(resolvedRows.map((row) => row.drug.id))]),
    eq(books.status, "ACTIVE"),
  ));
  const existingBookKeys = new Set(activeBookRows.map((book) => bookKey(book.organizationId, book.drugId, book.licenseNo)));
  const sourceReferences = resolvedRows.map((row) => row.sourceReference);
  const existingPurchases = await db.select({ sourceReference: purchases.sourceReference })
    .from(purchases).where(inArray(purchases.sourceReference, sourceReferences));
  const existingReferences = new Set(existingPurchases.flatMap((row) => row.sourceReference ? [row.sourceReference] : []));
  const rowsToImport = resolvedRows.filter((row) => !existingReferences.has(row.sourceReference));
  const allBookKeys = new Set(rowsToImport.map((row) => bookKey(row.organizationId, row.drug.id, row.drugLicenseNo)));
  const newBookCount = [...allBookKeys].filter((key) => !existingBookKeys.has(key)).length;
  const licenseMismatchRows = resolvedRows.filter((row) => normalize(row.drugLicenseNo) !== normalize(row.drug.currentLicenseNo));
  const warnings = licenseMismatchRows.slice(0, 10).map((row) =>
    `第 ${row.rowNumber} 列品號「${row.productCode}」使用藥證「${row.drugLicenseNo}」，與目前主檔「${row.drug.currentLicenseNo}」不同；將依匯入藥證另建紀錄簿。`,
  );

  return {
    rows: resolvedRows,
    summary: {
      validRowCount: resolvedRows.length,
      importableRowCount: rowsToImport.length,
      duplicateSkippedCount: resolvedRows.length - rowsToImport.length,
      newBookCount,
      existingBookCount: allBookKeys.size - newBookCount,
      licenseMismatchCount: licenseMismatchRows.length,
      warnings,
    },
  };
}

function bookKey(organizationId: string, drugId: string, licenseNo: string) {
  return `${organizationId}|${drugId}|${normalize(licenseNo)}`;
}

function normalize(value: string) {
  return value.trim().toLocaleUpperCase("zh-Hant");
}

function cellText(cell: ExcelJS.Cell): string {
  return cell.text.trim();
}

function cellQuantity(cell: ExcelJS.Cell): string {
  if (typeof cell.value === "number") return Number.isInteger(cell.value) ? String(cell.value) : cell.text.trim();
  return cell.text.trim().replaceAll(",", "");
}

function cellDate(cell: ExcelJS.Cell): string {
  if (cell.value instanceof Date) return cell.value.toISOString().slice(0, 10);
  const value = cell.text.trim().replaceAll("/", "-");
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (!match) return value;
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

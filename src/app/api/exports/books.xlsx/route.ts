import ExcelJS from "exceljs";
import { listBooks } from "@/data/queries";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin } from "@/infrastructure/http/auth-guard";

const safeCell = (value: string) => (/^[=+\-@]/.test(value) ? `'${value}` : value);

export async function GET(request: Request) {
  const id = requestId(request);
  try {
    const actor = await requireAdmin();
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.trim() ?? "";
    const statusValue = params.get("status");
    const status = statusValue === "ACTIVE" || statusValue === "ARCHIVED" ? statusValue : undefined;
    const prescriptionValue = params.get("prescription");
    const prescription = prescriptionValue === "YES" || prescriptionValue === "NO" ? prescriptionValue : undefined;
    const rows = await listBooks(actor, q, { status, prescription, from: params.get("from") || undefined, to: params.get("to") || undefined });
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "處方藥品紀錄簿系統";
    const conditions = workbook.addWorksheet("查詢條件");
    conditions.columns = [
      { header: "查詢關鍵字", key: "q", width: 24 },
      { header: "狀態", key: "status", width: 12 },
      { header: "處方箋", key: "prescription", width: 12 },
      { header: "起始日期", key: "from", width: 14 },
      { header: "結束日期", key: "to", width: 14 },
      { header: "匯出時間", key: "exportedAt", width: 24 },
      { header: "總筆數", key: "count", width: 12 },
    ];
    conditions.addRow({ q: safeCell(q || "全部"), status: status ?? "全部", prescription: prescription === "YES" ? "是" : prescription === "NO" ? "否" : "不限", from: params.get("from") ?? "", to: params.get("to") ?? "", exportedAt: new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }), count: rows.length });
    const records = workbook.addWorksheet("紀錄簿");
    records.columns = [
      { header: "營業主體", key: "companyName", width: 28 },
      { header: "藥品名稱", key: "drugName", width: 28 },
      { header: "藥品許可證字號", key: "licenseNo", width: 28 },
      { header: "供應商", key: "supplierName", width: 28 },
      { header: "可用庫存", key: "availableQuantity", width: 14 },
      { header: "狀態", key: "status", width: 12 },
    ];
    records.addRows(rows.map((row) => ({
      companyName: safeCell(row.companyName), drugName: safeCell(row.drugName), licenseNo: safeCell(row.licenseNo), supplierName: safeCell(row.supplierName), availableQuantity: Number(row.availableQuantity), status: row.status,
    })));
    for (const worksheet of workbook.worksheets) {
      worksheet.views = [{ state: "frozen", ySplit: 1 }];
      worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF205B49" } };
      worksheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(worksheet.rowCount, 1), column: worksheet.columnCount } };
    }
    const data = await workbook.xlsx.writeBuffer();
    const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei", dateStyle: "short", timeStyle: "medium" })
      .format(new Date())
      .replace(/[-: ]/g, "");
    return new Response(new Uint8Array(data), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="prescription-books-${stamp}.xlsx"`,
        "x-request-id": id,
      },
    });
  } catch (error) {
    return errorResponse(error, id);
  }
}

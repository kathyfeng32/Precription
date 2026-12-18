import ExcelJS from "exceljs";
import { OPENING_INVENTORY_HEADERS } from "@/domain/opening-inventory";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin } from "@/infrastructure/http/auth-guard";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestIdentifier = requestId(request);
  try {
    await requireAdmin();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "動物處方藥品販賣管理";
    const sheet = workbook.addWorksheet("期初庫存匯入", { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.addRow([...OPENING_INVENTORY_HEADERS]);
    sheet.columns = [
      { width: 18 }, { width: 18 }, { width: 24 }, { width: 18 },
      { width: 14 }, { width: 12 }, { width: 15 },
    ];
    const header = sheet.getRow(1);
    header.height = 24;
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF245B47" } };
    header.alignment = { vertical: "middle", horizontal: "center" };
    sheet.autoFilter = { from: "A1", to: "G1" };
    for (let row = 2; row <= 2001; row += 1) {
      sheet.getCell(`F${row}`).dataValidation = { type: "list", allowBlank: false, formulae: ['"盒,瓶"'] };
      sheet.getCell(`E${row}`).numFmt = "0";
      sheet.getCell(`G${row}`).numFmt = "yyyy-mm-dd";
    }

    const instructions = workbook.addWorksheet("填寫說明");
    instructions.addRows([
      ["欄位", "填寫規則"],
      ["門市登入帳號", "使用本系統的門市登入帳號，必須為啟用狀態。"],
      ["品號", "必須與藥品主檔的品號完全相同。"],
      ["藥證字號", "依實際庫存包裝上的藥證填寫；即使與目前主檔不同，仍會依此藥證分開建簿。"],
      ["批號", "依實際庫存批號填寫。"],
      ["期初數量", "只能填大於或等於 1 的整數。"],
      ["包裝類別", "只能選擇盒或瓶。"],
      ["盤點基準日", "格式 yyyy-mm-dd，不得晚於匯入當日。"],
      ["重複判定", "同一門市、品號、藥證、批號及盤點基準日視為同一筆；再次匯入會略過。"],
    ]);
    instructions.columns = [{ width: 20 }, { width: 88 }];
    instructions.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    instructions.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF245B47" } };

    const buffer = await workbook.xlsx.writeBuffer();
    return new Response(buffer as ArrayBuffer, {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": "attachment; filename=opening-inventory-template.xlsx",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}

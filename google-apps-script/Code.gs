const STORE_SPREADSHEETS = Object.freeze({
  BA002: "1s2rPKCWDGiczWHGLCViKKLyGgXTjz5Da4pvKDIGROxs",
  BC003: "1SvxwquUgdhyzRY18oh6GKG52i-Yr4vx-K09eM8005MU",
  BC001: "1Ji0uOPx7vQseVAO3CtErSx3r1-WLTet23FrYRp94e6Q",
  BA005: "1uk1mLldeURa1e4dgsE8QB2KAx-_LmnkuVErjwb8qjyU",
});

const STORE_ACCOUNTS = Object.freeze({
  BA002: { password: "BA002", name: "明誠店" },
  BC003: { password: "BC003", name: "台南崇德店" },
  BC001: { password: "BC001", name: "永康南工店" },
  BA005: { password: "BA005", name: "岡燕店" },
});

const TARGET_TYPE_LABELS = Object.freeze({
  OWNER: "飼主",
  VET_CLINIC: "獸醫診療機構",
  DEALER: "販賣業者",
});

function doGet() {
  return HtmlService.createTemplateFromFile("Index")
    .evaluate()
    .setTitle("動物處方藥品販賣管理")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function loginStore(login, password) {
  const storeLogin = String(login || "").trim().toUpperCase();
  const account = STORE_ACCOUNTS[storeLogin];
  if (!account || String(password || "") !== account.password) {
    throw new Error("帳號或密碼錯誤");
  }

  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put("session:" + token, storeLogin, 21600);
  return {
    token: token,
    storeLogin: storeLogin,
    storeName: account.name,
    drugs: readDrugIndex_(storeLogin),
  };
}

function resumeStoreSession(token) {
  const storeLogin = requireStoreSession_(token);
  return {
    token: token,
    storeLogin: storeLogin,
    storeName: STORE_ACCOUNTS[storeLogin].name,
    drugs: readDrugIndex_(storeLogin),
  };
}

function logoutStore(token) {
  if (token) CacheService.getScriptCache().remove("session:" + token);
  return true;
}

function submitStoreSale(token, input) {
  const storeLogin = requireStoreSession_(token);
  const payload = input || {};
  const productCode = String(payload.productCode || "").trim().toUpperCase();
  const lotNo = String(payload.lotNo || "").trim();
  const packageType = String(payload.packageType || "").trim();
  const quantity = Number(payload.quantity);
  const targetType = String(payload.targetType || "").trim();
  const saleDate = String(payload.saleDate || "").trim();
  const invoiceOrReceiptNo = String(payload.invoiceOrReceiptNo || "").trim();
  const targetName = String(payload.targetName || "").trim();
  const note = String(payload.note || "").trim();
  const hasPrescription = payload.hasPrescription === true || payload.hasPrescription === "true";

  if (!/^[A-Z]{2}\d+$/.test(productCode)) throw new Error("請選擇藥品");
  if (!lotNo || lotNo.length > 100) throw new Error("請輸入正確批號");
  if (["盒", "瓶"].indexOf(packageType) === -1) throw new Error("包裝類別錯誤");
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error("銷售數量必須為 1 以上整數");
  if (!TARGET_TYPE_LABELS[targetType]) throw new Error("銷售對象類別錯誤");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) throw new Error("銷售日期錯誤");
  if (!invoiceOrReceiptNo || invoiceOrReceiptNo.length > 100) throw new Error("請輸入發票或收據存根聯號碼");
  if (targetName.length > 200 || note.length > 500) throw new Error("輸入文字過長");

  const today = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd");
  if (saleDate > today) throw new Error("銷售日期不可晚於今天");

  const spreadsheet = SpreadsheetApp.openById(STORE_SPREADSHEETS[storeLogin]);
  const indexSheet = spreadsheet.getSheetByName("藥品索引");
  const productCodes = indexSheet.getLastRow() > 1
    ? indexSheet.getRange(2, 1, indexSheet.getLastRow() - 1, 1).getDisplayValues().flat()
    : [];
  if (productCodes.indexOf(productCode) === -1) throw new Error("此門市沒有這項藥品");

  const sheet = spreadsheet.getSheetByName(productCode);
  if (!sheet) throw new Error("找不到此藥品分頁");

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const now = new Date();
    const saleId = "SALE-" + Utilities.formatDate(now, "Asia/Taipei", "yyyyMMdd-HHmmss") + "-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    appendSaleRows_(sheet, [[
      saleDate,
      Utilities.formatDate(now, "Asia/Taipei", "HH:mm:ss"),
      saleId,
      lotNo,
      TARGET_TYPE_LABELS[targetType],
      targetName,
      quantity,
      packageType,
      hasPrescription ? "是" : "否",
      invoiceOrReceiptNo,
      note,
      storeLogin,
      Utilities.formatDate(now, "Asia/Taipei", "yyyy-MM-dd HH:mm:ss"),
    ]]);
    SpreadsheetApp.flush();
    return { ok: true, saleId: saleId, productCode: productCode };
  } finally {
    lock.releaseLock();
  }
}

function requireStoreSession_(token) {
  const key = "session:" + String(token || "");
  const storeLogin = CacheService.getScriptCache().get(key);
  if (!storeLogin || !STORE_ACCOUNTS[storeLogin]) throw new Error("登入已逾時，請重新登入");
  CacheService.getScriptCache().put(key, storeLogin, 21600);
  return storeLogin;
}

function readDrugIndex_(storeLogin) {
  const spreadsheet = SpreadsheetApp.openById(STORE_SPREADSHEETS[storeLogin]);
  const sheet = spreadsheet.getSheetByName("藥品索引");
  if (!sheet || sheet.getLastRow() < 2) return [];
  const sheetIds = {};
  spreadsheet.getSheets().forEach(function (tab) { sheetIds[tab.getName()] = tab.getSheetId(); });
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getDisplayValues()
    .filter(function (row) { return row[0]; })
    .map(function (row) {
      return {
        productCode: row[0], drugName: row[1], licenseNo: row[2], supplierName: row[3],
        recordUrl: sheetIds[row[0]] !== undefined
          ? "https://docs.google.com/spreadsheets/d/" + spreadsheet.getId() + "/edit#gid=" + sheetIds[row[0]]
          : null,
      };
    });
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const payload = JSON.parse(event.postData && event.postData.contents || "{}");
    const storedSecret = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET");
    const expectedSecret = storedSecret && storedSecret.trim();
    if (!expectedSecret || payload.secret !== expectedSecret) throw new Error("驗證失敗");

    if (payload.action === "healthcheck") {
      const stores = Object.keys(STORE_ACCOUNTS).map(function (storeLogin) {
        return {
          storeLogin: storeLogin,
          storeName: STORE_ACCOUNTS[storeLogin].name,
          drugCount: readDrugIndex_(storeLogin).length,
        };
      });
      return jsonResponse({ ok: true, stores: stores });
    }

    const spreadsheetId = STORE_SPREADSHEETS[payload.storeLogin];
    if (!spreadsheetId) throw new Error("未設定此門市的試算表");
    if (!/^[A-Z]{2}\d+$/.test(String(payload.productCode || ""))) throw new Error("品號格式錯誤");
    if (!Array.isArray(payload.allocations) || !payload.allocations.length) throw new Error("缺少銷售批號資料");

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(payload.productCode);
    if (!sheet) throw new Error("找不到此品號的藥品分頁");

    const layout = salesSheetLayout_(sheet);
    const firstSaleRow = layout.firstSaleRow;
    const existingSaleIds = sheet.getLastRow() >= firstSaleRow
      ? sheet.getRange(firstSaleRow, layout.idColumn, sheet.getLastRow() - firstSaleRow + 1, 1).getDisplayValues().flat()
      : [];
    if (existingSaleIds.includes(payload.saleId)) return jsonResponse({ ok: true, duplicate: true });

    const rows = payload.allocations.map(function (allocation) {
      const createdAt = new Date(allocation.createdAt);
      return [
        allocation.saleDate,
        Utilities.formatDate(createdAt, "Asia/Taipei", "HH:mm:ss"),
        payload.saleId,
        allocation.lotNo,
        allocation.targetType,
        allocation.targetName,
        allocation.quantity,
        allocation.packageType,
        allocation.hasPrescription,
        allocation.invoiceOrReceiptNo,
        allocation.note,
        payload.actorLogin,
        Utilities.formatDate(createdAt, "Asia/Taipei", "yyyy-MM-dd HH:mm:ss"),
      ];
    });

    appendSaleRows_(sheet, rows);
    SpreadsheetApp.flush();
    return jsonResponse({ ok: true, rowsWritten: rows.length });
  } catch (error) {
    return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

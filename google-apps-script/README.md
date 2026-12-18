# 免費門市銷售工具與 Google Sheets 同步

此 Apps Script 提供已上線的門市登入、銷售登錄、紀錄簿搜尋與試算表列印入口，也保留完整系統後端的銷售同步介面。

## 模組與資料流

- `Index.html`：門市畫面與表單操作，透過 `google.script.run` 呼叫後端。
- `Code.gs`：門市帳號、工作階段、輸入驗證、藥品搜尋及試算表對應。
- `SaleSheet.gs`：銷售欄位轉換、六欄列印版與隱藏系統欄位的資料存取。
- `appsscript.json`：台灣時區與網頁部署設定。

銷售表頭在第 8 列，資料自第 9 列起寫入。A–F 欄為日期、批號、銷售對象、銷售數量、單據號碼、備註；G–N 欄隱藏保存銷售時間、紀錄編號、對象類別與名稱、包裝、處方箋、操作者及建立時間。門市工具由人員輸入批號，不執行庫存 FIFO。

## 門市與維護

目前支援 BA002 明誠店、BC003 台南崇德店、BC001 永康南工店、BA005 岡燕店。帳號及試算表 ID 的對應集中於 `Code.gs`；新增門市時，先建立專屬試算表，清空新副本的銷售及進貨資訊，再更新對應設定。請維持此儲存庫私人可見。

## 部署

使用 `@google/clasp` 登入具專案權限的 Google 帳號，先於 Apps Script 帳號設定啟用 API。以 `clasp clone <scriptId>` 或本機 `.clasp.json` 綁定既有專案；該綁定檔及 Google 登入憑證不納入 Git。

上傳前使用 `clasp status` 核對檔案，再執行 `clasp push`、`clasp create-version`，最後以 `clasp update-deployment <deploymentId> --versionNumber <version>` 更新既有部署，保留門市正在使用的網址。

部署前請在Apps Script「專案設定／指令碼屬性」新增：

- `WEBHOOK_SECRET`：與網站環境變數 `GOOGLE_SHEETS_WEBHOOK_SECRET` 相同的高強度隨機值。

部署為網頁應用程式後，將執行網址填入網站環境變數 `GOOGLE_SHEETS_WEBHOOK_URL`。

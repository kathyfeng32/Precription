# 處方藥品紀錄簿系統

## 目前使用版本

- `google-apps-script/`：已上線的免費門市工具，提供門市登入、銷售登錄、紀錄簿搜尋及 Google 試算表分頁列印。目前門市為 BA002、BC003、BC001、BA005。
- `src/`：原完整系統，包含管理後台、藥品主檔、進貨、庫存及紀錄簿；目前保留於本機。
- 門市試算表採六欄列印版，系統資料保留於隱藏欄位。部署與維護方式見 `google-apps-script/README.md`。
- Git 不包含本機環境金鑰、資料庫、銷售遷移備份及已填寫的匯入 Excel。這些資料須另行安全交接。

供動物用藥品販賣業者使用的多帳號進銷存與紀錄簿系統。支援藥品主檔、首批進貨、追加進貨、FIFO 批號分配、跨批銷售、庫存追溯、銷售作廢回補、XLSX 匯出、固定 A4 紀錄簿與稽核紀錄。

本系統依專案規格實作固定紀錄格式，不代表或宣稱已符合任何特定法規；正式上線前仍需由業務與法遵確認。

## Architecture

```text
Browser
  ↓
Presentation / UI (Next.js App Router)
  ↓
Application Services (use cases + transaction orchestration)
  ↓
Domain (FIFO, quantity, validation, errors)
  ↓
Repository Ports
  ↓
Drizzle Data Layer
  ↓
PostgreSQL
```

UI 不直接計算庫存或執行 SQL。FIFO 是純 Domain 函式；Application Service 負責協調權限、資料庫交易、批次鎖定與稽核；Drizzle repository 實作資料存取。

## Modules

- `src/app`：頁面與 Route Handlers。
- `src/ui`：表單、操作元件與使用者狀態。
- `src/application`：建立紀錄簿、進貨、銷售、作廢等完整使用情境。
- `src/domain`：數量值物件、FIFO、輸入驗證與 Domain 錯誤。
- `src/data`：PostgreSQL schema、queries、repository、migration 與 seed。
- `src/infrastructure`：密碼、工作階段、HTTP 錯誤與安全邊界。
- `src/config`：語系、時區、包裝類別、數量精度等集中設定。
- `tests`：Domain 與 Application 自動化測試。
- `drizzle`：版本化 SQL migration。

## Data Flow

```text
表單輸入
  ↓ Zod 驗證
Application use case
  ↓
Domain FIFO / 數量規則
  ↓
PostgreSQL transaction + SELECT FOR UPDATE
  ↓
銷售、批號配置、庫存與稽核原子寫入
  ↓
繁中結果 / 錯誤回應
```

銷售建立與所有 `sale_allocations`、進貨剩餘量更新會在同一資料庫交易中完成。候選進貨批次依 `purchase_date → created_at → id` 排序並加鎖；庫存不足或並發更新衝突時整筆回滾。

## Technical Decisions

- **Next.js + TypeScript**：同一專案提供伺服器頁面、Route Handlers 與 UI，保留明確模組邊界。
- **PostgreSQL + Drizzle ORM**：需要關聯、唯一約束、交易、列鎖與可版本化 migration。
- **decimal(14,3)**：支援整數與最多三位小數；Domain 內轉成千分位整數，避免 JavaScript 浮點誤差。
- **一帳號一營業主體**：`users.organization_id` 設條件唯一索引；全域管理者可為空。
- **交易快照**：紀錄簿、進貨與批號配置保留藥品、證號、供應商與批號快照。
- **不可硬刪**：交易使用狀態與作廢回補；外鍵預設 RESTRICT。
- **Opaque session**：隨機 token 僅以 SHA-256 雜湊保存，Cookie 採 HttpOnly、SameSite=Lax，正式環境啟用 Secure。
- **A4 列印**：螢幕預覽與列印共用相同 read model；表頭使用真正的 `thead` 以支援跨頁重複。

## Configuration

複製 `.env.example` 為 `.env.local`：

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/prescription_records
APP_URL=http://localhost:3000
```

包裝類別、數量精度、語系、時區與工作階段時間集中在 `src/config/app.ts`。

## Run

需求：Node.js 20 以上、pnpm、PostgreSQL 16 以上。若已安裝 Docker：

### 無 PostgreSQL 的本機示範模式

PGlite 會把嵌入式 PostgreSQL 資料保存於 `.data/pglite`，可完整測試登入、CRUD、FIFO、作廢、稽核、匯出與列印：

```bash
pnpm install
pnpm demo
```

示範帳號：

- 管理員：`admin`／`AdminTest123!`
- 測試門市：`demo`／`StoreTest123!`

示範模式只供本機測試。部署時將 `DATABASE_URL` 改為正式 PostgreSQL 連線字串，再執行 `pnpm db:migrate` 與 `pnpm db:seed`。

### 正式 PostgreSQL 模式

```bash
docker compose up -d
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

開啟 `http://localhost:3000`。測試 seed 帳號：

- 管理者：`admin`
- 一般帳號：`demo`
- 管理者初始密碼：`AdminTest123!`
- 一般帳號初始密碼：`StoreTest123!`

初次登入後請立即變更密碼。正式環境不得沿用示範密碼或 `.env.example` 設定。

## Commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

## API Surface

- `POST /api/auth/login`、`POST /api/auth/logout`、`PATCH /api/me/password`
- `GET /api/drugs`
- `GET/POST /api/books`
- `GET /api/books/{id}`
- `POST /api/books/{id}/purchases`
- `POST /api/books/{id}/sales`（支援 `Idempotency-Key`）
- `POST /api/sales/{id}/void`
- `GET /api/exports/books.xlsx`
- `GET/POST /api/admin/organizations`
- `PATCH /api/admin/organizations/{id}`、`POST /api/admin/organizations/{id}/password`
- `GET/POST /api/admin/drugs`
- `PATCH /api/admin/drugs/{id}`、`POST /api/admin/drugs/{id}/archive`
- `GET /api/admin/audit-logs`

錯誤格式統一為 `{ error: { code, message, fieldErrors, details?, requestId } }`。所有權限在伺服器端重新檢查；不依賴前端隱藏按鈕。

## Backup and Restore

每日以受限制的資料庫帳號執行：

```bash
pg_dump --format=custom --file=prescription-$(date +%Y%m%d).dump "$DATABASE_URL"
pg_restore --clean --if-exists --dbname="$DATABASE_URL" prescription-YYYYMMDD.dump
```

備份需加密並依內部保存政策置於獨立儲存位置。正式上線前應在隔離環境完成一次還原演練，確認 migration、帳號、紀錄簿、進貨、銷售、配置與稽核資料完整。

## Tests

目前自動化測試涵蓋：數量格式與邊界、單批 FIFO、跨批 FIFO、庫存不足、相同日期排序鍵、Application 交易協調與冪等鍵。資料庫整合測試需有可連線的 PostgreSQL，再執行 migration、seed 與完整測試。

依賴安全稽核目前為 **0 個 high／critical**；尚有兩個 moderate 公告，分別來自開發期 migration 工具的舊版 esbuild，以及 ExcelJS 內部不使用 buffer API 的 UUID 路徑。正式部署前仍應在 CI 持續執行 `pnpm audit`。

## Assumptions

- 一個登入帳號只對應一個營業主體；管理者為跨營業主體的全域帳號。
- 包裝類別固定為「盒」與「瓶」。
- 供應商沿用藥品主檔，進貨時不另行修改。
- 可補登歷史日期，不接受未來日期。
- 銷售對象名稱選填。
- MVP 不提供 PDF 下載與電子簽章。
- 紀錄簿欄位與欄序以本期規格為固定版型。

## Extension Guide

- 新計算或庫存規則：加入 `src/domain`，先寫純函式測試。
- 新完整流程：加入 `src/application` use case，透過 port 存取資料。
- 更換資料來源：實作新的 repository adapter，不修改 Domain。
- 新外部服務或檔案格式：加入 `src/infrastructure`。
- 新畫面：加入 `src/app` 與 `src/ui`，不可將 SQL 或 FIFO 放入元件。
- 法定版型改版：新增版本化的 read model 與列印元件，不覆寫既有歷史格式。

"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface DrugOption { id: string; productCode: string; name: string; licenseNo: string; supplierName: string }
interface OrganizationOption { id: string; companyName: string }

export function CreateBookForm({ drugs, organizations }: { drugs: DrugOption[]; organizations: OrganizationOption[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(drugs[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const filteredDrugs = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("zh-Hant");
    if (!keyword) return drugs;
    return drugs.filter((drug) =>
      `${drug.productCode} ${drug.name} ${drug.licenseNo}`.toLocaleLowerCase("zh-Hant").includes(keyword),
    );
  }, [drugs, search]);
  const selected = useMemo(() => drugs.find((drug) => drug.id === selectedId), [drugs, selectedId]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(new Date());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return setError("找不到符合條件的藥品，請調整搜尋文字");
    setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/books", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(form)) });
    const body = (await response.json()) as { data?: { id: string }; error?: { message: string } };
    setPending(false);
    if (!response.ok || !body.data) return setError(body.error?.message ?? "建立失敗");
    router.push(`/books/${body.data.id}`); router.refresh();
  }

  function searchDrugs(value: string) {
    setSearch(value);
    const keyword = value.trim().toLocaleLowerCase("zh-Hant");
    const matches = keyword
      ? drugs.filter((drug) => `${drug.productCode} ${drug.name} ${drug.licenseNo}`.toLocaleLowerCase("zh-Hant").includes(keyword))
      : drugs;
    setSelectedId(matches[0]?.id ?? "");
    setError("");
  }

  if (!drugs.length) return <div className="empty-state compact"><h3>沒有可用藥品</h3><p>請由管理者先新增藥品主檔。</p></div>;
  return <form className="form-grid" onSubmit={submit}>
    {organizations.length ? <label className="span-2"><span>目標營業主體</span><select name="organizationId" required><option value="">請選擇營業主體</option>{organizations.map((item) => <option key={item.id} value={item.id}>{item.companyName}</option>)}</select></label> : null}
    <div className="record-selector-grid span-2">
      <label><span>藥品</span><select name="drugId" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} required disabled={!filteredDrugs.length}>{filteredDrugs.length ? filteredDrugs.map((drug) => <option key={drug.id} value={drug.id}>{drug.productCode}｜{drug.name}｜{drug.licenseNo}</option>) : <option value="">無符合結果</option>}</select></label>
      <label><span>模糊搜尋</span><input type="search" value={search} onChange={(event) => searchDrugs(event.target.value)} placeholder="輸入品號、藥品名稱或藥證字號" /></label>
    </div>
    {selected ? <div className="info-strip span-2"><div><span>品號／許可證字號</span><strong>{selected.productCode}／{selected.licenseNo}</strong></div><div><span>供應商</span><strong>{selected.supplierName}</strong></div></div> : <div className="empty-state compact span-2"><h3>找不到符合的藥品</h3><p>請調整品號、藥品名稱或藥證字號。</p></div>}
    <label><span>購入日期</span><input name="purchaseDate" type="date" defaultValue={today} max={today} required /></label>
    <label><span>包裝類別</span><select name="packageType" defaultValue="盒"><option value="盒">盒</option><option value="瓶">瓶</option></select></label>
    <label><span>批號</span><input name="lotNo" maxLength={100} required placeholder="例如 LOT-2026-001" /></label>
    <label><span>購入數量</span><input name="quantity" type="number" min="1" step="1" required placeholder="1" /></label>
    {error ? <p className="form-error span-2" role="alert">{error}</p> : null}
    <div className="form-actions span-2"><button className="button button-primary" disabled={pending || !selected} type="submit">{pending ? "建立中…" : "建立紀錄簿"}</button></div>
  </form>;
}

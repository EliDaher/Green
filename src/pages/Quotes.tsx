import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { toast } from "sonner";
import api from "@/lib/axios";
import { decimal, formatNumber, roundNumber } from "@/lib/numbers";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DataTable } from "@/components/dashboard/DataTable";
import { useCustomerPage } from "@/hooks/useCustomerPage";
import getAllProducts from "@/services/products";
import { Product } from "@/services/transaction";
import CashboxSelector from "@/components/FinancialStatement/CashboxSelector";
import { CashboxId } from "@/services/cashboxes";
import PdfDocument from "@/components/pdf/PdfDocument";
import InvoicePdf from "@/components/pdf/InvoicePdf";

type Line = Product & { qty: number };
type Quote = {
  id: string; customerId: string; customerName: string; products: Line[];
  discount: number; totalPrice: number; date: string; expiresOn: string;
  notes: string; reserveStock: boolean; revision: number; sellId?: string;
  status: "active" | "expired" | "converted";
};
const labels = { active: "فعال", expired: "منتهي", converted: "محوّل إلى بيع" };
const quoteUrl = (id: string) => `/api/quotes/${id}`;
const sameLine = (a: Product, b: Product) => a.id === b.id && a.warehouse === b.warehouse;
const errorMessage = (e: any) => e.response?.data?.message || "تعذّر تنفيذ العملية";
const empty: Quote = {
  id: "", customerId: "", customerName: "", products: [], discount: 0, totalPrice: 0,
  date: "", expiresOn: "", notes: "", reserveStock: false, revision: 0, status: "active",
};

export function QuotesList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const { data, isLoading, isError } = useQuery<Quote[]>({
    queryKey: ["quotes"], queryFn: async () => (await api.get("/api/quotes")).data,
  });
  const rows = (data || []).filter(q => (!status || q.status === status) && (!date || q.date === date)
    && q.customerName.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(q => ({ ...q, statusLabel: labels[q.status], total: formatNumber(q.totalPrice) }));
  return <DashboardLayout><section dir="rtl" className="space-y-4">
    <div className="flex justify-between"><h1 className="text-2xl font-bold">عروض الأسعار</h1>
      <Button asChild><Link to="/quotes/new">إنشاء عرض سعر</Link></Button></div>
    <div className="flex flex-wrap gap-3">
      <Input className="w-auto" placeholder="البحث باسم الزبون" aria-label="اسم الزبون" value={search} onChange={e => setSearch(e.target.value)} />
      <select className="rounded border bg-background p-2" aria-label="حالة العرض" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">كل الحالات</option>{Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <Input className="w-auto" type="date" aria-label="تاريخ العرض" value={date} onChange={e => setDate(e.target.value)} />
    </div>
    {isError ? <p role="alert">تعذّر تحميل عروض الأسعار.</p> : <DataTable title="العروض المحفوظة" data={rows} isLoading={isLoading}
      columns={[{ key: "customerName", label: "الزبون" }, { key: "date", label: "التاريخ" },
        { key: "statusLabel", label: "الحالة" }, { key: "total", label: "الإجمالي (USD)" }]}
      renderRowActions={row => <Button variant="outline" asChild><Link to={`/quotes/${row.id}`}>فتح العرض</Link></Button>} />}
  </section></DashboardLayout>;
}

export function QuotePage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const quoteId = id === "new" ? undefined : id || search.get("quoteId") || undefined;
  const { data, isLoading, isError } = useQuery<Quote>({
    queryKey: ["quotes", quoteId], enabled: !!quoteId,
    queryFn: async () => (await api.get(quoteUrl(quoteId!))).data,
  });
  return <DashboardLayout><section dir="rtl" className="space-y-4">
    <Link className="underline" to="/quotes">عروض الأسعار</Link>
    {quoteId && isLoading ? <p>جاري التحميل…</p> : isError ? <p role="alert">تعذّر تحميل العرض.</p>
      : data && search.has("quoteId") ? <QuoteSale quote={data} />
      : <QuoteEditor key={data?.id || "new"} quote={data || empty} />}
  </section></DashboardLayout>;
}

function QuoteEditor({ quote }: { quote: Quote }) {
  const [draft, setDraft] = useState(quote);
  const [saved, setSaved] = useState(quote);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const cache = useQueryClient();
  const readOnly = saved.status === "converted";
  const dirty = draft !== saved;
  const change = (patch: Partial<Quote>) => setDraft(q => ({ ...q, ...patch }));
  const { data: customers, controls, isLoading } = useCustomerPage();
  const { data: products = [] } = useQuery<Product[]>({ queryKey: ["products-table"], queryFn: getAllProducts, enabled: !readOnly });
  const save = useMutation({
    mutationFn: async () => (draft.id ? await api.put(quoteUrl(draft.id), draft) : await api.post("/api/quotes", draft)).data as Quote,
    onSuccess: result => {
      cache.setQueryData(["quotes", result.id], result);
      void cache.invalidateQueries({ queryKey: ["quotes"], predicate: q => q.queryKey[1] !== result.id });
      setDraft(result); setSaved(result);
      navigate(`/quotes/${result.id}`, { replace: true });
      toast.success("تم حفظ عرض السعر");
    }, onError: e => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(quoteUrl(saved.id), { data: { revision: saved.revision } }),
    onSuccess: () => {
      cache.removeQueries({ queryKey: ["quotes", saved.id] });
      void cache.invalidateQueries({ queryKey: ["quotes"], predicate: q => q.queryKey[1] !== saved.id });
      navigate("/quotes");
    }, onError: e => toast.error(errorMessage(e)),
  });
  const busy = save.isPending || remove.isPending;
  const updateLine = (line: Line, patch: Partial<Line>) =>
    change({ products: draft.products.map(p => sameLine(p, line) ? { ...p, ...patch } : p) });
  const subtotal = roundNumber(draft.products.reduce((sum, p) => sum.plus(decimal(p.qty).times(p.sellPrice)), decimal(0)));
  return <>
    <h1 className="text-2xl font-bold">{saved.id ? `عرض سعر · ${labels[saved.status]}` : "إنشاء عرض سعر"}</h1>
    {saved.id && <p>{saved.date} · {saved.id}</p>}
    <p>الزبون: {draft.customerName || "اختر زبونًا"}</p>
    <fieldset disabled={busy || readOnly} className="space-y-4">
      {!readOnly && <>
        <DataTable title="الزبائن" data={customers?.items || []} isLoading={isLoading} remote={controls}
          columns={[{ key: "name", label: "الاسم" }, { key: "number", label: "الرقم" }]}
          onRowClick={row => change({ customerId: row.id, customerName: row.name })} />
        <Input placeholder="ابحث عن مادة بالاسم أو الكود" aria-label="البحث عن مادة" value={search} onChange={e => setSearch(e.target.value)} />
        {search.trim() && <div className="max-h-48 overflow-auto space-y-1">
          {products.filter(p => `${p.name} ${p.code}`.toLowerCase().includes(search.trim().toLowerCase())).map(p =>
            <Button type="button" variant="outline" className="block" key={JSON.stringify([p.warehouse, p.id])}
              disabled={draft.products.some(line => sameLine(line, p))}
              onClick={() => change({ products: [...draft.products, { ...p, qty: 1 }] })}>
              {p.name} · {p.code} · {p.warehouse}
            </Button>)}
        </div>}
      </>}
      <div className="overflow-x-auto"><table className="w-full text-right">
        <thead><tr><th>المادة</th><th>المستودع</th><th>الكمية</th><th>سعر الوحدة (USD)</th><th>المجموع</th>{!readOnly && <th>إزالة</th>}</tr></thead>
        <tbody>{draft.products.map(p => <tr key={JSON.stringify([p.warehouse, p.id])}>
          <td>{p.name} · {p.code}</td><td>{p.warehouse}</td>
          <td><Input className="w-24" aria-label={`كمية ${p.name}`} type="number" min="0.01" step="0.01" value={p.qty}
            onChange={e => updateLine(p, { qty: Number(e.target.value) })} /></td>
          <td><Input className="w-28" aria-label={`سعر ${p.name}`} type="number" min="0" step="0.01" value={p.sellPrice}
            onChange={e => updateLine(p, { sellPrice: Number(e.target.value) })} /></td>
          <td>{formatNumber(decimal(p.qty).times(p.sellPrice))}</td>
          {!readOnly && <td><Button variant="ghost" onClick={() => change({ products: draft.products.filter(line => !sameLine(line, p)) })}>إزالة</Button></td>}
        </tr>)}</tbody>
      </table></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>الحسم (USD)<Input type="number" step="0.01" min="0" value={draft.discount} onChange={e => change({ discount: Number(e.target.value) })} /></label>
        <label>صالح حتى<Input type="date" value={draft.expiresOn} onChange={e => change({ expiresOn: e.target.value })} /></label>
        <label className="sm:col-span-2">الملاحظات<Textarea value={draft.notes} onChange={e => change({ notes: e.target.value })} /></label>
        <label className="flex gap-2"><input type="checkbox" checked={draft.reserveStock} onChange={e => change({ reserveStock: e.target.checked })} />حجز البضاعة</label>
      </div>
      <p className="font-semibold">الإجمالي: {formatNumber(decimal(subtotal).minus(draft.discount))} USD</p>
    </fieldset>
    <div className="flex flex-wrap items-center gap-3">
      {!readOnly && <Button disabled={busy || !dirty} onClick={() => save.mutate()}>حفظ العرض</Button>}
      {saved.id && !dirty && <PDFDownloadLink fileName={`عرض-سعر-${saved.id}.pdf`}
        document={<PdfDocument><InvoicePdf sell={{ ...saved, currency: "USD" }} quote /></PdfDocument>}>
        {({ loading }) => loading ? "جاري تجهيز PDF…" : "تنزيل عرض السعر PDF"}
      </PDFDownloadLink>}
      {saved.id && !readOnly && <Button variant="destructive" disabled={busy}
        onClick={() => { if (window.confirm("حذف عرض السعر؟")) remove.mutate(); }}>حذف العرض</Button>}
      {saved.id && saved.status === "active" && !dirty && <Button variant="outline" asChild>
        <Link to={`/sellProduct?quoteId=${saved.id}`}>إتمام كعملية بيع</Link></Button>}
      {saved.sellId && <Link className="underline" to="/sellDetails" state={saved.sellId}>فتح فاتورة البيع</Link>}
    </div>
  </>;
}

function QuoteSale({ quote }: { quote: Quote }) {
  const [paymentStatus, setStatus] = useState<"cash" | "part" | "debt">("cash");
  const [currency, setCurrency] = useState("USD");
  const [cashboxId, setCashboxId] = useState<CashboxId>("cash");
  const [exchangeRate, setRate] = useState("1");
  const [partValue, setPart] = useState("");
  const [date, setDate] = useState("");
  const cache = useQueryClient();
  const navigate = useNavigate();
  const sell = useMutation({
    mutationFn: async () => (await api.post(`${quoteUrl(quote.id)}/convert`, {
      revision: quote.revision, paymentStatus, currency, cashboxId, date,
      exchangeRate: Number(exchangeRate), partValue: Number(partValue),
    })).data,
    onSuccess: result => {
      void cache.invalidateQueries();
      toast.success("تم إتمام البيع");
      navigate("/sellDetails", { state: result.id });
    }, onError: e => toast.error(errorMessage(e)),
  });
  return <>
    <h1 className="text-2xl font-bold">إتمام البيع من عرض السعر</h1>
    <Link className="underline" to={`/quotes/${quote.id}`}>فتح عرض السعر</Link>
    <p>الزبون: {quote.customerName}</p>
    <ul>{quote.products.map(p => <li key={JSON.stringify([p.warehouse, p.id])}>{p.name} · {p.warehouse} · {formatNumber(p.qty)} × {formatNumber(p.sellPrice)} USD</li>)}</ul>
    <p>الحسم: {formatNumber(quote.discount)} USD</p>
    <p>الإجمالي: {formatNumber(quote.totalPrice)} USD</p>
    {quote.status === "active" ? <form onSubmit={e => { e.preventDefault(); sell.mutate(); }}>
      <fieldset disabled={sell.isPending} className="space-y-3">
        <label>طريقة الدفع <select className="rounded border bg-background p-2" value={paymentStatus} onChange={e => setStatus(e.target.value as typeof paymentStatus)}>
          <option value="cash">نقدي</option><option value="part">جزئي</option><option value="debt">دين</option>
        </select></label>
        <label className="block">تاريخ البيع (اختياري)<Input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        {paymentStatus !== "debt" && <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency} onCurrencyChange={setCurrency} />}
        {paymentStatus !== "debt" && currency !== "USD" && <label className="block">سعر الصرف<Input required type="number" min="0.01" step="0.01" value={exchangeRate} onChange={e => setRate(e.target.value)} /></label>}
        {paymentStatus === "part" && <label className="block">الدفعة ({currency})<Input required type="number" min="0.01" step="0.01" value={partValue} onChange={e => setPart(e.target.value)} /></label>}
        <Button type="submit" disabled={sell.isPending}>تأكيد البيع</Button>
      </fieldset>
    </form> : <p>{labels[quote.status]}</p>}
  </>;
}

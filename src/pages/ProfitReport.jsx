import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { getProfitReport } from "../services/reportService";
import { exportProfitReportExcel } from "../lib/exportProfitExcel";
import { getSettings } from "../services/settingsService";
import { queryKeys } from "../lib/queryKeys";
import {
  formatDate,
  formatFils,
  formatInvoiceNumber,
  monthBounds,
} from "../lib/money";
import { printReport } from "../lib/printReport";
import ShopPrintHeader from "../components/ShopPrintHeader";
import DataTable from "../components/DataTable";
import { ErrorBox, Field, Loading } from "../ui";
import usePageTitle from "../usePageTitle";

const num = (value) => Number(value).toLocaleString("en-US");

// فلس -> دينار بثلاث خانات، بدون رمز العملة
const kd = (fils) =>
  (Number(fils) / 1000).toLocaleString("en-US", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

const undefinedCost = (
  <span className="font-bold text-amber-700">غير محددة</span>
);

const signed = (value, text) => <span dir="ltr">{text}</span>;

// التكلفة صفر = ربح 100%
const margin = (i) => {
  if (!i.defined) return null;
  if (Number(i.costFils) === 0) return Number(i.salesFils) > 0 ? 100 : null;
  return i.marginPercent;
};

const sum = (rows, pick) =>
  rows.reduce((acc, r) => acc + Number(pick(r) || 0), 0);
const totalCost = (rows) => sum(rows, (i) => (i.defined ? i.costFils : 0));
const totalProfit = (rows) => sum(rows, (i) => (i.defined ? i.profitFils : 0));
const totalMargin = (rows) => {
  const cost = totalCost(rows);
  const profit = totalProfit(rows);
  if (cost === 0) return profit > 0 ? 100 : null;
  return (profit / cost) * 100;
};
const percent = (value) =>
  value === null ? "—" : signed(value, `${Number(value.toFixed(3))}%`);
const loss = (i) => i.defined && Number(i.profitFils) < 0;

const invoiceColumns = [
  {
    key: "details",
    label: "تفاصيل",
    noPrint: true,
    render: (i) => (
      // عدّل المسار حسب صفحة الفاتورة في مشروعك
      <Link
        to={`/invoice/${i.id}`}
        aria-label={`تفاصيل الفاتورة ${i.invoice_number_text}`}
        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded bg-amber-100 hover:bg-blue-100 text-lg">
        📝
      </Link>
    ),
  },
  {
    key: "number",
    label: "الرقم",
    total: (rows) => num(rows.length),
    sort: (i) => Number(i.invoice_number),
    render: (i) => formatInvoiceNumber(i.invoice_number),
  },
  {
    key: "date",
    label: "التاريخ",
    sort: (i) => i.invoice_date,
    render: (i) => formatDate(i.invoice_date),
  },
  { key: "type", label: "نوع السند", render: () => "فاتورة مبيعات" },
  { key: "customer", label: "العميل", sort: (i) => i.customer_name },
  {
    key: "cost",
    label: "سعر التكلفة",
    total: (rows) => kd(totalCost(rows)),
    sort: (i) => (i.defined ? i.costFils : null),
    render: (i) => (i.defined ? kd(i.costFils) : undefinedCost),
  },
  {
    key: "sales",
    label: "السعر",
    total: (rows) => kd(sum(rows, (i) => i.salesFils)),
    sort: (i) => i.salesFils,
    render: (i) => kd(i.salesFils),
  },
  {
    key: "profit",
    label: "الربح",
    bad: loss,
    total: (rows) => signed(totalProfit(rows), kd(totalProfit(rows))),
    sort: (i) => (i.defined ? i.profitFils : null),
    render: (i) =>
      i.defined ? signed(i.profitFils, kd(i.profitFils)) : undefinedCost,
  },
  {
    key: "margin",
    label: "نسبة الربح",
    bad: loss,
    total: (rows) => percent(totalMargin(rows)),
    sort: margin,
    render: (i) => percent(margin(i)),
  },
];

const expenseColumns = [
  {
    key: "number",
    label: "الرقم",
    total: (rows) => num(rows.length),
    sort: (e) => Number(e.expense_number),
    render: (e) => formatInvoiceNumber(e.expense_number),
  },
  {
    key: "date",
    label: "التاريخ",
    sort: (e) => e.expense_date,
    render: (e) => formatDate(e.expense_date),
  },
  { key: "category", label: "التصنيف", sort: (e) => e.category },
  { key: "description", label: "البيان", sort: (e) => e.description },
  {
    key: "amount",
    label: "المبلغ",
    total: (rows) => kd(sum(rows, (e) => e.amountFils)),
    sort: (e) => e.amountFils,
    render: (e) => kd(e.amountFils),
  },
];

export default function ProfitReport({ userId }) {
  usePageTitle("تقرير الأرباح");
  const [range, setRange] = useState(() => monthBounds());
  const valid = Boolean(range.from && range.to && range.from <= range.to);
  const invalidRange = range.from && range.to && range.from > range.to;

  const shop = useQuery({
    queryKey: queryKeys.settings(userId),
    queryFn: () => getSettings(userId),
    staleTime: 1800000,
  });
  const report = useQuery({
    queryKey: queryKeys.profitReport(userId, range.from, range.to),
    queryFn: () => getProfitReport(range),
    enabled: valid,
    staleTime: 0,
    refetchOnMount: "always",
    placeholderData: keepPreviousData,
  });

  const setDate = (key) => (e) =>
    setRange((now) => ({ ...now, [key]: e.target.value }));
  const resetMonth = () => setRange(monthBounds());

  const exportExcel = useMutation({
    mutationFn: () => exportProfitReportExcel(range, report.data),
    onSuccess: () => toast.success("تم تصدير ملف Excel"),
    onError: (err) => toast.error(err.message || "تعذر تصدير ملف Excel"),
  });

  const data = report.data;
  const t = data?.totals;

  const handlePrint = () =>
    printReport({
      range,
      data: report.data,
      shop: shop.data,
      logo: document.querySelector("#report-print img")?.src,
    });

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">تقرير الأرباح</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-2" onClick={resetMonth}>
            الشهر الحالي
          </button>
          <button
            type="button"
            className="btn-2"
            disabled={!report.isSuccess || exportExcel.isPending}
            onClick={() => exportExcel.mutate()}>
            {exportExcel.isPending ? "جارٍ التصدير…" : "تصدير Excel"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!report.isSuccess}
            onClick={handlePrint}>
            طباعة
          </button>
          <button
            type="button"
            className="btn-2"
            disabled={!report.isSuccess}
            onClick={handlePrint}>
            حفظ PDF
          </button>
        </div>
      </div>

      <div className="card no-print grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field
          label="من تاريخ"
          type="date"
          value={range.from}
          onChange={setDate("from")}
        />
        <Field
          label="إلى تاريخ"
          type="date"
          value={range.to}
          onChange={setDate("to")}
        />
        <div className="flex items-end">
          <p className="text-sm text-black">
            الفترة: {formatDate(range.from)} — {formatDate(range.to)}
          </p>
        </div>
      </div>

      <ErrorBox
        error={
          invalidRange
            ? "من تاريخ يجب أن يكون قبل إلى تاريخ"
            : report.error || shop.error
        }
        retry={() => {
          report.refetch();
          shop.refetch();
        }}
      />

      {report.isPending && <Loading />}

      {report.isSuccess && data && (
        <div id="report-print" className="space-y-5">
          <div className="hidden bg-white p-6 text-black print:block print:p-0">
            <ShopPrintHeader settings={shop.data} />
            <h2 className="mt-5 text-center text-xl font-bold">
              تقرير الأرباح من {formatDate(range.from)} إلى{" "}
              {formatDate(range.to)}
            </h2>
          </div>

          {t.undefinedCount > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-900">
              تنبيه: {t.undefinedCount}{" "}
              {t.undefinedCount === 1 ? "فاتورة فيها" : "فواتير فيها"} صنف بلا
              تكلفة بمبلغ {formatFils(t.undefinedSalesFils)} تظهر «غير محددة»
              ولم تدخل في مجموع التكلفة والربح.
            </div>
          )}

          <section className="card space-y-3">
            <h2 className="text-xl font-bold">الملخص</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Summary label="المبيعات" value={formatFils(t.salesFils)} />
              <Summary label="التكلفة" value={formatFils(t.costFils)} />
              <Summary label="إجمالي الربح" value={formatFils(t.profitFils)} />
              <Summary label="المصروفات" value={formatFils(t.expensesFils)} />
              <Summary
                label="صافي الربح"
                value={formatFils(t.netFils)}
                danger={t.netFils < 0}
              />
            </div>
            {t.undefinedCount > 0 && (
              <p className="text-xs text-black">
                المبيعات شاملة الفواتير غير محددة التكلفة، بينما التكلفة والربح
                محسوبان على {data.invoices.length - t.undefinedCount} فاتورة
                محددة التكلفة بمبيعات {formatFils(t.definedSalesFils)}.
              </p>
            )}
          </section>

          <section className="card space-y-3">
            <h2 className="text-xl font-bold">
              الفواتير ({num(data.invoices.length)})
            </h2>
            <p className="text-sm text-black">
              المبالغ بالدينار الكويتي، والبيع بلا ضريبة.
            </p>
            {data.invoices.length === 0 ? (
              <p className="rounded-xl border border-slate-200 p-6 text-center">
                لا توجد فواتير في هذه الفترة.
              </p>
            ) : (
              <DataTable columns={invoiceColumns} rows={data.invoices} />
            )}
          </section>

          <section className="card space-y-3">
            <h2 className="text-xl font-bold">
              المصروفات ({num(data.expenses.length)})
            </h2>
            {data.expenses.length === 0 ? (
              <p className="rounded-xl border border-slate-200 p-6 text-center">
                لا توجد مصروفات في هذه الفترة.
              </p>
            ) : (
              <DataTable columns={expenseColumns} rows={data.expenses} />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Summary({ label, value, danger = false }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-sm text-black">{label}</p>
      <p className={`mt-1 text-lg font-bold ${danger ? "text-red-600" : ""}`}>
        {value}
      </p>
    </div>
  );
}

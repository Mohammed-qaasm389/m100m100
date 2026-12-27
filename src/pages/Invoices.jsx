import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";

import {
  deleteInvoice,
  listInvoices,
  PAGE_SIZE,
} from "../services/invoiceService";
import { queryKeys } from "../lib/queryKeys";
import { formatDate, formatFils } from "../lib/money";
import { ErrorBox, Loading } from "../ui";
import usePageTitle from "../usePageTitle";

const control = "input h-11 w-full! min-w-0! max-w-full text-sm";
const rowAction = "rounded-lg px-3 py-1.5 font-bold";
const viewAction = `${rowAction} text-slate-600 hover:bg-slate-200`;
const cardAction =
  "flex h-11 items-center justify-center rounded-xl text-sm font-bold";

export default function Invoices({ userId }) {
  usePageTitle("الفواتير");
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(text);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [text]);

  const list = useQuery({
    queryKey: queryKeys.invoices(userId, page, search),
    queryFn: () => listInvoices({ page, search }),
    staleTime: 300000,
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: deleteInvoice,
    onSuccess: (_d, id) => {
      toast.success("تم حذف الفاتورة");
      client.removeQueries({ queryKey: queryKeys.invoice(userId, String(id)) });
      client.invalidateQueries({ queryKey: ["customer", userId] });
      client.invalidateQueries({ queryKey: ["item-suggestions", userId] });
      client.invalidateQueries({ queryKey: ["profit-report", userId] });
      setPage(1);
      return client.invalidateQueries({ queryKey: ["invoices", userId] });
    },
  });

  const exportExcel = useMutation({
    // كود Excel بيتحمّل بس وقت الكبس على زر التصدير
    mutationFn: async () => {
      const { exportInvoicesExcel } = await import("../lib/exportListsExcel");
      return exportInvoicesExcel({ search });
    },
    onSuccess: () => toast.success("تم تصدير ملف Excel"),
    onError: (err) => toast.error(err.message || "تعذر تصدير ملف Excel"),
  });

  const clearFilters = () => {
    setText("");
    setSearch("");
    setPage(1);
  };
  const confirmDelete = (i) => {
    if (confirm(`حذف الفاتورة ${i.invoice_number_text}؟`)) remove.mutate(i.id);
  };
  const hasFilters = Boolean(text || search);
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">الفواتير</h1>
        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            className="btn-2 flex-1 sm:flex-none"
            disabled={exportExcel.isPending}
            onClick={() => exportExcel.mutate()}>
            {exportExcel.isPending ? "جارٍ التصدير…" : "تصدير Excel"}
          </button>
          <Link className="btn flex-1 text-center sm:flex-none" to="/new">
            + فاتورة جديدة
          </Link>
        </div>
      </div>

      <div className="card grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <label className="block min-w-0">
          <span className="mb-1 block text-sm font-bold text-slate-600">
            بحث
          </span>
          <input
            type="search"
            className={control}
            placeholder="🔍 اسم، رقم، أو رقم فاتورة"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn-2 h-11 whitespace-nowrap"
          disabled={!hasFilters}
          onClick={clearFilters}>
          مسح الفلاتر
        </button>
      </div>

      <ErrorBox error={list.error} retry={list.refetch} />
      <ErrorBox error={remove.error} />
      {list.isPending && <Loading />}
      {list.data?.total === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-black">
          {hasFilters ? "ما في نتائج لهذا البحث." : "لا توجد فواتير."}
        </p>
      )}

      {/* الجوال: بطاقة لكل فاتورة */}
      {list.data?.total > 0 && (
        <ul className="space-y-3 md:hidden">
          {list.data.invoices.map((i) => (
            <li
              key={i.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <Link to={`/invoice/${i.id}`} className="block space-y-2 p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="rounded-lg bg-[#466bb0]/10 px-2.5 py-1 font-bold tabular-nums text-[#466bb0]">
                    فاتورة {i.invoice_number_text}
                  </span>
                  <span className="tabular-nums text-slate-500">
                    {formatDate(i.invoice_date)}
                  </span>
                </div>
                <p className="break-words text-lg font-bold text-black">
                  {i.customer_name}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span dir="ltr" className="tabular-nums text-slate-600">
                    {i.customer_phone}
                  </span>
                  <span className="text-xl font-bold tabular-nums text-[#1f3560]">
                    {formatFils(i.total_fils)}
                  </span>
                </div>
              </Link>

              <div className="grid grid-cols-[2fr_1fr_1fr] gap-2 border-t border-slate-200 bg-slate-50 p-2">
                <Link
                  className={`${cardAction} bg-slate-200 text-slate-600`}
                  to={`/invoice/${i.id}`}>
                  عرض ومشاركة
                </Link>
                <Link
                  className={`${cardAction} bg-[#466bb0]/10 text-[#466bb0]`}
                  to={`/edit/${i.id}`}>
                  تعديل
                </Link>
                <button
                  type="button"
                  className={`${cardAction} bg-red-50 text-red-600 disabled:opacity-50`}
                  disabled={remove.isPending}
                  onClick={() => confirmDelete(i)}>
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* الكمبيوتر: الجدول */}
      {list.data?.total > 0 && (
        <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full min-w-[860px] border-collapse text-sm text-slate-800">
            <thead className="bg-[#466bb0] text-white">
              <tr className="*:border-s *:border-white/15 *:px-4 *:py-3 *:font-bold *:whitespace-nowrap *:first:border-s-0">
                <th className="w-28 text-center">رقم الفاتورة</th>
                <th className="w-32 text-start">التاريخ</th>
                <th className="text-start">العميل</th>
                <th className="w-36 text-start">الهاتف</th>
                <th className="w-36 text-end">المبلغ</th>
                <th className="w-52 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {list.data.invoices.map((i) => (
                <tr
                  key={i.id}
                  className="border-t border-slate-200 transition-colors *:border-s *:border-slate-200 *:px-4 *:py-2.5 *:first:border-s-0 even:bg-slate-50 hover:bg-[#466bb0]/8 hover:text-[#466bb0]">
                  <td className="whitespace-nowrap text-center font-bold tabular-nums text-[#466bb0]">
                    {i.invoice_number_text}
                  </td>
                  <td className="whitespace-nowrap tabular-nums text-slate-600">
                    {formatDate(i.invoice_date)}
                  </td>
                  <td className="break-words text-[15px] font-bold text-black">
                    {i.customer_name}
                  </td>
                  <td className="whitespace-nowrap text-start font-bold tabular-nums text-black">
                    <span dir="ltr">{i.customer_phone}</span>
                  </td>
                  <td className="whitespace-nowrap text-end text-base font-bold tabular-nums text-[#1f3560]">
                    {formatFils(i.total_fils)}
                  </td>
                  <td>
                    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                      <Link className={viewAction} to={`/invoice/${i.id}`}>
                        عرض
                      </Link>
                      <Link
                        className={`${rowAction} text-[#466bb0] hover:bg-[#466bb0]/15`}
                        to={`/edit/${i.id}`}>
                        تعديل
                      </Link>
                      <button
                        type="button"
                        className={`${rowAction} cursor-pointer text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50`}
                        disabled={remove.isPending}
                        onClick={() => confirmDelete(i)}>
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.data?.total > 0 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            className="btn-2"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}>
            السابق
          </button>
          <span className="tabular-nums">
            {page} من {pages}
          </span>
          <button
            type="button"
            className="btn-2"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}>
            التالي
          </button>
        </div>
      )}
    </div>
  );
}

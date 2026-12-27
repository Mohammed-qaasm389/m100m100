import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";

import { exportExpensesExcel } from "../lib/exportExpensesExcel";

import {
  CATEGORIES,
  deleteExpense,
  listExpenses,
  PAGE_SIZE,
} from "../services/expenseService";
import { queryKeys } from "../lib/queryKeys";
import { formatDate, formatFils, formatInvoiceNumber } from "../lib/money";
import { ErrorBox, Loading } from "../ui";
import usePageTitle from "../usePageTitle";

const control = "input h-11 w-full! min-w-0! max-w-full text-sm";
const cardAction =
  "flex h-11 items-center justify-center rounded-xl text-sm font-bold";

export default function Expenses({ userId }) {
  usePageTitle("المصروفات");
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(text);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [text]);

  const list = useQuery({
    queryKey: queryKeys.expenses(userId, page, search, from, to, category),
    queryFn: () => listExpenses({ page, search, from, to, category }),
    staleTime: 300000,
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: deleteExpense,
    onSuccess: (_d, id) => {
      toast.success("تم حذف سند المصروف");
      client.removeQueries({ queryKey: queryKeys.expense(userId, String(id)) });
      client.invalidateQueries({ queryKey: ["profit-report", userId] });
      setPage(1);
      return client.invalidateQueries({ queryKey: ["expenses", userId] });
    },
  });

  const exportExcel = useMutation({
    mutationFn: () => exportExpensesExcel({ search, from, to, category }),
    onSuccess: () => toast.success("تم تصدير ملف Excel"),
    onError: (err) => toast.error(err.message || "تعذر تصدير ملف Excel"),
  });

  // تغيير أي فلتر يرجعنا للصفحة الأولى
  const filter = (set) => (e) => {
    set(e.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setText("");
    setSearch("");
    setFrom("");
    setTo("");
    setCategory("");
    setPage(1);
  };
  const confirmDelete = (e) => {
    if (confirm(`حذف سند المصروف ${formatInvoiceNumber(e.expense_number)}؟`))
      remove.mutate(e.id);
  };
  const hasFilters = Boolean(text || search || from || to || category);
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">المصروفات (سند صرف)</h1>
        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            className="btn-2 flex-1 sm:flex-none"
            disabled={exportExcel.isPending}
            onClick={() => exportExcel.mutate()}>
            {exportExcel.isPending ? "جارٍ التصدير…" : "تصدير Excel"}
          </button>
          <Link
            className="btn flex-1 text-center sm:flex-none"
            to="/expenses/new">
            + سند جديد
          </Link>
        </div>
      </div>

      <div className="card grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
        <Filter label="بحث" className="col-span-2 lg:col-span-1">
          <input
            type="search"
            className={control}
            placeholder="🔍 بيان، تصنيف، أو رقم"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Filter>
        <Filter label="من تاريخ">
          <input
            type="date"
            className={control}
            value={from}
            onChange={filter(setFrom)}
          />
        </Filter>
        <Filter label="إلى تاريخ">
          <input
            type="date"
            className={control}
            value={to}
            onChange={filter(setTo)}
          />
        </Filter>
        <Filter label="التصنيف" className="col-span-2 lg:col-span-1">
          <select
            className={control}
            value={category}
            onChange={filter(setCategory)}>
            <option value="">كل التصنيفات</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Filter>
        <button
          type="button"
          className="btn-2 col-span-2 h-11 whitespace-nowrap lg:col-span-1"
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
          {hasFilters ? "ما في نتائج لهذه الفلاتر." : "لا توجد مصروفات."}
        </p>
      )}

      {/* الجوال: بطاقة لكل سند */}
      {list.data?.total > 0 && (
        <ul className="space-y-3 md:hidden">
          {list.data.expenses.map((e) => (
            <li
              key={e.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="rounded-lg bg-[#466bb0]/10 px-2.5 py-1 font-bold tabular-nums text-[#466bb0]">
                    سند {formatInvoiceNumber(e.expense_number)}
                  </span>
                  <span className="tabular-nums text-slate-500">
                    {formatDate(e.expense_date)}
                  </span>
                </div>
                <p className="break-words text-lg font-bold text-black">
                  {e.description}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-600">{e.category}</span>
                  <span className="text-xl font-bold tabular-nums text-[#1f3560]">
                    {formatFils(e.amount_fils)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-2">
                <Link
                  className={`${cardAction} bg-[#466bb0]/10 text-[#466bb0]`}
                  to={`/expenses/edit/${e.id}`}>
                  تعديل
                </Link>
                <button
                  type="button"
                  className={`${cardAction} bg-red-50 text-red-600 disabled:opacity-50`}
                  disabled={remove.isPending}
                  onClick={() => confirmDelete(e)}>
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
          <table className="w-full min-w-[760px] border-collapse text-sm text-slate-800">
            <thead className="bg-[#466bb0] text-white">
              <tr className="*:border-s *:border-white/15 *:px-4 *:py-3 *:font-bold *:whitespace-nowrap *:first:border-s-0">
                <th className="w-20 text-center">الرقم</th>
                <th className="w-32 text-start">التاريخ</th>
                <th className="text-start">البيان</th>
                <th className="w-40 text-start">التصنيف</th>
                <th className="w-36 text-end">المبلغ</th>
                <th className="w-40 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {list.data.expenses.map((e) => (
                <tr
                  key={e.id}
                  className="border-t border-slate-200 transition-colors *:border-s *:border-slate-200 *:px-4 *:py-2.5 *:first:border-s-0 even:bg-slate-50 hover:bg-[#466bb0]/8 hover:text-[#466bb0]">
                  <td className="text-center font-bold tabular-nums text-[#466bb0]">
                    {formatInvoiceNumber(e.expense_number)}
                  </td>
                  <td className="whitespace-nowrap tabular-nums text-slate-600">
                    {formatDate(e.expense_date)}
                  </td>
                  <td className="break-words text-[15px] font-bold text-black">
                    {e.description}
                  </td>
                  <td className="whitespace-nowrap font-bold text-black">
                    {e.category}
                  </td>
                  <td className="whitespace-nowrap text-end text-base font-bold tabular-nums text-[#1f3560]">
                    {formatFils(e.amount_fils)}
                  </td>
                  <td>
                    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                      <Link
                        className="rounded-lg px-3 py-1.5 font-bold text-[#466bb0] hover:bg-[#466bb0]/15"
                        to={`/expenses/edit/${e.id}`}>
                        تعديل
                      </Link>
                      <button
                        type="button"
                        className="cursor-pointer rounded-lg px-3 py-1.5 font-bold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={remove.isPending}
                        onClick={() => confirmDelete(e)}>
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

function Filter({ label, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-sm font-bold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

import { useState } from "react";

const sortRows = (rows, column, dir) =>
  [...rows].sort((a, b) => {
    const x = column.sort(a);
    const y = column.sort(b);
    // القيم غير المحددة تبقى في الآخر دائماً
    if (x == null || y == null) return (x == null) - (y == null);
    if (typeof x === "number") return dir * (x - y);
    return dir * String(x).localeCompare(String(y), "ar", { numeric: true });
  });

export default function DataTable({ columns, rows }) {
  const [sort, setSort] = useState({ key: null, dir: 1 });
  const active = columns.find((c) => c.key === sort.key);
  const sorted = active ? sortRows(rows, active, sort.dir) : rows;

  const toggle = (key) =>
    setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const arrow = (key) => (sort.key !== key ? "⇅" : sort.dir === 1 ? "▲" : "▼");
  const title = columns.find((c) => c.key === "number");
  const sortable = columns.filter((c) => c.sort);
  const show = (column, row) =>
    column.render ? column.render(row) : column.sort(row);

  return (
    <>
      {/* الشاشات الكبيرة والطباعة */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead className="bg-[#466bb0] text-white [print-color-adjust:exact]">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  aria-sort={
                    sort.key === c.key
                      ? sort.dir === 1
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={`border border-slate-300 p-0 font-bold ${c.noPrint ? "print:hidden" : ""}`}>
                  {c.sort ? (
                    <button
                      type="button"
                      onClick={() => toggle(c.key)}
                      className="flex w-full items-center justify-between gap-2 px-2 py-2">
                      <span className="flex-1 text-center">{c.label}</span>
                      <span
                        aria-hidden="true"
                        className="text-[10px] opacity-70 print:hidden">
                        {arrow(c.key)}
                      </span>
                    </button>
                  ) : (
                    <span className="block px-2 py-2">{c.label}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={row.id}
                className="break-inside-avoid odd:bg-[#f1f0f6] even:bg-white hover:bg-[#d9d9d9]">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`border border-slate-300 px-2 py-1.5 text-right font-bold text-black ${c.bad?.(row) ? "bg-[#ff0000] [print-color-adjust:exact]" : ""} ${c.noPrint ? "print:hidden" : ""}`}>
                    {show(c, row)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="break-inside-avoid bg-[#fbe7e9] [print-color-adjust:exact]">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`border border-slate-300 px-2 py-2 text-right font-bold text-black ${c.noPrint ? "print:hidden" : ""}`}>
                  {c.total?.(rows)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* الجوال: بطاقة لكل سجل */}
      <div className="space-y-3 md:hidden print:hidden">
        <div className="flex gap-2">
          <select
            aria-label="ترتيب حسب"
            className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-black"
            value={sort.key ?? ""}
            onChange={(e) => setSort({ key: e.target.value || null, dir: 1 })}>
            <option value="">الترتيب الافتراضي</option>
            {sortable.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!active}
            onClick={() => toggle(sort.key)}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-black disabled:opacity-40">
            {sort.dir === 1 ? "تصاعدي ▲" : "تنازلي ▼"}
          </button>
        </div>

        {sorted.map((row, index) => (
          <article
            key={row.id}
            className={`overflow-hidden rounded-lg border border-slate-300 text-black ${
              index % 2 === 0 ? "bg-[#f1f0f6]" : "bg-white"
            }`}>
            <header className="flex min-h-11 items-center justify-between bg-[#466bb0] px-3 text-white">
              <span className="font-bold">
                {title.label}: {show(title, row)}
              </span>
              {columns
                .filter((c) => c.noPrint)
                .map((c) => (
                  <span key={c.key}>{show(c, row)}</span>
                ))}
            </header>
            <dl className="tabular-nums">
              {columns
                .filter((c) => c !== title && !c.noPrint)
                .map((c) => (
                  <div
                    key={c.key}
                    className={`flex items-start justify-between gap-4 border-t border-slate-300 px-3 py-2 ${c.bad?.(row) ? "bg-[#ff0000]" : ""}`}>
                    <dt className="shrink-0 text-sm font-bold text-black">
                      {c.label}
                    </dt>
                    <dd className="min-w-0 break-words text-left font-bold">
                      {show(c, row)}
                    </dd>
                  </div>
                ))}
            </dl>
          </article>
        ))}

        <article className="overflow-hidden rounded-lg border border-slate-300 bg-[#fbe7e9] text-black">
          <h3 className="px-3 py-2 font-bold">المجموع</h3>
          <dl className="tabular-nums">
            {columns
              .filter((c) => c.total)
              .map((c) => (
                <div
                  key={c.key}
                  className="flex justify-between gap-4 border-t border-slate-300 px-3 py-2">
                  <dt className="text-sm font-bold">
                    {c === title ? "العدد" : c.label}
                  </dt>
                  <dd className="font-bold">{c.total(rows)}</dd>
                </div>
              ))}
          </dl>
        </article>
      </div>
    </>
  );
}

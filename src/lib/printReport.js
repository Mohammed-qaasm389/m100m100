import { formatDate, formatInvoiceNumber } from "./money";

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const kd = (fils) =>
  (Number(fils) / 1000).toLocaleString("en-US", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

// التكلفة صفر = ربح 100%
const margin = (i) => {
  if (!i.defined) return null;
  if (Number(i.costFils) === 0) return Number(i.salesFils) > 0 ? 100 : null;
  return i.marginPercent;
};

// losses: الصفوف الخاسرة، و lossCols: أعمدة الربح والنسبة
const table = (
  heads,
  rows,
  empty,
  { total, losses = [], lossCols = [] } = {},
) => `
  <table>
    <thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${
      rows.length
        ? rows
            .map(
              (r, n) =>
                `<tr>${r.map((c, col) => `<td${losses[n] && lossCols.includes(col) ? ' class="loss"' : ""}>${esc(c)}</td>`).join("")}</tr>`,
            )
            .join("") +
          (total
            ? `<tr class="total">${total.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`
            : "")
        : `<tr><td colspan="${heads.length}">${empty}</td></tr>`
    }</tbody>
  </table>`;

const sum = (rows, pick) =>
  rows.reduce((acc, r) => acc + Number(pick(r) || 0), 0);

export function buildReportHtml({ range, data, shop, logo }) {
  const t = data.totals;
  const cost = sum(data.invoices, (i) => (i.defined ? i.costFils : 0));
  const profit = sum(data.invoices, (i) => (i.defined ? i.profitFils : 0));
  const rate = cost
    ? `${Number(((profit / cost) * 100).toFixed(3))}%`
    : profit > 0
      ? "100%"
      : "—";

  const summary = table(
    ["المبيعات", "التكلفة", "إجمالي الربح", "المصروفات", "صافي الربح"],
    [
      [t.salesFils, t.costFils, t.profitFils, t.expensesFils, t.netFils].map(
        kd,
      ),
    ],
  );

  const invoices = table(
    [
      "الرقم",
      "التاريخ",
      "العميل",
      "سعر التكلفة",
      "السعر",
      "الربح",
      "نسبة الربح",
    ],
    data.invoices.map((i) => {
      const m = margin(i);
      return [
        formatInvoiceNumber(i.invoice_number),
        formatDate(i.invoice_date),
        i.customer_name,
        i.defined ? kd(i.costFils) : "غير محددة",
        kd(i.salesFils),
        i.defined ? kd(i.profitFils) : "غير محددة",
        m === null ? "—" : `${Number(m.toFixed(3))}%`,
      ];
    }),
    "لا توجد فواتير في هذه الفترة.",
    {
      total: [
        data.invoices.length,
        "",
        "المجموع",
        kd(cost),
        kd(sum(data.invoices, (i) => i.salesFils)),
        kd(profit),
        rate,
      ],
      losses: data.invoices.map((i) => i.defined && Number(i.profitFils) < 0),
      lossCols: [5, 6],
    },
  );

  const expenses = table(
    ["الرقم", "التاريخ", "التصنيف", "البيان", "المبلغ"],
    data.expenses.map((e) => [
      formatInvoiceNumber(e.expense_number),
      formatDate(e.expense_date),
      e.category,
      e.description,
      kd(e.amountFils),
    ]),
    "لا توجد مصروفات في هذه الفترة.",
    {
      total: [
        data.expenses.length,
        "",
        "",
        "المجموع",
        kd(sum(data.expenses, (e) => e.amountFils)),
      ],
    },
  );

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>تقرير الأرباح ${esc(range.from)} - ${esc(range.to)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Arial, Tahoma, sans-serif; color: #000; font-size: 12px; }
  header { text-align: center; }
  header img { max-height: 70px; }
  h1 { font-size: 20px; margin: 4px 0; }
  h2 { font-size: 15px; margin: 16px 0 6px; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #94a3b8; padding: 5px 6px; text-align: center; }
  th { background: #466bb0; color: #fff; }
  tbody tr:nth-child(odd) { background: #f1f0f6; }
  tbody tr.total { background: #fbe7e9; font-weight: bold; }
  td.loss { background: #ff0000; }
</style>
</head>
<body>
  <header>
    ${logo ? `<img src="${esc(logo)}" alt="">` : ""}
    <h1>${esc(shop?.shop_name)}</h1>
    <div dir="ltr">${esc(shop?.shop_phone)}</div>
    <h2>تقرير الأرباح من ${esc(formatDate(range.from))} إلى ${esc(formatDate(range.to))}</h2>
    <div>المبالغ بالدينار الكويتي</div>
  </header>
  <h2>الملخص</h2>${summary}
  ${t.undefinedCount > 0 ? `<p>تنبيه: ${t.undefinedCount} فاتورة بتكلفة غير محددة، لم تدخل في مجموع التكلفة والربح.</p>` : ""}
  <h2>الفواتير (${data.invoices.length})</h2>${invoices}
  <h2>المصروفات (${data.expenses.length})</h2>${expenses}
</body>
</html>`;
}

export function printReport(options) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
  frame.onload = async () => {
    const win = frame.contentWindow;
    // انتظار الشعار قبل الطباعة
    await Promise.all(
      [...win.document.images].map((img) => img.decode().catch(() => {})),
    );
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };
  frame.srcdoc = buildReportHtml(options);
  document.body.appendChild(frame);
}

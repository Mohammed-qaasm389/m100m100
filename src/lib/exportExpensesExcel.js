import { listExpenses } from "../services/expenseService";

const MONEY = "#,##0.000";
const PINK = "FFFBE7E9";
const BLUE = "FF466BB0";
const ZEBRA = "FFF1F0F6";
const thin = { style: "thin", color: { argb: "FFCBD5E1" } };
const BORDER = { top: thin, left: thin, bottom: thin, right: thin };

const dinar = (fils) => Number(fils) / 1000;
const toDate = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00Z`);

function style(cell, { bg, color = "FF000000", bold = false, size = 11 } = {}) {
  cell.font = { name: "Arial", size, bold, color: { argb: color } };
  cell.alignment = {
    horizontal: "center",
    vertical: "middle",
    wrapText: true,
    readingOrder: "rtl",
  };
  cell.border = BORDER;
  if (bg) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
  }
}

// يجلب كل الصفحات حسب الفلاتر
async function fetchAll(filters) {
  const rows = [];
  for (let page = 1; ; page++) {
    const data = await listExpenses({ ...filters, page });
    rows.push(...data.expenses);
    if (data.expenses.length === 0 || rows.length >= data.total) return rows;
  }
}

const columns = [
  { label: "الرقم", width: 16, value: (e) => Number(e.expense_number) },
  {
    label: "التاريخ",
    width: 14,
    value: (e) => toDate(e.expense_date),
    format: "yyyy-mm-dd",
  },
  { label: "التصنيف", width: 20, value: (e) => e.category },
  { label: "البيان", width: 50, value: (e) => e.description },
  {
    label: "المبلغ",
    width: 18,
    value: (e) => dinar(e.amount_fils),
    format: MONEY,
  },
];

export async function exportExpensesExcel({ search, from, to, category }) {
  const items = await fetchAll({ search, from, to, category });
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("المصروفات", {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: "3:3",
    },
  });
  ws.columns = columns.map((c) => ({ width: c.width }));

  const sub = [
    from && `من ${from}`,
    to && `إلى ${to}`,
    category && `التصنيف: ${category}`,
    search && `بحث: ${search}`,
    "المبالغ بالدينار الكويتي",
  ]
    .filter(Boolean)
    .join("، ");

  ["تقرير المصروفات", sub].forEach((text, index) => {
    const row = index + 1;
    ws.mergeCells(row, 1, row, columns.length);
    ws.getCell(row, 1).value = text;
    style(ws.getCell(row, 1), {
      bold: index === 0,
      size: index === 0 ? 16 : 11,
    });
    ws.getRow(row).height = index === 0 ? 28 : 20;
  });

  ws.getRow(3).height = 24;
  columns.forEach((c, col) => {
    const cell = ws.getCell(3, col + 1);
    cell.value = c.label;
    style(cell, { bg: BLUE, color: "FFFFFFFF", bold: true });
  });

  items.forEach((item, index) => {
    columns.forEach((c, col) => {
      const cell = ws.getCell(index + 4, col + 1);
      cell.value = c.value(item);
      style(cell, { bg: index % 2 === 0 ? ZEBRA : undefined });
      if (c.format) cell.numFmt = c.format;
    });
  });

  if (items.length === 0) {
    ws.mergeCells(4, 1, 4, columns.length);
    ws.getCell(4, 1).value = "لا توجد مصروفات.";
    style(ws.getCell(4, 1));
  } else {
    const end = items.length + 3;
    ws.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: end, column: columns.length },
    };

    // صف المجموع
    const total = end + 2;
    columns.forEach((c, col) => {
      style(ws.getCell(total, col + 1), { bg: PINK, bold: true });
    });
    ws.getCell(total, 1).value = `المجموع (${items.length})`;
    ws.getCell(total, 5).value = {
      formula: `SUBTOTAL(9,E4:E${end})`,
      result: items.reduce((acc, e) => acc + dinar(e.amount_fils), 0),
    };
    ws.getCell(total, 5).numFmt = MONEY;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "تقرير-المصروفات.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

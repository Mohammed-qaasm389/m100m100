const MONEY = "#,##0.000";
const RED = "FFFF0000";
const PINK = "FFFBE7E9";
const BLUE = "FF466BB0";
const ZEBRA = "FFF1F0F6";
const thin = { style: "thin", color: { argb: "FFCBD5E1" } };
const BORDER = { top: thin, left: thin, bottom: thin, right: thin };
const fill = (argb) => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb },
});

const dinar = (fils) => Number(fils) / 1000;
const toDate = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00Z`);

// نفس قاعدة الشاشة: التكلفة صفر = ربح 100%
const margin = (i) => {
  if (!i.defined) return null;
  if (Number(i.costFils) === 0) return Number(i.salesFils) > 0 ? 100 : null;
  return i.marginPercent;
};

function style(cell, { bg, color = "FF000000", bold = false, size = 11 } = {}) {
  cell.font = { name: "Arial", size, bold, color: { argb: color } };
  cell.alignment = {
    horizontal: "center",
    vertical: "middle",
    wrapText: true,
    readingOrder: "rtl",
  };
  cell.border = BORDER;
  if (bg) cell.fill = fill(bg);
}

function addSheet(wb, name, title, columns) {
  const ws = wb.addWorksheet(name, {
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
  const last = columns.length;

  [title.main, title.sub].forEach((text, index) => {
    const row = index + 1;
    ws.mergeCells(row, 1, row, last);
    ws.getCell(row, 1).value = text;
    style(ws.getCell(row, 1), {
      bold: index === 0,
      size: index === 0 ? 16 : 11,
    });
    ws.getRow(row).height = index === 0 ? 28 : 20;
  });

  const header = ws.getRow(3);
  header.height = 24;
  columns.forEach((c, index) => {
    header.getCell(index + 1).value = c.label;
    style(header.getCell(index + 1), {
      bg: BLUE,
      color: "FFFFFFFF",
      bold: true,
    });
  });
  return ws;
}

function addTable(ws, columns, items, emptyText) {
  items.forEach((item, index) => {
    const row = ws.getRow(index + 4);
    columns.forEach((c, col) => {
      const cell = row.getCell(col + 1);
      cell.value = c.value(item);
      style(cell, {
        bg: c.bad?.(item) ? RED : index % 2 === 0 ? ZEBRA : undefined,
      });
      if (c.format) cell.numFmt = c.format;
    });
  });

  if (items.length === 0) {
    ws.mergeCells(4, 1, 4, columns.length);
    ws.getCell(4, 1).value = emptyText;
    style(ws.getCell(4, 1));
    return;
  }

  const end = items.length + 3;
  ws.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: end, column: columns.length },
  };

  // صف المجموع: يتغير تلقائياً مع الفلترة
  const total = ws.getRow(end + 2);
  columns.forEach((c, col) => {
    const cell = total.getCell(col + 1);
    if (col === 0) cell.value = `المجموع (${items.length})`;
    if (c.total) {
      cell.value = c.total(end + 2, items);
      cell.numFmt = c.format;
    }
    if (c.sum) {
      const letter = ws.getColumn(col + 1).letter;
      const result = items.reduce((acc, item) => acc + (c.value(item) ?? 0), 0);
      cell.value = {
        formula: `SUBTOTAL(9,${letter}4:${letter}${end})`,
        result,
      };
      cell.numFmt = c.format;
    }
    style(cell, { bg: PINK, bold: true });
  });
}

// المصروفات وصافي الربح تحت الفواتير في نفس الورقة
function addExpensesAndNet(ws, data) {
  let n = ws.rowCount + 2;
  const merge = (row, from, to) =>
    from < to && ws.mergeCells(row, from, row, to);
  const put = (row, from, to, value, options, format) => {
    merge(row, from, to);
    for (let col = from; col <= to; col++) style(ws.getCell(row, col), options);
    ws.getCell(row, from).value = value;
    if (format) ws.getCell(row, from).numFmt = format;
  };
  const header = { bg: BLUE, color: "FFFFFFFF", bold: true };

  put(n++, 1, 8, "المصروفات", { bold: true, size: 14 });
  [
    ["الرقم", 1, 1],
    ["التاريخ", 2, 2],
    ["التصنيف", 3, 3],
    ["البيان", 4, 7],
    ["المبلغ", 8, 8],
  ].forEach(([label, from, to]) => put(n, from, to, label, header));
  n++;

  const first = n;
  data.expenses.forEach((e, index) => {
    const zebra = { bg: index % 2 === 0 ? ZEBRA : undefined };
    put(n, 1, 1, Number(e.expense_number), zebra);
    put(n, 2, 2, toDate(e.expense_date), zebra, "yyyy-mm-dd");
    put(n, 3, 3, e.category, zebra);
    put(n, 4, 7, e.description, zebra);
    put(n, 8, 8, dinar(e.amountFils), zebra, MONEY);
    n++;
  });
  if (data.expenses.length === 0) {
    put(n++, 1, 8, "لا توجد مصروفات في هذه الفترة.", {});
  } else {
    const total = data.expenses.reduce(
      (acc, e) => acc + dinar(e.amountFils),
      0,
    );
    const formula = { formula: `SUM(H${first}:H${n - 1})`, result: total };
    put(n, 1, 7, "مجموع المصروفات", { bg: PINK, bold: true });
    put(n, 8, 8, formula, { bg: PINK, bold: true }, MONEY);
    n++;
  }

  n++;
  const t = data.totals;
  [
    ["إجمالي الربح", t.profitFils],
    ["المصروفات", t.expensesFils],
    ["صافي الربح", t.netFils],
  ].forEach(([label, fils], index) => {
    const net = index === 2;
    const options = {
      bg: net ? (fils < 0 ? RED : PINK) : undefined,
      bold: true,
      size: net ? 14 : 12,
    };
    put(n, 1, 3, label, options);
    put(n, 4, 5, dinar(fils), options, MONEY);
    ws.getRow(n).height = net ? 26 : 22;
    n++;
  });
}

export async function buildProfitWorkbook(range, data) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const period = `من ${range.from} إلى ${range.to}، المبالغ بالدينار الكويتي`;
  const t = data.totals;

  // الفواتير
  const loss = (i) => i.defined && Number(i.profitFils) < 0;
  const invoiceColumns = [
    { label: "الرقم", width: 16, value: (i) => Number(i.invoice_number) },
    {
      label: "التاريخ",
      width: 14,
      value: (i) => toDate(i.invoice_date),
      format: "yyyy-mm-dd",
    },
    { label: "العميل", width: 30, value: (i) => i.customer_name },
    {
      label: "سعر التكلفة",
      width: 16,
      value: (i) => (i.defined ? dinar(i.costFils) : null),
      format: MONEY,
      sum: true,
    },
    {
      label: "السعر",
      width: 16,
      value: (i) => dinar(i.salesFils),
      format: MONEY,
      sum: true,
    },
    {
      label: "الربح",
      width: 16,
      bad: loss,
      value: (i) => (i.defined ? dinar(i.profitFils) : null),
      format: MONEY,
      sum: true,
    },
    {
      label: "نسبة الربح",
      width: 15,
      bad: loss,
      // الربح (F) ÷ التكلفة (D)
      total: (row, items) => {
        const cost = items.reduce(
          (a, i) => a + (i.defined ? dinar(i.costFils) : 0),
          0,
        );
        const profit = items.reduce(
          (a, i) => a + (i.defined ? dinar(i.profitFils) : 0),
          0,
        );
        return {
          formula: `IF(D${row}=0,IF(F${row}>0,100,""),ROUND(F${row}/D${row}*100,3))`,
          result: cost
            ? Number(((profit / cost) * 100).toFixed(3))
            : profit > 0
              ? 100
              : "",
        };
      },
      value: (i) => (margin(i) === null ? null : Number(margin(i).toFixed(3))),
      format: 'General"%"',
    },
    {
      label: "ملاحظة",
      width: 20,
      value: (i) => (i.defined ? "" : "تكلفة غير محددة"),
    },
  ];
  const invoices = addSheet(
    wb,
    "التقرير",
    { main: "تقرير الأرباح", sub: period },
    invoiceColumns,
  );
  addTable(
    invoices,
    invoiceColumns,
    data.invoices,
    "لا توجد فواتير في هذه الفترة.",
  );
  addExpensesAndNet(invoices, data);

  // المصروفات
  const expenseColumns = [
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
      value: (e) => dinar(e.amountFils),
      format: MONEY,
      sum: true,
    },
  ];
  const expenses = addSheet(
    wb,
    "المصروفات",
    { main: "المصروفات", sub: period },
    expenseColumns,
  );
  addTable(
    expenses,
    expenseColumns,
    data.expenses,
    "لا توجد مصروفات في هذه الفترة.",
  );

  // الملخص
  const summaryColumns = [
    { label: "البند", width: 34 },
    { label: "المبلغ", width: 24 },
  ];
  const summary = addSheet(
    wb,
    "الملخص",
    { main: "تقرير الأرباح", sub: period },
    summaryColumns,
  );
  [
    ["المبيعات", t.salesFils],
    ["التكلفة", t.costFils],
    ["إجمالي الربح", t.profitFils],
    ["المصروفات", t.expensesFils],
    ["صافي الربح", t.netFils],
  ].forEach(([label, fils], index) => {
    const row = summary.getRow(index + 4);
    row.height = 22;
    row.getCell(1).value = label;
    row.getCell(2).value = dinar(fils);
    row.getCell(2).numFmt = MONEY;
    [1, 2].forEach((col) =>
      style(row.getCell(col), {
        bg: index % 2 === 0 ? ZEBRA : undefined,
        bold: index === 4,
        size: 12,
      }),
    );
  });
  if (t.undefinedCount > 0) {
    summary.mergeCells("A10:B10");
    summary.getCell("A10").value =
      `تنبيه: ${t.undefinedCount} فاتورة بتكلفة غير محددة، تدخل في المبيعات ولا تدخل في التكلفة والربح.`;
    style(summary.getCell("A10"), { bg: "FFFEF3C7", bold: true });
    summary.getRow(10).height = 36;
  }

  return wb;
}

export async function exportProfitReportExcel(range, data) {
  const wb = await buildProfitWorkbook(range, data);
  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `تقرير-الأرباح_${range.from}_${range.to}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

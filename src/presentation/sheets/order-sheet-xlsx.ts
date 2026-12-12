import writeXlsxFile, {
  type Row,
} from "write-excel-file/universal-single-thread";
import { formatDateOnly } from "@/shared/formatting/date-time";
import type { OrderSheet } from "@/server/sheets/models/order-sheet.model";
import {
  sheetDateLabel,
  sheetFulfillmentColumnLabel,
  sheetFulfillmentOptions,
  sheetFulfillmentValueLabel,
  sheetPaidLabel,
  sheetStatusLabel,
} from "./sheet-labels";

const CURRENCY_FORMAT = '"R$ "#,##0.00';
const INTEGER_FORMAT = "#,##0";

const COLORS = {
  primary: "#A9432E",
  surface: "#FFFFFF",
  zebra: "#FAF7F2",
  totalBg: "#F3E4D5",
  text: "#35312D",
  muted: "#72685F",
  border: "#E7DDD3",
  paid: "#287347",
  pending: "#B38312",
  onPrimary: "#FFFFFF",
} as const;

const headerStyle = {
  fontWeight: "bold" as const,
  textColor: COLORS.onPrimary,
  backgroundColor: COLORS.primary,
  alignVertical: "center" as const,
  height: 26,
  borderColor: COLORS.primary,
  borderStyle: "thin" as const,
};

const totalStyle = {
  fontWeight: "bold" as const,
  textColor: COLORS.text,
  backgroundColor: COLORS.totalBg,
  alignVertical: "center" as const,
  height: 24,
  topBorderColor: COLORS.primary,
  topBorderStyle: "thin" as const,
  bottomBorderColor: COLORS.border,
  bottomBorderStyle: "thin" as const,
};

function columnWidth(values: string[], min: number, max: number) {
  const longest = values.reduce((acc, text) => Math.max(acc, text.length), 0);
  return Math.min(max, Math.max(min, longest + 4));
}

export async function orderSheetXlsx(sheet: OrderSheet): Promise<ArrayBuffer> {
  const dateHeader = sheetDateLabel(sheet.source.kind);
  const fulfillmentHeader = sheetFulfillmentColumnLabel(
    sheet.source.deliveryEnabled,
  );

  const ordersHeader: Row = [
    { ...headerStyle, value: "Nome", type: String, align: "left" },
    { ...headerStyle, value: dateHeader, type: String, align: "center" },
    { ...headerStyle, value: "Pagamento", type: String, align: "center" },
    { ...headerStyle, value: fulfillmentHeader, type: String, align: "center" },
    { ...headerStyle, value: "Valor (R$)", type: String, align: "right" },
    ...sheet.products.map((product) => ({
      ...headerStyle,
      value: product.name,
      type: String,
      align: "right" as const,
    })),
  ];

  const ordersRows: Row[] = sheet.rows.map((row, index) => {
    const backgroundColor = index % 2 === 1 ? COLORS.zebra : COLORS.surface;
    const baseCell = {
      backgroundColor,
      alignVertical: "center" as const,
      height: 22,
      bottomBorderColor: COLORS.border,
      bottomBorderStyle: "thin" as const,
    };
    return [
      {
        ...baseCell,
        value: row.customerName,
        type: String,
        textColor: COLORS.text,
        align: "left",
      },
      {
        ...baseCell,
        value: row.date ? formatDateOnly(row.date) : "",
        type: String,
        textColor: COLORS.muted,
        align: "center",
      },
      {
        ...baseCell,
        value: sheetPaidLabel(row.paid, sheet.status),
        type: String,
        fontWeight: "bold",
        textColor: row.paid ? COLORS.paid : COLORS.pending,
        align: "center",
      },
      {
        ...baseCell,
        value: sheetFulfillmentValueLabel(
          row.completed,
          sheet.source.deliveryEnabled,
        ),
        type: String,
        textColor: row.completed ? COLORS.text : COLORS.muted,
        align: "center",
      },
      {
        ...baseCell,
        value: row.totalCents / 100,
        type: Number,
        format: CURRENCY_FORMAT,
        textColor: COLORS.text,
        align: "right",
      },
      ...row.quantities.map((quantity) => ({
        ...baseCell,
        value: quantity,
        type: Number,
        format: INTEGER_FORMAT,
        fontWeight: quantity > 0 ? ("bold" as const) : undefined,
        textColor: quantity > 0 ? COLORS.text : COLORS.muted,
        align: "right" as const,
      })),
    ];
  });

  const ordersTotalRow: Row = [
    { ...totalStyle, value: "Total", type: String, align: "left" },
    { ...totalStyle, value: "", type: String },
    { ...totalStyle, value: "", type: String },
    { ...totalStyle, value: "", type: String },
    {
      ...totalStyle,
      value: sheet.totalCents / 100,
      type: Number,
      format: CURRENCY_FORMAT,
      align: "right",
    },
    ...sheet.totalQuantities.map((total) => ({
      ...totalStyle,
      value: total,
      type: Number,
      format: INTEGER_FORMAT,
      align: "right" as const,
    })),
  ];

  const ordersColumns: { width?: number }[] = [
    {
      width: columnWidth(
        ["Nome", ...sheet.rows.map((r) => r.customerName)],
        18,
        36,
      ),
    },
    { width: Math.max(dateHeader.length + 4, 15) },
    { width: sheet.status === "cash" || sheet.status === "pix" ? 18 : 14 },
    { width: Math.max(fulfillmentHeader.length + 4, 18) },
    { width: 16 },
    ...sheet.products.map((product) => ({
      width: columnWidth([product.name], 12, 26),
    })),
  ];

  const paidCents = sheet.rows.reduce(
    (sum, row) => (row.paid ? sum + row.totalCents : sum),
    0,
  );
  const pendingCents = sheet.totalCents - paidCents;
  const paidCount = sheet.rows.filter((row) => row.paid).length;
  const pendingCount = sheet.rows.length - paidCount;

  const statusLabel = sheetStatusLabel(sheet.status);
  const paidSummaryLabel =
    sheet.status === "cash"
      ? `Pedidos pagos em dinheiro (${paidCount})`
      : sheet.status === "pix"
        ? `Pedidos pagos em Pix (${paidCount})`
        : `Pedidos pagos (${paidCount})`;
  const fulfillmentLabel =
    sheetFulfillmentOptions(sheet.source.deliveryEnabled).find(
      (option) => option.value === sheet.fulfillment,
    )?.label ?? "Todos";
  const periodLabel =
    sheet.from && sheet.to
      ? `${formatDateOnly(sheet.from)} a ${formatDateOnly(sheet.to)}`
      : "Todo o período";

  const summaryRows: Row[] = [
    [
      { ...headerStyle, value: "Resumo da planilha", type: String, align: "left" },
      { ...headerStyle, value: "Valor", type: String, align: "right" },
    ],
    [
      { value: sheet.source.kind === "product_category" ? "Grupo de produtos" : "Evento", type: String, textColor: COLORS.muted },
      { value: sheet.source.name, type: String, fontWeight: "bold", textColor: COLORS.text, align: "right" },
    ],
    [
      { value: "Filtro de pagamento", type: String, textColor: COLORS.muted },
      { value: statusLabel, type: String, textColor: COLORS.text, align: "right" },
    ],
    [
      { value: `Filtro de ${fulfillmentHeader.toLowerCase()}`, type: String, textColor: COLORS.muted },
      { value: fulfillmentLabel, type: String, textColor: COLORS.text, align: "right" },
    ],
    [
      { value: "Período", type: String, textColor: COLORS.muted },
      { value: periodLabel, type: String, textColor: COLORS.text, align: "right" },
    ],
    [
      { value: "Quantidade de pedidos", type: String, textColor: COLORS.muted },
      { value: sheet.rows.length, type: Number, format: INTEGER_FORMAT, textColor: COLORS.text, align: "right" },
    ],
    [
      { value: paidSummaryLabel, type: String, textColor: COLORS.paid },
      { value: paidCents / 100, type: Number, format: CURRENCY_FORMAT, fontWeight: "bold", textColor: COLORS.paid, align: "right" },
    ],
    [
      { value: `Pedidos pendentes (${pendingCount})`, type: String, textColor: COLORS.pending },
      { value: pendingCents / 100, type: Number, format: CURRENCY_FORMAT, fontWeight: "bold", textColor: COLORS.pending, align: "right" },
    ],
    [
      { ...totalStyle, value: "Valor total", type: String, align: "left" },
      { ...totalStyle, value: sheet.totalCents / 100, type: Number, format: CURRENCY_FORMAT, align: "right" },
    ],
    [],
    [
      { ...headerStyle, value: "Produto", type: String, align: "left" },
      { ...headerStyle, value: "Quantidade vendida", type: String, align: "right" },
    ],
    ...sheet.products.map((product, index) => [
      {
        value: product.name,
        type: String,
        textColor: COLORS.text,
        backgroundColor: index % 2 === 1 ? COLORS.zebra : COLORS.surface,
        bottomBorderColor: COLORS.border,
        bottomBorderStyle: "thin" as const,
      },
      {
        value: sheet.totalQuantities[index] ?? 0,
        type: Number,
        format: INTEGER_FORMAT,
        fontWeight: (sheet.totalQuantities[index] ?? 0) > 0 ? ("bold" as const) : undefined,
        textColor: (sheet.totalQuantities[index] ?? 0) > 0 ? COLORS.text : COLORS.muted,
        align: "right" as const,
        backgroundColor: index % 2 === 1 ? COLORS.zebra : COLORS.surface,
        bottomBorderColor: COLORS.border,
        bottomBorderStyle: "thin" as const,
      },
    ]),
    [
      { ...totalStyle, value: "Total de unidades", type: String, align: "left" },
      {
        ...totalStyle,
        value: sheet.totalQuantities.reduce((sum, qty) => sum + qty, 0),
        type: Number,
        format: INTEGER_FORMAT,
        align: "right",
      },
    ],
  ];

  return writeXlsxFile(
    [
      {
        sheet: "Pedidos",
        data: [ordersHeader, ...ordersRows, ordersTotalRow],
        columns: ordersColumns,
        stickyRowsCount: 1,
        stickyColumnsCount: 1,
      },
      {
        sheet: "Resumo",
        data: summaryRows,
        columns: [
          {
            width: columnWidth(
              ["Resumo da planilha", ...sheet.products.map((p) => p.name)],
              28,
              40,
            ),
          },
          { width: 26 },
        ],
      },
    ],
    {
      fontFamily: "Calibri",
      fontSize: 11,
    },
  ).toArrayBuffer();
}

export function orderSheetFileName(sheet: OrderSheet) {
  const slug =
    sheet.source.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "pedidos";
  const status = {
    all: "todos",
    paid: "pagos",
    pending: "pendentes",
    cash: "dinheiro",
    pix: "pix",
  }[sheet.status];
  const fulfillment =
    sheet.fulfillment === "all"
      ? ""
      : sheet.fulfillment === "completed"
        ? "-retirados"
        : "-nao-retirados";
  const period = sheet.from ? `-${sheet.from}-a-${sheet.to}` : "";
  return `pedidos-${slug}-${status}${fulfillment}${period}.xlsx`;
}

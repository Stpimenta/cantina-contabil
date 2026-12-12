import { dateInSaoPaulo } from "@/shared/formatting/date-time";
import type { OrderStatus } from "@/server/events/inputs/event-query.input";
import type { SheetPeriod } from "../inputs/order-sheet.input";
import type {
  OrderSheetRow,
  SheetOrder,
  SheetSourceAccess,
} from "./order-sheet.model";

const shift = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

// Inclusive date range (YYYY-MM-DD) in São Paulo; undefined means all dates.
export function sheetRange(
  period: SheetPeriod,
  today: string,
  from: string,
  to: string,
): { from: string; to: string } | undefined {
  if (period === "custom") return { from, to };
  if (period === "this_month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (period === "last_30_days") return { from: shift(today, -29), to: today };
  if (period === "last_month") {
    const end = shift(`${today.slice(0, 8)}01`, -1);
    return { from: `${end.slice(0, 8)}01`, to: end };
  }
  return undefined;
}

// Brasil sem horário de verão: o dia de São Paulo começa às 03:00 UTC.
export function saoPauloDayBounds(range: { from: string; to: string }) {
  return {
    start: new Date(`${range.from}T00:00:00-03:00`).toISOString(),
    end: new Date(`${shift(range.to, 1)}T00:00:00-03:00`).toISOString(),
  };
}

// Columns follow the current catalog, then products only present in snapshots.
export function buildOrderSheetRows(
  source: SheetSourceAccess,
  orders: SheetOrder[],
  status: OrderStatus = "all",
) {
  const products = source.products.map(({ id, name }) => ({ id, name }));
  const index = new Map(products.map((product, i) => [product.id, i]));
  for (const order of orders)
    for (const item of order.items)
      if (!index.has(item.id)) {
        index.set(item.id, products.length);
        products.push({ id: item.id, name: item.name });
      }
  const totalQuantities = products.map(() => 0);
  let totalCents = 0;
  const rows: OrderSheetRow[] = orders.map((order) => {
    const quantities = products.map(() => 0);
    for (const item of order.items) {
      const position = index.get(item.id)!;
      quantities[position] += item.quantity;
      totalQuantities[position] += item.quantity;
    }
    const amountCents =
      status === "cash"
        ? order.cashCents
        : status === "pix"
          ? order.pixCents
          : order.totalCents;
    totalCents += amountCents;
    return {
      customerName: order.customerName,
      date:
        source.kind === "product_category"
          ? order.pickupOn
          : dateInSaoPaulo(order.createdAt),
      totalCents: amountCents,
      paid: order.paid,
      completed: order.completed,
      quantities,
    };
  });
  return { products, rows, totalCents, totalQuantities };
}

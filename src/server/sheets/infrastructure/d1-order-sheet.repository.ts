import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/database";
import type {
  OrderFulfillmentFilter,
  OrderStatus,
} from "@/server/events/inputs/event-query.input";
import { events } from "@/server/events/infrastructure/event.schema";
import { eventOrders } from "@/server/events/infrastructure/event-order.schema";
import type {
  OrderSheetRepository,
  SheetOrderDateFilter,
} from "../repositories/order-sheet.repository";
import type {
  SheetOrder,
  SheetSource,
  SheetSourceAccess,
} from "../models/order-sheet.model";

const named = (value: unknown): value is { id: string; name: string } =>
  !!value &&
  typeof (value as { id?: unknown }).id === "string" &&
  typeof (value as { name?: unknown }).name === "string";

function readItems(value: unknown): SheetOrder["items"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    named(item) &&
    Number.isSafeInteger((item as { quantity?: unknown }).quantity)
      ? [
          {
            id: item.id,
            name: item.name,
            quantity: (item as unknown as { quantity: number }).quantity,
          },
        ]
      : [],
  );
}

export class D1OrderSheetRepository implements OrderSheetRepository {
  constructor(private readonly db: Database) {}

  async sources(scope?: { cashBoxIds: string[] }): Promise<SheetSource[]> {
    if (scope && !scope.cashBoxIds.length) return [];
    const rows = await this.db
      .select({
        id: events.id,
        kind: events.kind,
        name: events.name,
        occursOn: events.occursOn,
        deliveryEnabled: events.deliveryEnabled,
        canteenEnabled: events.canteenEnabled,
      })
      .from(events)
      .where(
        and(
          isNull(events.deletedAt),
          scope ? inArray(events.cashBoxId, scope.cashBoxIds) : undefined,
        ),
      )
      .orderBy(
        asc(events.kind),
        desc(events.occursOn),
        sql`${events.name} COLLATE NOCASE ASC`,
      )
      .all();
    return rows.map((row) => ({ ...row, occursOn: row.occursOn ?? "" }));
  }

  async findSource(id: string): Promise<SheetSourceAccess | null> {
    const row = await this.db
      .select({
        id: events.id,
        kind: events.kind,
        name: events.name,
        occursOn: events.occursOn,
        deliveryEnabled: events.deliveryEnabled,
        canteenEnabled: events.canteenEnabled,
        cashBoxId: events.cashBoxId,
        payloadJson: events.payloadJson,
      })
      .from(events)
      .where(and(eq(events.id, id), isNull(events.deletedAt)))
      .get();
    if (!row) return null;
    const { payloadJson, ...source } = row;
    const products = (JSON.parse(payloadJson) as { products?: unknown })
      .products;
    return {
      ...source,
      occursOn: source.occursOn ?? "",
      products: Array.isArray(products)
        ? products.filter(named).map(({ id, name }) => ({ id, name }))
        : [],
    };
  }

  async orders(
    source: Pick<
      SheetSource,
      "id" | "kind" | "deliveryEnabled" | "canteenEnabled"
    >,
    status: OrderStatus,
    fulfillment: OrderFulfillmentFilter,
    date?: SheetOrderDateFilter,
  ): Promise<SheetOrder[]> {
    const pickupOn = sql<string>`coalesce(json_extract(${eventOrders.payloadJson}, '$.pickupOn'), '')`;
    const usesWithdrawals =
      source.kind === "product_category" ||
      (!source.deliveryEnabled && !source.canteenEnabled);
    const completedExpr = usesWithdrawals
      ? sql<number>`CASE WHEN EXISTS (SELECT 1 FROM json_each(${eventOrders.payloadJson}, '$.items') item WHERE coalesce((SELECT json_extract(w.value, '$.quantity') FROM json_each(${eventOrders.payloadJson}, '$.withdrawals') w WHERE json_extract(w.value, '$.productId') = json_extract(item.value, '$.id')), 0) < json_extract(item.value, '$.quantity')) THEN 0 ELSE 1 END`
      : source.canteenEnabled
        ? sql<number>`CASE WHEN coalesce(json_extract(${eventOrders.payloadJson}, '$.collected'), json_extract(${eventOrders.payloadJson}, '$.fulfilled'), 0) != 0 THEN 1 ELSE 0 END`
        : sql<number>`CASE WHEN coalesce(json_extract(${eventOrders.payloadJson}, '$.fulfilled'), 0) != 0 THEN 1 ELSE 0 END`;

    const rows = await this.db
      .select({
        customerName: eventOrders.customerName,
        totalCents: eventOrders.totalCents,
        cashCents: sql<number>`coalesce(json_extract(${eventOrders.payloadJson}, '$.cashCents'), 0)`,
        pixCents: sql<number>`coalesce(json_extract(${eventOrders.payloadJson}, '$.pixCents'), 0)`,
        paid: eventOrders.paid,
        completed: completedExpr,
        createdAt: eventOrders.createdAt,
        pickupOn,
        items: sql<string>`json_extract(${eventOrders.payloadJson}, '$.items')`,
      })
      .from(eventOrders)
      .where(
        and(
          eq(eventOrders.eventId, source.id),
          isNull(eventOrders.deletedAt),
          status === "all"
            ? undefined
            : status === "cash"
              ? and(
                  eq(eventOrders.paid, true),
                  sql`coalesce(json_extract(${eventOrders.payloadJson}, '$.cashCents'), 0) > 0`,
                )
              : status === "pix"
                ? and(
                    eq(eventOrders.paid, true),
                    sql`coalesce(json_extract(${eventOrders.payloadJson}, '$.pixCents'), 0) > 0`,
                  )
                : eq(eventOrders.paid, status === "paid"),
          fulfillment === "all"
            ? undefined
            : sql`(${completedExpr}) = ${fulfillment === "completed" ? 1 : 0}`,
          date?.field === "pickupOn"
            ? sql`${pickupOn} BETWEEN ${date.from} AND ${date.to}`
            : undefined,
          date?.field === "createdAt"
            ? and(
                gte(eventOrders.createdAt, date.start),
                lt(eventOrders.createdAt, date.end),
              )
            : undefined,
        ),
      )
      .orderBy(
        ...(source.kind === "product_category"
          ? [sql`CASE WHEN ${pickupOn} = '' THEN 1 ELSE 0 END ASC`, asc(pickupOn)]
          : [asc(eventOrders.createdAt)]),
        sql`${eventOrders.customerName} COLLATE NOCASE ASC`,
        asc(eventOrders.id),
      )
      .all();
    return rows.map(({ items, completed, ...row }) => {
      if (
        !Number.isSafeInteger(row.totalCents) ||
        !Number.isSafeInteger(row.cashCents) ||
        !Number.isSafeInteger(row.pixCents)
      )
        throw new Error("Valor fora da precisão segura");
      return {
        ...row,
        completed: Boolean(completed),
        items: readItems(items ? JSON.parse(items) : []),
      };
    });
  }
}

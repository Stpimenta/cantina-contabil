import type { Session } from "@/server/auth/models/session.model";
import {
  cashBoxReadScope,
  checkCashBoxRead,
} from "@/shared/auth/check-cash-box-access";
import { currentDateInSaoPaulo } from "@/shared/formatting/date-time";
import { parseInput } from "@/shared/validation/input";
import { eventMissing } from "@/server/events/models/event-rules";
import { validateOrderSheetQuery } from "../inputs/order-sheet.input";
import type { OrderSheet } from "../models/order-sheet.model";
import {
  buildOrderSheetRows,
  saoPauloDayBounds,
  sheetRange,
} from "../models/order-sheet-rules";
import type { OrderSheetRepository } from "../repositories/order-sheet.repository";

// Returns null while no source is chosen. Never writes data.
export class GetOrderSheetUseCase {
  constructor(private readonly sheets: OrderSheetRepository) {}
  async execute(
    session: Session | null,
    input: unknown,
  ): Promise<OrderSheet | null> {
    cashBoxReadScope(session);
    const query = parseInput(validateOrderSheetQuery(input));
    if (!query.source) return null;
    const source = await this.sheets.findSource(query.source);
    if (!source) return eventMissing();
    checkCashBoxRead(session, source.cashBoxId);
    const range = sheetRange(
      query.period,
      currentDateInSaoPaulo(),
      query.from,
      query.to,
    );
    const orders = await this.sheets.orders(
      source,
      query.status,
      query.fulfillment,
      !range
        ? undefined
        : source.kind === "product_category"
          ? { field: "pickupOn", ...range }
          : { field: "createdAt", ...saoPauloDayBounds(range) },
    );
    const { cashBoxId: _box, products: _products, ...publicSource } = source;
    return {
      source: publicSource,
      status: query.status,
      fulfillment: query.fulfillment,
      period: query.period,
      from: range?.from ?? "",
      to: range?.to ?? "",
      ...buildOrderSheetRows(source, orders, query.status),
    };
  }
}

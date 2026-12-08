import type {
  OrderFulfillmentFilter,
  OrderStatus,
} from "@/server/events/inputs/event-query.input";
import type {
  SheetOrder,
  SheetSource,
  SheetSourceAccess,
} from "../models/order-sheet.model";

export type SheetOrderDateFilter =
  | { field: "pickupOn"; from: string; to: string }
  | { field: "createdAt"; start: string; end: string };

export interface OrderSheetRepository {
  sources(scope?: { cashBoxIds: string[] }): Promise<SheetSource[]>;
  findSource(id: string): Promise<SheetSourceAccess | null>;
  orders(
    source: Pick<
      SheetSource,
      "id" | "kind" | "deliveryEnabled" | "canteenEnabled"
    >,
    status: OrderStatus,
    fulfillment: OrderFulfillmentFilter,
    date?: SheetOrderDateFilter,
  ): Promise<SheetOrder[]>;
}

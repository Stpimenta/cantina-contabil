import type {
  OrderFulfillmentFilter,
  OrderStatus,
} from "@/server/events/inputs/event-query.input";
import type { SheetPeriod } from "../inputs/order-sheet.input";

export interface SheetSource {
  id: string;
  kind: "event" | "product_category";
  name: string;
  occursOn: string;
  deliveryEnabled: boolean;
  canteenEnabled: boolean;
}

export interface SheetSourceAccess extends SheetSource {
  cashBoxId: string;
  products: { id: string; name: string }[];
}

export interface SheetOrder {
  customerName: string;
  totalCents: number;
  cashCents: number;
  pixCents: number;
  paid: boolean;
  completed: boolean;
  createdAt: string;
  pickupOn: string;
  items: { id: string; name: string; quantity: number }[];
}

export interface OrderSheetRow {
  customerName: string;
  date: string;
  totalCents: number;
  paid: boolean;
  completed: boolean;
  quantities: number[];
}

export interface OrderSheet {
  source: SheetSource;
  status: OrderStatus;
  fulfillment: OrderFulfillmentFilter;
  period: SheetPeriod;
  from: string;
  to: string;
  products: { id: string; name: string }[];
  rows: OrderSheetRow[];
  totalCents: number;
  totalQuantities: number[];
}

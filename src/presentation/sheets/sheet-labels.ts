import { formatDateOnly } from "@/shared/formatting/date-time";
import type {
  OrderFulfillmentFilter,
  OrderStatus,
} from "@/server/events/inputs/event-query.input";
import type { SheetPeriod } from "@/server/sheets/inputs/order-sheet.input";
import type { SheetSource } from "@/server/sheets/models/order-sheet.model";

export const sheetStatusOptions: { value: OrderStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "paid", label: "Pagos" },
  { value: "pending", label: "Pendentes" },
  { value: "cash", label: "Dinheiro" },
  { value: "pix", label: "Pix" },
];

export const sheetStatusLabel = (status: OrderStatus) =>
  sheetStatusOptions.find((option) => option.value === status)?.label ??
  "Todos";

export function sheetFulfillmentOptions(
  deliveryEnabled: boolean,
): { value: OrderFulfillmentFilter; label: string }[] {
  return [
    { value: "all", label: "Todos" },
    {
      value: "completed",
      label: deliveryEnabled ? "Entregues ou retirados" : "Retirados",
    },
    {
      value: "pending",
      label: deliveryEnabled ? "A entregar ou retirar" : "Não retirados",
    },
  ];
}

export const sheetPeriodOptions: { value: SheetPeriod; label: string }[] = [
  { value: "all", label: "Todo o período" },
  { value: "this_month", label: "Este mês" },
  { value: "last_month", label: "Mês passado" },
  { value: "last_30_days", label: "Últimos 30 dias" },
  { value: "custom", label: "Escolher datas" },
];

export function sheetSourceLabel(source: SheetSource) {
  return source.kind === "product_category"
    ? `Produtos: ${source.name}`
    : `Evento: ${source.name}${source.occursOn ? ` (${formatDateOnly(source.occursOn)})` : ""}`;
}

export const sheetDateLabel = (kind: SheetSource["kind"]) =>
  kind === "product_category" ? "Data de entrega" : "Data do pedido";

export const sheetFulfillmentColumnLabel = (deliveryEnabled: boolean) =>
  deliveryEnabled ? "Entrega / Retirada" : "Retirada";

export const sheetFulfillmentValueLabel = (
  completed: boolean,
  deliveryEnabled: boolean,
) =>
  deliveryEnabled
    ? completed
      ? "Entregue/Retirado"
      : "Pendente"
    : completed
      ? "Retirado"
      : "Não retirado";

export const sheetPaidLabel = (paid: boolean, status: OrderStatus = "all") => {
  if (!paid) return "Pendente";
  if (status === "cash") return "Pago (Dinheiro)";
  if (status === "pix") return "Pago (Pix)";
  return "Pago";
};

import { throwBusinessError } from "@/shared/errors/business-error";
import type { EventWriteOutcome } from "../repositories/event.repository";
import type { EventData } from "../inputs/save-event.input";
import type { OrderData } from "../inputs/save-order.input";
import type { Event } from "./event.model";
import type { EventOrder } from "./event-order.model";
export const eventMissing = () =>
  throwBusinessError({ code: "EVENT_NOT_FOUND", category: "not_found" });
export const eventChanged = () =>
  throwBusinessError({ code: "EVENT_CHANGED", category: "conflict" });
export function checkEventWrite(outcome: EventWriteOutcome) {
  if (outcome === "modality_locked")
    throwBusinessError({ code: "EVENT_MODALITY_LOCKED", category: "conflict" });
  if (outcome === "delivery_locked")
    throwBusinessError({ code: "EVENT_DELIVERY_LOCKED", category: "conflict" });
  if (outcome === "delivery_disabled")
    throwBusinessError({
      code: "EVENT_DELIVERY_DISABLED",
      category: "conflict",
    });
  if (outcome === "has_supplies")
    throwBusinessError({ code: "EVENT_HAS_SUPPLIES", category: "conflict" });
  if (outcome === "has_orders")
    throwBusinessError({ code: "EVENT_HAS_ORDERS", category: "conflict" });
  if (outcome === "stale" || outcome === "catalog_changed") eventChanged();
  if (outcome === "box_unavailable")
    throwBusinessError({ code: "CASH_BOX_UNAVAILABLE", category: "conflict" });
  if (outcome === "limit")
    throwBusinessError({ code: "AMOUNT_LIMIT", category: "validation" });
}
export function eventFields(data: EventData) {
  return {
    kind: data.kind,
    cashBoxId: data.cashBoxId,
    name: data.name,
    description: data.description,
    occursOn: data.occursOn,
    deliveryEnabled: data.deliveryEnabled,
    canteenEnabled: data.canteenEnabled,
    products: data.products.map(({ price, ...p }) => ({
      ...p,
      priceCents: price,
    })),
  };
}
export function orderFields(
  data: OrderData,
  event: Event,
  current?: EventOrder,
) {
  if (event.deliveryEnabled && !data.fulfillmentMode)
    throwBusinessError({
      code: "INVALID_ORDER_INPUT",
      category: "validation",
      issues: { fulfillmentMode: "INVALID_FULFILLMENT_MODE" },
    });
  if (
    !event.deliveryEnabled &&
    (data.fulfillmentMode || data.address || data.contactPhone)
  )
    throwBusinessError({
      code: "EVENT_DELIVERY_DISABLED",
      category: "conflict",
    });
  if (event.kind !== "product_category" && data.pickupOn)
    throwBusinessError({ code: "INVALID_ORDER_INPUT", category: "validation" });
  const items = data.items.map(({ productId, quantity }) => {
    const product =
      current?.items.find((p) => p.id === productId) ??
      event.products.find((p) => p.id === productId);
    if (!product)
      throwBusinessError({
        code: "INVALID_ORDER_PRODUCT",
        category: "conflict",
      });
    return {
      id: product.id,
      name: product.name,
      icon: product.icon,
      priceCents: product.priceCents,
      quantity,
    };
  });
  if (
    data.fulfilled !== false &&
    current?.withdrawals?.some(
      (w) =>
        w.quantity > (items.find((i) => i.id === w.productId)?.quantity ?? 0),
    )
  )
    throwBusinessError({ code: "ORDER_BELOW_WITHDRAWN", category: "conflict" });
  if (
    data.fulfilled !== false &&
    (current?.fulfilled || current?.collected) &&
    current.items.some(
      (item) =>
        item.quantity >
        (items.find((next) => next.id === item.id)?.quantity ?? 0),
    )
  )
    throwBusinessError({ code: "ORDER_BELOW_WITHDRAWN", category: "conflict" });
  const subtotal = items.reduce(
    (sum, item) => sum + BigInt(item.priceCents) * BigInt(item.quantity),
    0n,
  );
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER))
    throwBusinessError({ code: "AMOUNT_LIMIT", category: "validation" });
  const usesWithdrawals = !event.deliveryEnabled && !event.canteenEnabled;
  const withdrawals = !usesWithdrawals
    ? undefined
    : data.fulfilled === true
      ? items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        }))
      : data.fulfilled === false
        ? []
        : current &&
            current.items.every((item) =>
              current.withdrawals?.some(
                (w) => w.productId === item.id && w.quantity === item.quantity,
              ),
            )
          ? items.map((item) => ({
              productId: item.id,
              quantity: item.quantity,
            }))
          : (current?.withdrawals?.filter((w) =>
              items.some((i) => i.id === w.productId),
            ) ?? []);
  return {
    ...(event.canteenEnabled
      ? { collected: data.fulfilled ?? current?.collected ?? false }
      : {}),
    ...(usesWithdrawals
      ? {
          ...(event.kind === "product_category"
            ? { pickupOn: data.pickupOn }
            : {}),
          withdrawals,
        }
      : {}),
    customerName: data.customerName,
    note: data.note,
    fulfillmentMode: data.fulfillmentMode,
    address: data.address,
    contactPhone: data.contactPhone,
    fulfilled: event.deliveryEnabled ? (data.fulfilled ?? false) : false,
    items,
    totalCents: data.total,
    paid: data.paid,
    cashCents: data.cash,
    pixCents: data.pix,
  };
}
export function checkRepeat(
  current: {
    lastOperation: string;
    fingerprint: string;
    updatedBy: number;
  } | null,
  requestId: string,
  fingerprint: string,
  actorId: number,
) {
  if (current?.lastOperation !== requestId) return false;
  if (current.fingerprint !== fingerprint || current.updatedBy !== actorId)
    throwBusinessError({
      code: "EVENT_REQUEST_CONFLICT",
      category: "conflict",
    });
  return true;
}

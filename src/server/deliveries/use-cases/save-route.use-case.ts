import type { Session } from "@/server/auth/models/session.model";
import type { EventRepository } from "@/server/events/repositories/event.repository";
import type { EventOrder } from "@/server/events/models/event-order.model";
import type { StockEntry } from "@/server/products/models/stock-entry.model";
import type { SharedStockRepository } from "@/server/products/repositories/shared-stock.repository";
import { stockContext } from "@/server/products/models/shared-stock.model";
import { checkStockMembers } from "@/server/products/use-cases/shared-stock-access";
import type { StockShortage } from "@/shared/errors/business-failure";
import { throwBusinessError } from "@/shared/errors/business-error";
import type { DeliveryRepository } from "../repositories/delivery.repository";
import { parseInput } from "@/shared/validation/input";
import { validateRoute } from "../inputs/delivery.input";
import {
  deliveryEvent,
  deliveryChanged,
  operationMetadata,
} from "../models/delivery-rules";
export class SaveRouteUseCase {
  constructor(
    private readonly repo: DeliveryRepository,
    private readonly events: EventRepository,
    private readonly shared?: SharedStockRepository,
  ) {}
  async execute(session: Session | null, eventInput: unknown, input: unknown) {
    const event = await deliveryEvent(this.events, session, eventInput, true),
      data = parseInput(validateRoute(input));
    const fingerprint = JSON.stringify({ ...data, actor: session!.user.id });
    const current = await this.repo.route(data.id);
    if (current && current.eventId !== event.id) return deliveryChanged();
    if (
      current?.lastOperation === data.requestId &&
      current.fingerprint === fingerprint
    )
      return current;
    if (
      current?.cancelled ||
      current?.finalizedAt ||
      (current?.version ?? 0) !== data.version
    )
      return deliveryChanged();
    if (data.driverId) {
      const settings = await this.repo.settings(event.id);
      if (!settings?.driverIds.includes(data.driverId))
        return deliveryChanged();
    }
    const selectedOrders: EventOrder[] = [];
    for (const id of data.orderIds) {
      const order = await this.events.findOrder(id);
      if (
        !order ||
        order.eventId !== event.id ||
        order.fulfillmentMode !== "delivery" ||
        (order.fulfilled && !current?.orderIds.includes(id))
      )
        return deliveryChanged();
      selectedOrders.push(order);
    }
    if (current) {
      const orders = await this.repo.orders(event.id, current.id);
      const hasFulfilled = orders.some((o) => o.fulfilled);
      if (
        (hasFulfilled && current.driverId !== data.driverId) ||
        orders.some((o) => o.fulfilled && !data.orderIds.includes(o.id))
      )
        return deliveryChanged();
    }
    const requested = new Map<string, bigint>();
    const productNames = new Map<string, string>();
    for (const order of selectedOrders) {
      if (order.fulfilled) continue;
      for (const item of order.items) {
        requested.set(
          item.id,
          (requested.get(item.id) ?? 0n) + BigInt(item.quantity),
        );
        if (!productNames.has(item.id)) productNames.set(item.id, item.name);
      }
    }
    const shortages: StockShortage[] = [];
    const physicalByProduct = new Map<string, number>();
    if (requested.size > 0) {
      const [balances, otherPending] = await Promise.all([
        this.events.orderStockBalances(event.id),
        this.repo.activeRoutePendingQuantities(event.id, current?.id),
      ]);
      for (const [productId, reqQty] of requested) {
        const physical =
          balances.find((b) => b.productId === productId)?.quantity ?? 0;
        const other =
          otherPending.find((p) => p.productId === productId)?.quantity ?? 0;
        const available = Math.max(0, physical - other);
        if (reqQty > BigInt(available)) {
          if (reqQty > BigInt(Number.MAX_SAFE_INTEGER))
            throwBusinessError({ code: "STOCK_LIMIT", category: "conflict" });
          physicalByProduct.set(productId, physical);
          shortages.push({
            productId,
            productName: productNames.get(productId) ?? "",
            requested: Number(reqQty),
            available,
            missing: Number(reqQty) - available,
          });
        }
      }
    }
    const value = {
      id: data.id,
      eventId: event.id,
      name: data.name,
      driverId: data.driverId,
      orderIds: data.orderIds,
      startedAt: current?.startedAt ?? null,
      cancelled: false,
      ...operationMetadata(session, data.requestId, fingerprint, data.version),
    };
    const additions: (StockEntry & { expectedPhysical: number })[] = [];
    if (shortages.length > 0) {
      if (!data.stockConfirmation) {
        throwBusinessError({
          code: "STOCK_INSUFFICIENT",
          category: "conflict",
          stockShortages: shortages,
        });
      }
      if (
        shortages.length !== data.stockConfirmation.length ||
        new Set(data.stockConfirmation.map((item) => item.productId)).size !==
          data.stockConfirmation.length ||
        shortages.some(
          (item) =>
            !data.stockConfirmation!.some(
              (confirmed) =>
                confirmed.productId === item.productId &&
                confirmed.missing === item.missing &&
                confirmed.available === item.available,
            ),
        )
      )
        throwBusinessError({ code: "STOCK_CHANGED", category: "conflict" });
      const actor = session!.user;
      const members = this.shared
        ? await this.shared.members(
            event.id,
            shortages.map((item) => item.productId),
          )
        : [];
      checkStockMembers(session, members, true);
      const context = members.length ? stockContext(members) : null;
      for (const item of shortages) {
        additions.push({
          stockContext: context,
          id: crypto.randomUUID(),
          eventId: event.id,
          productId: item.productId,
          quantity: item.missing,
          expectedPhysical: physicalByProduct.get(item.productId) ?? 0,
          version: 1,
          deletedAt: null,
          deletedBy: null,
          deletedByName: null,
          createdAt: value.updatedAt,
          updatedAt: value.updatedAt,
          createdBy: actor.id,
          createdByName: actor.name,
          updatedBy: actor.id,
          updatedByName: actor.name,
          lastOperation: data.requestId,
          fingerprint: JSON.stringify({
            operation: "confirmStockAndSaveRoute",
            routeId: data.id,
            requestId: data.requestId,
            productId: item.productId,
            quantity: item.missing,
          }),
        });
      }
    } else if (data.stockConfirmation) {
      throwBusinessError({ code: "STOCK_CHANGED", category: "conflict" });
    }
    const saved = await this.repo.saveRoutes(
      [{ value, expected: data.version }],
      additions,
    );
    if (!saved) {
      const existing = await this.repo.route(data.id);
      if (
        existing?.lastOperation === data.requestId &&
        existing.fingerprint === fingerprint
      )
        return existing;
      return deliveryChanged();
    }
    return value;
  }
}

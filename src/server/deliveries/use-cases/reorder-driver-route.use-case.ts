import type { DeliveryRepository } from "../repositories/delivery.repository";
import type { DeliveryAuthorization } from "../repositories/delivery.repository";
import { parseInput } from "@/shared/validation/input";
import {
  validateDeliveryId,
  validateReorderRoute,
} from "../inputs/delivery.input";
import { deliveryChanged } from "../models/delivery-rules";
export class ReorderDriverRouteUseCase {
  constructor(
    private readonly repo: DeliveryRepository,
    private readonly auth: DeliveryAuthorization,
  ) {}
  async execute(credential: unknown, eventInput: unknown, input: unknown) {
    const eventId = parseInput(validateDeliveryId(eventInput)),
      data = parseInput(validateReorderRoute(input));
    const access = await this.auth.execute(credential, eventId);
    const current = await this.repo.route(data.routeId);
    if (
      !current ||
      current.cancelled ||
      current.finalizedAt ||
      current.eventId !== eventId ||
      current.driverId !== access.driverId
    )
      return deliveryChanged();
    const fingerprint = JSON.stringify({
      operation: "driverReorder",
      eventId,
      ...data,
      actor: access.id,
    });
    if (
      current.lastOperation === data.requestId &&
      current.fingerprint === fingerprint
    )
      return current;
    if (current.version !== data.version) return deliveryChanged();
    if (
      data.orderIds.length !== current.orderIds.length ||
      current.orderIds.some((id) => !data.orderIds.includes(id))
    )
      return deliveryChanged();
    if (data.orderIds.every((id, index) => id === current.orderIds[index]))
      return current;
    const value = {
      ...current,
      orderIds: data.orderIds,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: 0,
      updatedByName: `${access.name} — acesso criado por ${access.createdByName}`,
      lastOperation: data.requestId,
      fingerprint,
    };
    const saved = await this.repo.saveRoutes([
      { value, expected: data.version },
    ]);
    if (!saved) {
      const existing = await this.repo.route(data.routeId);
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

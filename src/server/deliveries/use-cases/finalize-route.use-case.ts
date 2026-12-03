import type { Session } from "@/server/auth/models/session.model";
import type { EventRepository } from "@/server/events/repositories/event.repository";
import type { DeliveryRepository } from "../repositories/delivery.repository";
import { parseInput } from "@/shared/validation/input";
import {
  validateDeliveryId,
  validateRouteChange,
} from "../inputs/delivery.input";
import {
  deliveryEvent,
  deliveryChanged,
  operationMetadata,
} from "../models/delivery-rules";
export class FinalizeRouteUseCase {
  constructor(
    private readonly repo: DeliveryRepository,
    private readonly events: EventRepository,
  ) {}
  async execute(
    session: Session | null,
    eventInput: unknown,
    routeInput: unknown,
    input: unknown,
  ) {
    const event = await deliveryEvent(this.events, session, eventInput, true),
      id = parseInput(validateDeliveryId(routeInput)),
      data = parseInput(validateRouteChange(input));
    const current = await this.repo.route(id),
      fingerprint = JSON.stringify({
        ...data,
        operation: "finalize",
        actor: session!.user.id,
      });
    if (!current || current.eventId !== event.id) return deliveryChanged();
    if (
      current.lastOperation === data.requestId &&
      current.fingerprint === fingerprint
    )
      return current;
    if (current.cancelled || current.version !== data.version)
      return deliveryChanged();
    if (current.finalizedAt) return current;
    const orders = await this.repo.orders(event.id, id);
    if (!orders.length || orders.some((o) => !o.fulfilled))
      return deliveryChanged();
    const meta = operationMetadata(
      session,
      data.requestId,
      fingerprint,
      data.version,
    );
    const value = {
      ...current,
      finalizedAt: meta.updatedAt,
      ...meta,
    };
    if (!(await this.repo.saveRoutes([{ value, expected: data.version }]))) {
      const existing = await this.repo.route(id);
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

import { cashBoxReadScope } from "@/shared/auth/check-cash-box-access";
import type { Session } from "@/server/auth/models/session.model";
import type { MovementRepository } from "../repositories/movement.repository";
import { parseInput } from "@/shared/validation/input";
import { DEFAULT_PAGE_SIZE } from "@/shared/pagination";
import { validateMovementList } from "../inputs/movement.input";
export class ListMovementsUseCase {
  constructor(private readonly movements: MovementRepository) {}
  async execute(session: Session | null, input: unknown) {
    const allowedIds = cashBoxReadScope(session);
    const data = parseInput(validateMovementList(input));
    const result = await this.movements.list(
      data.page,
      DEFAULT_PAGE_SIZE,
      allowedIds,
      { cashBoxId: data.cashBoxId, direction: data.direction },
    );
    return {
      ...result,
      filters: {
        cashBoxId: data.cashBoxId,
        direction: data.direction,
      },
    };
  }
}

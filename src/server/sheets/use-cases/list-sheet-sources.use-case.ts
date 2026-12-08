import type { Session } from "@/server/auth/models/session.model";
import { cashBoxReadScope } from "@/shared/auth/check-cash-box-access";
import type { OrderSheetRepository } from "../repositories/order-sheet.repository";

// Admin sees every source; finance only those of its cash boxes; operator is denied.
export class ListSheetSourcesUseCase {
  constructor(private readonly sheets: OrderSheetRepository) {}
  async execute(session: Session | null) {
    const cashBoxIds = cashBoxReadScope(session);
    return this.sheets.sources(cashBoxIds ? { cashBoxIds } : undefined);
  }
}

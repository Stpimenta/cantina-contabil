import type { AccountLifecycleRepository } from "@/server/auth/repositories/account-lifecycle.repository";
import { checkAdminAccess } from "@/shared/auth/check-cash-box-access";
import type { Session } from "@/server/auth/models/session.model";
import type { LocalAccountRepository } from "../repositories/local-account.repository";
import type { CashBoxRepository } from "@/server/cash-boxes/repositories/cash-box.repository";
import { parseInput } from "@/shared/validation/input";
import { validateAccountList } from "../inputs/manage-account.input";
import { DEFAULT_PAGE_SIZE } from "@/shared/pagination";
export class ListLocalAccountsUseCase {
  constructor(
    private readonly accounts: LocalAccountRepository,
    private readonly boxes: CashBoxRepository,
    private readonly lifecycle: AccountLifecycleRepository,
  ) {}
  async execute(session: Session | null, input: unknown) {
    checkAdminAccess(session);
    const filters = parseInput(validateAccountList(input));
    const [result, boxes, events] = await Promise.all([
      this.accounts.list(filters.query, filters.page, DEFAULT_PAGE_SIZE),
      this.boxes.overview(),
      this.accounts.eventOptions(),
    ]);
    const activeBoxIds = new Set(boxes.map((b) => b.id));
    const activeEventIds = new Set(events.map((e) => e.id));
    return {
      ...result,
      query: filters.query,
      pageSize: DEFAULT_PAGE_SIZE,
      items: await Promise.all(
        result.items.map(async (a) => {
          const invitation = await this.lifecycle.latestInvitation(a.id);
          const cashBoxIds = a.cashBoxIds.filter((id) => activeBoxIds.has(id));
          const eventIds = (a.eventIds ?? []).filter((id) =>
            activeEventIds.has(id),
          );
          return {
            id: a.id,
            name: a.name,
            email: a.email,
            role: a.role,
            state: a.state,
            cashBoxIds,
            cashBoxWriteIds: (a.cashBoxWriteIds ?? []).filter((id) =>
              cashBoxIds.includes(id),
            ),
            eventIds,
            eventWriteIds: (a.eventWriteIds ?? []).filter((id) =>
              eventIds.includes(id),
            ),
            version: a.version,
            invitationExpiresAt: invitation?.expiresAt ?? null,
            invitationState: !invitation
              ? null
              : invitation.cancelledAt
                ? "cancelled"
                : invitation.consumedAt
                  ? "consumed"
                  : invitation.expiresAt <= Math.floor(Date.now() / 1000)
                    ? "expired"
                    : "pending",
          };
        }),
      ),
      events,
      boxes: boxes.map((b) => ({ id: b.id, name: b.name })),
    };
  }
}

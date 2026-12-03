"use server";
import { revalidatePath } from "next/cache";
import { createAuth } from "@/server/auth/composition";
import { createDeliveries } from "../composition";
import { notifyDeliveries } from "../infrastructure/delivery-notifier";
import { executeOperation } from "@/shared/errors/execute-operation";
export async function finalizeRouteAction(
  eventId: string,
  id: string,
  input: unknown,
) {
  return executeOperation(
    {
      operation: "deliveries.finalize",
      message:
        "Não foi possível finalizar a rota. Confira os dados antes de repetir.",
      source: "src/server/deliveries/actions/finalize-route.action.ts",
      route: "/events/[id]/deliveries",
      method: "POST",
    },
    async () => {
      const value = await createDeliveries().finalize.execute(
        await createAuth().getSession.execute(),
        eventId,
        id,
        input,
      );
      revalidatePath(`/events/${eventId}/deliveries`);
      revalidatePath(`/deliveries/${eventId}`);
      await notifyDeliveries(eventId);
      return value;
    },
  );
}

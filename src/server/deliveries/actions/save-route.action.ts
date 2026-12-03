"use server";
import { revalidatePath } from "next/cache";
import { createAuth } from "@/server/auth/composition";
import { createDeliveries } from "../composition";
import { notifyDeliveries } from "../infrastructure/delivery-notifier";
import { executeOperation } from "@/shared/errors/execute-operation";
export async function saveRouteAction(eventId: string, input: unknown) {
  return executeOperation(
    {
      operation: "deliveries.saveRoute",
      message:
        "Não foi possível confirmar a operação. Confira os dados antes de repetir.",
      source: "src/server/deliveries/actions/save-route.action.ts",
      route: "/events/[id]/deliveries",
      method: "POST",
    },
    async () => {
      const value = await createDeliveries().saveRoute.execute(
        await createAuth().getSession.execute(),
        eventId,
        input,
      );
      revalidatePath(`/events/${eventId}`);
      revalidatePath(`/events/${eventId}/deliveries`);
      revalidatePath(`/deliveries/${eventId}`);
      await notifyDeliveries(eventId);
      return value;
    },
  );
}

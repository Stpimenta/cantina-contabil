"use server";
import { revalidatePath } from "next/cache";
import { createDeliveries } from "../composition";
import { deliveryCredential } from "../infrastructure/http-identity";
import { notifyDeliveries } from "../infrastructure/delivery-notifier";
import { executeOperation } from "@/shared/errors/execute-operation";
export async function reorderDriverRouteAction(
  eventId: string,
  input: unknown,
) {
  return executeOperation(
    {
      operation: "deliveries.driverReorder",
      message:
        "Não foi possível salvar a nova ordem. Confira suas entregas antes de repetir.",
      source: "src/server/deliveries/actions/reorder-driver-route.action.ts",
      route: "/deliveries",
      method: "POST",
    },
    async () => {
      const value = await createDeliveries().reorderRoute.execute(
        await deliveryCredential(),
        eventId,
        input,
      );
      revalidatePath(`/deliveries/${eventId}`);
      revalidatePath(`/events/${eventId}/deliveries`);
      await notifyDeliveries(eventId);
      return value;
    },
  );
}

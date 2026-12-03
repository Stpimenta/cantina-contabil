import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
export async function notifyDeliveries(eventId: string) {
  try {
    const worker = (
      getCloudflareContext().env as unknown as {
        WORKER_SELF_REFERENCE?: {
          notifyDeliveries?(eventId: string): Promise<void>;
        };
      }
    ).WORKER_SELF_REFERENCE;
    await worker?.notifyDeliveries?.(eventId);
  } catch {
    // Best-effort realtime notification; D1 remains the source of truth.
  }
}

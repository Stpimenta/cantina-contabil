import type {
  D1Database,
  DurableObjectNamespace,
  Request as WorkerRequest,
  Response as WorkerResponse,
} from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";
import { D1EventRepository } from "@/server/events/infrastructure/d1-event.repository";
import { D1DeliveryRepository } from "./d1-delivery.repository";
import { ResolveDeliveryAccessUseCase } from "../use-cases/resolve-delivery-access.use-case";
import { deliveryEvent } from "../models/delivery-rules";
import { validateDeliveryId } from "../inputs/delivery.input";
import { parseInput } from "@/shared/validation/input";
import { credentialCodec } from "@/server/canteen/infrastructure/credential-codec";
import { GetAccountSessionUseCase } from "@/server/auth/use-cases/get-account-session.use-case";
import { D1LocalAccountRepository } from "@/server/users/infrastructure/d1-local-account.repository";
import { D1AccountSessionRepository } from "@/server/auth/infrastructure/d1-account-session.repository";
import { AccountCredentialCodec } from "@/server/auth/infrastructure/account-credential-codec";
import { SupabaseAuthRepository } from "@/server/auth/infrastructure/supabase-auth.repository";
import { handleFailure } from "@/shared/errors/handle-failure";
import { commandResponse } from "@/server/canteen/infrastructure/http-response";
interface SocketEnvironment {
  DB: D1Database;
  COMMANDS: DurableObjectNamespace;
  SESSION_SECRET: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  APP_ENV?: string;
}
export async function deliveryWorkerSocket(
  request: WorkerRequest,
  env: SocketEnvironment,
  eventIdInput: string,
): Promise<WorkerResponse> {
  const url = new URL(request.url),
    origin = request.headers.get("Origin");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const localForwarded =
    env.APP_ENV !== "production" &&
    forwardedHost !== null &&
    (origin === `http://${forwardedHost}` ||
      origin === `https://${forwardedHost}`);
  if (
    (origin !== url.origin && !localForwarded) ||
    request.headers.get("Upgrade")?.toLowerCase() !== "websocket"
  )
    return new Response(null, { status: 403 }) as unknown as WorkerResponse;
  const cookie = request.headers.get("Cookie") ?? "";
  const read = (name: string) =>
    cookie
      .split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(`${name}=`))
      ?.slice(name.length + 1);
  const production = env.APP_ENV === "production";
  const credential = read(
    production ? "__Host-cantina-delivery-access" : "cantina-delivery-access",
  );
  try {
    const eventId = parseInput(validateDeliveryId(eventIdInput));
    const db = drizzle(env.DB),
      events = new D1EventRepository(db),
      repo = new D1DeliveryRepository(db);
    let actor: unknown;
    if (credential) {
      actor = await new ResolveDeliveryAccessUseCase(
        repo,
        events,
        credentialCodec,
      ).execute(credential, eventId);
    } else {
      const value = read(
        production ? "__Host-cantina-account" : "cantina-account",
      );
      const session = value
        ? await new GetAccountSessionUseCase(
            new SupabaseAuthRepository(
              env.SUPABASE_URL ?? "",
              env.SUPABASE_PUBLISHABLE_KEY ?? "",
            ),
            new D1LocalAccountRepository(db),
            new D1AccountSessionRepository(db),
            new AccountCredentialCodec(env.SESSION_SECRET),
            { read: async () => value },
          ).execute()
        : null;
      await deliveryEvent(events, session, eventId, false);
      actor = {
        kind: "user" as const,
        accountId: session!.accountId,
        accountSessionId: session!.accountSessionId,
        id: session!.user.id,
        name: session!.user.name,
        expiresAt: session!.expiresAt,
      };
    }
    const headers = new Headers({
      Upgrade: "websocket",
      "x-command-event": eventId,
      "x-command-actor": JSON.stringify(actor),
    });
    return env.COMMANDS.get(
      env.COMMANDS.idFromName(`delivery:${eventId}`),
    ).fetch("https://commands.internal/socket", { headers });
  } catch (error) {
    return commandResponse(
      handleFailure(
        "deliveries.socket",
        "Não foi possível abrir a conexão.",
        error,
        { route: "/api/events/[id]/deliveries/socket", method: "GET" },
      ),
    ) as unknown as WorkerResponse;
  }
}

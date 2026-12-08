import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { PageFailure } from "@/components/ui/page-failure";
import { createAuth } from "@/server/auth/composition";
import {
  orderFulfillmentFilterSchema,
  orderStatusSchema,
} from "@/server/events/inputs/event-query.input";
import { createSheets } from "@/server/sheets/composition";
import { sheetPeriodSchema } from "@/server/sheets/inputs/order-sheet.input";
import { SheetsPanel } from "@/presentation/sheets/components/sheets-panel";
import { executeOperation } from "@/shared/errors/execute-operation";

export const metadata = { title: "Planilhas" };

export default async function SheetsPage({
  searchParams,
}: {
  searchParams: Promise<{
    source?: string;
    status?: string;
    fulfillment?: string;
    period?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const session = await createAuth().getSession.execute();
  if (!session) redirect("/login");
  const params = await searchParams;
  const source = typeof params.source === "string" ? params.source.trim() : "";
  const status = orderStatusSchema.parse(params.status);
  const fulfillment = orderFulfillmentFilterSchema.parse(params.fulfillment);
  const period = sheetPeriodSchema.parse(params.period);
  const from = typeof params.from === "string" ? params.from.trim() : "";
  const to = typeof params.to === "string" ? params.to.trim() : "";

  const sheets = createSheets();
  const sourcesResult = await executeOperation(
    {
      operation: "sheets.sources",
      message: "Não foi possível carregar as planilhas. Tente novamente.",
      source: "src/app/(authenticated)/sheets/page.tsx",
      route: "/sheets",
      method: "GET",
      context: { actorId: session.user.id },
    },
    () => sheets.sources.execute(session),
  );

  if (!sourcesResult.ok) {
    return (
      <div className="stack">
        <PageHeader
          hideDescriptionOnMobile
          compactActionsOnMobile
          title="Planilhas"
          icon="sheet"
          description="Confira e baixe planilhas de pedidos por evento ou produto."
        />
        <PageFailure error={sourcesResult.error} />
      </div>
    );
  }

  const sheetResult = source
    ? await executeOperation(
        {
          operation: "sheets.orders.preview",
          message:
            "Não foi possível carregar a prévia da planilha. Tente novamente.",
          source: "src/app/(authenticated)/sheets/page.tsx",
          route: "/sheets",
          method: "GET",
          context: { actorId: session.user.id },
        },
        () =>
          sheets.orders.execute(session, {
            source,
            status,
            fulfillment,
            period,
            from,
            to,
          }),
      )
    : null;

  return (
    <SheetsPanel
      sources={sourcesResult.value}
      initialSource={source}
      initialStatus={status}
      initialFulfillment={fulfillment}
      initialPeriod={period}
      initialFrom={from}
      initialTo={to}
      sheet={sheetResult?.ok ? sheetResult.value : null}
      sheetError={sheetResult && !sheetResult.ok ? sheetResult.error : null}
    />
  );
}

import { createAuth } from "@/server/auth/composition";
import { createSheets } from "@/server/sheets/composition";
import {
  orderSheetFileName,
  orderSheetXlsx,
} from "@/presentation/sheets/order-sheet-xlsx";
import { throwBusinessError } from "@/shared/errors/business-error";
import { executeOperation } from "@/shared/errors/execute-operation";
import { mapHttpError } from "@/shared/errors/http-error-mapper";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await executeOperation(
    {
      operation: "sheets.orders.export",
      message: "Não foi possível exportar a planilha.",
      source: "src/app/(authenticated)/sheets/export/route.ts",
      route: "/sheets/export",
      method: "GET",
    },
    async () => {
      const session = await createAuth().getSession.execute();
      const sheet = await createSheets().orders.execute(session, {
        source: url.searchParams.get("source") ?? "",
        status: url.searchParams.get("status") ?? undefined,
        fulfillment: url.searchParams.get("fulfillment") ?? undefined,
        period: url.searchParams.get("period") ?? undefined,
        from: url.searchParams.get("from") ?? "",
        to: url.searchParams.get("to") ?? "",
      });
      if (!sheet)
        throwBusinessError({
          code: "INVALID_SHEET_INPUT",
          category: "validation",
        });
      return {
        body: await orderSheetXlsx(sheet),
        fileName: orderSheetFileName(sheet),
      };
    },
  );
  if (!result.ok) {
    const { status, body } = mapHttpError(result.error);
    return Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  return new Response(result.value.body, {
    headers: {
      "Content-Type": XLSX_MIME,
      "Content-Disposition": `attachment; filename="${result.value.fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

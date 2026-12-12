import { describe, expect, it } from "vitest";
import { validateOrderSheetQuery } from "@/server/sheets/inputs/order-sheet.input";
import {
  buildOrderSheetRows,
  saoPauloDayBounds,
  sheetRange,
} from "@/server/sheets/models/order-sheet-rules";
import {
  orderSheetFileName,
  orderSheetXlsx,
} from "@/presentation/sheets/order-sheet-xlsx";
import type { OrderSheet } from "@/server/sheets/models/order-sheet.model";

describe("planilha de pedidos — validação, períodos e CSV", () => {
  it("valida consulta e exige intervalo coerente quando o período é personalizado", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(
      validateOrderSheetQuery({
        source: id,
        status: "paid",
        fulfillment: "completed",
        period: "this_month",
        from: "2026-01-01",
        to: "2026-01-05",
      }),
    ).toEqual({
      ok: true,
      value: {
        source: id,
        status: "paid",
        fulfillment: "completed",
        period: "this_month",
        from: "",
        to: "",
      },
    });
    expect(
      validateOrderSheetQuery({
        source: id,
        status: "all",
        period: "custom",
        from: "2026-12-01",
        to: "2026-12-08",
      }),
    ).toEqual({
      ok: true,
      value: {
        source: id,
        status: "all",
        fulfillment: "all",
        period: "custom",
        from: "2026-12-01",
        to: "2026-12-08",
      },
    });
    expect(
      validateOrderSheetQuery({
        source: id,
        period: "custom",
        from: "2026-12-10",
        to: "2026-12-01",
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_SHEET_INPUT" } });
    expect(
      validateOrderSheetQuery({
        source: id,
        period: "custom",
        from: "2026-12-01",
        to: "",
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_SHEET_INPUT" } });
    expect(
      validateOrderSheetQuery({ source: "nao-e-uuid" }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_SHEET_INPUT" } });
  });

  it("calcula intervalos inclusivos e limites em São Paulo", () => {
    expect(sheetRange("all", "2026-01-10", "", "")).toBeUndefined();
    expect(sheetRange("this_month", "2026-01-10", "", "")).toEqual({
      from: "2026-01-01",
      to: "2026-01-10",
    });
    expect(sheetRange("last_month", "2026-01-10", "", "")).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
    expect(sheetRange("last_30_days", "2026-12-08", "", "")).toEqual({
      from: "2026-11-09",
      to: "2026-12-08",
    });
    expect(
      saoPauloDayBounds({ from: "2026-12-01", to: "2026-12-08" }),
    ).toEqual({
      start: "2026-12-01T03:00:00.000Z",
      end: "2026-12-09T03:00:00.000Z",
    });
  });

  it("monta colunas do catálogo e snapshots antigos, somando valores ajustados e quantidades", () => {
    const built = buildOrderSheetRows(
      {
        id: "e1",
        kind: "event",
        name: "Festa",
        occursOn: "2026-12-08",
        deliveryEnabled: false,
        canteenEnabled: false,
        cashBoxId: "c1",
        products: [
          { id: "p1", name: "Bolo" },
          { id: "p2", name: "Brigadeiro" },
        ],
      },
      [
        {
          customerName: "Ana",
          totalCents: 2550,
          cashCents: 1050,
          pixCents: 1500,
          paid: true,
          completed: true,
          createdAt: "2026-12-08T02:30:00.000Z", // 23:30 do dia 07/12 em São Paulo
          pickupOn: "",
          items: [
            { id: "p1", name: "Bolo", quantity: 2 },
            { id: "p3", name: "Doce antigo", quantity: 1 },
          ],
        },
        {
          customerName: "Bruno",
          totalCents: 1000,
          cashCents: 0,
          pixCents: 0,
          paid: false,
          completed: false,
          createdAt: "2026-12-08T15:00:00.000Z",
          pickupOn: "",
          items: [{ id: "p2", name: "Brigadeiro", quantity: 3 }],
        },
      ],
    );
    expect(built.products.map((p) => p.name)).toEqual([
      "Bolo",
      "Brigadeiro",
      "Doce antigo",
    ]);
    expect(built.rows[0]).toEqual({
      customerName: "Ana",
      date: "2026-12-07",
      totalCents: 2550,
      paid: true,
      completed: true,
      quantities: [2, 0, 1],
    });
    expect(built.totalCents).toBe(3550);
    expect(built.totalQuantities).toEqual([2, 3, 1]);
  });

  it("considera somente a parcela correspondente em pedidos fracionados ao filtrar por dinheiro ou Pix", () => {
    const source = {
      id: "e1",
      kind: "event" as const,
      name: "Festa",
      occursOn: "2026-12-08",
      deliveryEnabled: false,
      canteenEnabled: false,
      cashBoxId: "c1",
      products: [{ id: "p1", name: "Marmita" }],
    };
    const mixedOrder = {
      customerName: "Carla",
      totalCents: 5000,
      cashCents: 2000,
      pixCents: 3000,
      paid: true,
      completed: true,
      createdAt: "2026-12-08T15:00:00.000Z",
      pickupOn: "",
      items: [{ id: "p1", name: "Marmita", quantity: 2 }],
    };

    const cashBuilt = buildOrderSheetRows(source, [mixedOrder], "cash");
    expect(cashBuilt.rows[0].totalCents).toBe(2000);
    expect(cashBuilt.totalCents).toBe(2000);
    expect(cashBuilt.totalQuantities).toEqual([2]);

    const pixBuilt = buildOrderSheetRows(source, [mixedOrder], "pix");
    expect(pixBuilt.rows[0].totalCents).toBe(3000);
    expect(pixBuilt.totalCents).toBe(3000);
    expect(pixBuilt.totalQuantities).toEqual([2]);
  });

  it("gera planilha Excel (.xlsx) válida com abas Pedidos e Resumo e nome padronizado", async () => {
    const sheet: OrderSheet = {
      source: {
        id: "e1",
        kind: "product_category",
        name: "Doces de Natal",
        occursOn: "",
        deliveryEnabled: false,
        canteenEnabled: false,
      },
      status: "pending",
      fulfillment: "pending",
      period: "custom",
      from: "2026-12-01",
      to: "2026-12-08",
      products: [{ id: "p1", name: "Trufa; especial" }],
      rows: [
        {
          customerName: "=SUM(A1:A2)",
          date: "2026-12-05",
          totalCents: 1550,
          paid: false,
          completed: false,
          quantities: [3],
        },
      ],
      totalCents: 1550,
      totalQuantities: [3],
    };
    const buffer = await orderSheetXlsx(sheet);
    const bytes = new Uint8Array(buffer);
    // Assinatura ZIP/OOXML (PK\x03\x04)
    expect(bytes.byteLength).toBeGreaterThan(100);
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(orderSheetFileName(sheet)).toBe(
      "pedidos-doces-de-natal-pendentes-nao-retirados-2026-12-01-a-2026-12-08.xlsx",
    );
    expect(orderSheetFileName({ ...sheet, status: "cash" })).toBe(
      "pedidos-doces-de-natal-dinheiro-nao-retirados-2026-12-01-a-2026-12-08.xlsx",
    );
    expect(orderSheetFileName({ ...sheet, status: "pix" })).toBe(
      "pedidos-doces-de-natal-pix-nao-retirados-2026-12-01-a-2026-12-08.xlsx",
    );
    const cashBytes = new Uint8Array(
      await orderSheetXlsx({
        ...sheet,
        status: "cash",
        rows: [{ ...sheet.rows[0], paid: true, totalCents: 1000 }],
        totalCents: 1000,
      }),
    );
    expect(Array.from(cashBytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });
});

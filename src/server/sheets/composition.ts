import "server-only";
import { createDatabase } from "@/shared/infrastructure/database";
import { D1OrderSheetRepository } from "./infrastructure/d1-order-sheet.repository";
import { GetOrderSheetUseCase } from "./use-cases/get-order-sheet.use-case";
import { ListSheetSourcesUseCase } from "./use-cases/list-sheet-sources.use-case";

export function createSheets() {
  const repo = new D1OrderSheetRepository(createDatabase());
  return {
    sources: new ListSheetSourcesUseCase(repo),
    orders: new GetOrderSheetUseCase(repo),
  };
}

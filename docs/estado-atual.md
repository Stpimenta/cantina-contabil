# Estado atual — 08/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `feat/sheets-area`, criada a partir de `origin/main` (`db28908`, versão `0.6.38`). Versão `0.6.39` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Nova área **Planilhas** (`/sheets`) exclusiva para **admin** e **financeiro** (no escopo de seus caixas; operador recusado no menu e no servidor):
  - [estrutura-e-camadas.md](arquitetura/estrutura-e-camadas.md): exceção aprovada para Route Handlers GET de download (comprovantes de pedidos e exportação de planilhas).
  - [planilhas.md](funcionalidades/planilhas.md) e [README.md](README.md): documentação da área registrada no mapa.
  - `src/server/sheets/`: validação (`order-sheet.input.ts`), regras de período/colunas (`order-sheet-rules.ts`), repositório Drizzle/D1 (`d1-order-sheet.repository.ts`), use cases (`ListSheetSourcesUseCase`, `GetOrderSheetUseCase`) e `composition.ts`.
  - `src/presentation/sheets/` e `src/app/(authenticated)/sheets/`: prévia em tabela responsiva (coluna `Nome` fixa, ordenação por coluna e clique no pedido levando para Produtos/Eventos), barra retrátil de filtros (origem, pagamento, retirada/entrega, período com datas livres e limpar filtros) e download Excel `.xlsx` em `/sheets/export` usando `write-excel-file/universal-single-thread` (abas `Pedidos` e `Resumo`).
  - [navigation.tsx](../src/components/layout/navigation.tsx), [icon.tsx](../src/components/ui/icon.tsx), [route-loading.tsx](../src/components/layout/route-loading.tsx), [section-illustration.tsx](../src/components/ui/section-illustration.tsx) e [planilhas.svg](../public/illustrations/empty-states/planilhas.svg): item **Planilhas** no menu (oculto para operadores), ícones `sheet`/`download`, ilustração própria e skeleton da rota.
  - [order-sheet.test.ts](../tests/unit/order-sheet.test.ts) e [sheets.test.ts](../tests/integration/sheets.test.ts): testes unitários e de integração em Miniflare descartável.
- Pendência anterior a decidir: branch local `feat/antigravity-docs-and-release-skill` (`38edfa6`, 29/11/2026) tem um commit fora da `main` e está 18 commits atrás.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova (última na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (08/12/2026):** `validatePackageVersion` (`0.6.38 -> 0.6.39`), `npm run typecheck`, `npm test` (40 arquivos / 461 testes aprovados na rodada completa; teste corrigido de `sheets.test.ts` + `order-sheet.test.ts` aprovados em seguida: 2 arquivos / 7 testes em Miniflare descartável). `npm run deploy -- --build-only` pendente (validado no CI do PR).
- **Produção:** última versão na `main`: `0.6.38` (`db28908`). Branch `feat/sheets-area` (`0.6.39`) preparada localmente aguardando commit, push, abertura e merge de PR.

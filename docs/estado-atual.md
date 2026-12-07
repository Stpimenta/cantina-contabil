# Estado atual — 07/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `fix/restore-error-contracts`, criada a partir de `origin/main` (`ad5b5ba`, onde o PR #35 foi mesclado com `0.6.33` sem deploy publicado). Versão `0.6.34` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Correção do padrão de rastreio e contratos de erro na infraestrutura (sem nova migração SQL):
  - Remoção da conversão genérica de `INVALID_STOCK_INPUT` em `STOCK_CHANGED` / `BusinessError` em [d1-event.repository.ts](../src/server/events/infrastructure/d1-event.repository.ts) (`catalogBatch`), [d1-shared-stock.repository.ts](../src/server/products/infrastructure/d1-shared-stock.repository.ts), [d1-delivery.repository.ts](../src/server/deliveries/infrastructure/d1-delivery.repository.ts) e [d1-product-stock.repository.ts](../src/server/products/infrastructure/d1-product-stock.repository.ts), preservando os aborts atômicos de concorrência em `createOrder`/`updateOrder` e `ACCOUNT_SCOPE_INVALID` em [d1-local-account.repository.ts](../src/server/users/infrastructure/d1-local-account.repository.ts).
  - Proteção da leitura de idempotência (`findOrder`) em [d1-event.repository.ts](../src/server/events/infrastructure/d1-event.repository.ts) para não mascarar a causa original do `batch`.
  - Registro técnico via `logFailure` no catch *best-effort* de [delivery-notifier.ts](../src/server/deliveries/infrastructure/delivery-notifier.ts).
- Documentação operacional ([git-e-publicacao.md](operacao/git-e-publicacao.md)): reforçada a obrigatoriedade de executar `npm run typecheck` e `npm test` antes de liberar comandos de push/PR quando solicitado o fluxo de entrega para publicação.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova nesta branch (última aplicada na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (07/12/2026):** `validatePackageVersion` (`0.6.33 -> 0.6.34`), `npm run typecheck` e `npm test` (39 arquivos, 454 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (será validado no CI do PR).
- **Produção:** última versão ativa confirmada `v0.6.32` (`bf348c0`); o merge do PR #35 (`ad5b5ba`, `0.6.33`) falhou no CI antes do deploy. A branch `fix/restore-error-contracts` (`0.6.34`) aguarda push, abertura e merge de novo PR.

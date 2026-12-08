# Estado atual — 07/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `fix/filter-deleted-account-scopes`, criada a partir de `origin/main` (`3ac0bfa`, tag `v0.6.35`). Versão `0.6.36` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Correção do filtro de permissões órfãs/excluídas na edição de acesso (sem nova migração SQL):
  - [list-local-accounts.use-case.ts](../src/server/users/use-cases/list-local-accounts.use-case.ts): filtra `cashBoxIds`, `cashBoxWriteIds`, `eventIds` e `eventWriteIds` retornados na listagem para manter apenas IDs de caixas e eventos ativos (`deleted_at IS NULL`).
  - [user-list.tsx](../src/presentation/users/components/user-list.tsx): ao abrir o modal de edição de acesso (`open`), filtra os IDs de permissão pelas opções ativas carregadas, evitando o envio de IDs excluídos ocultos que disparavam `ACCOUNT_SCOPE_INVALID`.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova nesta branch (última aplicada na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (07/12/2026):** `validatePackageVersion` (`0.6.35 -> 0.6.36`), `npm run typecheck` e `npm test` (39 arquivos, 454 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (será validado no CI do PR).
- **Produção:** última versão publicada na `main`: `v0.6.35` (`3ac0bfa`). Branch `fix/filter-deleted-account-scopes` (`0.6.36`) preparada localmente aguardando push, abertura e merge de PR.

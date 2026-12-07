# Estado atual — 07/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `fix/centralize-error-visibility`, criada a partir de `origin/main` (`5157be2`, tag `v0.6.34`). Versão `0.6.35` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Padronização e visibilidade centralizada de erros em todo o aplicativo (sem nova migração SQL):
  - [handle-failure.ts](../src/shared/errors/handle-failure.ts) e [logger.ts](../src/shared/logging/logger.ts): todo erro não-validação (`BusinessError` com categoria diferente de `validation`, além de `InfrastructureError` e erros inesperados) agora gera `reference` e é registrado via `logFailure` com código técnico, categoria, origem, rota, referência e stack trace; apenas `category: "validation"` permanece sem log interno.
  - [d1-local-account.repository.ts](../src/server/users/infrastructure/d1-local-account.repository.ts): `manage()` passa a registrar `ACCOUNT_SCOPE_INVALID` via `logFailure` (`users.manage.scope-invalid`) antes de retornar `false`, mantendo o contrato de domínio e expondo o motivo real nos logs.
  - [validacao-e-erros.md](arquitetura/validacao-e-erros.md): contrato atualizado para refletir a política centralizada de logs e referências.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova nesta branch (última aplicada na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (07/12/2026):** `validatePackageVersion` (`0.6.34 -> 0.6.35`), `npm run typecheck` e `npm test` (39 arquivos, 454 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (será validado no CI do PR).
- **Produção:** última versão publicada na `main`: `v0.6.34` (`5157be2`). Branch `fix/centralize-error-visibility` (`0.6.35`) preparada localmente aguardando push, abertura e merge de PR.

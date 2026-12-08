# Estado atual — 07/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `fix/ios-menu-blur-dismiss`, criada a partir de `origin/main` (`f1e9ce5`, versão `0.6.36`). Versão `0.6.37` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Correção do fechamento prematuro por `onBlur` no iPhone/Safari iOS (sem nova migração SQL):
  - [record-actions-menu.tsx](../src/components/ui/record-actions-menu.tsx) e [select-field.tsx](../src/components/ui/select-field.tsx): só fecham no `onBlur` quando `event.relatedTarget` existir e estiver fora do componente (`event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)`), evitando que o menu/seletor feche antes do `click` quando `relatedTarget` é `null` no toque em iOS.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova nesta branch (última aplicada na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (07/12/2026):** `validatePackageVersion` (`0.6.36 -> 0.6.37`), `npm run typecheck` e `npm test` (39 arquivos, 454 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (será validado no CI do PR).
- **Produção:** última versão na `main`: `0.6.36` (`f1e9ce5`). Branch `fix/ios-menu-blur-dismiss` (`0.6.37`) preparada localmente aguardando push, abertura e merge de PR.

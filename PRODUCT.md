# PRODUCT.md — Painel MHO

## O que é
Painel estático de consulta e otimização para **Monster Hunter Outlanders** (16 caçadores + Yumia/Vitrana da Temporada 1), publicado como um único arquivo `index.html` autocontido com assets locais em `./assets/`.

## Para quem é
Jogadores de MHO que querem responder rápido, no desktop ou celular:
1. **Quem está mais forte agora?** (`Caçadores`)
2. **Qual é a melhor build e o que trocar?** (`Build` + Solver)
3. **Quais builds publicadas (Painel, Game8, GameWith, MHOBuilds) valem testar?** (`Presets`)
4. **Quem levar no esquadrão?** (`Time`)
5. **O que mudou e vence na Temporada 1?** (`Temporada`)

## Modo de uso (Impeccable)
**Operate** — ferramenta de consulta e decisão rápida.
Escaneabilidade, clareza da próxima ação, consistência entre abas e conforto no celular vencem qualquer adorno decorativo.

## Restrições inegociáveis
- `index.html` continua **100% autocontido** (sem servidor, banco de dados ou bundler obrigatório).
- Nenhum número do motor `mho-core` pode ser alterado por ajustes de UI.
- Todas as verificações devem permanecer verdes:
  - `bun scripts/painel-check.ts` (7/7 checks)
  - `node --test scripts/*.test.mjs` (6/6 testes)
- Hooks de integração obrigatórios: `#season-head`, `#back-to-top`, `#btn-team-to-build`, `#prc-smart-hunter`, `.sv-smart-tip`, `.upg-lock-btn`.
- Termos visíveis usam **Parceiro** (nunca `Amigo`), mantendo chaves de dados e termos internos de busca intactos.

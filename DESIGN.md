# DESIGN.md — Painel MHO

## Direção visual
**Caderno de Guilda (pergaminho + madeira/bronze escuro + acento dourado).**
A interface combina superfícies claras de leitura (`--surface-card`, pergaminho) sobre um fundo escuro quente (`--surround`), com **dourado** reservado exclusivamente à ação/estado ativo e **verde sálvia** para ações secundárias.

## Disciplina de layout (anti-clutter)
- **Uma superfície por contexto:** nunca aninhar `.panel` com borda e sombra dentro de outro `.panel`. Use espaço em branco e divisórias `1px solid` sutis.
- **Barras abertas:** controles globais de aba (`#season-head`, `#team-head`, `#s1-banner`) ficam diretamente sobre o fundo escuro, sem caixa creme pesada em cima de caixa.
- **Progressive disclosure:** o primeiro olhar em cada aba mostra apenas o essencial (título + resumo de 1 linha + ação principal). Listas técnicas, fontes, metodologias e detalhes longos ficam em `<details>`.
- **Zero badges decorativos:** metadados estáticos usam texto simples separado por `·` (ex.: `Yumia · GameWith · Temporada 1`). Pílulas/badges ficam restritos a alertas semânticos reais (`Sem dano publicado`, `Visagem expirada`).
- **Um botão primário por seção:** `.btn-primary` apenas na ação principal da área. Demais ações usam `.btn-soft`, `.cross-link-btn` ou controles segmentados (`.seg`).

## Tipografia
- **Display/marca:** `Cinzel` apenas em títulos principais de seção/marca.
- **Corpo e controles:** `Barlow` (com `font-variant-numeric: tabular-nums` em danos, afinidades e contadores).
- **Escala de corpo em 3 degraus:**
  - `--fs-sm`: `0.8125rem` (`13px`) — labels, notas secundárias, rodapés.
  - `--fs-body`: `0.9375rem` (`15px`) — parágrafos, listas, inputs, botões.
  - `--fs-heading`: `1.125rem` (`18px`) — subtítulos e cabeçalhos de card.
- **Sentence case** em labels, botões e cabeçalhos de UI (evitar `ALL CAPS` em micro-labels).

## Contraste e acessibilidade
- Texto sobre pergaminho: `--text-primary` / `--text-secondary` (WCAG AA).
- Texto sobre fundo escuro: `--surround-ink` (`#f7eed6` / `#efe5cf`) e link `--gold-1` (`#f3d27a`).
- Botões `?` (`.help-btn`): círculos perfeitos `22×22px` com área de toque ampliada via `::after`.
- Foco visível (`:focus-visible` com outline dourado `2px`) em todos os controles interativos.
- Respeito integral a `@media (prefers-reduced-motion: reduce)`.

## Movimento
- Transições curtas (`140ms–220ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) com propriedades explícitas (**nunca** `transition: all`).
- Sem blur em reveals de scroll; conteúdo sempre nítido e legível durante a rolagem.

## Fluxo interligado entre abas
- A aba ativa persiste no `#hash` da URL (`#cacadores`, `#build`, `#presets`, `#time`, `#season`).
- **Build ↔ Time:** abrir `Time` sem principal carrega o caçador da `Build`; `Ver Build de <Caçador> →` volta direto.
- **Presets:** atalho contextual `Filtrar presets de <Caçador> →`.
- **Solver:** `.sv-smart-tip` em 1 linha sugere correção de desperdício ou atalho para montar time.
- **Busca global (`/`):** expande sinônimos EN e abreviações (`fire`, `ice`, `water`, `thunder`, `dragon`, `bow`, `ls`, `gs`, `db`, `hbg`, `cb`).

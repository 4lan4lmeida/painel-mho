/**
 * Browser entry point for the MHO B&B solver (v5.84).
 *
 * Same core as `src/solver/index.ts` minus the Node-only facade
 * (`MhoSolverEngine.fromRawExportFile` / `fromNormalizedDir` use `node:fs`).
 * The panel worker loads the domain bundle (domain.json, model-config.json,
 * i18n-catalog.json) with `fetch` and passes the parsed objects in.
 */
export { MhoTranslator } from './i18n/translator.js';
export { normalizeExport } from './pipeline/normalize.js';
export { compileSolverIR } from './pipeline/compile-ir.js';
export { solveBranchAndBound, solveBruteForce, BbAbortError, } from './solver/branch-and-bound.js';
export { buildCanonicalPool, computeEhp, evaluateComfortCriterion } from './game/rules.js';
//# sourceMappingURL=browser.js.map
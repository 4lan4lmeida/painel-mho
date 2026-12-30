#!/usr/bin/env bun
/**
 * scripts/painel-check.ts
 * Verificador tipado em TypeScript para o Painel MHO (zero dependências externas).
 * Execução:
 *   bun scripts/painel-check.ts
 *   node --experimental-strip-types scripts/painel-check.ts
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { roundAffinity1 } from "./mho-ui-utils.mjs";

interface BestEntry {
  d: number;
  a: number;
  doc: number;
  p: string[];
}

interface SeedEntry {
  id: string;
  hunterId: string;
  mode: "geral" | "radiant";
  pieces: string[];
  note?: string;
}

interface HunterRef {
  id: string;
  name: string;
}

interface PieceRef {
  name: string;
}

interface DamageResult {
  dmg: number;
  aff: number;
}

interface MhoCoreSandbox {
  HUNTERS: HunterRef[];
  PIECES: PieceRef[];
  PIECE_BY_NAME: Record<string, PieceRef>;
  BEST: Record<string, BestEntry>;
  hunterById(id: string): HunterRef | undefined;
  svDamageOfPieces(h: HunterRef, mode: string, pieces: PieceRef[], opts?: Record<string, unknown>): DamageResult;
  [key: string]: unknown;
}

interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

const ROOT = path.resolve(import.meta.dirname, "..");
const HTML_PATH = path.join(ROOT, "index.html");
const html = fs.readFileSync(HTML_PATH, "utf8");
const results: CheckResult[] = [];

function check(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
}

// 1. Sintaxe de todos os blocos <script> inline
const scriptMatches = [...html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi)];
const syntaxErrors: string[] = [];
scriptMatches.forEach((m, idx) => {
  const code = m[1].trim();
  if (!code) return;
  try {
    new Function(code);
  } catch (err) {
    syntaxErrors.push(`script#${idx}: ${(err as Error).message}`);
  }
});
check(
  "Sintaxe JS de todos os <script> inline",
  syntaxErrors.length === 0,
  syntaxErrors.length === 0 ? `${scriptMatches.length} blocos OK` : syntaxErrors.join(" | ")
);

// 2. Sincronia de versão (<title>, version, logicVersion)
const titleVer = (html.match(/<title>[^<]*(v\d+\.\d+)[^<]*<\/title>/) || [])[1] ?? "";
const coreVer = (html.match(/version:\s*"(v\d+\.\d+)"/) || [])[1] ?? "";
const logicVer = (html.match(/logicVersion:\s*"[^"]*\((v\d+\.\d+)\)"/) || [])[1] ?? "";
const verOk = Boolean(titleVer && titleVer === coreVer && titleVer === logicVer);
check(
  "Versão sincronizada (title / version / logicVersion)",
  verOk,
  `title=${titleVer}, version=${coreVer}, logicVersion=${logicVer}`
);

// 3. Assets referenciados existem no disco
const assetRefs = [...new Set([...html.matchAll(/assets\/[a-zA-Z0-9._\-\/]+/g)].map((m) => m[0]))];
const missingAssets = assetRefs.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
check(
  "Assets locais referenciados existem",
  missingAssets.length === 0,
  missingAssets.length === 0 ? `${assetRefs.length} assets OK` : `ausentes: ${missingAssets.join(", ")}`
);

// 4. IDs HTML duplicados no body (antes do mho-core)
const bodyStart = html.indexOf("<body");
const coreStart = html.indexOf('<script id="mho-core">');
const bodyHtml = bodyStart >= 0 && coreStart > bodyStart ? html.slice(bodyStart, coreStart) : "";
const idCounts = new Map<string, number>();
for (const m of bodyHtml.matchAll(/\bid="([^"]+)"/g)) {
  idCounts.set(m[1], (idCounts.get(m[1]) ?? 0) + 1);
}
const dupIds = [...idCounts.entries()].filter(([, c]) => c > 1).map(([id, c]) => `${id}(×${c})`);
check(
  "Sem IDs HTML duplicados",
  dupIds.length === 0,
  dupIds.length === 0 ? `${idCounts.size} IDs únicos` : dupIds.join(", ")
);

// 5. Hooks de integração e UI (v5.86–v5.90)
const requiredHooks = [
  'id="season-head"',
  'id="back-to-top"',
  'id="btn-team-to-build"',
  'id="prc-smart-hunter"',
  "sv-smart-tip",
  "upg-lock-btn"
];
const missingHooks = requiredHooks.filter((h) => !html.includes(h));
check(
  "Hooks de UI/interligação presentes",
  missingHooks.length === 0,
  missingHooks.length === 0 ? `${requiredHooks.length}/${requiredHooks.length} hooks OK` : `ausentes: ${missingHooks.join(", ")}`
);

// 6. Carrega mho-core e valida 32 BEST + notas de SEEDS
const coreMatch = html.match(/<script id="mho-core">([\s\S]*?)<\/script>/);
if (!coreMatch) {
  check("Motor mho-core encontrado", false, "tag <script id=\"mho-core\"> ausente");
} else {
  const sandbox: Record<string, unknown> = {
    console, Math, Date, Object, Array, String, Number, Boolean, JSON, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    location: { search: "", hash: "" },
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}) },
    navigator: { userAgent: "" },
    setTimeout: () => 0,
    clearTimeout: () => {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(coreMatch[1], sandbox);
  const core = sandbox as unknown as MhoCoreSandbox;

  const bestFails: string[] = [];
  let bestCount = 0;
  for (const mode of ["geral", "radiant"] as const) {
    for (const h of core.HUNTERS) {
      const e = core.BEST[`${h.id}|${mode}`];
      if (!e) continue;
      bestCount++;
      const pieces = e.p.map((n) => core.PIECES.find((p) => p.name === n)).filter((p): p is PieceRef => Boolean(p));
      if (pieces.length !== 5) {
        bestFails.push(`${h.id}|${mode}: ${pieces.length}/5 peças`);
        continue;
      }
      const det = core.svDamageOfPieces(h, mode, pieces);
      if (Math.round(det.dmg) !== e.d) bestFails.push(`${h.id}|${mode}: dmg ${Math.round(det.dmg)} ≠ ${e.d}`);
      if (roundAffinity1(det.aff) !== e.a) bestFails.push(`${h.id}|${mode}: aff ${roundAffinity1(det.aff)} ≠ ${e.a}`);
    }
  }
  check(
    "Recálculo BEST (dano + afinidade 1 casa)",
    bestFails.length === 0,
    bestFails.length === 0 ? `${bestCount}/${bestCount} exatos` : bestFails.slice(0, 6).join(" · ")
  );

  const seedMatch = html.match(/var SEEDS = (\[[\s\S]*?\n  \]);/);
  if (!seedMatch) {
    check("Presets SEEDS encontrados", false, "array var SEEDS ausente");
  } else {
    const seeds = vm.runInContext(seedMatch[1], sandbox) as SeedEntry[];
    const seedFails: string[] = [];
    for (const seed of seeds) {
      const h = core.hunterById(seed.hunterId);
      const pieces = seed.pieces.map((n) => core.PIECE_BY_NAME[n]).filter(Boolean);
      if (!h || pieces.length !== 5) {
        seedFails.push(`${seed.id}: peças inválidas`);
        continue;
      }
      const calc = Math.round(core.svDamageOfPieces(h, seed.mode, pieces, {}).dmg);
      const bestE = core.BEST[`${seed.hunterId}|${seed.mode}`];
      const dm = /Dano ([\d.]+)/.exec(seed.note ?? "");
      const stored = dm ? parseInt(dm[1].replace(/\./g, ""), 10) : null;
      if (stored !== calc) seedFails.push(`${seed.id}: dmg ${stored} ≠ ${calc}`);
      const om = /vs ótima(?: Radiante do painel| do painel no Geral)? \(([\d.]+)\)/.exec(seed.note ?? "");
      if (om && bestE && parseInt(om[1].replace(/\./g, ""), 10) !== bestE.d) {
        seedFails.push(`${seed.id}: ótima ${om[1]} ≠ ${bestE.d}`);
      }
    }
    check(
      "Notas dos presets SEEDS = motor atual",
      seedFails.length === 0,
      seedFails.length === 0 ? `${seeds.length}/${seeds.length} sincronizados` : seedFails.slice(0, 6).join(" · ")
    );
  }
}

let failed = 0;
for (const r of results) {
  const icon = r.ok ? "✓" : "✗";
  console.log(`${icon} ${r.name} — ${r.detail}`);
  if (!r.ok) failed++;
}
console.log(`\nResumo: ${results.length - failed}/${results.length} checks passaram.`);
if (failed > 0) process.exit(1);

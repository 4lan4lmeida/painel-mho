import { computeOptimisticUpperBound, evaluateBestLoadout } from '../game/evaluator.js';
import { setBonusLevelsFromCounts } from '../game/hunter-kits.js';
import { evaluateComfortCriterion } from '../game/rules.js';
export class BbAbortError extends Error {
    constructor() {
        super('B&B search aborted');
        this.name = 'BbAbortError';
    }
}
function isBetterSolution(cand, best) {
    if (!best)
        return true;
    if (cand.eval.damage !== best.eval.damage)
        return cand.eval.damage > best.eval.damage;
    // Panel `svBuildTieKey`: penalty first (banned skills + Fã de Marmita when bento=0).
    if (cand.penalty !== best.penalty)
        return cand.penalty < best.penalty;
    if (cand.documentedCount !== best.documentedCount)
        return cand.documentedCount > best.documentedCount;
    if (cand.eval.defTotal !== best.eval.defTotal)
        return cand.eval.defTotal > best.eval.defTotal;
    if (cand.unmodeledSum !== best.unmodeledSum)
        return cand.unmodeledSum > best.unmodeledSum;
    return cand.pieceIdsKey < best.pieceIdsKey;
}
function buildSkillCacheKey(levels, maxLevels, defTotal, preserveDefense) {
    const K = levels.length;
    let key = preserveDefense ? `${defTotal}|` : '';
    for (let k = 0; k < K; k++) {
        const v = levels[k];
        const cap = maxLevels[k];
        key += (v > cap ? cap : v).toString(36) + ',';
    }
    return key;
}
/**
 * Effective skill levels for a partial/full choice: piece levels + base
 * levels (beads) + set-bonus levels, capped at each skill's max.
 */
export function effectiveLevels(ir, accLevels, setCounts) {
    const K = ir.skillIds.length;
    const eff = new Int16Array(K);
    const bonus = setBonusLevelsFromCounts(setCounts);
    for (let k = 0; k < K; k++) {
        const b = bonus.get(ir.skillIds[k]) ?? 0;
        const v = accLevels[k] + b;
        const cap = ir.maxLevels[k];
        eff[k] = v > cap ? cap : v;
    }
    return eff;
}
function penaltyOf(ir, levels) {
    let p = 0;
    for (const k of ir.penaltySkillIndices)
        p += Math.min(levels[k], ir.maxLevels[k]);
    return p;
}
function formatResult(request, ir, best, modelConfig, searchStats) {
    // `best.pieces` are in TRAVERSAL order; map back through the slot ids.
    const piecesBySlot = {};
    const pieceIds = [];
    for (let s = 0; s < 5; s++) {
        piecesBySlot[ir.slots[s].slotId] = best.pieces[s].id;
        pieceIds.push(best.pieces[s].id);
    }
    // Recompute final skill vector: base levels + pieces + set bonus, capped.
    const K = ir.skillIds.length;
    const setCounts = new Map();
    for (const p of best.pieces)
        setCounts.set(p.setId, (setCounts.get(p.setId) ?? 0) + 1);
    const skillSum = new Int16Array(K);
    for (let k = 0; k < K; k++)
        skillSum[k] = ir.baseLevels[k];
    for (let s = 0; s < 5; s++) {
        const lvls = best.pieces[s].levels;
        for (let k = 0; k < K; k++)
            skillSum[k] += lvls[k];
    }
    const eff = effectiveLevels(ir, skillSum, setCounts);
    const skills = [];
    for (let k = 0; k < K; k++) {
        if (eff[k] > 0)
            skills.push([ir.skillIds[k], eff[k]]);
    }
    skills.sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0] < b[0] ? -1 : 1));
    let lossVsMaxPct;
    let withinLossCap;
    if (ir.maxReference) {
        lossVsMaxPct = +(((ir.maxReference.damage - best.eval.damage) / ir.maxReference.damage) * 100).toFixed(2);
        withinLossCap = lossVsMaxPct <= modelConfig.comfort.lossCapPct;
    }
    return {
        request,
        hunterId: ir.hunterId,
        mode: ir.mode,
        scenario: ir.scenario,
        profile: ir.profile,
        window: ir.window,
        weapon: ir.weapon,
        piecesBySlot,
        pieceIds,
        skills,
        evaluation: best.eval,
        lossVsMaxPct,
        withinLossCap,
        comfortBasis: best.comfortBasis,
        compileStats: ir.stats,
        searchStats,
    };
}
/**
 * Exact Branch-and-Bound solver over a compiled `SolverIR`.
 * - Mutates a single `Int16Array` in-place (zero allocation per node).
 * - Uses optimistic upper bounds that never underestimate synergistic buffs.
 * - Uses a skill-vector leaf cache (keyed on EFFECTIVE levels, set bonus included).
 * - Deterministic tie-breaking: damage -> penalty -> documented count -> total def -> unmodeled sum -> pieceIds lex.
 * - Seeds the incumbent from the documented build and the greedy
 *   standalone-best build before DFS (panel `svSearch` seeding).
 */
export function solveBranchAndBound(domain, modelConfig, ir, request, hooks) {
    const t0 = performance.now();
    const K = ir.skillIds.length;
    const accLevels = new Int16Array(ir.baseLevels);
    const setCounts = new Map();
    const chosen = [null, null, null, null, null];
    const leafCache = new Map();
    const hasMinConstraints = ir.minLevels.some((v) => v > 0);
    const minComfortRef = ir.profile === 'comfort' && ir.maxReference ? ir.maxReference : null;
    let best = null;
    let bestDamage = -1;
    let nodesVisited = 0;
    let nodesPruned = 0;
    let leavesEvaluated = 0;
    let leafCacheHits = 0;
    // Tighter slot ordering check: make sure every bucket is non-empty
    for (let s = 0; s < 5; s++) {
        if (ir.slots[s].pieces.length === 0) {
            throw new Error(`Slot ${ir.slots[s].slotId} has no valid pieces for ${ir.hunterId}|${ir.mode}`);
        }
    }
    function evaluateLeaf(effLevels, accDef, accUnmodeled, accDoc, pieces) {
        const cacheKey = buildSkillCacheKey(effLevels, ir.maxLevels, accDef, ir.preserveDefense);
        let ev = leafCache.get(cacheKey);
        if (ev) {
            leafCacheHits++;
        }
        else {
            ev = evaluateBestLoadout(domain, modelConfig, ir, effLevels, accDef);
            leafCache.set(cacheKey, ev);
            leavesEvaluated++;
        }
        let comfortBasis = null;
        if (minComfortRef) {
            const check = evaluateComfortCriterion({
                ehp: ev.ehp,
                surtoLevel: ev.surtoLevel,
                hasDesesperanca: ev.hasDesesperanca,
            }, {
                ehp: minComfortRef.ehp,
                surtoLevel: minComfortRef.surtoLevel,
                hasDesesperanca: minComfortRef.hasDesesperanca,
            }, modelConfig.comfort.minEhpGainRatio);
            if (!check.qualifies)
                return null;
            comfortBasis = check.basis;
        }
        return {
            pieces,
            eval: ev,
            unmodeledSum: accUnmodeled,
            documentedCount: accDoc,
            pieceIdsKey: pieces.map((p) => p.id).join('|'),
            comfortBasis,
            penalty: penaltyOf(ir, effLevels),
        };
    }
    function consider(cand) {
        if (cand && isBetterSolution(cand, best)) {
            best = cand;
            bestDamage = cand.eval.damage;
        }
    }
    // Seed 1: documented build (if all 5 doc pieces survived pruning).
    {
        const docPieces = [];
        let docDef = 0;
        let docUnmodeled = 0;
        let docOk = true;
        for (let s = 0; s < 5; s++) {
            const slotId = ir.slots[s].slotId;
            const docId = domain.hunters[ir.hunterId]?.docPieceIds[ir.mode]?.find((id) => {
                const p = domain.pieces.find((pp) => pp.id === id);
                return p?.slot === slotId;
            });
            const found = docId ? ir.slots[s].pieces.find((p) => p.id === docId) : undefined;
            if (!found) {
                docOk = false;
                break;
            }
            docPieces.push(found);
            docDef += found.def;
            docUnmodeled += found.unmodeledSkillSum;
        }
        if (docOk) {
            const lv = new Int16Array(ir.baseLevels);
            const sc = new Map();
            for (const p of docPieces) {
                sc.set(p.setId, (sc.get(p.setId) ?? 0) + 1);
                for (let k = 0; k < K; k++)
                    lv[k] += p.levels[k];
            }
            const eff = effectiveLevels(ir, lv, sc);
            consider(evaluateLeaf(eff, docDef, docUnmodeled, 5, docPieces));
        }
    }
    // Seed 2: greedy standalone-best build (best single piece per slot by
    // documented-visage damage of that piece alone).
    {
        const greedyPieces = [];
        let greedyDef = 0;
        let greedyUnmodeled = 0;
        let greedyDoc = 0;
        const lv = new Int16Array(ir.baseLevels);
        const sc = new Map();
        for (let s = 0; s < 5; s++) {
            let bestPiece = null;
            let bestDmg = -1;
            for (const p of ir.slots[s].pieces) {
                const single = new Int16Array(ir.baseLevels);
                for (let k = 0; k < K; k++)
                    single[k] += p.levels[k];
                const sc1 = new Map([[p.setId, 1]]);
                const eff = effectiveLevels(ir, single, sc1);
                const ev = evaluateBestLoadout(domain, modelConfig, ir, eff, p.def);
                if (ev.damage > bestDmg) {
                    bestDmg = ev.damage;
                    bestPiece = p;
                }
            }
            if (!bestPiece)
                break;
            greedyPieces.push(bestPiece);
            greedyDef += bestPiece.def;
            greedyUnmodeled += bestPiece.unmodeledSkillSum;
            if (bestPiece.isDocumented)
                greedyDoc++;
            sc.set(bestPiece.setId, (sc.get(bestPiece.setId) ?? 0) + 1);
            for (let k = 0; k < K; k++)
                lv[k] += bestPiece.levels[k];
        }
        if (greedyPieces.length === 5) {
            const eff = effectiveLevels(ir, lv, sc);
            consider(evaluateLeaf(eff, greedyDef, greedyUnmodeled, greedyDoc, greedyPieces));
        }
    }
    function dfs(depth, accDef, accUnmodeled, accDoc) {
        nodesVisited++;
        // v5.84 hooks: progress + abort, every 16384 nodes (cheap cadence).
        if ((nodesVisited & 0x3fff) === 0) {
            if (hooks?.onProgress)
                hooks.onProgress({ nodesVisited, nodesPruned, leavesEvaluated });
            if (hooks?.shouldAbort?.())
                throw new BbAbortError();
        }
        // Feasibility check for minSkillLevels (traps)
        if (hasMinConstraints) {
            const remOffset = depth * K;
            for (let k = 0; k < K; k++) {
                if (ir.minLevels[k] > 0 && accLevels[k] + ir.maxRemaining[remOffset + k] < ir.minLevels[k]) {
                    nodesPruned++;
                    return;
                }
            }
        }
        // Optimistic upper bound pruning
        if (best !== null) {
            const ub = computeOptimisticUpperBound(domain, modelConfig, ir, accLevels, depth, accDef, setCounts, bestDamage);
            if (ub < bestDamage) {
                nodesPruned++;
                return;
            }
        }
        if (depth === 5) {
            if (ir.minDefense > 0 && accDef < ir.minDefense)
                return;
            const eff = effectiveLevels(ir, accLevels, setCounts);
            const pieces = [
                chosen[0],
                chosen[1],
                chosen[2],
                chosen[3],
                chosen[4],
            ];
            consider(evaluateLeaf(eff, accDef, accUnmodeled, accDoc, pieces));
            return;
        }
        const bucket = ir.slots[depth].pieces;
        for (let i = 0; i < bucket.length; i++) {
            const p = bucket[i];
            chosen[depth] = p;
            const lvls = p.levels;
            for (let k = 0; k < K; k++)
                accLevels[k] += lvls[k];
            setCounts.set(p.setId, (setCounts.get(p.setId) ?? 0) + 1);
            dfs(depth + 1, accDef + p.def, accUnmodeled + p.unmodeledSkillSum, accDoc + (p.isDocumented ? 1 : 0));
            for (let k = 0; k < K; k++)
                accLevels[k] -= lvls[k];
            const c = (setCounts.get(p.setId) ?? 0) - 1;
            if (c <= 0)
                setCounts.delete(p.setId);
            else
                setCounts.set(p.setId, c);
        }
        chosen[depth] = null;
    }
    dfs(0, 0, 0, 0);
    if (!best) {
        throw new Error(`No feasible build found for ${ir.hunterId}|${ir.mode} (profile=${ir.profile})`);
    }
    return formatResult(request, ir, best, modelConfig, {
        nodesVisited,
        nodesPruned,
        leavesEvaluated,
        leafCacheHits,
        elapsedMs: +(performance.now() - t0).toFixed(2),
    });
}
/**
 * Brute-force exhaustive enumeration WITHOUT Pareto pruning or upper-bound pruning.
 * Used strictly by tests / `validate` command to prove exactness on deterministic subsets.
 */
export function solveBruteForce(domain, modelConfig, ir, request) {
    const t0 = performance.now();
    const K = ir.skillIds.length;
    const accLevels = new Int16Array(ir.baseLevels);
    const setCounts = new Map();
    const chosen = [null, null, null, null, null];
    let best = null;
    let leavesEvaluated = 0;
    function enumerate(depth, accDef, accUnmodeled, accDoc) {
        if (depth === 5) {
            for (let k = 0; k < K; k++) {
                if (ir.minLevels[k] > 0 && accLevels[k] < ir.minLevels[k])
                    return;
            }
            if (ir.minDefense > 0 && accDef < ir.minDefense)
                return;
            const eff = effectiveLevels(ir, accLevels, setCounts);
            const ev = evaluateBestLoadout(domain, modelConfig, ir, eff, accDef);
            leavesEvaluated++;
            const pieces = [
                chosen[0],
                chosen[1],
                chosen[2],
                chosen[3],
                chosen[4],
            ];
            const cand = {
                pieces,
                eval: ev,
                unmodeledSum: accUnmodeled,
                documentedCount: accDoc,
                pieceIdsKey: pieces.map((p) => p.id).join('|'),
                comfortBasis: null,
                penalty: penaltyOf(ir, eff),
            };
            if (isBetterSolution(cand, best))
                best = cand;
            return;
        }
        const bucket = ir.slots[depth].pieces;
        for (const p of bucket) {
            chosen[depth] = p;
            for (let k = 0; k < K; k++)
                accLevels[k] += p.levels[k];
            setCounts.set(p.setId, (setCounts.get(p.setId) ?? 0) + 1);
            enumerate(depth + 1, accDef + p.def, accUnmodeled + p.unmodeledSkillSum, accDoc + (p.isDocumented ? 1 : 0));
            for (let k = 0; k < K; k++)
                accLevels[k] -= p.levels[k];
            const c = (setCounts.get(p.setId) ?? 0) - 1;
            if (c <= 0)
                setCounts.delete(p.setId);
            else
                setCounts.set(p.setId, c);
        }
    }
    enumerate(0, 0, 0, 0);
    if (!best)
        throw new Error('No feasible build in brute force');
    return formatResult(request, ir, best, modelConfig, {
        nodesVisited: leavesEvaluated,
        nodesPruned: 0,
        leavesEvaluated,
        leafCacheHits: 0,
        elapsedMs: +(performance.now() - t0).toFixed(2),
    });
}
//# sourceMappingURL=branch-and-bound.js.map
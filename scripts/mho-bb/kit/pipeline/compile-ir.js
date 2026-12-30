import { buildCanonicalPool, filterEligibleBuddies, filterEligibleCores, filterEligibleInks, resolveWeaponForContext, weaponSupportsGuard, } from '../game/rules.js';
import { BUDDY_TRIGGER_KITS, PE_PROFILES, SV_SETBONUS, monsterFamilyOfSet, } from '../game/hunter-kits.js';
import { DESESPERANCA_LOCK_SKILL, DETERMINACAO_SKILL, FRENESI_SKILL, SKILL_REGISTRY, SURTO_SKILL, skillAppliesToHunter, } from '../game/skill-registry.js';
import { SLOT_ORDER } from '../i18n/glossary.js';
function isStrictlyDominated(a, b, K, protectedIndices, preserveDefense, protectedSets) {
    if (b.isLocked)
        return false;
    // Panel `dominates` set-bonus guard: a piece from another set cannot
    // dominate a piece whose set can still complete a relevant bonus.
    if (a.setId !== b.setId && protectedSets.has(b.setId))
        return false;
    // Never let a piece with lower defense dominate when EHP/comfort matters
    if (preserveDefense && a.def < b.def)
        return false;
    // Protected non-monotonic dimensions (e.g. reforco-de-vida, surto-de-poder-radiante)
    // must match identically so Pareto pruning cannot drop a valid optimal build.
    for (const idx of protectedIndices) {
        if (a.levels[idx] !== b.levels[idx])
            return false;
    }
    let strictlyBetter = false;
    for (let k = 0; k < K; k++) {
        if (protectedIndices.has(k))
            continue;
        if (a.levels[k] < b.levels[k])
            return false;
        if (a.levels[k] > b.levels[k])
            strictlyBetter = true;
    }
    if (strictlyBetter)
        return true;
    // Equal skill vectors: collapse onto better tie-break representative
    if (a.def > b.def)
        return true;
    if (a.def < b.def)
        return false;
    if (a.isDocumented && !b.isDocumented)
        return true;
    if (!a.isDocumented && b.isDocumented)
        return false;
    if (a.unmodeledSkillSum > b.unmodeledSkillSum)
        return true;
    if (a.unmodeledSkillSum < b.unmodeledSkillSum)
        return false;
    return a.id < b.id;
}
function pruneSlotPareto(pieces, K, protectedIndices, preserveDefense, protectedSets) {
    const survivors = [];
    // Sort roughly by descending total skill points + def so strong pieces prune early
    const ordered = [...pieces].sort((a, b) => {
        let sa = 0;
        let sb = 0;
        for (let k = 0; k < K; k++) {
            sa += a.levels[k];
            sb += b.levels[k];
        }
        if (sb !== sa)
            return sb - sa;
        if (b.def !== a.def)
            return b.def - a.def;
        return a.id < b.id ? -1 : 1;
    });
    for (const candidate of ordered) {
        let dominated = false;
        for (const kept of survivors) {
            if (isStrictlyDominated(kept, candidate, K, protectedIndices, preserveDefense, protectedSets)) {
                kept.collapsedIds.push(candidate.id);
                dominated = true;
                break;
            }
        }
        if (!dominated) {
            survivors.push(candidate);
        }
    }
    return survivors;
}
/** Panel `svCoreFit`: tie-break score for a visage core. */
function coreFit(core, hunterId, weaponType) {
    if (!core || !core.tag)
        return 0;
    if (core.tag === 'ruptura')
        return BUDDY_TRIGGER_KITS.rupture?.has(hunterId) ? 2 : 0;
    if (core.tag === 'energizacao') {
        return ['espadao', 'martelo', 'lanca', 'serralamina'].includes(weaponType) ? 2 : 0;
    }
    if (core.tag === 'combo')
        return BUDDY_TRIGGER_KITS.combo?.has(hunterId) ? 2 : 0;
    return 0;
}
/**
 * Panel `svVisageComboFor`: derive the best (core, ink) pair for a weapon —
 * best by score = core.pct + sum(ink.factors), tie by svCoreFit, then core id.
 */
function deriveVisageCombo(domain, hunterId, weapon, hasGuard) {
    const cores = Object.values(domain.visages.cores).filter((c) => c.element === weapon.element && c.pct > 0 && (!c.weapons || c.weapons.includes(weapon.type)));
    const inks = Object.values(domain.visages.inks).filter((k) => k.element === weapon.element && k.factors.length > 0 && (!k.guardOnly || hasGuard));
    if (inks.length === 0) {
        throw new Error(`No visage ink for weapon element ${weapon.element ?? 'none'}`);
    }
    let best = null;
    for (const core of [...cores, null]) {
        for (const ink of inks) {
            const score = (core ? core.pct : 0) + ink.factors.reduce((a, f) => a + f, 0);
            const fit = coreFit(core, hunterId, weapon.type);
            if (!best ||
                score > best.score ||
                (score === best.score && fit > best.fit) ||
                (score === best.score && fit === best.fit && (core?.id ?? '') < (best.core?.id ?? ''))) {
                best = { core, ink, score, fit };
            }
        }
    }
    return { core: best.core, ink: best.ink };
}
/**
 * Resolves the documented visage (panel `svVisageFor`): the export's
 * coreId/inkId for this (hunter, mode), validated against the resolved
 * weapon. Falls back to `svVisageComboFor` derivation when the documented
 * pair does not fit the weapon (e.g. another window's weapon).
 */
function resolveDocumentedVisage(domain, hunter, mode, weapon, hasGuard, visageMode) {
    if (visageMode === 'search')
        return deriveVisageCombo(domain, hunter.id, weapon, hasGuard);
    const modeRef = hunter.modes[mode];
    if (modeRef?.inkId) {
        const ink = domain.visages.inks[modeRef.inkId];
        const inkOk = ink &&
            (!ink.element || ink.element === weapon.element) &&
            (!ink.guardOnly || hasGuard) &&
            ink.factors.length > 0;
        if (inkOk) {
            const core = modeRef.coreId ? domain.visages.cores[modeRef.coreId] ?? null : null;
            const coreOk = !core ||
                ((!core.element || core.element === weapon.element) &&
                    (!core.weapons || core.weapons.includes(weapon.type)) &&
                    !core.noDmg &&
                    core.pct > 0);
            return { core: coreOk ? core : null, ink };
        }
    }
    return deriveVisageCombo(domain, hunter.id, weapon, hasGuard);
}
/**
 * Compiles `(domain, modelConfig, SolveRequest)` into a dense, typed-array `SolverIR`
 * with Pareto dominance pruning per slot and optimistic `maxRemaining` tables.
 */
export function compileSolverIR(domain, modelConfig, request) {
    const t0 = performance.now();
    const hunter = domain.hunters[request.hunterId];
    if (!hunter)
        throw new Error(`Unknown hunterId: ${request.hunterId}`);
    const profile = request.profile ?? 'max';
    const windowId = request.window ?? 'completo';
    const windowDef = domain.windows[windowId];
    const windowWaves = windowDef ? windowDef.waves : null;
    const weapon = resolveWeaponForContext(domain, request.hunterId, request.mode, windowId, request.variantElement ?? null);
    const hasGuard = weaponSupportsGuard(weapon);
    const bentoPct = request.bentoPct ?? modelConfig.uptimeProfiles.bentoUptimeDefault ?? 0;
    const keepsakeCap = request.keepsakeLevel === 50 ? 0.4 : 1;
    const minDefense = request.minDefense ?? 0;
    // Matchup physical:elemental weights — peProfile (panel SV_PE_PROFILES) wins over monster weights.
    let physWeight = 1;
    let elemWeight = 1;
    let weaponElementInWeakness = null;
    const peProfile = request.peProfile ?? '1:1';
    if (request.peProfile && PE_PROFILES[request.peProfile]) {
        [physWeight, elemWeight] = PE_PROFILES[request.peProfile];
    }
    else if (request.monsterId) {
        const monster = domain.monsters[request.monsterId];
        if (monster && weapon.element) {
            weaponElementInWeakness = monster.weaknesses.includes(weapon.element);
            if (!weaponElementInWeakness) {
                physWeight = modelConfig.elementalWeaknessMult.neutral.physWeight;
                elemWeight = modelConfig.elementalWeaknessMult.neutral.elemWeight;
            }
        }
    }
    // Canonical pool -> window pool -> inventory filter
    const canonicalPool = buildCanonicalPool(domain.pieces, null);
    const windowPool = buildCanonicalPool(domain.pieces, windowWaves);
    const ownedSet = request.ownedPieceIds ? new Set(request.ownedPieceIds) : null;
    const usablePool = ownedSet ? windowPool.filter((p) => ownedSet.has(p.id)) : windowPool;
    // Monster/set exclusions (panel `svExcludedMonsterSet` + set exclusion):
    // family = setId minus a trailing '-radiante'.
    const excludedFamilies = new Set(request.excludedMonsterFamilies ?? []);
    const excludedSetIds = new Set(request.excludedSetIds ?? []);
    const isExcluded = (p) => excludedFamilies.has(monsterFamilyOfSet(p.setId)) || excludedSetIds.has(p.setId);
    // Determine forbidden skills (e.g. noHeavy profile)
    const forbiddenIds = new Set(request.excludedSkillIds ?? []);
    if (profile === 'noHeavy') {
        for (const hid of modelConfig.heavyConditionalSkillIds)
            forbiddenIds.add(hid);
    }
    // Active skills relevant to this (hunter, mode, weapon, request)
    const elemSkillId = weapon.element ? `mais-dano-de-${weapon.element}` : null;
    const minSkillLevels = request.minSkillLevels ?? {};
    const activeSet = new Set();
    for (const [sid, def] of Object.entries(SKILL_REGISTRY)) {
        const isMinReq = (minSkillLevels[sid] ?? 0) > 0;
        const isForbidden = forbiddenIds.has(sid);
        if (def.modeled) {
            // Only include matching elemental skill
            if (def.element && sid !== elemSkillId)
                continue;
            if (def.modeRestriction && def.modeRestriction !== request.mode)
                continue;
            if (def.excludedWeapons?.includes(weapon.type))
                continue;
            if (def.requiresGuard && !hasGuard)
                continue;
            if (isForbidden) {
                activeSet.add(sid); // keep so pieces carrying it are rejected
                continue;
            }
            activeSet.add(sid);
        }
        else if (def.kind === 'ehp' || isMinReq) {
            activeSet.add(sid);
        }
    }
    for (const sid of Object.keys(minSkillLevels))
        activeSet.add(sid);
    const skillIds = [...activeSet].sort();
    const skillIndex = new Map();
    skillIds.forEach((id, i) => skillIndex.set(id, i));
    const K = skillIds.length;
    const maxLevels = new Int16Array(K);
    const baseLevels = new Int16Array(K);
    const minLevels = new Int16Array(K);
    const forbiddenSkillIndices = new Set();
    for (let k = 0; k < K; k++) {
        const sid = skillIds[k];
        maxLevels[k] = SKILL_REGISTRY[sid]?.maxLevel ?? domain.skills[sid]?.maxLevel ?? 7;
        if (minSkillLevels[sid])
            minLevels[k] = minSkillLevels[sid];
        if (forbiddenIds.has(sid))
            forbiddenSkillIndices.add(k);
    }
    // Skill beads add base levels (capped at max). Hunter `externos` are NOT
    // base levels: the panel never uses them in damage (only in the skill-name
    // registry) — bug (b).
    for (const [sid, lvl] of Object.entries(request.skillBeads ?? {})) {
        const idx = skillIndex.get(sid);
        if (idx !== undefined)
            baseLevels[idx] = Math.min(lvl, maxLevels[idx]);
    }
    // Protect non-monotonic dimensions from Pareto pruning:
    // `reforco-de-vida` can disable Desesperança at Lv2+ with Surto Lv3!
    // `surto-de-poder-radiante` changes both EHP and Desesperança uptime!
    // `determinacao-inabalavel` toggles Frenesi Radiante at Lv3!
    const protectedNonMonotonicIndices = new Set();
    const hpBoostIdx = skillIndex.get(DESESPERANCA_LOCK_SKILL);
    const surtoIdx = skillIndex.get(SURTO_SKILL);
    const detIdx = skillIndex.get(DETERMINACAO_SKILL);
    const despIdx = skillIndex.get('desesperanca');
    const frenesiIdx = skillIndex.get(FRENESI_SKILL);
    const preserveDefense = profile === 'comfort';
    if (hpBoostIdx !== undefined && (despIdx !== undefined || preserveDefense)) {
        protectedNonMonotonicIndices.add(hpBoostIdx);
    }
    if (surtoIdx !== undefined && (despIdx !== undefined || preserveDefense || request.scenario !== 'theoretical')) {
        protectedNonMonotonicIndices.add(surtoIdx);
    }
    if (detIdx !== undefined && frenesiIdx !== undefined && request.mode === 'radiant') {
        protectedNonMonotonicIndices.add(detIdx);
    }
    if (preserveDefense) {
        const bencaoIdx = skillIndex.get('bencao');
        if (bencaoIdx !== undefined)
            protectedNonMonotonicIndices.add(bencaoIdx);
    }
    // Negative weapon affinity makes Elemento Crítico non-monotonic
    // (critE = 1 + aff*ce < 1): a higher ce level can LOWER damage.
    if (weapon.aff < 0) {
        const ceIdx = skillIndex.get('elemento-critico');
        if (ceIdx !== undefined)
            protectedNonMonotonicIndices.add(ceIdx);
    }
    // Panel `svSkillRelevantFor`: a skill is relevant when it can contribute
    // damage for this (hunter, mode, weapon).
    const skillRelevant = (sid) => {
        const def = SKILL_REGISTRY[sid];
        if (!def || def.excludeTotal)
            return false;
        if (def.modeRestriction && def.modeRestriction !== request.mode)
            return false;
        if (forbiddenIds.has(sid))
            return false;
        if (sid === 'fa-de-marmita' && bentoPct <= 0)
            return false;
        return skillAppliesToHunter(sid, def, request.hunterId, request.mode, weapon.type, hasGuard);
    };
    // Bonus sets whose bonus skill is required or relevant (panel `bonusSets`).
    const bonusSets = new Set();
    for (const b of SV_SETBONUS) {
        if ((minSkillLevels[b.skill] ?? 0) > 0 || !SKILL_REGISTRY[b.skill]?.modeled || skillRelevant(b.skill)) {
            for (const s of b.sets)
                bonusSets.add(s);
        }
    }
    // Documented piece set for deterministic tie-breaking
    const docSet = new Set(hunter.docPieceIds[request.mode] ?? []);
    // Panel `svUsablePieces.usable`: doc piece, bonus-set piece, or carries
    // >=1 relevant skill. Skipped when the pool is inventory-restricted
    // (allowedNames) — the panel returns true for every owned piece.
    const usable = (p) => {
        if (ownedSet)
            return true;
        if (docSet.has(p.id))
            return true;
        if (bonusSets.has(p.setId))
            return true;
        for (const [sid] of p.skills) {
            if ((minSkillLevels[sid] ?? 0) > 0 || skillRelevant(sid))
                return true;
        }
        return false;
    };
    // Group into 5 slot buckets
    const rawBySlot = [[], [], [], [], []];
    for (const p of usablePool) {
        if (p.slotIndex === null)
            continue;
        rawBySlot[p.slotIndex].push(p);
    }
    const slots = [];
    const rawCounts = [0, 0, 0, 0, 0];
    const prunedCounts = [0, 0, 0, 0, 0];
    let rawCombos = 1;
    let prunedCombos = 1;
    // Compilados por slot antes da poda: a guarda de bônus de conjunto
    // precisa ver todos os slots (ver abaixo).
    const compiledBySlot = [];
    for (let s = 0; s < 5; s++) {
        const slotId = SLOT_ORDER[s];
        const lockedId = request.lockedSlots?.[slotId];
        let candidates = rawBySlot[s].filter((p) => !isExcluded(p));
        rawCounts[s] = candidates.length;
        rawCombos *= Math.max(1, candidates.length);
        if (lockedId) {
            // Locked piece bypasses the owned filter but not exclusions/window.
            const locked = windowPool.find((p) => p.id === lockedId && p.slotIndex === s && !isExcluded(p));
            candidates = locked ? [locked] : [];
        }
        else {
            candidates = candidates.filter(usable);
            if (minDefense > 0) {
                const topDef = [...rawBySlot[s]]
                    .filter((p) => !isExcluded(p))
                    .sort((a, b) => b.def - a.def)
                    .slice(0, 3);
                for (const p of topDef) {
                    if (!candidates.includes(p))
                        candidates.push(p);
                }
            }
        }
        const compiled = [];
        for (const p of candidates) {
            const vec = new Int16Array(K);
            let unmodeledSum = 0;
            let violatesForbidden = false;
            for (const [sid, lvl] of p.skills) {
                const idx = skillIndex.get(sid);
                if (idx !== undefined) {
                    vec[idx] += lvl;
                    // Unmodeled skills (ehp/resistances: not in SV_SK) count toward the
                    // unmodeled tie-break sum even when they have a vector entry.
                    if (!SKILL_REGISTRY[sid]?.modeled)
                        unmodeledSum += lvl;
                    if (forbiddenSkillIndices.has(idx) && lvl > 0 && !lockedId) {
                        violatesForbidden = true;
                        break;
                    }
                }
                else {
                    unmodeledSum += lvl;
                }
            }
            if (violatesForbidden)
                continue;
            compiled.push({
                id: p.id,
                slotIndex: s,
                setId: p.setId,
                def: p.def,
                unmodeledSkillSum: unmodeledSum,
                levels: vec,
                isLocked: Boolean(lockedId && p.id === lockedId),
                isDocumented: docSet.has(p.id),
                collapsedIds: [],
            });
        }
        // A poda de Pareto roda num segundo passo, depois que todos os slots
        // foram compilados: a guarda de bônus de conjunto precisa contar em
        // quantos SLOTS o conjunto aparece (como o `setSlotCount` do painel),
        // não quantas peças dele há neste slot — um bônus de n peças fecha
        // com peças de slots diferentes (ex.: 1 na cabeça + 1 nos braços).
        // Contar por slot derrubava peças que fechavam o bônus (ex.:
        // Avambraços de Diablos Negra Radiante VI, rhodes|radiant sem Legiana).
        compiledBySlot[s] = compiled;
    }
    // Set-bonus guard (panel `dominates` / `setSlotCount`): um conjunto cujo
    // bônus é relevante e que aparece em >= n slots não pode ser dominado
    // por peça de outro conjunto — a peça pode fechar o bônus junto com
    // peças de outros slots.
    const setSlotCount = new Map();
    for (const compiled of compiledBySlot) {
        const seen = new Set();
        for (const p of compiled) {
            if (!seen.has(p.setId)) {
                seen.add(p.setId);
                setSlotCount.set(p.setId, (setSlotCount.get(p.setId) ?? 0) + 1);
            }
        }
    }
    const protectedSets = new Set();
    for (const b of SV_SETBONUS) {
        if ((minSkillLevels[b.skill] ?? 0) > 0 || !SKILL_REGISTRY[b.skill]?.modeled || skillRelevant(b.skill)) {
            for (const setId of b.sets) {
                if ((setSlotCount.get(setId) ?? 0) >= b.n)
                    protectedSets.add(setId);
            }
        }
    }
    for (let s = 0; s < 5; s++) {
        const slotId = SLOT_ORDER[s];
        const lockedId = request.lockedSlots?.[slotId];
        const compiled = compiledBySlot[s];
        const pruned = lockedId
            ? compiled
            : pruneSlotPareto(compiled, K, protectedNonMonotonicIndices, preserveDefense, protectedSets);
        prunedCounts[s] = pruned.length;
        prunedCombos *= Math.max(1, pruned.length);
        slots[s] = {
            slotIndex: s,
            slotId,
            rawCount: rawCounts[s],
            prunedCount: pruned.length,
            pieces: pruned,
        };
    }
    // Panel `svSearch`: traverse slots smallest-bucket-first.
    slots.sort((a, b) => a.prunedCount - b.prunedCount);
    // Precompute optimistic remaining max skill sums and defense sums for slots `s..4`
    // (in TRAVERSAL order).
    const maxRemaining = new Int16Array(6 * K);
    const maxRemainingDef = new Int32Array(6);
    for (let s = 4; s >= 0; s--) {
        const bucket = slots[s].pieces;
        let maxDef = 0;
        for (const p of bucket) {
            if (p.def > maxDef)
                maxDef = p.def;
        }
        maxRemainingDef[s] = maxRemainingDef[s + 1] + maxDef;
        for (let k = 0; k < K; k++) {
            let maxK = 0;
            for (const p of bucket) {
                if (p.levels[k] > maxK)
                    maxK = p.levels[k];
            }
            maxRemaining[s * K + k] = maxRemaining[(s + 1) * K + k] + maxK;
        }
    }
    const eligibleBuddies = filterEligibleBuddies(domain, hunter, weapon, request.fixedBuddyId ?? null);
    const eligibleCores = filterEligibleCores(domain, weapon);
    const eligibleInks = filterEligibleInks(domain, weapon, hasGuard);
    const visage = resolveDocumentedVisage(domain, hunter, request.mode, weapon, hasGuard, request.visageMode ?? 'documented');
    // Penalty tie-break indices: banned skills + Fã de Marmita when bento is 0.
    const penaltySkillIndices = [...forbiddenSkillIndices];
    if (bentoPct <= 0) {
        const bentoIdx = skillIndex.get('fa-de-marmita');
        if (bentoIdx !== undefined && !penaltySkillIndices.includes(bentoIdx)) {
            penaltySkillIndices.push(bentoIdx);
        }
    }
    return {
        hunterId: request.hunterId,
        mode: request.mode,
        scenario: request.scenario,
        profile,
        window: windowId,
        weapon,
        hasGuard,
        skillIds,
        skillIndex,
        maxLevels,
        baseLevels,
        minLevels,
        forbiddenSkillIndices,
        protectedNonMonotonicIndices,
        preserveDefense,
        eligibleBuddies,
        eligibleCores,
        eligibleInks,
        slots,
        maxRemaining,
        maxRemainingDef,
        physWeight,
        elemWeight,
        weaponElementInWeakness,
        hasGoldenFood: Boolean(request.hasGoldenFood),
        passiveMultOverride: request.passiveMult ?? null,
        visageCore: visage.core,
        visageInk: visage.ink,
        bentoPct,
        keepsakeCap,
        externalAffinityPct: (request.externalAffinityPct ?? 0) / 100,
        minDefense,
        peProfile,
        penaltySkillIndices,
        maxReference: request.maxReference ?? null,
        stats: {
            totalCatalogPieces: domain.pieces.length,
            canonicalPoolPieces: canonicalPool.length,
            windowPoolPieces: windowPool.length,
            activeSkillCount: K,
            rawPiecesBySlot: rawCounts,
            prunedPiecesBySlot: prunedCounts,
            rawCombinations: rawCombos,
            prunedCombinations: prunedCombos,
            reductionFactor: prunedCombos > 0 ? +(rawCombos / prunedCombos).toFixed(1) : 0,
            compileMs: +(performance.now() - t0).toFixed(2),
        },
    };
}
//# sourceMappingURL=compile-ir.js.map
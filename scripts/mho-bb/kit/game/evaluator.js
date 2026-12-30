import { computeEhp, computeInkMultiplier, isDesesperancaLockedByHp } from './rules.js';
import { HUNTER_KITS, SV_SETBONUS, computePassiveMult, } from './hunter-kits.js';
import { DESESPERANCA_LOCK_SKILL, DETERMINACAO_SKILL, FRENESI_SKILL, HP_STATE_TRIO, SKILL_REGISTRY, SURTO_SKILL, skillAppliesToHunter, } from './skill-registry.js';
export function getSkillShare(modelConfig, hunterId, skillId) {
    const profile = modelConfig.rotationProfiles.profiles[hunterId];
    if (!profile)
        return 1;
    if (profile.coreShare && Object.prototype.hasOwnProperty.call(profile.coreShare, skillId)) {
        return profile.coreShare[skillId];
    }
    const shareDef = modelConfig.rotationProfiles.skillShare[skillId];
    if (!shareDef)
        return 1;
    let sum = 0;
    for (const hitType of shareDef.types) {
        sum += profile.shares[hitType] ?? 0;
    }
    return Math.min(1, sum * shareDef.coef);
}
export function getSkillUptime(modelConfig, hunterId, scenario, skillId, def, surtoLevel, determinacaoLevel, bentoPct = modelConfig.uptimeProfiles.bentoUptimeDefault ?? 0) {
    if (skillId === 'fa-de-marmita')
        return bentoPct;
    if (scenario === 'theoretical')
        return modelConfig.uptimeProfiles.theoretical;
    const prof = scenario === 'coop' ? modelConfig.uptimeProfiles.coop : modelConfig.uptimeProfiles.solo;
    // Panel `mhoUptimeFactorOf`: U.bySkill (profile + per-hunter overrides)
    // beats the uptime group for ANY skill — e.g. Luka Golpe Perfurante 0.95
    // and Madelyn Disparo Potente Energizado 0.9 in solo, which are NOT
    // 'custom' skills but still carry a per-hunter uptime.
    const byHunter = prof.bySkillByHunter[hunterId];
    if (byHunter && Object.prototype.hasOwnProperty.call(byHunter, skillId)) {
        return byHunter[skillId];
    }
    if (Object.prototype.hasOwnProperty.call(prof.bySkill, skillId)) {
        return prof.bySkill[skillId];
    }
    if (def.uptimeGroup === 'always')
        return 1;
    if (def.uptimeGroup === 'weak')
        return prof.uWeak;
    if (def.uptimeGroup === 'cond')
        return prof.uCond;
    if (def.uptimeGroup === 'custom') {
        if (skillId === 'desesperanca')
            return surtoLevel >= 3 ? 1 : prof.uCond;
        if (skillId === 'frenesi-radiante')
            return determinacaoLevel >= 3 ? prof.uCond : 0;
        return prof.uCond;
    }
    return 0;
}
export function getSkillCurveValue(def, mode, level) {
    if (level <= 0 || !def.curves)
        return 0;
    const arr = mode === 'radiant' && def.curves.radiant ? def.curves.radiant : def.curves.geral;
    const idx = Math.min(level, arr.length - 1);
    return arr[idx] ?? 0;
}
const precompCache = new WeakMap();
function buddyFactors(b, uBuddy) {
    if (b.scope === 'squad') {
        if (b.squadTotal)
            return { mult: 1, total: 1 + b.bonus };
        return { mult: 1 + b.bonus, total: 1 };
    }
    const u = Math.max(0, Math.min(1, uBuddy));
    return { mult: 1 + b.bonus * u, total: b.squadPct ? 1 + b.squadPct : 1 };
}
function getPrecomp(domain, modelConfig, ir) {
    const cached = precompCache.get(ir);
    if (cached)
        return cached;
    const kit = HUNTER_KITS[ir.hunterId] ?? {};
    const uProfile = ir.scenario === 'theoretical'
        ? null
        : ir.scenario === 'coop'
            ? modelConfig.uptimeProfiles.coop
            : modelConfig.uptimeProfiles.solo;
    const uWeak = uProfile ? uProfile.uWeak : 1;
    const uInk = uProfile ? uProfile.uInk : 1;
    const uCond = uProfile ? uProfile.uCond : 1;
    const uBuddy = uProfile ? uProfile.uBuddy : 1;
    const bentoPct = ir.bentoPct;
    // Documented visage (panel svVisageFor): fixed core + elemental ink.
    const core = ir.visageCore;
    const corePct = core ? core.pct : 0;
    const ink = ir.visageInk;
    const inkF = computeInkMultiplier(ink, 1, uInk);
    // Panel svDmgWithBuddy: inkPct = (inkF - 1) — the COMPOUNDED ink factor,
    // not the additive sum of the factors (svEvalDamageCore's additive inkPct
    // is only used by its own internal pm, superseded by svDmgWithBuddy).
    const inkPct = inkF - 1;
    const buddies = ir.eligibleBuddies.map((b) => {
        const f = buddyFactors(b, uBuddy);
        const triggerU = b.scope === 'squad' ? 1 : uBuddy;
        return {
            buddy: b,
            boostAff: b.boost?.aff ?? 0,
            boostEleAtk: b.boost?.eleAtk ?? 0,
            boostElemPct: b.boost?.elemPct ?? 0,
            boostElemEl: b.boost?.elemEl ?? null,
            mult: f.mult,
            total: f.total,
            bBonus: b.element && ir.weapon.element && b.element === ir.weapon.element ? b.bonus * triggerU : 0,
        };
    });
    const K = ir.skillIds.length;
    const share = new Float64Array(K);
    const dpUf = new Float64Array(K);
    const pctIndices = [];
    const affIndices = [];
    const applicableAffIndices = [];
    const flatElemSkills = [];
    let elemSkillIdx = -1;
    let critElemIdx = -1;
    const elemSkillId = ir.weapon.element ? `mais-dano-de-${ir.weapon.element}` : null;
    for (let k = 0; k < K; k++) {
        const sid = ir.skillIds[k];
        const def = SKILL_REGISTRY[sid] ?? domain.skills[sid];
        share[k] = getSkillShare(modelConfig, ir.hunterId, sid);
        if (!def)
            continue;
        if (sid === elemSkillId)
            elemSkillIdx = k;
        if (sid === 'elemento-critico')
            critElemIdx = k;
        const applies = skillAppliesToHunter(sid, def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard);
        if (def.kind === 'aff') {
            affIndices.push(k);
            if (applies)
                applicableAffIndices.push(k);
        }
        // The knapsack DP only counts skills that can actually contribute damage.
        if ((def.kind === 'total_mult' || sid === FRENESI_SKILL) && applies)
            pctIndices.push(k);
        if (def.flatAtMax && applies) {
            flatElemSkills.push([k, def.flatAtMax.value, sid === 'fa-de-marmita']);
        }
        // Fixed uf for the knapsack DP (panel multUB: Desesperança uses 1 as teto).
        if (sid === 'desesperanca')
            dpUf[k] = share[k] * 1;
        else if (sid === FRENESI_SKILL)
            dpUf[k] = share[k] * (ir.scenario === 'theoretical' ? 1 : uCond);
        else if (sid === 'fa-de-marmita')
            dpUf[k] = share[k] * bentoPct;
        else {
            const up = ir.scenario === 'theoretical'
                ? 1
                : getSkillUptime(modelConfig, ir.hunterId, ir.scenario, sid, def, 3, 3, bentoPct);
            dpUf[k] = share[k] * up;
        }
    }
    // Slot pct budgets (panel slotPctBudget): max sum of pct-skill levels per piece.
    const slotPctBudget = [];
    const slotSets = [];
    for (let s = 0; s < 5; s++) {
        let mx = 0;
        const sets = new Set();
        for (const p of ir.slots[s].pieces) {
            let t = 0;
            for (const idx of pctIndices)
                t += p.levels[idx];
            if (t > mx)
                mx = t;
            sets.add(p.setId);
        }
        slotPctBudget.push(mx);
        slotSets.push(sets);
    }
    const suffixPctBudget = [0, 0, 0, 0, 0, 0];
    for (let s = 4; s >= 0; s--)
        suffixPctBudget[s] = suffixPctBudget[s + 1] + slotPctBudget[s];
    // Set-bonus UB entries, precomputed per depth: for each entry whose bonus
    // skill is in this IR, slotsWithSet[d] = number of traversal slots d..4
    // containing >=1 piece of any of the entry's sets (panel svSetBonusLevelsUB
    // adds 1 per such slot). Precomputing this removes the per-node scan of
    // all 49 SV_SETBONUS entries.
    const ubEntries = [];
    for (const b of SV_SETBONUS) {
        const skillIdx = ir.skillIndex.get(b.skill);
        if (skillIdx === undefined)
            continue;
        const slotsWithSet = [0, 0, 0, 0, 0, 0];
        for (let s = 4; s >= 0; s--) {
            let has = false;
            for (const setId of b.sets) {
                if (slotSets[s].has(setId)) {
                    has = true;
                    break;
                }
            }
            slotsWithSet[s] = slotsWithSet[s + 1] + (has ? 1 : 0);
        }
        ubEntries.push({ skill: b.skill, skillIdx, n: b.n, sets: [...b.sets], slotsWithSet });
    }
    const trioApplies = {
        impecavel: (() => {
            const def = SKILL_REGISTRY['impecavel'];
            return def ? skillAppliesToHunter('impecavel', def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard) : false;
        })(),
        destemido: (() => {
            const def = SKILL_REGISTRY['destemido'];
            return def ? skillAppliesToHunter('destemido', def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard) : false;
        })(),
        desesperanca: (() => {
            const def = SKILL_REGISTRY['desesperanca'];
            return def ? skillAppliesToHunter('desesperanca', def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard) : false;
        })(),
    };
    const pre = {
        kit: {
            atkFlat: kit.atkFlat ?? 0,
            elemMult: kit.elemMult ?? 1,
            physMult: kit.physMult ?? 1,
            physMultCond: Boolean(kit.physMultCond),
        },
        core,
        corePct,
        ink,
        inkF,
        inkPct,
        noForce: false,
        buddies,
        uWeak,
        uInk,
        uCond,
        uBuddy,
        bentoPct,
        keepsakeCap: ir.keepsakeCap,
        useCond: ir.scenario === 'theoretical' ? 1 : uCond,
        share,
        dpUf,
        pctIndices,
        affIndices,
        applicableAffIndices,
        trioApplies,
        ubEntries,
        bonusUBScratch: new Int16Array(K),
        flatElemSkills,
        elemSkillIdx,
        critElemIdx,
        slotPctBudget,
        suffixPctBudget,
        slotSets,
        dpMemo: new Map(),
    };
    precompCache.set(ir, pre);
    return pre;
}
function uptimeFor(pre, modelConfig, ir, sid, def, surtoLvl, detLvl) {
    return getSkillUptime(modelConfig, ir.hunterId, ir.scenario, sid, def, surtoLvl, detLvl, pre.bentoPct);
}
/**
 * Panel trio rule (svEvalDamageCore / evalFast), on RAW pct values:
 * Impecável is skipped when Destemido or Desesperança reach its raw value;
 * Destemido is skipped only when Impecável beats it; Desesperança is skipped
 * only when Impecável beats it or it is locked. Destemido and Desesperança
 * STACK with each other. Returns the surviving members' (id, rawPct) pairs.
 */
function trioSurvivors(impRaw, destRaw, desespRaw, desespLocked) {
    const out = [];
    if (impRaw > 0 && !(destRaw >= impRaw || desespRaw >= impRaw))
        out.push('impecavel');
    if (destRaw > 0 && !(impRaw > destRaw))
        out.push('destemido');
    if (desespRaw > 0 && !(impRaw > desespRaw) && !desespLocked)
        out.push('desesperanca');
    return out;
}
function computeDamageParts(domain, modelConfig, ir, pre, levels, buddy) {
    const getLvl = (id) => {
        const idx = ir.skillIndex.get(id);
        if (idx === undefined)
            return 0;
        const v = levels[idx];
        const cap = ir.maxLevels[idx];
        return v > cap ? cap : v < 0 ? 0 : v;
    };
    const surtoLvl = getLvl(SURTO_SKILL);
    const detLvl = getLvl(DETERMINACAO_SKILL);
    const hpBoostLvl = getLvl(DESESPERANCA_LOCK_SKILL);
    // 1. Affinity (panel order: weapon + extraAff + ink + aff skills, then buddy boost, then clamp).
    let aff = ir.weapon.aff + ir.externalAffinityPct;
    if (ir.mode === 'radiant' && pre.ink.aff > 0 && pre.ink.element === ir.weapon.element)
        aff += pre.ink.aff;
    const activeBuffs = [];
    const inactiveBuffs = [];
    for (const k of pre.affIndices) {
        const sid = ir.skillIds[k];
        const lvl = Math.min(levels[k], ir.maxLevels[k]);
        if (lvl <= 0)
            continue;
        const def = SKILL_REGISTRY[sid] ?? domain.skills[sid];
        if (!def)
            continue;
        if (!skillAppliesToHunter(sid, def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard)) {
            inactiveBuffs.push({
                skillId: sid, level: lvl, share: 0, uptime: 0, effectiveFactor: 0,
                multiplier: 1, inactive: true, inactiveReason: 'não aplicável a este caçador/arma',
            });
            continue;
        }
        const share = pre.share[k];
        const uptime = uptimeFor(pre, modelConfig, ir, sid, def, surtoLvl, detLvl);
        const eff = share * uptime;
        const add = getSkillCurveValue(def, ir.mode, lvl) * eff;
        aff += add;
        activeBuffs.push({
            skillId: sid, level: lvl, share, uptime, effectiveFactor: eff,
            multiplier: 1 + add, inactive: false,
        });
    }
    const affRaw = aff;
    aff += buddy.boostAff;
    const [affMin, affMax] = modelConfig.affinityCap;
    if (aff < affMin)
        aff = affMin;
    if (aff > affMax)
        aff = affMax;
    // 2. Physical part (panel atkBase: weapon + atkFlat, times kit phys mult).
    const physMultEff = pre.kit.physMultCond
        ? 1 + (pre.kit.physMult - 1) * pre.useCond
        : pre.kit.physMult;
    const atkBase = (ir.weapon.atk + pre.kit.atkFlat) * physMultEff;
    const critP = 1 + aff * modelConfig.critPhysicalBonus;
    const p0 = atkBase * critP;
    // 3. Elemental part.
    let elemAtk = 0;
    for (const [k, flat, isBento] of pre.flatElemSkills) {
        const lvl = Math.min(levels[k], ir.maxLevels[k]);
        if (lvl >= ir.maxLevels[k] && lvl > 0)
            elemAtk += flat * (isBento ? pre.bentoPct : 1);
    }
    const elemLvl = pre.elemSkillIdx >= 0 ? Math.min(levels[pre.elemSkillIdx], ir.maxLevels[pre.elemSkillIdx]) : 0;
    const elemDef = pre.elemSkillIdx >= 0 ? SKILL_REGISTRY[ir.skillIds[pre.elemSkillIdx]] : undefined;
    const eduPct = elemDef && elemLvl > 0 ? getSkillCurveValue(elemDef, ir.mode, elemLvl) : 0;
    const critElemLvl = pre.critElemIdx >= 0 ? Math.min(levels[pre.critElemIdx], ir.maxLevels[pre.critElemIdx]) : 0;
    const critElemPct = critElemLvl > 0 ? getSkillCurveValue(SKILL_REGISTRY['elemento-critico'], ir.mode, critElemLvl) : 0;
    const critE = 1 + aff * critElemPct;
    const elemF = (1 + eduPct) * (1 + pre.corePct) * pre.kit.elemMult;
    let e0 = (ir.weapon.elem + elemAtk + buddy.boostEleAtk) * elemF * critE;
    if (buddy.boostElemPct > 0 && buddy.boostElemEl === ir.weapon.element)
        e0 *= 1 + buddy.boostElemPct;
    const eB = e0 * buddy.mult;
    // 4. Multiplicative total (panel trio rule + remaining pct skills + Frenesi).
    let totalMult = 1;
    const despLvl = getLvl('desesperanca');
    const despLocked = isDesesperancaLockedByHp(surtoLvl, hpBoostLvl, ir.hasGoldenFood);
    const rawOf = (id) => {
        const lvl = getLvl(id);
        if (lvl <= 0)
            return 0;
        const def = SKILL_REGISTRY[id];
        if (!def)
            return 0;
        if (!skillAppliesToHunter(id, def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard))
            return 0;
        return getSkillCurveValue(def, ir.mode, lvl);
    };
    const impRaw = rawOf('impecavel');
    const destRaw = rawOf('destemido');
    const desespRaw = rawOf('desesperanca');
    const survivors = trioSurvivors(impRaw, destRaw, desespRaw, despLocked);
    let hasDesesperanca = false;
    for (const tid of HP_STATE_TRIO) {
        const lvl = getLvl(tid);
        if (lvl <= 0)
            continue;
        const def = SKILL_REGISTRY[tid];
        if (tid === 'desesperanca' && despLocked) {
            inactiveBuffs.push({
                skillId: tid, level: lvl, share: 1, uptime: 0, effectiveFactor: 0,
                multiplier: 1, inactive: true,
                inactiveReason: 'travada por Reforço de Vida Lv2+ ou comida dourada com Surto Lv3',
            });
            continue;
        }
        if (!survivors.includes(tid)) {
            inactiveBuffs.push({
                skillId: tid, level: lvl, share: pre.share[ir.skillIndex.get(tid)] ?? 1, uptime: 0,
                effectiveFactor: 0, multiplier: 1, inactive: true,
                inactiveReason: `suprimida por ${survivors[0] ?? 'outra skill do trio HP'}`,
            });
            continue;
        }
        const k = ir.skillIndex.get(tid);
        const share = pre.share[k];
        const uptime = uptimeFor(pre, modelConfig, ir, tid, def, surtoLvl, detLvl);
        const eff = share * uptime;
        const val = getSkillCurveValue(def, ir.mode, lvl) * eff;
        totalMult *= 1 + val;
        if (tid === 'desesperanca')
            hasDesesperanca = despLvl > 0;
        activeBuffs.push({
            skillId: tid, level: lvl, share, uptime, effectiveFactor: eff,
            multiplier: 1 + val, inactive: false,
        });
    }
    for (let k = 0; k < ir.skillIds.length; k++) {
        const sid = ir.skillIds[k];
        const lvl = Math.min(levels[k], ir.maxLevels[k]);
        if (lvl <= 0)
            continue;
        if (HP_STATE_TRIO.includes(sid))
            continue;
        if (sid === FRENESI_SKILL)
            continue;
        const def = SKILL_REGISTRY[sid];
        if (!def || def.kind !== 'total_mult')
            continue;
        if (!skillAppliesToHunter(sid, def, ir.hunterId, ir.mode, ir.weapon.type, ir.hasGuard)) {
            inactiveBuffs.push({
                skillId: sid, level: lvl, share: 0, uptime: 0, effectiveFactor: 0,
                multiplier: 1, inactive: true, inactiveReason: 'não aplicável a este caçador/arma',
            });
            continue;
        }
        const share = pre.share[k];
        const uptime = uptimeFor(pre, modelConfig, ir, sid, def, surtoLvl, detLvl);
        const eff = share * uptime;
        const rawPct = getSkillCurveValue(def, ir.mode, lvl);
        const m = 1 + rawPct * eff;
        totalMult *= m;
        activeBuffs.push({
            skillId: sid, level: lvl, share, uptime, effectiveFactor: eff,
            multiplier: m, inactive: false,
        });
    }
    // Frenesi Radiante: radiant mode; Det Lv3 gate only outside theoretical.
    const frenesiLvl = getLvl(FRENESI_SKILL);
    if (frenesiLvl > 0) {
        const def = SKILL_REGISTRY[FRENESI_SKILL];
        const gated = ir.scenario !== 'theoretical' && detLvl < 3;
        if (ir.mode === 'radiant' && !gated) {
            const u = uptimeFor(pre, modelConfig, ir, FRENESI_SKILL, def, surtoLvl, detLvl);
            const m = 1 + getSkillCurveValue(def, ir.mode, frenesiLvl) * u;
            totalMult *= m;
            activeBuffs.push({
                skillId: FRENESI_SKILL, level: frenesiLvl, share: 1, uptime: u,
                effectiveFactor: u, multiplier: m, inactive: false,
            });
        }
        else {
            inactiveBuffs.push({
                skillId: FRENESI_SKILL, level: frenesiLvl, share: 0, uptime: 0,
                effectiveFactor: 0, multiplier: 1, inactive: true,
                inactiveReason: 'requer modo Radiante e Determinação Inabalável Lv3',
            });
        }
    }
    return { p0, eB, aff, eduPct, totalMult, hasDesesperanca, surtoLevel: surtoLvl, activeBuffs, inactiveBuffs, affRaw };
}
function passiveMultFor(modelConfig, ir, pre, aff, eduPct, inkPct, bBonus) {
    if (ir.passiveMultOverride !== null && ir.passiveMultOverride !== undefined) {
        return ir.passiveMultOverride;
    }
    return computePassiveMult(ir.hunterId, aff, eduPct, inkPct, pre.corePct, 0, bBonus, pre.useCond, modelConfig.passiveCaps, pre.keepsakeCap);
}
function forceFactorFor(aff, scenario) {
    if (scenario === 'theoretical')
        return 1.05 * 1.12;
    return 1.05 * (1 + 0.12 * Math.max(0, Math.min(1, aff)));
}
/**
 * Evaluates one `(levels, buddy)` combination with the documented visage.
 * `levels` are the EFFECTIVE levels (pieces + beads + set bonus, capped).
 * Chooses elemental ink vs force ink per build, like panel svDmgWithBuddy.
 */
export function evaluateSingleCandidate(domain, modelConfig, ir, levels, defTotal, buddy) {
    const pre = getPrecomp(domain, modelConfig, ir);
    const pb = pre.buddies.find((b) => b.buddy.id === buddy.id) ??
        (() => {
            const f = buddyFactors(buddy, pre.uBuddy);
            const triggerU = buddy.scope === 'squad' ? 1 : pre.uBuddy;
            return {
                buddy,
                boostAff: buddy.boost?.aff ?? 0,
                boostEleAtk: buddy.boost?.eleAtk ?? 0,
                boostElemPct: buddy.boost?.elemPct ?? 0,
                boostElemEl: buddy.boost?.elemEl ?? null,
                mult: f.mult,
                total: f.total,
                bBonus: buddy.element && ir.weapon.element && buddy.element === ir.weapon.element
                    ? buddy.bonus * triggerU
                    : 0,
            };
        })();
    const parts = computeDamageParts(domain, modelConfig, ir, pre, levels, pb);
    const pmElem = passiveMultFor(modelConfig, ir, pre, parts.aff, parts.eduPct, pre.inkPct, pb.bBonus);
    const dElem1to1 = (parts.p0 + parts.eB * pre.inkF) * parts.totalMult * pb.total * pmElem;
    let best1to1 = dElem1to1;
    let inkKey = 'elemental';
    let partP = parts.p0;
    let partE = parts.eB * pre.inkF;
    let pm = pmElem;
    if (parts.aff > 0 && !pre.noForce) {
        const forceF = forceFactorFor(parts.aff, ir.scenario);
        const pmForce = passiveMultFor(modelConfig, ir, pre, parts.aff, parts.eduPct, 0, pb.bBonus);
        const dForce1to1 = (parts.p0 * forceF + parts.eB) * parts.totalMult * pb.total * pmForce;
        if (dForce1to1 > dElem1to1 + 1e-9) {
            best1to1 = dForce1to1;
            inkKey = 'force';
            partP = parts.p0 * forceF;
            partE = parts.eB;
            pm = pmForce;
        }
    }
    let damage = best1to1;
    if (ir.physWeight !== 1 || ir.elemWeight !== 1) {
        const partSum = partP + partE;
        if (partSum > 0)
            damage = best1to1 * (partP * ir.physWeight + partE * ir.elemWeight) / partSum;
    }
    const bencaoLvl = (() => {
        const idx = ir.skillIndex.get('bencao');
        return idx === undefined ? 0 : Math.min(levels[idx], ir.maxLevels[idx]);
    })();
    const hpBoostLvl = (() => {
        const idx = ir.skillIndex.get(DESESPERANCA_LOCK_SKILL);
        return idx === undefined ? 0 : Math.min(levels[idx], ir.maxLevels[idx]);
    })();
    const ehp = computeEhp(defTotal, hpBoostLvl, parts.surtoLevel, bencaoLvl, parts.hasDesesperanca, modelConfig.ehp);
    return {
        damage: Math.round(damage),
        physDamage: Math.round(partP),
        elemDamage: Math.round(partE),
        affinity: +parts.aff.toFixed(4),
        ehp,
        visageCoreId: pre.core?.id ?? null,
        visageInkId: pre.ink.id,
        buddyId: buddy.id,
        passiveMult: pm,
        activeBuffs: parts.activeBuffs,
        inactiveBuffs: parts.inactiveBuffs,
        surtoLevel: parts.surtoLevel,
        hasDesesperanca: parts.hasDesesperanca,
        defTotal,
        inkKey,
    };
}
/**
 * Selects the best buddy for a fixed effective skill vector, with the
 * documented visage. Panel svBestBuddyFast: damage only, first max wins.
 */
export function evaluateBestLoadout(domain, modelConfig, ir, levels, defTotal) {
    let best = null;
    for (const buddy of ir.eligibleBuddies) {
        const res = evaluateSingleCandidate(domain, modelConfig, ir, levels, defTotal, buddy);
        if (!best || res.damage > best.damage)
            best = res;
    }
    if (!best) {
        throw new Error(`No eligible buddy/visage combinations for hunter ${ir.hunterId}`);
    }
    return best;
}
/* ------------------------------------------------------------------ */
/* Optimistic upper bound (panel svSearch ub + multUB knapsack DP).     */
/* ------------------------------------------------------------------ */
function multUB(domain, modelConfig, ir, pre, depth, baseLevels, bonusUBArr) {
    const keyParts = [String(depth)];
    const bases = [];
    const maxAdds = [];
    for (const k of pre.pctIndices) {
        const bonus = bonusUBArr[k];
        const base = Math.min(ir.maxLevels[k], baseLevels[k] + bonus);
        bases.push(base);
        keyParts.push(String(base));
        const maxAdd = Math.min(ir.maxRemaining[depth * ir.skillIds.length + k], ir.maxLevels[k] - base);
        maxAdds.push(maxAdd < 0 ? 0 : maxAdd);
    }
    const key = keyParts.join('|');
    const hit = pre.dpMemo.get(key);
    if (hit !== undefined)
        return hit;
    const budget = pre.suffixPctBudget[depth];
    const dp = new Float64Array(budget + 1).fill(-Infinity);
    dp[0] = 0;
    for (let i = 0; i < pre.pctIndices.length; i++) {
        const k = pre.pctIndices[i];
        const sid = ir.skillIds[k];
        const def = SKILL_REGISTRY[sid] ?? domain.skills[sid];
        if (!def || !def.curves)
            continue;
        const base = bases[i];
        const maxAdd = maxAdds[i];
        const uf = pre.dpUf[k];
        // Hoist the log: the gain of adding `add` levels depends only on (base, add).
        const logGain = new Float64Array(maxAdd + 1);
        for (let add = 0; add <= maxAdd; add++) {
            logGain[add] = Math.log(1 + getSkillCurveValue(def, ir.mode, base + add) * uf);
        }
        const ndp = new Float64Array(budget + 1).fill(-Infinity);
        for (let used = 0; used <= budget; used++) {
            if (dp[used] === -Infinity)
                continue;
            const baseVal = dp[used];
            for (let add = 0; add <= maxAdd && used + add <= budget; add++) {
                const v = baseVal + logGain[add];
                if (v > ndp[used + add])
                    ndp[used + add] = v;
            }
        }
        dp.set(ndp);
    }
    let bestLog = 0;
    for (let d = 0; d <= budget; d++)
        if (dp[d] > bestLog)
            bestLog = dp[d];
    const out = Math.exp(bestLog);
    pre.dpMemo.set(key, out);
    return out;
}
function totalMultUB1(domain, modelConfig, ir, pre, maxLvl) {
    const getMax = (id) => {
        const idx = ir.skillIndex.get(id);
        return idx === undefined ? 0 : maxLvl[idx];
    };
    const surtoMax = getMax(SURTO_SKILL);
    const detMax = getMax(DETERMINACAO_SKILL);
    const rvMax = getMax(DESESPERANCA_LOCK_SKILL);
    const despLocked = isDesesperancaLockedByHp(surtoMax, rvMax, ir.hasGoldenFood);
    const rawOf = (id) => {
        if (!pre.trioApplies[id])
            return 0;
        const lvl = getMax(id);
        if (lvl <= 0)
            return 0;
        return getSkillCurveValue(SKILL_REGISTRY[id], ir.mode, lvl);
    };
    const survivors = trioSurvivors(rawOf('impecavel'), rawOf('destemido'), rawOf('desesperanca'), despLocked);
    let totalMult = 1;
    for (const tid of survivors) {
        const k = ir.skillIndex.get(tid);
        const def = SKILL_REGISTRY[tid];
        const lvl = maxLvl[k];
        let up;
        if (tid === 'desesperanca')
            up = ir.scenario === 'theoretical' ? 1 : surtoMax >= 3 ? 1 : pre.uCond;
        else
            up = uptimeFor(pre, modelConfig, ir, tid, def, surtoMax, detMax);
        totalMult *= 1 + getSkillCurveValue(def, ir.mode, lvl) * pre.share[k] * up;
    }
    // Remaining pct skills: pre.pctIndices holds only skills that can apply.
    for (const k of pre.pctIndices) {
        const sid = ir.skillIds[k];
        const lvl = maxLvl[k];
        if (lvl <= 0)
            continue;
        if (HP_STATE_TRIO.includes(sid))
            continue;
        if (sid === FRENESI_SKILL)
            continue;
        const def = SKILL_REGISTRY[sid];
        if (!def)
            continue;
        const up = uptimeFor(pre, modelConfig, ir, sid, def, surtoMax, detMax);
        totalMult *= 1 + getSkillCurveValue(def, ir.mode, lvl) * pre.share[k] * up;
    }
    const frenesiLvl = getMax(FRENESI_SKILL);
    if (frenesiLvl > 0 && ir.mode === 'radiant') {
        const gated = ir.scenario !== 'theoretical' && detMax < 3;
        if (!gated) {
            const def = SKILL_REGISTRY[FRENESI_SKILL];
            const u = uptimeFor(pre, modelConfig, ir, FRENESI_SKILL, def, surtoMax, detMax);
            totalMult *= 1 + getSkillCurveValue(def, ir.mode, frenesiLvl) * u;
        }
    }
    return totalMult;
}
/**
 * Computes an optimistic upper bound for branch-and-bound pruning.
 * Never underestimates the maximum achievable damage given
 * `accLevels + maxRemaining[slot]` (plus optimistic set-bonus levels).
 * `accSetCounts` maps setId -> pieces chosen so far; `accDef` is the
 * defense sum chosen so far (for the min-defense feasibility cut).
 * `cutB` is the incumbent damage × (1 + epsilon): when UB1 already falls
 * below it, the knapsack DP is skipped (panel ub behavior).
 */
export function computeOptimisticUpperBound(domain, modelConfig, ir, accLevels, slotDepth, accDef = 0, accSetCounts = new Map(), cutB = Infinity) {
    const pre = getPrecomp(domain, modelConfig, ir);
    const K = ir.skillIds.length;
    // Optimistic set-bonus levels (panel svSetBonusLevelsUB), from the
    // precomputed per-depth entries.
    const bonusUBArr = pre.bonusUBScratch;
    bonusUBArr.fill(0);
    for (const e of pre.ubEntries) {
        let c = e.slotsWithSet[slotDepth];
        for (const setId of e.sets)
            c += accSetCounts.get(setId) ?? 0;
        if (c >= e.n)
            bonusUBArr[e.skillIdx] += 1;
    }
    const maxLvl = new Int16Array(K);
    for (let k = 0; k < K; k++) {
        const sum = accLevels[k] + ir.maxRemaining[slotDepth * K + k] + bonusUBArr[k];
        const cap = ir.maxLevels[k];
        maxLvl[k] = sum > cap ? cap : sum;
    }
    // Feasibility cuts: required skills and minimum defense.
    for (let k = 0; k < K; k++) {
        if (ir.minLevels[k] > 0 && maxLvl[k] < ir.minLevels[k])
            return -1;
    }
    if (ir.minDefense > 0 && accDef + ir.maxRemainingDef[slotDepth] < ir.minDefense)
        return -1;
    const getMax = (id) => {
        const idx = ir.skillIndex.get(id);
        return idx === undefined ? 0 : maxLvl[idx];
    };
    const surtoMax = getMax(SURTO_SKILL);
    const detMax = getMax(DETERMINACAO_SKILL);
    // Best possible affinity (weapon + extraAff + best ink aff + aff skills at max;
    // the buddy boost is added per buddy below).
    let bestAff = ir.weapon.aff + ir.externalAffinityPct;
    if (ir.mode === 'radiant' && pre.ink.aff > 0 && pre.ink.element === ir.weapon.element) {
        bestAff += pre.ink.aff;
    }
    for (const k of pre.applicableAffIndices) {
        const lvl = maxLvl[k];
        if (lvl <= 0)
            continue;
        const sid = ir.skillIds[k];
        const def = SKILL_REGISTRY[sid];
        if (!def)
            continue;
        const up = uptimeFor(pre, modelConfig, ir, sid, def, surtoMax, detMax);
        bestAff += getSkillCurveValue(def, ir.mode, lvl) * pre.share[k] * up;
    }
    // Flat elem at cap + edu/ce at max.
    let flatElem = 0;
    for (const [k, flat, isBento] of pre.flatElemSkills) {
        if (maxLvl[k] >= ir.maxLevels[k] && maxLvl[k] > 0)
            flatElem += flat * (isBento ? pre.bentoPct : 1);
    }
    const elemLvl = pre.elemSkillIdx >= 0 ? maxLvl[pre.elemSkillIdx] : 0;
    const elemDef = pre.elemSkillIdx >= 0 ? SKILL_REGISTRY[ir.skillIds[pre.elemSkillIdx]] : undefined;
    const eduPct = elemDef && elemLvl > 0 ? getSkillCurveValue(elemDef, ir.mode, elemLvl) : 0;
    const critElemLvl = pre.critElemIdx >= 0 ? maxLvl[pre.critElemIdx] : 0;
    const critElemPct = critElemLvl > 0 ? getSkillCurveValue(SKILL_REGISTRY['elemento-critico'], ir.mode, critElemLvl) : 0;
    const elemF = (1 + eduPct) * (1 + pre.corePct) * pre.kit.elemMult;
    const physMultEff = pre.kit.physMultCond
        ? 1 + (pre.kit.physMult - 1) * pre.useCond
        : pre.kit.physMult;
    const atkBase = (ir.weapon.atk + pre.kit.atkFlat) * physMultEff;
    // Per-buddy base damage without the multiplicative total (panel ubParts).
    const ubParts = [];
    for (const pb of pre.buddies) {
        const aff = Math.max(modelConfig.affinityCap[0], Math.min(modelConfig.affinityCap[1], bestAff + pb.boostAff));
        const p0 = atkBase * (1 + aff * modelConfig.critPhysicalBonus);
        const critE = 1 + aff * critElemPct;
        let e0 = (ir.weapon.elem + flatElem + pb.boostEleAtk) * elemF * critE;
        if (pb.boostElemPct > 0 && pb.boostElemEl === ir.weapon.element)
            e0 *= 1 + pb.boostElemPct;
        const eB = e0 * pb.mult;
        const pmElem = passiveMultFor(modelConfig, ir, pre, aff, eduPct, pre.inkPct, pb.bBonus);
        const baseElem = (p0 * ir.physWeight + eB * pre.inkF * ir.elemWeight) * pb.total * pmElem;
        let base = baseElem;
        if (aff > 0 && !pre.noForce) {
            const forceF = forceFactorFor(aff, ir.scenario);
            const pmForce = passiveMultFor(modelConfig, ir, pre, aff, eduPct, 0, pb.bBonus);
            const baseForce = (p0 * forceF * ir.physWeight + eB * ir.elemWeight) * pb.total * pmForce;
            if (baseForce > base)
                base = baseForce;
        }
        ubParts.push(base);
    }
    if (ubParts.length === 0)
        return -1;
    const maxBase = Math.max(...ubParts);
    const mult1 = totalMultUB1(domain, modelConfig, ir, pre, maxLvl);
    const bestUB = maxBase * mult1;
    if (bestUB <= cutB)
        return Math.ceil(bestUB) + 1;
    // UB2: knapsack DP over the multiplicative pct skills (panel multUB).
    // Only worth computing when UB1 alone does not already prove the node
    // cannot beat the incumbent.
    const dpMult = multUB(domain, modelConfig, ir, pre, slotDepth, accLevels, bonusUBArr);
    const ub = Math.min(bestUB, maxBase * dpMult);
    return Math.ceil(ub) + 1;
}
//# sourceMappingURL=evaluator.js.map
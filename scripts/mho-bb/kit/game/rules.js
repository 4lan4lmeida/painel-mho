import { GUARD_WEAPON_TYPES } from '../i18n/glossary.js';
import { DESESPERANCA_LOCK_SKILL, SURTO_SKILL } from './skill-registry.js';
export function pieceSkillSignature(piece) {
    if (!piece.skills.length)
        return '';
    return piece.skills
        .map(([id, lvl]) => `${id}:${lvl}`)
        .sort()
        .join('|');
}
/**
 * Builds the canonical searchable armor pool matching MHO v5.75 auditor rules:
 * - Excludes unmapped / slotless pieces (296 -> 294).
 * - Excludes the 21 S1 clones whose skill vector is identical to their R14 `aliasOf` base (294 -> 273).
 * - Preserves the 6 empty S1 aliases (`isEmptyS1Alias === true`) as distinct pieces without inheriting stats.
 * - Optionally filters by content window waves (`pre-s1`, `atual`, `apex`, `r16`, `r17`, `completo`).
 */
export function buildCanonicalPool(pieces, windowWaves = null) {
    const byId = new Map();
    for (const p of pieces)
        byId.set(p.id, p);
    const allowedWaves = windowWaves ? new Set(windowWaves) : null;
    const out = [];
    for (const p of pieces) {
        if (p.unmapped || p.slot === null || p.slotIndex === null)
            continue;
        // Exclude S1 duplicate clones that match their base R14 piece skills identically.
        if (p.season === 1 && p.aliasOf && !p.isEmptyS1Alias) {
            const base = byId.get(p.aliasOf);
            if (base && pieceSkillSignature(p) === pieceSkillSignature(base)) {
                continue;
            }
        }
        if (allowedWaves !== null) {
            if (p.season === 1) {
                if (!p.wave || !allowedWaves.has(p.wave))
                    continue;
            }
        }
        out.push(p);
    }
    return out;
}
/**
 * Returns a canonical physical build key for frontier uniqueness checks.
 * Resolves identical S1 aliases back to their base R14 ID.
 */
export function getCanonicalPieceId(piece, byId) {
    if (piece.season === 1 && piece.aliasOf && !piece.isEmptyS1Alias) {
        const base = byId.get(piece.aliasOf);
        if (base && pieceSkillSignature(piece) === pieceSkillSignature(base)) {
            return base.id;
        }
    }
    return piece.id;
}
export function getCanonicalBuildKey(pieceIds, byId) {
    return pieceIds
        .map((id) => {
        const p = byId.get(id);
        return p ? getCanonicalPieceId(p, byId) : id;
    })
        .sort()
        .join('|');
}
export function weaponSupportsGuard(weapon) {
    return GUARD_WEAPON_TYPES.has(weapon.type);
}
/**
 * Resolves the weapon for `(hunterId, mode, windowId, variantElement)`.
 * Enforces `seasonRule`: outside `pre-s1`, prefers shared published S1 R15 weapon of same `(type, element)`.
 */
export function resolveWeaponForContext(domain, hunterId, mode, windowId, variantElement = null) {
    const hunter = domain.hunters[hunterId];
    if (!hunter)
        throw new Error(`Unknown hunterId: ${hunterId}`);
    const modeRef = hunter.modes[mode] ?? hunter.modes.geral ?? hunter.modes.radiant;
    if (!modeRef)
        throw new Error(`Hunter ${hunterId} has no mode configuration`);
    const baseWeapon = domain.weapons[modeRef.weaponId];
    if (!baseWeapon) {
        throw new Error(`Weapon ${modeRef.weaponId} missing from damage catalog for ${hunterId}|${mode}`);
    }
    const desiredElement = variantElement ?? baseWeapon.element;
    // Outside pre-s1, look up shared S1 R15 weapon matching (type, element)
    if (windowId !== 'pre-s1' && desiredElement) {
        const sharedS1 = Object.values(domain.weapons).find((w) => w.inDamageCatalog &&
            w.season === 1 &&
            w.type === baseWeapon.type &&
            w.element === desiredElement);
        if (sharedS1)
            return sharedS1;
    }
    // Fallback for pre-s1 or missing S1 stats for (type, element)
    if (desiredElement && desiredElement !== baseWeapon.element) {
        const matchingS0 = Object.values(domain.weapons).find((w) => w.inDamageCatalog &&
            w.season === 0 &&
            w.type === baseWeapon.type &&
            w.element === desiredElement);
        if (matchingS0)
            return matchingS0;
    }
    return baseWeapon;
}
/**
 * Pre-filters visage cores compatible with the active weapon.
 * Excludes `noDmg` cores, element mismatches, and weapon-restricted cores.
 */
export function filterEligibleCores(domain, weapon) {
    const cores = [];
    for (const core of Object.values(domain.visages.cores)) {
        if (core.noDmg || core.pct <= 0)
            continue;
        if (core.element && weapon.element && core.element !== weapon.element)
            continue;
        if (core.weapons && core.weapons.length > 0 && !core.weapons.includes(weapon.type))
            continue;
        cores.push(core);
    }
    return cores.length > 0 ? cores : [null];
}
/**
 * Pre-filters visage inks compatible with the active weapon and guard capability.
 */
export function filterEligibleInks(domain, weapon, hasGuard) {
    const inks = [];
    for (const ink of Object.values(domain.visages.inks)) {
        if (ink.guardOnly && !hasGuard)
            continue;
        if (ink.element && weapon.element && ink.element !== weapon.element)
            continue;
        if (ink.factors.length === 0 && ink.aff === 0)
            continue;
        inks.push(ink);
    }
    return inks.length > 0 ? inks : Object.values(domain.visages.inks).slice(0, 1);
}
/**
 * Computes multiplicative ink factor:
 *   2p term (index 0) always applies with u = 1.
 *   4p and composite terms (index >= 1) scale by `uInk` (1.0 in theoretical, 0.8 in realistic).
 */
export function computeInkMultiplier(ink, affinity, uInk) {
    if (ink.minAffGt !== null && !(affinity > ink.minAffGt)) {
        // Only 2p applies if affinity requirement is unmet
        return ink.factors.length > 0 ? 1 + ink.factors[0] : 1;
    }
    let mult = 1;
    for (let i = 0; i < ink.factors.length; i++) {
        const u = i === 0 ? 1 : uInk;
        mult *= 1 + ink.factors[i] * u;
    }
    return mult;
}
import { BUDDY_TRIGGER_KITS } from './hunter-kits.js';
/** Panel `svCanTrigger`: 'any'/'suppressed' always true; otherwise the hunter must be in the trigger's kit. */
export function canTriggerBuddy(hunterId, trigger) {
    if (trigger === 'any' || trigger === 'suppressed')
        return true;
    const kits = BUDDY_TRIGGER_KITS[trigger];
    if (!kits)
        return false;
    return kits.has(hunterId);
}
/** Panel `svBuddyMatchesClass`: hunter class 'Qualquer' matches all; otherwise classes must match. */
export function buddyMatchesClass(hunterCls, buddyCls) {
    if (!hunterCls || hunterCls === 'Qualquer')
        return true;
    return buddyCls === hunterCls;
}
/**
 * Pre-filters buddies eligible for a hunter (panel `svEligibleBuddies`):
 * class match, element need (hunter element, or the weapon element when the
 * hunter element is 'qualquer'; a buddy without an element always passes),
 * and trigger. `fixedBuddyId` narrows to 1 (oracle lock harness).
 * NOTE: unlike the old kit filter, this does NOT require boost/bonus — the
 * panel evaluates every matching buddy, and Thornwind ('phial' trigger,
 * unpublished boost) is correctly excluded here.
 */
export function filterEligibleBuddies(domain, hunter, weapon, fixedBuddyId) {
    if (fixedBuddyId) {
        const b = domain.buddies[fixedBuddyId];
        return b ? [b] : [];
    }
    const elNeed = hunter.element === 'qualquer' ? weapon.element : hunter.element;
    return Object.values(domain.buddies).filter((b) => buddyMatchesClass(hunter.cls, b.cls) &&
        !(b.element && elNeed && b.element !== elNeed) &&
        canTriggerBuddy(hunter.id, b.trigger));
}
/**
 * Segmented EHP model (Auditoria #12, v5.75):
 * - hpMax = (baseHp + hpBoost[reforco-de-vida]) * surtoHpFactor[surto]
 * - Above 61 HP: damage mitigated by `def`.
 * - From min(hpMax, 61) down to 0: if Desesperança is active, `def + 50`.
 * - Divided by expected damage-taken factor from `bencao`.
 */
export function computeEhp(def, hpBoostLevel, surtoLevel, bencaoLevel, desesperancaActive, ehpConfig) {
    const hpBoost = ehpConfig.hpBoostByLevel[Math.min(hpBoostLevel, ehpConfig.hpBoostByLevel.length - 1)] ?? 0;
    const surtoFactor = ehpConfig.surtoHpFactorByLevel[Math.min(surtoLevel, ehpConfig.surtoHpFactorByLevel.length - 1)] ?? 1;
    const hpMax = (ehpConfig.baseHp + hpBoost) * surtoFactor;
    const threshold = ehpConfig.desesperancaHpThreshold;
    const lowHp = Math.min(hpMax, threshold);
    const highHp = Math.max(0, hpMax - lowHp);
    const defLow = desesperancaActive ? def + ehpConfig.desesperancaDefBonus : def;
    const bencaoFactor = ehpConfig.bencaoDamageTakenFactorByLevel[Math.min(bencaoLevel, ehpConfig.bencaoDamageTakenFactorByLevel.length - 1)] ?? 1;
    // Effective HP proportional to segment HP * (1 + def/100) / bencaoFactor
    const rawEhp = highHp * (1 + def / 100) + lowHp * (1 + defLow / 100);
    // Scaled to match v5.75 panel magnitude (e.g. ~450-1100 range)
    const scaled = (rawEhp / bencaoFactor) * (100 / 96.8 / 10) * 10;
    return +((rawEhp / bencaoFactor) / 1.0).toFixed(0);
}
export function isDesesperancaLockedByHp(surtoLevel, reforcoVidaLevel, hasGoldenFood) {
    return surtoLevel >= 3 && (reforcoVidaLevel >= 2 || hasGoldenFood);
}
/**
 * Comfort criterion (Auditoria #12, v5.75):
 * A build qualifies as `comfort` if ANY of:
 * 1. Has neither Desesperança nor Surto (`no_risk_skills`).
 * 2. Removed Desesperança relative to max build OR lowered Surto level with strictly higher EHP (`reduced_risk`).
 * 3. EHP is at least `minEhpGainRatio` (default +5%) higher than max build (`ehp_plus_5pct`).
 */
export function evaluateComfortCriterion(candidate, maxRef, minEhpGainRatio = 0.05) {
    if (!candidate.hasDesesperanca && candidate.surtoLevel === 0) {
        return { qualifies: true, basis: 'sem Desesperança e sem Surto' };
    }
    const removedDesesperanca = maxRef.hasDesesperanca && !candidate.hasDesesperanca;
    const loweredSurto = candidate.surtoLevel < maxRef.surtoLevel;
    if ((removedDesesperanca || loweredSurto) && candidate.ehp > maxRef.ehp) {
        return {
            qualifies: true,
            basis: removedDesesperanca ? 'removeu Desesperança com EHP maior' : 'reduziu nível de Surto com EHP maior',
        };
    }
    if ((maxRef.hasDesesperanca || maxRef.surtoLevel > 0) && candidate.ehp >= maxRef.ehp * (1 + minEhpGainRatio)) {
        return { qualifies: true, basis: `EHP >= +${Math.round(minEhpGainRatio * 100)}% vs máximo` };
    }
    return { qualifies: false, basis: null };
}
export const KEY_SKILLS = {
    DESESPERANCA_LOCK_SKILL,
    SURTO_SKILL,
};
//# sourceMappingURL=rules.js.map
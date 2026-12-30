import { buildCanonicalPool, pieceSkillSignature } from '../game/rules.js';
import { SKILL_REGISTRY } from '../game/skill-registry.js';
import { normalizeElement, normalizeKey, normalizeWeaponType, SLOT_ORDER, slugify, } from '../i18n/glossary.js';
function slotToIndex(slot) {
    if (!slot)
        return null;
    const idx = SLOT_ORDER.indexOf(slot);
    return idx >= 0 ? idx : null;
}
/**
 * Converts the monolithic MHO export JSON into 4 clean, solver-oriented layers:
 * 1. `domain`: normalized ID-indexed catalog (fractions, no UI text)
 * 2. `modelConfig`: math constants, rotation/uptime profiles indexed by skillId, EHP & comfort rules
 * 3. `i18n`: PT-BR / EN localized dictionary with explicit nulls so fallback EN works cleanly
 * 4. `oracle`: compact regression fixtures derived from `calculated`
 */
export function normalizeExport(raw) {
    const i18n = {
        version: raw.meta.appVersion,
        skills: {},
        pieces: {},
        weapons: {},
        buddies: {},
        hunters: {},
        visageCores: {},
        visageInks: {},
        monsters: {},
        aliases: {
            skills: {},
            pieces: {},
            weapons: {},
            buddies: {},
            hunters: {},
            visageCores: {},
            visageInks: {},
            monsters: {},
        },
    };
    // Map PT-BR skill names -> skillId for converting raw solverConfig maps
    const skillNameToId = new Map();
    const skills = {};
    for (const s of raw.catalog.skills) {
        i18n.skills[s.id] = { pt: s.namePt ?? null, en: s.nameEn ?? null };
        if (s.namePt) {
            skillNameToId.set(normalizeKey(s.namePt), s.id);
            i18n.aliases.skills[normalizeKey(s.namePt)] = s.id;
        }
        if (s.nameEn) {
            skillNameToId.set(normalizeKey(s.nameEn), s.id);
            i18n.aliases.skills[normalizeKey(s.nameEn)] = s.id;
        }
        const reg = SKILL_REGISTRY[s.id];
        skills[s.id] = reg
            ? {
                ...reg,
                maxLevel: s.maxLevel ?? reg.maxLevel,
                isConditional: s.isConditional,
                uptimeGroup: s.uptimeGroup,
                modeled: s.modeled,
            }
            : {
                id: s.id,
                maxLevel: s.maxLevel ?? 1,
                isConditional: s.isConditional,
                uptimeGroup: s.uptimeGroup,
                modeled: s.modeled,
                kind: 'utility',
                calibrationSource: 'unmodeled',
            };
    }
    const resolveSkillId = (nameOrId) => skillNameToId.get(normalizeKey(nameOrId)) ?? slugify(nameOrId);
    // Pieces (keep raw list + mark empty S1 aliases so canonical pool can exclude only the 21 clones)
    const rawById = new Map(raw.catalog.pieces.map((p) => [p.id, p]));
    const pieces = [];
    for (const p of raw.catalog.pieces) {
        const pt = p.namePt ?? (p.s1 ? null : p.name);
        const en = p.nameEn ?? (p.s1 && !p.namePt ? p.name : null);
        i18n.pieces[p.id] = { pt: pt || null, en: en || null };
        if (p.aliasOf) {
            i18n.aliases.pieces[normalizeKey(p.id)] = p.id;
            if (p.name)
                i18n.aliases.pieces[normalizeKey(p.name)] = p.id;
        }
        const skillTuples = (p.skills ?? []).map((sk) => [
            sk.skillId || resolveSkillId(sk.skill),
            sk.level,
        ]);
        const isEmptyS1Alias = Boolean(p.aliasOf && skillTuples.length === 0);
        // Confirm base exists when checking empty alias
        if (isEmptyS1Alias) {
            rawById.get(p.aliasOf);
        }
        pieces.push({
            id: p.id,
            slot: p.slot,
            slotIndex: slotToIndex(p.slot),
            setId: slugify(p.set || 'unknown'),
            def: p.def ?? p.defR14 ?? 0,
            season: p.s1 ? 1 : 0,
            wave: p.wave ?? null,
            aliasOf: p.aliasOf ?? null,
            unmapped: Boolean(p.unmapped || p.slot === null),
            skills: skillTuples,
            isEmptyS1Alias,
        });
    }
    // Ensure skill signature helper is referenced without unused warning
    void pieceSkillSignature;
    // Weapons (only usable weapons with stats in damage catalog go into domain.weapons; all go into i18n)
    const weapons = {};
    for (const w of raw.catalog.weapons) {
        i18n.weapons[w.id] = { pt: w.name, en: w.name };
        if (!w.inDamageCatalog || w.atk === null || w.elem === null)
            continue;
        const wType = normalizeWeaponType(w.type);
        if (!wType)
            continue;
        weapons[w.id] = {
            id: w.id,
            type: wType,
            element: normalizeElement(w.element),
            atk: w.atk,
            elem: w.elem,
            aff: (w.affinity ?? 0) / 100,
            season: w.season === 'S1' ? 1 : 0,
            inDamageCatalog: true,
        };
    }
    // Visages (cores + inks) — convert factors/pct/aff into decimal fractions
    const cores = {};
    for (const c of raw.catalog.visages.cores) {
        i18n.visageCores[c.id] = { pt: c.name ?? null, en: c.en ?? null };
        const wTypes = c.weapons
            ? c.weapons
                .map((wt) => normalizeWeaponType(wt))
                .filter((x) => x !== null)
            : null;
        cores[c.id] = {
            id: c.id,
            element: normalizeElement(c.el),
            pct: (c.pct ?? 0) / 100,
            weapons: wTypes && wTypes.length > 0 ? wTypes : null,
            tag: c.tag ?? null,
            noDmg: Boolean(c.noDmg),
        };
    }
    const inks = {};
    for (const ink of raw.catalog.visages.inks) {
        i18n.visageInks[ink.id] = { pt: ink.name ?? null, en: ink.en ?? null };
        inks[ink.id] = {
            id: ink.id,
            element: normalizeElement(ink.el),
            factors: (ink.factors ?? []).map((f) => f / 100),
            aff: (ink.aff ?? 0) / 100,
            guardOnly: Boolean(ink.guard),
            minAffGt: null,
        };
    }
    // Add force ink from solverConfig if not already present
    const forceInkId = 'tinta-da-forca';
    if (!inks[forceInkId] && raw.meta.solverConfig.forceInk?.factors?.length) {
        inks[forceInkId] = {
            id: forceInkId,
            element: null,
            factors: raw.meta.solverConfig.forceInk.factors.map((f) => f / 100),
            aff: 0,
            guardOnly: false,
            minAffGt: 0,
        };
        i18n.visageInks[forceInkId] = { pt: 'Tinta da Força', en: 'Ink of Force' };
    }
    // Buddies — convert bonus/squadPct/boost rates to decimal fractions
    const buddies = {};
    for (const b of raw.catalog.buddies) {
        i18n.buddies[b.id] = { pt: b.name, en: b.name };
        buddies[b.id] = {
            id: b.id,
            rarity: b.rarity,
            cls: b.cls,
            element: normalizeElement(b.el),
            bonus: (b.bonus ?? 0) / 100,
            trigger: b.trigger,
            scope: b.scope,
            squadPct: (b.squadPct ?? 0) / 100,
            squadDebuffPct: (b.squadDebuffPct ?? 0) / 100,
            squadAerialPct: (b.squadAerialPct ?? 0) / 100,
            squadTotal: Boolean(b.squadTotal),
            boost: b.boost
                ? {
                    eleAtk: b.boost.eleAtk ?? 0,
                    aff: (b.boost.affPct ?? 0) / 100,
                    elemPct: (b.boost.elemPct ?? 0) / 100,
                    elemEl: normalizeElement(b.boost.elemEl),
                }
                : null,
        };
    }
    // Hunters
    const hunters = {};
    for (const h of raw.catalog.hunters) {
        i18n.hunters[h.id] = { pt: h.name, en: h.name };
        const modes = {};
        if (h.geral) {
            modes.geral = {
                weaponId: h.geral.weaponId,
                coreId: h.geral.visageCoreId,
                inkId: h.geral.visageInkId,
            };
        }
        if (h.radiant) {
            modes.radiant = {
                weaponId: h.radiant.weaponId,
                coreId: h.radiant.visageCoreId,
                inkId: h.radiant.visageInkId,
            };
        }
        const extGeral = (h.externos?.geral ?? []).map(([name, lvl]) => [
            resolveSkillId(name),
            lvl,
        ]);
        const extRadiant = (h.externos?.radiant ?? []).map(([name, lvl]) => [
            resolveSkillId(name),
            lvl,
        ]);
        const el = normalizeKey(h.element) === 'qualquer' ? 'qualquer' : (normalizeElement(h.element) ?? 'qualquer');
        const wt = normalizeKey(h.weapon) === 'qualquer' ? 'qualquer' : (normalizeWeaponType(h.weapon) ?? 'qualquer');
        hunters[h.id] = {
            id: h.id,
            rarity: h.rarity,
            element: el,
            weaponType: wt,
            cls: h.cls,
            season: h.season === 1 ? 1 : 0,
            free: Boolean(h.free),
            noDamage: Boolean(h.noDamage),
            modes,
            externos: {
                geral: extGeral,
                radiant: extRadiant,
            },
            docPieceIds: {
                geral: h.doc?.pieceIds?.geral ?? [],
                radiant: h.doc?.pieceIds?.radiant ?? [],
            },
            squadBuffs: (h.squadBuffs ?? []).map((sb) => ({
                kind: sb.kind,
                pct: sb.pct !== null ? sb.pct / 100 : null,
                element: normalizeElement(sb.element),
                target: sb.target,
                affectsSelf: sb.affectsSelf,
            })),
        };
    }
    // Monsters (deduplicated from catalog.season1.monsters)
    const monsters = {};
    for (const m of raw.catalog.season1.monsters) {
        const id = slugify(m.name);
        i18n.monsters[id] = { pt: m.name, en: m.en ?? m.name };
        monsters[id] = {
            id,
            weaknesses: m.weak
                .map((w) => normalizeElement(w))
                .filter((e) => e !== null),
            opensAt: m.opensAt ?? null,
        };
    }
    // Content windows
    const windows = {};
    for (const w of raw.meta.solverConfig.matchup.windows) {
        windows[w.id] = {
            id: w.id,
            opensAt: w.opensAt,
            waves: w.waves,
            poolPieces: w.poolPieces,
        };
    }
    const canonicalCount = buildCanonicalPool(pieces, null).length;
    const domain = {
        meta: {
            sourceVersion: raw.meta.appVersion,
            exportedAt: raw.meta.exportedAt,
            schemaVersion: raw.meta.schemaVersion,
            canonicalPoolCount: canonicalCount,
        },
        skills,
        pieces,
        weapons,
        visages: { cores, inks },
        buddies,
        hunters,
        monsters,
        windows,
        s1WeaponHunters: raw.meta.solverConfig.weapons.s1WeaponHunters,
    };
    // Model config (all skill maps converted from PT-BR names -> skillId)
    const sc = raw.meta.solverConfig;
    const skillShareById = {};
    for (const [k, v] of Object.entries(sc.rotationProfiles.skillShare)) {
        skillShareById[resolveSkillId(k)] = v;
    }
    const rotationByHunter = {};
    for (const [hid, prof] of Object.entries(sc.rotationProfiles.profiles)) {
        const coreShareById = {};
        if (prof.coreShare) {
            for (const [k, v] of Object.entries(prof.coreShare)) {
                coreShareById[resolveSkillId(k)] = v;
            }
        }
        rotationByHunter[hid] = {
            shares: { ...prof.shares },
            coreShare: coreShareById,
        };
    }
    const mapUptime = (u) => {
        const bySkill = {};
        for (const [k, v] of Object.entries(u.bySkill))
            bySkill[resolveSkillId(k)] = v;
        const bySkillByHunter = {};
        for (const [hid, rec] of Object.entries(u.bySkillByHunter)) {
            bySkillByHunter[hid] = {};
            for (const [k, v] of Object.entries(rec))
                bySkillByHunter[hid][resolveSkillId(k)] = v;
        }
        return {
            uWeak: u.uWeak,
            uInk: u.uInk,
            uCond: u.uCond,
            uBuddy: u.uBuddy,
            bySkill,
            bySkillByHunter,
        };
    };
    const modelConfig = {
        logicVersion: sc.logicVersion,
        critPhysicalBonus: sc.critPhysicalBonus,
        affinityCap: [sc.affinityCap[0] / 100, sc.affinityCap[1] / 100],
        elementalDamageUp: {
            geral: sc.elementalDamageUp.geral.map((v) => v / 100),
            radiant: sc.elementalDamageUp.radiant.map((v) => v / 100),
            flatElemAtkAtMaxLevel: sc.elementalDamageUp.flatElemAtkAtMaxLevel,
        },
        forceInk: {
            id: forceInkId,
            factors: sc.forceInk.factors.map((v) => v / 100),
        },
        kitMultipliers: sc.kitMultipliers,
        passiveCaps: {
            elem20: sc.passiveCapsPct.elem20 / 100,
            aff25: sc.passiveCapsPct.aff25 / 100,
            elem15Cond: sc.passiveCapsPct.elem15Cond / 100,
            keepsake50Factor: sc.passiveCapsPct.keepsake50Factor,
        },
        rotationProfiles: {
            hitTypes: sc.rotationProfiles.hitTypes,
            skillShare: skillShareById,
            profiles: rotationByHunter,
        },
        uptimeProfiles: {
            theoretical: sc.uptimeProfiles.theoretical,
            solo: mapUptime(sc.uptimeProfiles.solo),
            coop: mapUptime(sc.uptimeProfiles.coop),
            bentoUptimeDefault: sc.uptimeProfiles.bentoUptimeDefault,
        },
        ehp: {
            baseHp: 100,
            hpBoostByLevel: [0, 10, 20, 30],
            surtoHpFactorByLevel: [1, 0.95, 0.9, 0.4],
            desesperancaHpThreshold: 61,
            desesperancaDefBonus: 50,
            bencaoDamageTakenFactorByLevel: [1, 0.9625, 0.925, 0.875, 0.85, 0.76],
        },
        comfort: {
            lossCapPct: sc.comfortLossCapPct,
            minEhpGainRatio: 0.05,
        },
        heavyConditionalSkillIds: sc.heavyConditionalSkills.map(resolveSkillId),
        trapSkillIds: sc.matchup.trapSkills.map((t) => resolveSkillId(t.skill)),
        elementalWeaknessMult: {
            fogo: { physWeight: 1, elemWeight: 1 },
            agua: { physWeight: 1, elemWeight: 1 },
            raio: { physWeight: 1, elemWeight: 1 },
            gelo: { physWeight: 1, elemWeight: 1 },
            dragao: { physWeight: 1, elemWeight: 1 },
            neutral: { physWeight: 2, elemWeight: 1 },
        },
        modeDefault: 'geral',
    };
    // Compact oracle fixtures for regression tests
    const mapOpt = (o) => ({
        hunterId: o.hunterId,
        mode: o.mode,
        damage: o.damage,
        realisticDamage: o.realisticDamage,
        physDamage: o.physDamage,
        elemDamage: o.elemDamage,
        affinity: +(o.affinity / 100).toFixed(4),
        passiveMult: o.passiveMult,
        weaponId: o.weaponId,
        visageCoreId: o.visageCoreId,
        visageInkId: o.visageInkId,
        buddyId: o.buddyId,
        pieceIds: o.pieceIds,
        skills: o.skills.map((s) => [s.skillId, s.level]),
    });
    const oracle = {
        version: raw.meta.appVersion,
        optimals: raw.calculated.optimals.map(mapOpt),
        optimalRealistic: raw.calculated.optimalRealistic.map(mapOpt),
        frontierSummary: raw.calculated.frontier.map((f) => {
            const comfort = f.profiles.find((p) => p.id === 'comfort');
            const noHeavy = f.profiles.find((p) => p.id === 'noHeavy');
            return {
                hunterId: f.hunterId,
                mode: f.mode,
                maxDamage: f.maxDamage,
                maxEhp: f.maxEhp,
                comfortDamage: comfort?.damage ?? null,
                comfortEhp: comfort?.condition?.ehp ?? comfort?.ehp ?? null,
                comfortWithinLossCap: comfort?.withinLossCap ?? null,
                noHeavyDamage: noHeavy?.damage ?? null,
            };
        }),
    };
    return { domain, modelConfig, i18n, oracle };
}
//# sourceMappingURL=normalize.js.map
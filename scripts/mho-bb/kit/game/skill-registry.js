import { TRIGGER_ALLOW, TRIGGER_DENY } from './hunter-kits.js';
/**
 * Skill registry ported from the panel's `SV_SK` (index.html), values in
 * decimal fractions (e.g. 0.23 for +23%). The panel is the source of truth:
 * curves, kinds, weapon restrictions, trigger rules and `excludeTotal`
 * flags all mirror `SV_SK` + `svSkillApplies` + `svSkillTriggerBlocked`.
 *
 * Notable corrections vs the kit's original registry (which guessed the
 * scale family per skill from the export's bare F31/F37/F16/F20 lists):
 * - 'determinacao-inabalavel' is a pct (damage) skill [0,3,6,12], NOT affinity.
 * - 'espirito-de-batalha' is an affinity skill [0,3,5,7,11,15], NOT a multiplier.
 * - 'sentido-radiante' is a pct skill [0,4,8,13,18,25] (radiant only), NOT affinity.
 * - 'reforco-de-contra' / 'saque-lampejo' / 'defesa-ofensiva' /
 *   'acumulo-de-energizacao' are F31, not F37/custom.
 * - 'conversao-de-vigor' is F37; 'lamina-de-vinc-espiritual' is F16.
 * - Every pct skill with an `elem` value in SV_SK grants that flat elemental
 *   ATK at max level (50, or 25 for the 4-level weapon skills) — see flatAtMax.
 * - 'conversao-de-vigor', 'no-ar', 'reforco-de-alternancia' and
 *   'reforco-de-hab-do-arco' have `excludeTotal` (never counted in damage).
 */
const F31 = [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.24, 0.31];
const F37 = [0, 0.05, 0.09, 0.14, 0.19, 0.24, 0.29, 0.37];
const F16 = [0, 0.03, 0.07, 0.11, 0.16];
const F20 = [0, 0.04, 0.08, 0.13, 0.2];
const ELEM_GERAL = [0, 0.03, 0.06, 0.09, 0.12, 0.16, 0.2, 0.28];
const ELEM_RADIANT = [0, 0.08, 0.15, 0.23, 0.3, 0.4, 0.5, 0.7];
const NO_ACUMULO_WEAPONS = ['duplas-laminas', 'arco', 'martelo'];
function elemUp(id, element) {
    return {
        id,
        maxLevel: 7,
        isConditional: false,
        uptimeGroup: 'always',
        modeled: true,
        kind: 'elem_mult',
        element,
        curves: { geral: ELEM_GERAL, radiant: ELEM_RADIANT },
        flatAtMax: { stat: 'elemAtk', value: 50 },
        calibrationSource: 'export-explicit',
    };
}
function pct(id, curves, maxLevel, extra = {}) {
    return {
        id,
        maxLevel,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: curves },
        calibrationSource: 'export-explicit',
        ...extra,
    };
}
export const SKILL_REGISTRY = {
    // Elemental Damage Up (5)
    'mais-dano-de-fogo': elemUp('mais-dano-de-fogo', 'fogo'),
    'mais-dano-de-agua': elemUp('mais-dano-de-agua', 'agua'),
    'mais-dano-de-raio': elemUp('mais-dano-de-raio', 'raio'),
    'mais-dano-de-gelo': elemUp('mais-dano-de-gelo', 'gelo'),
    'mais-dano-de-dragao': elemUp('mais-dano-de-dragao', 'dragao'),
    // Affinity skills (panel SV_SK `aff`)
    percepcao: {
        id: 'percepcao',
        maxLevel: 7,
        isConditional: false,
        uptimeGroup: 'always',
        modeled: true,
        kind: 'aff',
        curves: { geral: [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.13, 0.16] },
        calibrationSource: 'export-explicit',
    },
    'exploracao-de-ponto-fraco': {
        id: 'exploracao-de-ponto-fraco',
        maxLevel: 3,
        isConditional: true,
        uptimeGroup: 'weak',
        modeled: true,
        kind: 'aff',
        curves: { geral: [0, 0.04, 0.08, 0.14] },
        calibrationSource: 'export-explicit',
    },
    liberacao: {
        id: 'liberacao',
        maxLevel: 5,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'aff',
        curves: { geral: [0, 0.03, 0.06, 0.09, 0.12, 0.15] },
        calibrationSource: 'export-explicit',
    },
    'espirito-de-batalha': {
        id: 'espirito-de-batalha',
        maxLevel: 5,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'aff',
        curves: { geral: [0, 0.03, 0.05, 0.07, 0.11, 0.15] },
        calibrationSource: 'export-explicit',
    },
    'elemento-critico': {
        id: 'elemento-critico',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: 'always',
        modeled: true,
        kind: 'crit_elem',
        curves: { geral: [0, 0.05, 0.1, 0.15] },
        calibrationSource: 'export-explicit',
    },
    'frenesi-radiante': {
        id: 'frenesi-radiante',
        maxLevel: 1,
        isConditional: true,
        uptimeGroup: 'custom',
        modeled: true,
        kind: 'special',
        modeRestriction: 'radiant',
        curves: { geral: [0, 0.1] },
        calibrationSource: 'export-explicit',
    },
    // HP-State exclusive trio: Desesperança / Destemido / Impecável
    // (panel semantics: Impecável loses to either of the other two; Destemido
    // and Desesperança STACK — see the evaluator, do not "pick one".)
    desesperanca: {
        id: 'desesperanca',
        maxLevel: 1,
        isConditional: true,
        uptimeGroup: 'custom',
        modeled: true,
        kind: 'total_mult',
        exclusiveGroup: 'hp-state',
        curves: { geral: [0, 0.23] },
        calibrationSource: 'export-explicit',
    },
    destemido: {
        id: 'destemido',
        maxLevel: 5,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'total_mult',
        exclusiveGroup: 'hp-state',
        curves: { geral: [0, 0.03, 0.06, 0.1, 0.14, 0.19] },
        calibrationSource: 'export-explicit',
    },
    impecavel: {
        id: 'impecavel',
        maxLevel: 3,
        isConditional: true,
        uptimeGroup: 'custom',
        modeled: true,
        kind: 'total_mult',
        exclusiveGroup: 'hp-state',
        curves: { geral: [0, 0.03, 0.06, 0.09] },
        calibrationSource: 'export-explicit',
    },
    // Always-on damage skills (uptime 1 in every scenario, panel motor)
    'surto-de-poder-radiante': {
        id: 'surto-de-poder-radiante',
        maxLevel: 3,
        isConditional: true,
        uptimeGroup: 'always',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: [0, 0.03, 0.06, 0.09] },
        calibrationSource: 'export-explicit',
    },
    'determinacao-inabalavel': {
        id: 'determinacao-inabalavel',
        maxLevel: 3,
        isConditional: true,
        uptimeGroup: 'always',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: [0, 0.03, 0.06, 0.12] },
        calibrationSource: 'export-explicit',
    },
    // Major multiplicative damage skills (panel SV_SK pct + elem + weapon rules)
    'acumulo-de-energizacao': pct('acumulo-de-energizacao', F31, 7, {
        uptimeGroup: 'custom',
        excludedWeapons: NO_ACUMULO_WEAPONS,
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'defesa-ofensiva': pct('defesa-ofensiva', F31, 7, {
        uptimeGroup: 'custom',
        weapons: ['lanca', 'espadao', 'serralamina'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'reforco-de-contra': pct('reforco-de-contra', F31, 7, {
        uptimeGroup: 'custom',
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'aprimoramento-de-combo': pct('aprimoramento-de-combo', F31, 7, {
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'aprimoramento-de-energizacao': pct('aprimoramento-de-energizacao', F31, 7, {
        weapons: ['espadao', 'martelo', 'lanca'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'saque-lampejo': pct('saque-lampejo', F31, 7, {
        weapons: ['espadao', 'espada-longa'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'postura-inabalavel': pct('postura-inabalavel', F31, 7, {
        weapons: ['espadao', 'lanca'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'golpe-perfurante': pct('golpe-perfurante', F37, 7, {
        weapons: ['arco'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'disparo-potente-energizado': pct('disparo-potente-energizado', F37, 7, {
        weapons: ['arco'],
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'conversao-de-vigor': pct('conversao-de-vigor', F37, 7, {
        excludeTotal: true,
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'no-ar': pct('no-ar', F37, 7, {
        excludeTotal: true,
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    'reforco-de-capacidade': pct('reforco-de-capacidade', F31, 7, {
        weapon: 'fuzilarco-pesado',
        flatAtMax: { stat: 'elemAtk', value: 50 },
    }),
    // 4-level weapon/role skills (F16 / F20, +25 flat elem at max)
    'aprimoramento-de-municao': pct('aprimoramento-de-municao', F16, 4, {
        weapon: 'fuzilarco-pesado',
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    demolidor: pct('demolidor', F16, 4, {
        weapons: ['espadao'],
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    'forca-demoniaca': pct('forca-demoniaca', F20, 4, {
        weapons: ['duplas-laminas'],
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    intimidacao: pct('intimidacao', F16, 4, {
        weapons: ['martelo'],
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    'lamina-de-vinc-espiritual': pct('lamina-de-vinc-espiritual', F16, 4, {
        weapons: ['espada-longa'],
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    perfurante: pct('perfurante', F16, 4, {
        weapons: ['lanca'],
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    'reforco-de-alternancia': pct('reforco-de-alternancia', F16, 4, {
        excludeTotal: true,
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    'reforco-de-hab-do-arco': pct('reforco-de-hab-do-arco', F20, 4, {
        weapon: 'arco',
        excludeTotal: true,
        flatAtMax: { stat: 'elemAtk', value: 25 },
    }),
    // Other modeled conditional/buff skills
    'sentido-radiante': {
        id: 'sentido-radiante',
        maxLevel: 5,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'total_mult',
        modeRestriction: 'radiant',
        curves: { geral: [0, 0.04, 0.08, 0.13, 0.18, 0.25] },
        calibrationSource: 'export-explicit',
    },
    'perseguicao-implacavel': {
        id: 'perseguicao-implacavel',
        maxLevel: 3,
        isConditional: true,
        uptimeGroup: 'cond',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: [0, 0.04, 0.08, 0.11] },
        calibrationSource: 'export-explicit',
    },
    'sequencia-de-ponto-fraco': {
        id: 'sequencia-de-ponto-fraco',
        maxLevel: 5,
        isConditional: true,
        uptimeGroup: 'weak',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: [0, 0.03, 0.0675, 0.105, 0.135, 0.1875] },
        calibrationSource: 'export-explicit',
    },
    'fa-de-marmita': {
        id: 'fa-de-marmita',
        maxLevel: 7,
        isConditional: true,
        uptimeGroup: 'custom',
        modeled: true,
        kind: 'total_mult',
        curves: { geral: F31 },
        flatAtMax: { stat: 'elemAtk', value: 50 },
        calibrationSource: 'export-explicit',
    },
    // Unmodeled in the panel (SV_SK `unmodeled`): counts toward the unmodeled
    // tie-break sum, never toward damage.
    'instinto-de-caca': {
        id: 'instinto-de-caca',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'utility',
        excludeTotal: true,
        calibrationSource: 'export-explicit',
    },
    // EHP skills (affect survivability and/or Desesperança lock, NOT direct DPS)
    'reforco-de-vida': {
        id: 'reforco-de-vida',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'ehp',
        calibrationSource: 'export-explicit',
    },
    bencao: {
        id: 'bencao',
        maxLevel: 5,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'ehp',
        calibrationSource: 'export-explicit',
    },
    // Trap resistance skills (used as hard constraints in matchup solves)
    'resistencia-a-atordoamento': {
        id: 'resistencia-a-atordoamento',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'utility',
        calibrationSource: 'export-explicit',
    },
    'resistencia-a-tremor': {
        id: 'resistencia-a-tremor',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'utility',
        calibrationSource: 'export-explicit',
    },
    'resistencia-a-paralisia': {
        id: 'resistencia-a-paralisia',
        maxLevel: 3,
        isConditional: false,
        uptimeGroup: null,
        modeled: false,
        kind: 'utility',
        calibrationSource: 'export-explicit',
    },
};
export const HP_STATE_TRIO = ['desesperanca', 'destemido', 'impecavel'];
export const DESESPERANCA_LOCK_SKILL = 'reforco-de-vida';
export const SURTO_SKILL = 'surto-de-poder-radiante';
export const DETERMINACAO_SKILL = 'determinacao-inabalavel';
export const FRENESI_SKILL = 'frenesi-radiante';
/**
 * Panel `svSkillApplies` + `svSkillTriggerBlocked` (non-variant hunters).
 * True when the skill can contribute damage for this hunter/mode/weapon.
 * `excludeTotal` skills never count; trigger allow/deny lists and weapon
 * restrictions follow the panel. The Fated + Defesa Ofensiva + Heavy Bowgun
 * special case from `svSkillApplies` is honored (the kit's Fated is always
 * Heavy Bowgun, matching the panel's default variant).
 */
export function skillAppliesToHunter(sid, def, hunterId, mode, weaponType, hasGuard) {
    if (!def)
        return false;
    if (def.excludeTotal)
        return false;
    if (def.modeRestriction && def.modeRestriction !== mode)
        return false;
    const allow = TRIGGER_ALLOW[sid];
    if (allow && !allow.has(hunterId))
        return false;
    if (sid === 'reforco-de-contra' && hunterId === 'haze' && mode === 'geral')
        return false;
    const deny = TRIGGER_DENY[sid];
    if (deny && deny.has(hunterId))
        return false;
    if (sid === 'defesa-ofensiva' && hunterId === 'fated' && weaponType === 'fuzilarco-pesado')
        return true;
    if (def.weapons && !def.weapons.includes(weaponType))
        return false;
    if (def.weapon && def.weapon !== weaponType)
        return false;
    if (def.excludedWeapons?.includes(weaponType))
        return false;
    if (def.requiresGuard && !hasGuard)
        return false;
    return true;
}
//# sourceMappingURL=skill-registry.js.map
export const HUNTER_KITS = {
    fated: { passive: 'aff25' },
    midori: { passive: 'aff25' },
    luka: { passive: 'elem20' },
    keres: { elemMult: 1.4 },
    pepper: { passive: 'elem15Cond' },
    arkaya: {},
    pyro: { passive: 'elem20' },
    rhodes: { passive: 'elem20' },
    haze: {},
    freya: { atkFlat: 40 },
    stylia: {},
    raya: { physMult: 1.15, physMultCond: true },
    madelyn: {},
    ouyang: { passive: 'elem20', physMult: 1.15 },
    ryunosuke: {},
    luxheart: { passive: 'elem15Cond', elemMult: 1.4, passiveElemBonus: 40 },
};
export const SV_SETBONUS = [
    { sets: ['anjanath'], n: 3, skill: 'mais-dano-de-fogo', name: 'Brasa de Anjanath' },
    { sets: ['anjanath-radiante'], n: 2, skill: 'quebrador', name: 'Ira de Anjanath' },
    { sets: ['baan'], n: 2, skill: 'pele-de-ferro', name: 'Baluarte de Radobaan' },
    { sets: ['baan-radiante'], n: 3, skill: 'destemido', name: 'Destemor de Radobaan' },
    { sets: ['barroth'], n: 2, skill: 'resistencia-a-muco', name: 'Lamaguarda de Barroth' },
    { sets: ['barroth-radiante'], n: 2, skill: 'tecnica-de-bloqueio', name: 'Determinação do Barroth' },
    { sets: ['besouro-rei'], n: 2, skill: 'especialista-em-geologia', name: 'Divindade de Monocerus' },
    { sets: ['borboleta'], n: 2, skill: 'resistencia-a-sono', name: 'Vínculo de Borboleta' },
    { sets: ['cacador'], n: 2, skill: 'especialista-em-especimes', name: 'Domínio dos Ermos' },
    { sets: ['chifrotauro'], n: 2, skill: 'resistencia-a-dragao', name: 'Força de Chifrotauro' },
    { sets: ['cota-de-malha'], n: 3, skill: 'mais-dano-de-gelo', name: 'Criação de Aço Frio' },
    { sets: ['couro'], n: 2, skill: 'resistencia-a-fogo', name: 'Fibra Complexa' },
    { sets: ['diablos'], n: 2, skill: 'resistencia-a-tremor', name: 'Equilíbrio de Diablos' },
    { sets: ['diablos-negra'], n: 2, skill: 'bloqueio-robusto', name: 'Muralha de Diablos Negra' },
    { sets: ['diablos-negra-radiante'], n: 2, skill: 'desesperanca', name: 'Desesperança de Diablos Negra' },
    { sets: ['diablos-radiante'], n: 3, skill: 'espirito-de-batalha', name: 'Barreira de Diablos' },
    { sets: ['grande-girros'], n: 3, skill: 'mais-dano-de-raio', name: 'Emboscada de Grande Girros' },
    { sets: ['grande-girros-radiante'], n: 2, skill: 'reforco-do-amigo', name: 'Comando de Grande Girros' },
    { sets: ['grande-jagras'], n: 2, skill: 'resistencia-a-atordoamento', name: 'Resistência de Grande Jagras' },
    { sets: ['grande-jagras-radiante'], n: 2, skill: 'percepcao', name: 'Rolagem de Grande Jagras' },
    { sets: ['guilda-dos-aventureiros'], n: 2, skill: 'adversidade', name: 'Contra-ataque da Guilda' },
    { sets: ['jyuratodus'], n: 3, skill: 'mais-dano-de-agua', name: 'Aquaguarda de Jyuratodus' },
    { sets: ['jyuratodus-radiante'], n: 2, skill: 'resistencia-a-agua', name: 'Fluxo Curativo de Jyuratodus' },
    { sets: ['kadachi'], n: 2, skill: 'resistencia-a-raio', name: 'Placa de Raio do Tobi-Kadachi' },
    { sets: ['kadachi-radiante'], n: 3, skill: 'liberacao', name: 'Surto de Tobi-Kadachi' },
    { sets: ['kulu-ya-ku'], n: 2, skill: 'instinto', name: 'Ataque Veloz Kulu-Ya-Ku' },
    { sets: ['kulu-ya-ku-radiante'], n: 2, skill: 'percepcao', name: 'Habilidade de Kulu-Ya-Ku' },
    { sets: ['legiana'], n: 2, skill: 'resistencia-a-gelo', name: 'Dança de Legiana' },
    { sets: ['legiana-radiante'], n: 2, skill: 'bencao', name: 'Bênção de Legiana' },
    { sets: ['liga-leve'], n: 2, skill: 'antivento', name: 'Barreira de Liga Leve' },
    { sets: ['lingote'], n: 2, skill: 'resistencia-a-explosao', name: 'Escudo Antiexplosão de Lingote' },
    { sets: ['metal-denso'], n: 2, skill: 'resistencia-a-rugido', name: 'Silêncio dos Veios' },
    { sets: ['odogaron'], n: 2, skill: 'resistencia-a-sangramento', name: 'Tenacidade de Odogaron' },
    { sets: ['odogaron-radiante'], n: 2, skill: 'mais-regeneracao', name: 'Surto de Odogaron' },
    { sets: ['osso'], n: 3, skill: 'mais-dano-de-dragao', name: 'Divindade de Sepulcros' },
    { sets: ['paolumu'], n: 2, skill: 'regeneracao-de-vida', name: 'Presença de Paolumu' },
    { sets: ['paolumu-radiante'], n: 2, skill: 'defesa-sob-pressao', name: 'Fluxo de Ar de Paolumu' },
    { sets: ['pukei-pukei'], n: 2, skill: 'resistencia-a-veneno', name: 'Chicoteada de Pukei-Pukei' },
    { sets: ['pukei-pukei-radiante'], n: 2, skill: 'impecavel', name: 'Território do Pukei-Pukei' },
    { sets: ['rathalos'], n: 3, skill: 'exploracao-de-ponto-fraco', name: 'Vulnerabilidade de Rathalos' },
    { sets: ['rathalos-radiante'], n: 3, skill: 'elemento-critico', name: 'Fervor de Rathalos' },
    { sets: ['rathian'], n: 2, skill: 'reforco-de-vida', name: 'Vigor de Rathian' },
    { sets: ['rathian-radiante'], n: 3, skill: 'sentido-radiante', name: 'Instinto de Rathian' },
    { sets: ['rathian-rosa'], n: 3, skill: 'instinto-de-caca', name: 'Acuidade de Rathian Rosa' },
    { sets: ['rathian-rosa-radiante'], n: 2, skill: 'frenesi-radiante', name: 'Fúria de Rathian Rosa' },
    { sets: ['ruger-aidal'], n: 3, skill: 'sequencia-de-ponto-fraco', name: 'Intimidação de Ruger Aidal' },
    { sets: ['tzitzi-ya-ku'], n: 3, skill: 'perseguicao-implacavel', name: 'Perseguição de Tzitzi-Ya-Ku' },
    { sets: ['tzitzi-ya-ku-radiante'], n: 2, skill: 'balistica', name: 'Precisão de Tzitzi-Ya-Ku' },
    { sets: ['vespoidea'], n: 2, skill: 'resistencia-a-paralisia', name: 'Isolamento do Cume' },
];
/** Trigger-allow table: panel SV_TRIGGER_ALLOW (hunter ids that can trigger the skill). */
export const TRIGGER_ALLOW = {
    'aprimoramento-de-combo': new Set(['keres', 'haze', 'raya', 'pepper', 'stylia', 'arkaya']),
    'reforco-de-contra': new Set(['midori', 'luka', 'keres', 'haze', 'raya', 'freya', 'pyro', 'rhodes', 'ouyang', 'ryunosuke']),
    'golpe-perfurante': new Set(['luka']),
};
/** Trigger-deny table: panel SV_TRIGGER_DENY (hunter ids that can never trigger the skill). */
export const TRIGGER_DENY = {
    'aprimoramento-de-energizacao': new Set(['luxheart']),
    'defesa-ofensiva': new Set(['pyro']),
};
/** Buddy trigger kits: panel SV_BUDDY_TRIGGER_KITS (hunter ids that can trigger a buddy). */
export const BUDDY_TRIGGER_KITS = {
    rupture: new Set(['midori', 'fated', 'ryunosuke', 'madelyn']),
    piercing: new Set(['luka', 'arkaya', 'ouyang']),
    parry: new Set(['midori', 'ryunosuke', 'pyro', 'freya', 'haze', 'ouyang']),
    combo: new Set(['keres', 'haze', 'raya', 'arkaya', 'stylia', 'pepper']),
    airborne: new Set(['pepper', 'raya', 'keres', 'luka', 'madelyn']),
    charge: new Set(['pyro', 'freya', 'luxheart', 'rhodes', 'arkaya', 'ouyang']),
    shield: new Set(['arkaya']),
    draw: new Set(['midori', 'ryunosuke', 'pyro', 'freya', 'luxheart']),
    bowcharge: new Set(['luka', 'stylia', 'madelyn']),
};
/**
 * Panel `svPassiveMult(hid, aff, eduPct, inkPct, corePct, tempestPct, buddyBonus, useCond)`.
 * All inputs are decimal fractions (aff 0..1, eduPct/inkPct/corePct/tempestPct as
 * fractions of elemental increase, buddyBonus as a fraction). `keepsakeCap` is 0.4
 * for Keepsake 50, 1 otherwise. `useCond` is the conditional uptime (1 in theoretical).
 * Returns the passive multiplier (1 when the hunter has no passive).
 */
export function computePassiveMult(hunterId, aff, eduPct, inkPct, corePct, tempestPct, buddyBonus, useCond, caps, keepsakeCap = 1) {
    const kit = HUNTER_KITS[hunterId];
    if (!kit || !kit.passive)
        return 1;
    const cap = keepsakeCap;
    if (kit.passive === 'elem20') {
        const elemInc = eduPct + inkPct + corePct + tempestPct + buddyBonus;
        return 1 + Math.min(elemInc * 0.2, caps.elem20 * cap);
    }
    if (kit.passive === 'aff25') {
        return 1 + Math.min(aff * 0.25, caps.aff25 * cap);
    }
    // elem15Cond
    const cf = useCond === undefined || useCond === null ? 1 : useCond;
    const elemInc = eduPct + inkPct + corePct + tempestPct + (kit.passiveElemBonus ?? 0) / 100 + buddyBonus;
    return 1 + Math.min(elemInc * 0.15, caps.elem15Cond * cap) * cf;
}
/**
 * Panel `svSetBonusLevelsFromCounts`: +1 level of the bonus skill per entry
 * whose summed set count reaches `n`. `counts` maps setId -> piece count.
 */
export function setBonusLevelsFromCounts(counts) {
    const bonus = new Map();
    for (const b of SV_SETBONUS) {
        let c = 0;
        for (const s of b.sets)
            c += counts.get(s) ?? 0;
        if (c >= b.n)
            bonus.set(b.skill, (bonus.get(b.skill) ?? 0) + 1);
    }
    return bonus;
}
/**
 * Panel `svSetBonusLevelsUB`: optimistic set-bonus levels for the upper bound.
 * A bonus is counted when the current set count plus one per remaining slot
 * that contains at least one piece of any of the entry's sets reaches `n`.
 */
export function setBonusLevelsUB(counts, remainingSlotsSets) {
    const bonus = new Map();
    for (const b of SV_SETBONUS) {
        let c = 0;
        for (const s of b.sets)
            c += counts.get(s) ?? 0;
        for (const slotSets of remainingSlotsSets) {
            let has = false;
            for (const s of b.sets)
                if (slotSets.has(s)) {
                    has = true;
                    break;
                }
            if (has)
                c += 1;
        }
        if (c >= b.n)
            bonus.set(b.skill, (bonus.get(b.skill) ?? 0) + 1);
    }
    return bonus;
}
/** Monster family of a setId: panel `svMonsterFamily` strips a trailing '-radiante'. */
export function monsterFamilyOfSet(setId) {
    return setId.endsWith('-radiante') ? setId.slice(0, -'-radiante'.length) : setId;
}
/** Panel SV_PE_PROFILES: physical-vs-elemental damage weighting [phys, elem]. */
export const PE_PROFILES = {
    '1:1': [1, 1],
    fisico: [4 / 3, 2 / 3],
    elemental: [2 / 3, 4 / 3],
};
//# sourceMappingURL=hunter-kits.js.map
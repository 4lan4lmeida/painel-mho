import { ELEMENT_GLOSSARY, MODE_GLOSSARY, normalizeKey, PROFILE_GLOSSARY, SCENARIO_GLOSSARY, SLOT_GLOSSARY, SLOT_ORDER, WEAPON_TYPE_GLOSSARY, } from './glossary.js';
/**
 * Built-in PT-BR <-> EN translator with automatic fallback.
 * - When `lang === 'pt'` and PT text is missing/empty, falls back seamlessly to EN.
 * - When `lang === 'en'` and EN text is missing/empty, falls back seamlessly to PT.
 * - Provides O(1) accent-insensitive bidirectional ID resolution across PT, EN, aliases and slugs.
 */
export class MhoTranslator {
    catalog;
    reverseIndex;
    constructor(catalog) {
        this.catalog = catalog;
        this.reverseIndex = {
            skills: new Map(),
            pieces: new Map(),
            weapons: new Map(),
            buddies: new Map(),
            hunters: new Map(),
            visageCores: new Map(),
            visageInks: new Map(),
            monsters: new Map(),
        };
        this.buildReverseIndices();
    }
    buildReverseIndices() {
        const kinds = [
            'skills',
            'pieces',
            'weapons',
            'buddies',
            'hunters',
            'visageCores',
            'visageInks',
            'monsters',
        ];
        for (const kind of kinds) {
            const idx = this.reverseIndex[kind];
            const entries = this.catalog[kind];
            for (const [id, loc] of Object.entries(entries)) {
                idx.set(normalizeKey(id), id);
                if (loc.pt)
                    idx.set(normalizeKey(loc.pt), id);
                if (loc.en)
                    idx.set(normalizeKey(loc.en), id);
            }
            const aliases = this.catalog.aliases[kind] ?? {};
            for (const [aliasKey, targetId] of Object.entries(aliases)) {
                idx.set(normalizeKey(aliasKey), targetId);
            }
        }
    }
    /** Resolves PT text, EN text, alias, or slug into the canonical entity ID. */
    resolveId(kind, input) {
        const key = normalizeKey(input);
        if (!key)
            return null;
        const direct = this.reverseIndex[kind].get(key);
        if (direct)
            return direct;
        // Also check if already an exact key
        if (Object.prototype.hasOwnProperty.call(this.catalog[kind], input)) {
            return input;
        }
        return null;
    }
    /** Returns the localized string with automatic PT -> EN (or EN -> PT) fallback. */
    text(entry, lang = 'pt', fallbackId) {
        const pt = entry?.pt?.trim() || null;
        const en = entry?.en?.trim() || null;
        if (lang === 'pt') {
            if (pt)
                return { value: pt, langUsed: 'pt', isFallback: false };
            if (en)
                return { value: en, langUsed: 'en', isFallback: true };
            return { value: fallbackId ?? '', langUsed: 'en', isFallback: true };
        }
        if (en)
            return { value: en, langUsed: 'en', isFallback: false };
        if (pt)
            return { value: pt, langUsed: 'pt', isFallback: true };
        return { value: fallbackId ?? '', langUsed: 'pt', isFallback: true };
    }
    /** Translates an entity by kind and ID. */
    entity(kind, id, lang = 'pt') {
        const loc = this.catalog[kind]?.[id];
        return this.text(loc, lang, id);
    }
    /** Translates a built-in glossary term (slot, element, weaponType, mode, scenario, profile). */
    term(group, key, lang = 'pt') {
        const table = group === 'slot'
            ? SLOT_GLOSSARY
            : group === 'element'
                ? ELEMENT_GLOSSARY
                : group === 'weaponType'
                    ? WEAPON_TYPE_GLOSSARY
                    : group === 'mode'
                        ? MODE_GLOSSARY
                        : group === 'scenario'
                            ? SCENARIO_GLOSSARY
                            : PROFILE_GLOSSARY;
        return this.text(table[key], lang, key).value;
    }
    /** Formats a solved build in PT-BR or EN and lists every automatic fallback used. */
    formatBuild(result, lang = 'pt') {
        const fallbacksUsed = [];
        const track = (kind, id) => {
            const t = this.entity(kind, id, lang);
            if (t.isFallback)
                fallbacksUsed.push({ kind, id, value: t.value, langUsed: t.langUsed });
            return t;
        };
        const piecesBySlot = {};
        for (const slot of SLOT_ORDER) {
            const pid = result.piecesBySlot[slot];
            piecesBySlot[slot] = {
                id: pid,
                slotLabel: this.term('slot', slot, lang),
                name: track('pieces', pid),
            };
        }
        const skills = result.skills.map(([sid, level]) => ({
            id: sid,
            level,
            name: track('skills', sid),
        }));
        return {
            lang,
            hunter: track('hunters', result.hunterId),
            mode: this.term('mode', result.mode, lang),
            scenario: this.term('scenario', result.scenario, lang),
            profile: this.term('profile', result.profile, lang),
            weapon: track('weapons', result.weapon.id),
            weaponType: this.term('weaponType', result.weapon.type, lang),
            weaponElement: result.weapon.element ? this.term('element', result.weapon.element, lang) : null,
            piecesBySlot,
            visageCore: result.evaluation.visageCoreId
                ? track('visageCores', result.evaluation.visageCoreId)
                : null,
            visageInk: track('visageInks', result.evaluation.visageInkId),
            buddy: track('buddies', result.evaluation.buddyId),
            skills,
            metrics: {
                damage: result.evaluation.damage,
                physDamage: result.evaluation.physDamage,
                elemDamage: result.evaluation.elemDamage,
                affinityPct: +(result.evaluation.affinity * 100).toFixed(2),
                ehp: result.evaluation.ehp,
            },
            fallbacksUsed,
        };
    }
}
//# sourceMappingURL=translator.js.map
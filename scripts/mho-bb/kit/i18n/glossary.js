export const SLOT_ORDER = ['head', 'chest', 'arms', 'waist', 'legs'];
export const SLOT_GLOSSARY = {
    head: { pt: 'Elmo', en: 'Head' },
    chest: { pt: 'Armadura', en: 'Chest' },
    arms: { pt: 'Braçadeiras', en: 'Arms' },
    waist: { pt: 'Cinturão', en: 'Waist' },
    legs: { pt: 'Grevas', en: 'Legs' },
};
export const ELEMENT_GLOSSARY = {
    fogo: { pt: 'Fogo', en: 'Fire' },
    agua: { pt: 'Água', en: 'Water' },
    raio: { pt: 'Raio', en: 'Thunder' },
    gelo: { pt: 'Gelo', en: 'Ice' },
    dragao: { pt: 'Dragão', en: 'Dragon' },
};
export const WEAPON_TYPE_GLOSSARY = {
    arco: { pt: 'Arco', en: 'Bow' },
    espadao: { pt: 'Espadão', en: 'Great Sword' },
    'fuzilarco-pesado': { pt: 'Fuzilarco Pesado', en: 'Heavy Bowgun' },
    'espada-longa': { pt: 'Espada Longa', en: 'Long Sword' },
    'duplas-laminas': { pt: 'Duplas-lâminas', en: 'Dual Blades' },
    lanca: { pt: 'Lança', en: 'Lance' },
    martelo: { pt: 'Martelo', en: 'Hammer' },
    serralamina: { pt: 'Serralâmina', en: 'Charge Blade' },
};
export const MODE_GLOSSARY = {
    geral: { pt: 'Geral', en: 'General' },
    radiant: { pt: 'Radiante', en: 'Radiant' },
};
export const SCENARIO_GLOSSARY = {
    theoretical: { pt: 'Teórico (uptime 100%)', en: 'Theoretical (100% uptime)' },
    solo: { pt: 'Realista Solo', en: 'Realistic Solo' },
    coop: { pt: 'Realista Coop', en: 'Realistic Co-op' },
};
export const PROFILE_GLOSSARY = {
    max: { pt: 'DPS máximo', en: 'Max DPS' },
    comfort: { pt: 'Conforto', en: 'Comfort' },
    noHeavy: { pt: 'Sem condicionais pesados', en: 'No heavy conditionals' },
};
export function normalizeKey(input) {
    return input
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}
export function slugify(input) {
    return normalizeKey(input).replace(/\s+/g, '-');
}
const ELEMENT_MAP = {
    fogo: 'fogo',
    fire: 'fogo',
    agua: 'agua',
    water: 'agua',
    raio: 'raio',
    thunder: 'raio',
    lightning: 'raio',
    gelo: 'gelo',
    ice: 'gelo',
    frost: 'gelo',
    dragao: 'dragao',
    dragon: 'dragao',
};
const WEAPON_TYPE_MAP = {
    arco: 'arco',
    bow: 'arco',
    espadao: 'espadao',
    'great sword': 'espadao',
    greatsword: 'espadao',
    'fuzilarco pesado': 'fuzilarco-pesado',
    'heavy bowgun': 'fuzilarco-pesado',
    'espada longa': 'espada-longa',
    'long sword': 'espada-longa',
    longsword: 'espada-longa',
    'duplas laminas': 'duplas-laminas',
    'dual blades': 'duplas-laminas',
    lanca: 'lanca',
    lance: 'lanca',
    martelo: 'martelo',
    hammer: 'martelo',
    serralamina: 'serralamina',
    'charge blade': 'serralamina',
    'lamina de carga': 'serralamina',
};
export function normalizeElement(input) {
    if (!input)
        return null;
    return ELEMENT_MAP[normalizeKey(input)] ?? null;
}
export function normalizeWeaponType(input) {
    if (!input)
        return null;
    return WEAPON_TYPE_MAP[normalizeKey(input)] ?? null;
}
/** Weapons capable of Guard (enables Defesa Ofensiva and Lord of the Storm ink). */
export const GUARD_WEAPON_TYPES = new Set([
    'lanca',
    'espadao',
    'fuzilarco-pesado',
    'serralamina',
]);
//# sourceMappingURL=glossary.js.map
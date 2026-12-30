/**
 * Utilitários puros de UI/busca do Painel MHO (ES Module, zero dependências).
 * Podem ser importados por scripts CLI em Node/Bun e testados com `node --test`.
 */

/** @typedef {"cacadores" | "build" | "presets" | "time" | "season"} TabId */
/** @typedef {"all" | "novo" | "cat" | "patch"} SeasonGroup */

/** @type {ReadonlySet<string>} */
export const VALID_TABS = new Set(["cacadores", "build", "presets", "time", "season"]);

/** @type {Readonly<Record<string, string>>} */
export const SEARCH_SYNONYMS = Object.freeze({
  fire: "fogo",
  ice: "gelo",
  water: "agua",
  thunder: "raio",
  lightning: "raio",
  dragon: "dragao",
  bow: "arco",
  ls: "espada longa",
  katana: "espada longa",
  gs: "espadao",
  db: "duplas",
  lance: "lanca",
  hammer: "martelo",
  hbg: "fuzilarco",
  cb: "lamina de carga",
  team: "time",
  season: "temporada",
  build: "solver"
});

/**
 * Normaliza texto para comparação insensível a acentos e caixa.
 * @param {string} value
 * @returns {string}
 */
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Expande sinônimos EN e abreviações de armas do MHO para o termo PT-BR do painel.
 * @param {string} query
 * @returns {string}
 */
export function expandSearchSynonym(query) {
  const key = normalizeText(query);
  return SEARCH_SYNONYMS[key] ?? String(query ?? "").trim();
}

/**
 * Valida se uma string é um identificador de aba válido.
 * @param {string} value
 * @returns {value is TabId}
 */
export function isValidTabId(value) {
  return VALID_TABS.has(String(value ?? ""));
}

/**
 * Formata um número inteiro no padrão pt-BR (separador de milhar ".").
 * @param {number} value
 * @returns {string}
 */
export function formatIntBR(value) {
  return Math.round(Number(value) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Formata a diferença percentual com sinal e vírgula decimal (pt-BR).
 * @param {number} actual
 * @param {number} reference
 * @returns {string}
 */
export function formatSignedPctBR(actual, reference) {
  if (!reference) return "0,0%";
  const pct = ((actual - reference) / reference) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1).replace(".", ",")}%`;
}

/**
 * Arredonda afinidade para 1 casa decimal evitando ruído IEEE 754.
 * @param {number} value
 * @returns {number}
 */
export function roundAffinity1(value) {
  return Math.round(Number(value) * 10) / 10;
}

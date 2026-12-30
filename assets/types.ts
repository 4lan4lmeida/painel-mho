/**
 * Painel MHO — schema do export JSON, schemaVersion 3 (v5.76, 29/12/2026).
 * v5.75: auditoria #12 da v5.74 — (1) EHP novo: Reforço de Vida
 * (+10/+20/+30 antes do corte do Surto) e Bênção pelo valor
 * esperado (chance × redução) entram na conta, e o +50 de Defesa da
 * Desesperança protege só o segmento da barra até 61 de Vida (Surto
 * Lv1 não parece mais tanque que Surto Lv0); (2) critério de
 * comfort novo: sem Desesperança e sem Surto, ou remoção da
 * Desesperança/queda do Surto vs máximo com EHP maior, ou EHP pelo
 * menos 5% maior que o do máximo — "+2 de defesa" mantendo
 * Desesperança + Surto não qualifica mais; condition.comfortBasis
 * declara a via; (3) solverConfig ganha acumuloRule/canonicalPool
 * nas interfaces (já iam no export), HunterMode.buddy? removido e
 * comentários defasados corrigidos; (4) skills[] do matchup em
 * ordem determinística (nível desc, nome asc) e os quatro carimbos
 * do Oráculo alinhados numa rodada só. Danos máximos intactos;
 * schemaVersion segue 3.
 * v5.74: motor do auditor (mho-muse-engine) portado para dentro do
 * painel — pool canônico, ordem de slots, matchup do Predestinado,
 * re-otimização exata do Main e auditExport como segunda camada do
 * gatekeeper; schema e números idênticos aos da v5.73.
 * v5.73: auditorias #10 (frontier/matchup/squadCross) e #11 (meta,
 * solverConfig, oracle, hunters, pieces, buddies) da v5.72 — (1)
 * pool canônico do solver: 21 clones S1 com habilidades idênticas à
 * base R14 (aliasOf) fora da busca (273 peças canônicas de 294
 * equipáveis; 6 aliases de habilidades vazias ficam, sem herdar
 * stats) e distinção da fronteira por canonicalId — comfort não
 * duplica mais o max trocando a peça PT-BR pelo clone EN; (2)
 * comfort = sem Desesperança e sem Surto OU EHP maior que o do
 * máximo (FrontierEntry.maxEhp, condition.surtoLevel/ehp), e
 * noHeavy referencia o comfort livre de pesados
 * (referencesProfile); (3) matchup do Predestinado: visagem
 * derivada do variantElement, arma S1 compartilhada por
 * (tipo, elemento) fora do pre-s1 quando há stats publicados (Água:
 * Radiant Dual Threat R15) e todas as fraquezas publicadas testadas
 * (vence o maior dano); (4) pieceIds sempre na ordem canônica de
 * slots; (5) squadCross com Main re-otimizado pela busca exata
 * branch-and-bound sob os buffs do time e members[].piecesBySlot;
 * (6) attribution.skills com inactive/inactiveNote para skill
 * modelada desligada no contexto; (7) affinity/passiveMult
 * arredondados; (8) s1WeaponSource com afinidades conferidas em
 * 29/12, weaponNote referenciando s1WeaponHunters (15), Carve
 * Master normalizada para Mestre da Extração, campo buddy órfão do
 * Luka removido, Acúmulo calibrado para Luka/Stylia/Madelyn/Rhodes
 * e coverage.canonicalPoolPieces no Oráculo re-rodado sobre o pool
 * canônico. schemaVersion segue 3.
 * v5.72: auditoria #9 da v5.71 + armas das fotos do Alan — (1) Instinto
 * de Caça modeled: false (gatilho fora do loop, nunca entra na conta
 * de dano por golpe): fora de rotationProfiles.skillShare e de
 * conditionalBuffs, uptimeGroup: null em catalog.skills; (2) desempate
 * determinístico final (penalidade → build documentada → defesa total
 * → soma de skills não modeladas → ordem lexicográfica dos pieceIds):
 * Oráculo realista re-rodado 32/32 idênticos, tieOnly: 0; (3) janela
 * pré-S1 citada como pre-s1 em meta.oracle.matchup.method e na nota de
 * Armas; (4) OptimalRealistic.reason.visageInkWindow explicita a queda
 * da tinta (uInk 0,8); (5) Acúmulo de Energização calibrado para
 * Duplas-lâminas (Keres/Haze 0,25, Raya 0,2 solo); (6) inactiveNote do
 * trio nomeia Desesperança/Destemido/Impecável; (7)
 * MarginalGain.rows[].equipImmediately espelha gainPct > 0 por linha;
 * (8) solverConfig.logicVersion curto. Armas: 15 caçadores com arma
 * R15 da S1 (stats/afinidade da fonte MHOBuilds S1 lida em
 * 26–29/12/2026; gatekeeper confere contra a tabela publicada e Apex
 * da S0 1040/520/0%); só o Predestinado mantém a S0 marcada (sem arma
 * S1 de Fuzilarco Pesado de Fogo obtível na janela atual).
 * schemaVersion segue 3.
 * v5.71: auditoria #8 da v5.70 — (1) skill condicional desligada no
 * contexto (Sentido/Frenesi Radiante fora do Radiante, Instinto de
 * Caça fora da conta por golpe, Impecável suprimido por Desesperança/
 * Destemido maior) sai em conditionalBuffs com inactive: true,
 * effectiveFactorRealistic: 0 e inactiveNote, e fora de
 * reason.lostConditions; (2) marginalGain sem troca isolada positiva
 * traz requiresBundleSwap: true, equipImmediately: false e
 * smallestPositiveBundle (menor bloco para forjar e equipar junto;
 * null sem bloco positivo) — rank 1 negativo não é prioridade de
 * equipar; (3) Acúmulo de Energização calibrado por caçador em
 * bySkillByHunter pelo consumo de vigor do kit (solo 0,2–0,4),
 * optimalRealistic recalculado e Oráculo realista re-rodado;
 * (4) nota de conflito Defesa Ofensiva/Reforço de Contra só cita o
 * Acúmulo quando ele está na build teórica; (5)
 * overrides.bySkillByHunter só com skills presentes na build;
 * (6) skill de núcleo (uptime ≥ 0,85) com nota de núcleo contínuo;
 * (7) marginalGain: null quando a build realista é a mesma da
 * teórica. schemaVersion segue 3.
 * v5.70: auditoria #7 da v5.68 — (1) arma S1 por tipo/elemento:
 * Ryunosuke usa a Radiant Wyvern Blade “Blood” R15 (Espada
 * Longa/Fogo, compartilhada com a Midori); (2) janela pré-S1 renomeada
 * dia-1 → pre-s1 ("dia-1" é a onda do Dia 1 da S1) e janela atual
 * (ondas dia-1 + segunda-onda, 275 peças, calculada ao vivo; a matriz
 * guardada segue pre-s1/apex/r17 = 528); (3) ponto fraco fora da
 * partição de tipos de golpe (5 tipos somam 1,0; Sequência/Exploração
 * de Ponto Fraco com share 1, só uWeak, sem coef. 4) e coreShare das
 * skills de núcleo (Golpe Perfurante do Luka 0,92; Disparo Potente
 * Energizado da Madelyn 0,85); (4) meta.oracle.matchup.tieDetails;
 * (5) coverage com catalogPieces 296 ≠ usablePoolPieces 294 e
 * combinationsEnumerated da fronteira somando os 2 perfis nos dois
 * blocos; (6) isNewSet true nas peças S1 de conjuntos novos.
 * schemaVersion segue 3; os números mudam onde o conserto exige.
 * v5.68: refatoração do types.ts e do schema (auditoria #6, seções 1 e
 * 2; os opcionais da seção 3 ficam para a schemaVersion 4). Nenhum
 * número muda: (1) Attribution.scenario declara o modelo da ablação
 * (theoretical no ótimo e na fronteira, solo no optimalRealistic);
 * (2) fim da triplicação — marginalGain só em OptimalRealistic e
 * frontier[max] é referência (ref) ao ótimo teórico, sem repetir
 * build nem attribution; (3) Preset.piecesBySlot travado como
 * Partial<Record<Slot, string>>, com opções da fonte em
 * alternativePiecesBySlot (preset S1 do Rhodes: dois elmos);
 * (4) OracleInfo com mode explícito — full (teórico e realista,
 * enumeração completa) e sampled (fronteira e matchup, subconjuntos
 * determinísticos, sem falsa impressão de prova exaustiva global);
 * (5) sem tipos abertos nem interseções (Catalog.history e
 * divergenceDetails tipados, Hunter.alvos com set?/note? explícitos);
 * (6) SolvedBuildCore com os 14 campos das builds resolvidas;
 * (7) FrontierProfile como união discriminada por profile;
 * (8) piecesBySlot Record<Slot, string> nas builds resolvidas
 * (Partial só em Preset); (9) kitMultipliers.physical estruturado
 * {multiplier, conditional?}; (10) enums fechados (Rarity,
 * HunterClass, origin e kind do squadCross, squadShare tupla de 4).
 * v5.67: calculated.matchup — otimização por monstro-alvo e janela
 * (528 ótimos exatos: 16 caçadores x 11 monstros x
 * pre-s1/apex/r17 (janela dia-1 na v5.67, renomeada na v5.70); fraqueza publicada, razão físico/elemental premissa
 * do painel com ratioPublished false), meta.oracle.matchup, armas com
 * season S0/S1 (build calculada não usa arma S0 havendo S1 publicada;
 * Midori/Pepper/Keres/Freya/Rhodes com arma R15) e correção do
 * attribution.damage (bug v5.66: 397 divergências barradas).
 * v5.66: calculated.frontier — fronteira DPS × Conforto (32 × 3 perfis
 * distintos max/comfort/noHeavy, perda vs máximo e withinLossCap),
 * attribution (ablação por peça/skill) e marginalGain (ganho de forjar
 * cada peça seguinte) por build, meta.oracle.frontier (64/64) e
 * definições de fronteira/inventário no solverConfig.
 * v5.65: calculated.optimalRealistic — segundo passe do solver
 * otimizando direto para o perfil solo (32, ao lado do teto teórico,
 * com delta e reason), meta.oracle.realistic (Oráculo sob o perfil
 * solo, 32/32) e validação pré-export cobrindo os dois.
 * v5.64: Damage Share (solverConfig.rotationProfiles, premissa do
 * painel), co-otimização Main + suportes no squadCross (geral + radiant,
 * Amigo sem repetir, SR de esquadrão, aéreo só Pepper, buffsApplied com
 * appliedTo/affectsSelf), uBuddy e bySkill por caçador no realista,
 * assumptions enxuto e noKitCondDamage (renomeado de noCondDamage).
 * v5.62: meta.oracle (Oráculo de Força Bruta) — método, cobertura, data
 * da última enumeração completa offline e divergências (0 esperado).
 *
 * Regras do schema:
 * - Toda arma/skill citada referencia catalog.weapons/catalog.skills por id.
 * - Stats e nomes só onde publicados; sem fonte, o campo é null (nunca
 *   traduzido ou estimado por conta própria). namePt/nameEn só com nome
 *   publicado no mesmo grau.
 * - Datas em ISO-8601 com fuso (opensAt/startsAt/endsAt). Texto como
 *   "24 dez" é só exibição gerada no front-end e não existe no modelo.
 * - Nenhum metadado de UI no modelo (hay, go, icon, open, line1/line2,
 *   badge, deadline são gerados na tela).
 * - damage é o teto teórico (uptime 1.0 com Damage Share da rotação);
 *   realisticDamage usa o perfil de uptime solo de meta.solverConfig
 *   (uBuddy + bySkill por caçador), mesma build sem re-otimizar —
 *   premissa do painel, não dado publicado. Por build, assumptions só
 *   traz conditionalBuffs (share × uptime) e overrides específicos.
 * - calculated.optimalRealistic re-otimiza direto para o perfil solo:
 *   damage ≤ teto teórico e ≥ realisticDamage da build teórica, com
 *   reason (condições perdidas, trocas e resumo).
 * - calculated.frontier: 3 perfis distintos por caçador/modo da mesma
 *   busca exata. max é referência ao ótimo teórico (ref), sem repetir
 *   a build. comfort = melhor build diferente do máximo que cumpre
 *   uma destas (auditoria #12): sem Desesperança e sem Surto; ou
 *   removeu a Desesperança do máximo ou caiu o nível de Surto vs
 *   máximo com EHP maior que o do máximo; ou EHP pelo menos 5%
 *   maior que o do máximo (quando o máximo carrega Desesperança ou
 *   Surto). condition.comfortBasis declara a via e maxEhp é o EHP
 *   do máximo (teto de perda de 3% em withinLossCap; fora do teto
 *   entra a mais próxima, perda real). EHP: Vida máx. = (100 +
 *   Reforço de Vida +10/+20/+30) × fator do Surto, Defesa por
 *   segmento (Desesperança +50 só até 61 de Vida) e Bênção pelo
 *   valor esperado — fórmula completa em
 *   meta.solverConfig.ehpModel. noHeavy = zero nível dos
 *   condicionais pesados do solverConfig.
 * - attribution é ablação (não partição: soma passa de 100%) e
 *   scenario declara o modelo (theoretical/solo); marginalGain ordena
 *   o farm do maior ganho isolado para o menor e mora só em
 *   OptimalRealistic (null se a build não muda) e nos perfis
 *   comfort/noHeavy da fronteira; sem troca isolada positiva,
 *   requiresBundleSwap marca que o caminho é o smallestPositiveBundle,
 *   não equipar o rank 1.
 */

export type ElementName = "Fogo" | "Raio" | "Água" | "Gelo" | "Dragão";
export type Mode = "geral" | "radiant";
export type Slot = "head" | "chest" | "arms" | "waist" | "legs";
export type Rarity = "SSR" | "SR";
export type HunterClass = "Assalto" | "Disruptor" | "Suporte";
/** Modelo em que a ablação da Attribution rodou (auditoria #6). */
export type AttributionScenario = "theoretical" | "solo";
export type IsoDateTime = string; // ISO-8601 com fuso, ex.: "2027-01-21T23:59:00-03:00"

export interface MhoExport {
  meta: Meta;
  catalog: Catalog;
  calculated: Calculated;
}

export interface Meta {
  app: "Painel MHO";
  schemaVersion: 3;
  appVersion: string | null;
  exportedAt: IsoDateTime;
  counts: {
    hunters: number; // 17
    pieces: number; // 296 (245 R14 + 51 S1)
    buddies: number; // 18
    events: number;
    weapons: number;
    skills: number;
    optimals: number; // 32
    optimalRealistic: number; // 32
    frontier: number; // 32 (cada um com max por referência + comfort + noHeavy)
    matchup: number; // 528 (16 caçadores x 11 monstros x pre-s1/apex/r17)
    presets: number;
    season1Presets: number;
    squadCross: number; // 32 (16 principais × geral/radiant)
    painelPresetsOmitted: number; // 32, gerados em runtime de calculated.optimals
  };
  solverConfig: SolverConfig;
  oracle: OracleInfo;
  pipeline: PipelineInfo;
  types: { file: string; downloadName: string; note: string };
  notes: string[];
  sourceHierarchy: string[];
  /** Fontes autorizadas da checagem de atualização (v5.69), da mesma
   *  lista que o fetch de notas de patch usa. O MHODB entra só com
   *  purpose "checagem de atualização" e notFor completo — nunca é
   *  origem de preset, build, dano ou skill, e fica fora da
   *  sourceHierarchy de dados. */
  sources: AuthorizedSource[];
}

export interface AuthorizedSource {
  id: string; // "gamewith-pt-br" | "mhodb"
  name: string;
  url: string; // https, ex.: "https://mhodb.com/pt-br/updates/"
  authorized: true;
  purpose: "checagem de atualização";
  /** Usos proibidos; no MHODB: ["preset", "build", "dano", "skill"]. */
  notFor: Array<"preset" | "build" | "dano" | "skill">;
  note: string;
}

/**
 * Oráculo de Força Bruta: solver otimizado (poda de dominância de Pareto,
 * branch-and-bound, cache por assinatura) comparado à enumeração
 * exaustiva sem podas sobre o mesmo pool. Completa offline a cada patch;
 * na página, subconjuntos com semente fixa na autoverificação.
 * mode declara a cobertura (auditoria #6): "full" = enumeração completa
 * do pool utilizável; "sampled" = subconjuntos determinísticos
 * (7 peças/slot) — prova nos subconjuntos, NÃO exaustiva global.
 */
export interface OracleDivergence {
  hunterId: string;
  hunter: string;
  mode: Mode;
  /** theoretical | realistic | comfort | noHeavy | matchup. */
  profile: string;
  solverDmg: number | null;
  exhaustiveDmg: number | null;
  solverPieces: string[];
  exhaustivePieces: string[];
  solverBuddy?: string | null;
  exhaustiveBuddy?: string | null;
  /** Empate de dano com peças diferentes (não é perda de otimalidade). */
  tieOnly?: boolean;
  error?: string | null;
  /** Só no matchup: contexto da comparação. */
  monster?: string;
  window?: string;
  trapSkill?: string;
}

interface OracleProofBase {
  method: string;
  identical: number;
  total: number;
  divergences: number; // 0 esperado; divergência barra o export
  divergenceDetails: OracleDivergence[];
}

/** Prova exaustiva no pool utilizável completo (teórico e realista). */
export interface OracleFullProof extends OracleProofBase {
  mode: "full";
  lastFullRunAt: IsoDateTime;
  /** Empates de dano com peças diferentes. O desempate determinístico
   *  final (auditoria #9, v5.72) zerou o empate antigo do Ouyang
   *  geral: tieOnly: 0 no teórico e no realista. */
  tieOnly?: number;
  tieDetails?: {
    hunterId: string;
    hunter: string;
    mode: Mode;
    damage: number;
    solverPieces: string[];
    exhaustivePieces: string[];
    solverBuddy: string | null;
    exhaustiveBuddy: string | null;
    tieBreak: string;
  }[];
  coverage: {
    huntersModes: number; // 32 (16 caçadores × geral/Radiante)
    catalogPieces: number; // 296 peças no catálogo
    usablePoolPieces: number; // 294 equipáveis (2 sem slot fora do pool)
    /** 273: pool de busca após deduplicar 21 clones S1 de skills idênticas (auditoria #11). */
    canonicalPoolPieces: number;
    combinationsEnumerated: number; // soma das combinações do pool utilizável
    exhaustiveLeaves: number;
  };
}

/**
 * Prova nos perfis restritos da fronteira (comfort/noHeavy com
 * restrições e builds proibidas vs exaustiva sob as mesmas restrições),
 * em subconjuntos determinísticos — mode "sampled" explícito.
 */
export interface OracleFrontierProof extends OracleProofBase {
  mode: "sampled";
  lastRunAt: IsoDateTime;
  coverage: {
    huntersModes: number; // 32
    profilesPerHunterMode: number; // 2 (comfort + noHeavy)
    piecesPerSlot: number; // 7
    /** Soma os 2 perfis por subconjunto (convenção única, auditoria #7). */
    combinationsEnumerated: number;
  };
}

/**
 * Prova no matchup (monstro x janela x trava vs exaustiva sob o mesmo
 * alvo/janela), em subconjuntos determinísticos — mode "sampled".
 * Empate de dano com peças diferentes conta em tieOnly; divergência é
 * só dano diferente.
 */
export interface OracleMatchupProof extends OracleProofBase {
  mode: "sampled";
  lastRunAt: IsoDateTime;
  coverage: {
    huntersModes: number; // 32
    piecesPerSlot: number; // 7
    combinationsEnumerated: number;
  };
  tieOnly: number; // empate de dano, peças diferentes
  /** Qual caçador/monstro empatou (auditoria #7), um por tieOnly. */
  tieDetails: OracleTieDetail[];
}

export interface OracleTieDetail {
  hunterId: string;
  hunter: string;
  mode: Mode;
  monster: string;
  window: string;
  trapSkill: string;
  damage: number;
  solverPieces: string[];
  exhaustivePieces: string[];
  solverBuddy: string | null;
  exhaustiveBuddy: string | null;
  /** Desempate determinístico conferido nos dois lados. */
  tieBreak: string;
}

export interface OracleInfo extends OracleFullProof {
  /** Mesma prova completa otimizando direto para o perfil solo. */
  realistic: OracleFullProof;
  frontier: OracleFrontierProof;
  matchup: OracleMatchupProof;
  pageSubsets: {
    method: string;
    seed: number;
    piecesPerSlot: number;
    subsets: number; // 32
    huntersModes: string;
    combinationsEnumerated: number;
    /** Subconjuntos da página no perfil solo (optimalRealistic). */
    realistic: {
      subsets: number; // 32
      huntersModes: string;
      combinationsEnumerated: number;
    };
    /** Subconjuntos da página nos perfis restritos da fronteira. */
    frontier: {
      subsets: number; // 32
      huntersModes: string;
      profilesPerSubset: number; // 2
      combinationsEnumerated: number;
    };
    /** Subconjuntos da página no matchup (monstro x janela x trava). */
    matchup: {
      subsets: number; // 32
      huntersModes: string;
      combinationsEnumerated: number;
    };
  };
}

export interface SolverConfig {
  logicVersion: string;
  stacking: string;
  /** critFísico = 1 + afinidade × critPhysicalBonus (hipótese não provada). */
  critPhysicalBonus: number;
  critPhysicalNote: string;
  critElemental: string;
  affinityCap: [number, number];
  elementalDamageUp: {
    geral: number[]; // Mais Dano do elemento por nível, monstro normal
    radiant: number[]; // idem, monstro Radiante
    flatElemAtkAtMaxLevel: number;
    note: string;
  };
  skillScales: { F31: number[]; F37: number[]; F16: number[]; F20: number[] };
  /** Fração do 4p clássico por elemento; fonte única de factors é catalog.visages.inks. */
  elementalInks: Record<ElementName, number>;
  elementalInksNote: string;
  /** Tintas compostas S1 (Unyielding Destroyer, Lord of the Storm), factors [5, 20, 10]. */
  compositeElementalInks: {
    inkId: string | null;
    name: string;
    element: ElementName | null;
    factors: number[];
    guardOnly: boolean;
    calculation: string;
  }[];
  forceInk: { factors: [number, number]; note: string };
  kitMultipliers: {
    elemental: Record<string, number>;
    /** Multiplicador e flag condicional separados (auditoria #6). */
    physical: Record<string, { multiplier: number; conditional?: boolean }>;
  };
  passiveCapsPct: {
    elem20: number;
    aff25: number;
    elem15Cond: number;
    keepsake50Factor: number;
  };
  buddyBoostsConsidered: string[];
  /** Damage Share: pct efetivo = pct da tabela × share × uptime. */
  rotationProfiles: {
    premise: string;
    hitTypes: RotationHitType[];
    /** Skill fora do mapa tem share 1 (buff global). */
    skillShare: Record<string, { types: RotationHitType[]; coef: number }>;
    globalShareNote: string;
    /** Perfil por caçador (17, incl. Yumia sem número); published false. */
    profiles: Record<string, RotationProfile>;
  };
  uptimeProfiles: {
    premise: string;
    theoretical: 1.0;
    solo: UptimeProfile;
    coop: UptimeProfile;
    /** Como catalog.skills[].uptimeGroup mapeia para os fatores acima. */
    groups: string;
    /** Desesperança × Surto Lv3: sinergia intencional documentada. */
    desperancaRule: string;
    coreKitRule: string;
    /** Acúmulo de Energização calibrado por caçador (bySkillByHunter). */
    acumuloRule: string;
    buddyRule: string;
    bentoUptimeDefault: number;
  };
  squadShare: [number, number, number, number]; // pesos 45/25/15/15 (companheiros por dano ajustado)
  squadShareNote: string;
  search: {
    algorithm: string;
    dominancePruning: string;
    /** Pool canônico: 273 peças após deduplicar 21 clones S1 idênticos. */
    canonicalPool: string;
    numericVectors: string;
    factoredOutsidePieceLoop: string[];
    leafCache: string;
    oracle: string;
    /** Segundo passe otimizando direto para o perfil solo (v5.65). */
    optimalRealistic: string;
    squadCross: string;
    /** Fronteira DPS × Conforto: 3 perfis distintos da busca exata (v5.66). */
    frontier: string;
    /** Trava de peças forjadas + monstros excluídos, estado salvo validado. */
    inventory: string;
    /** Ganho marginal por peça seguinte (prioridade de farm). */
    marginalGain: string;
    /** Atribuição de dano por ablação de peça/skill. */
    attribution: string;
    /** Otimização por monstro-alvo e janela (v5.67). */
    matchup: string;
  };
  /** Matchup + cronograma (v5.67): premissa da razão, janelas e travas. */
  matchup: {
    premise: string;
    ratioByWeaknessMatch: {
      inWeakness: string; // "1:2"
      peProfileInWeakness: "elemental";
      outsideWeakness: string; // "2:1"
      peProfileOutsideWeakness: "fisico";
    };
    windows: {
      id: MatchupWindowId;
      label: string;
      opensAt: IsoDateTime | null;
      waves: string[] | null;
      poolPieces: number; // peças equipáveis na janela
      note: string;
    }[];
    trapSkills: { skill: string; label: string; levels: number[] }[];
    weaponNote: string;
  };
  /** Regra de temporada das armas nas builds calculadas (v5.67). */
  weapons: {
    seasonRule: string;
    s1WeaponHunters: string[]; // 15: midori, luka, keres, pepper, arkaya, pyro, rhodes, haze, freya, stylia, raya, madelyn, ouyang, ryunosuke, luxheart
    s1WeaponSource: string;
    noS1WeaponNote: string;
  };
  frontierProfiles: { id: FrontierProfileId; label: string }[];
  comfortLossCapPct: number; // 3
  /** Critério de conforto da auditoria #12 (três vias, comfortBasis). */
  comfortCriterion: string;
  /** Fórmula do EHP: Reforço de Vida, segmentos de Defesa, Bênção. */
  ehpModel: string;
  heavyConditionalSkills: string[];
  inventoryStorageKey: string;
  excludedSeason0: string[];
  unmodeled: string[];
}

export interface UptimeProfile {
  uWeak: number;
  uInk: number;
  uCond: number;
  /** Janela de 10 s do bônus do portador; teto teórico usa 1. */
  uBuddy: number;
  bySkill: Record<string, number>;
  /** Por caçador: skill de núcleo de kit (Luka/Madelyn) e calibração
   *  de Acúmulo de Energização pelo consumo de vigor do kit nos 16
   *  caçadores com dano (ver solverConfig.uptimeProfiles.acumuloRule). */
  bySkillByHunter: Record<string, Record<string, number>>;
}

/* Ponto fraco é eixo ortogonal e não é tipo de golpe (auditoria #7):
 * Sequência/Exploração de Ponto Fraco têm share 1, só uWeak. */
export type RotationHitType =
  | "basico" | "energizado" | "contra" | "ruptura" | "suprema";

export interface RotationProfile {
  /** Fração do dano por tipo de golpe; os 5 tipos somam 1. */
  shares: Record<RotationHitType, number>;
  /** Share próprio da skill de núcleo de kit (Luka 0,92; Madelyn
   *  0,85), fora da fração de um tipo de golpe só; null sem núcleo. */
  coreShare: Record<string, number> | null;
  basis: string;
  published: false; // premissa do painel, não dado publicado
  source: string;
}

export interface PipelineInfo {
  rawData: { description: string; locations: string[]; updateRule: string };
  overrides: { description: string; locations: string[]; rule: string };
  gatekeeper: string;
  cadence: { daily: string; weekly: string };
}

export interface Catalog {
  hunters: Hunter[];
  pieces: Piece[];
  buddies: Buddy[];
  teams: Record<string, string[]>; // principal -> 3 companheiros
  teamRoles: Record<string, Record<string, string>>;
  gameplay: Record<string, GameplayNote>;
  events: GameEvent[];
  visages: { cores: VisageCore[]; inks: VisageInk[] };
  season1: Season1;
  history: {
    damageByVersion: { versions: string[]; rows: HistoryDamageRow[] };
  };
  weapons: Weapon[];
  skills: Skill[];
  unmappedPieces: string[]; // ids de peças sem slot publicado
}

export interface HistoryDamageRow {
  hunter: string; // hunterId
  name: string;
  /** Um dano por versão de damageByVersion.versions, na mesma ordem. */
  geral: number[];
  radiant: number[];
}

export type SquadBuffKind =
  | "affinity" | "elementDamage" | "monsterDamageTaken" | "shield" | "heal" | "buff";

export interface SquadBuff {
  kind: SquadBuffKind;
  /** Percentual publicado; null = efeito qualitativo sem percentual único. */
  pct: number | null;
  element: ElementName | null;
  target: string; // "squad" | "squadExceptSelf" | "fireHunters" | "rhodes" | "monster" | ...
  /** Explícito (v5.64): Arkaya recebe os próprios +10%; Keres/Ryunosuke não. */
  affectsSelf: boolean;
  note: string;
}

export interface HunterMode {
  weapon: string;
  weaponId: string;
  /** Temporada da arma do kit (v5.67): S1 = R15 com stats publicados. */
  weaponSeason: "S0" | "S1";
  weaponTier?: string; // "R15" quando weaponSeason é S1
  weaponSource?: string;
  /** Arma S0 anterior registrada: é a arma da janela pre-s1. */
  s0Weapon?: {
    name: string;
    atk: number;
    elem: number;
    el: ElementName;
    aff: number;
    type: string;
  };
  visage: string;
  /** Sempre declarados (null = sem núcleo/tinta de dano); Yumia: diablos-negra. */
  visageCoreId: string | null;
  visageInkId: string | null;
  /** Composição completa quando há mais de uma tinta (Yumia: 4p + 2p + 2p). */
  visageInkIds?: { inkId: string; pieces: number }[];
  weaponStats: {
    atk: number;
    elem: number;
    el: ElementName;
    aff: number;
    type: string;
  };
}

export interface Hunter {
  id: string;
  name: string;
  rarity: Rarity;
  element: ElementName | "Qualquer";
  weapon: string; // tipo de arma do kit
  cls: HunterClass | "Qualquer";
  tierMain: string | null;
  tierSquad: string | null;
  desc: string;
  weaponHabilidade: string;
  team: string;
  geral: HunterMode;
  radiant: HunterMode;
  /** Skills-alvo por modo; set/note só onde a fonte declara (Yumia). */
  alvos: {
    geral: Record<string, number>;
    radiant: Record<string, number>;
    set?: string;
    note?: string;
  };
  externos: { geral: [string, number][]; radiant: [string, number][] };
  doc: {
    geral: string[];
    radiant: string[];
    pieceIds: { geral: (string | null)[]; radiant: (string | null)[] };
  };
  free?: boolean;
  /** Sem arma S1 publicada para o tipo/elemento: mantém a S0 marcada. */
  s1WeaponNote?: string;
  /** Yumia: null — nenhum número de dano publicado. */
  damage?: number | null;
  noDamage?: boolean;
  season?: number;
  banner?: {
    name: string;
    startsAt: IsoDateTime;
    endsAt: IsoDateTime;
    endsAtUtc?: IsoDateTime;
    note?: string;
  };
  squadBuffs: SquadBuff[];
  publishedBuild?: PublishedBuild;
}

export interface PublishedBuild {
  sources: string[];
  weapon: {
    name: string;
    weaponId: string;
    atk: number;
    elem: number;
    el: ElementName;
    aff: number;
    fio: string | null;
  };
  armor: string[];
  armorPieceIds: (string | null)[];
  visages: { core?: string; ink?: string; label: string }[];
  skills: [string, number | string][];
  skillsDetailed: {
    name: string;
    skillId: string;
    level: number | null;
    levelNote: string | null;
  }[];
  team: string[];
  buddy: string;
  buddyNote: string;
  passive: string;
  weaponNote: string;
  noSolverReason: string;
}

export interface PieceSkillRef {
  skill: string;
  skillId: string;
  level: number;
  /** Só em condition.heavySkillsPresent (v5.76): presente na build mas
   *  desligada no contexto (gatilho de arma/modo), igual ao inactive
   *  de attribution.skills. Ausente = ativa. */
  inactive?: true;
}

export interface Piece {
  id: string;
  slot: Slot | null; // null = slot sem dado publicado (fora da busca)
  name: string;
  namePt: string | null;
  nameEn: string | null;
  aliasOf?: string; // id da peça equivalente PT/EN (mesmo conjunto e slot)
  /** S1 de conjunto novo sem equivalente no R14 (dispensa aliasOf no gate). */
  isNewSet?: boolean;
  set: string;
  def: number | null; // null = defesa desconhecida (S1 sem defR14)
  defR14?: number | null;
  habilidades: Record<string, number>;
  skills: PieceSkillRef[];
  s1?: boolean;
  wave?: string;
  s1Skills?: string[];
  s1SkillIds?: string[];
  s1SkillsText?: string;
  s1SkillsNote?: string;
  baseSkillsText?: string;
  usedIn?: string;
  unmapped?: boolean;
  slotNote?: string;
}

export interface Buddy {
  id: string;
  name: string;
  rarity: Rarity;
  cls: HunterClass;
  el: ElementName | null;
  bonus: number;
  trigger: string;
  scope: "self" | "debuff" | "squad";
  squadPct?: number | null;
  squadDebuffPct?: number;
  squadAerialPct?: number;
  squadTotal?: boolean;
  season?: number;
  effect: string;
  best: string;
  boost: {
    eleAtk?: number;
    affPct?: number;
    elemPct?: number;
    elemEl?: ElementName;
  } | null;
  boostPublished?: boolean;
}

export interface GameplayNote {
  papel: string;
  rotacao: string;
  notas: string[];
  changelog?: string[];
}

export interface GameEvent {
  id: string;
  title: string;
  startsAt?: IsoDateTime;
  endsAt: IsoDateTime;
  archived?: boolean;
  note: string; // Markdown leve, sem HTML cru
  tasks: { id: string; text: string }[];
}

export interface VisageCore {
  id: string;
  name: string;
  en: string | null;
  el: ElementName | null;
  pct: number;
  cond: string;
  tag?: string;
  weapons?: string[];
  noDmg?: boolean;
}

export interface VisageInk {
  id: string;
  name: string;
  en: string | null;
  el?: ElementName;
  factors?: number[];
  aff?: number;
  guard?: boolean;
  cond: string;
}

export interface Season1 {
  monsters: Monster[];
  weakHunters: Record<string, string>;
  upcoming: UpcomingHunter[];
  buildByHunter: Record<string, Season1Build>;
  balance: Record<string, string>;
  skillNotes: Record<string, string>;
  catalogWaves: CatalogWave[];
  // presets da S1 vivem só em calculated.season1Presets
}

export interface Monster {
  name: string;
  /** Sempre declarado; null = abertura em janela (opensWindow), sem data única. */
  opensAt: IsoDateTime | null;
  opensWindow?: { startsAt: IsoDateTime; endsAt: IsoDateTime; note: string };
  dateStatus?: string; // divergência registrada, aguardando fonte primária
  weak: ElementName[];
}

export interface UpcomingHunter {
  id: string;
  name: string;
  element: ElementName;
  weapon: string;
  cls: HunterClass;
  rarity: Rarity;
  banner: {
    name: string;
    startsAt: IsoDateTime;
    startsAtPrecision?: "date" | "datetime";
    note?: string;
  };
}

export interface Season1Build {
  weapon: string;
  weaponId: string;
  stats: string;
  armor: string;
  apex: string;
  apexWeaponId: string;
}

export interface CatalogWave {
  id: string;
  label: string;
  opensAt: IsoDateTime | null; // uma data por onda (r16 e r17 são ondas separadas)
  notice?: string;
}

/** Arma centralizada: stats só onde publicados; sem dado, null + nota. */
export interface Weapon {
  id: string;
  name: string;
  atk: number | null;
  elem: number | null;
  element: ElementName | null;
  affinity: number | null;
  type: string | null;
  tier: string | null; // "VI" | "R15" | "Apex" | ...
  fio: string | null;
  /** Temporada da arma (v5.67): R15+ e Apex "- Accursed" são S1. */
  season: "S0" | "S1";
  inDamageCatalog: boolean; // true sse atk publicado
  sources: string[];
  note: string | null;
}

/** Skill centralizada: nome no outro idioma só com fonte no mesmo grau. */
export interface Skill {
  id: string;
  namePt: string | null;
  nameEn: string | null;
  /** Só onde o motor modela a tabela; nível observado não é máximo. */
  maxLevel: number | null;
  isConditional: boolean;
  /**
   * Fator de uptime no realisticDamage: weak → uWeak, cond → uCond,
   * always → integral, custom → regra própria (bySkill/uBento/dependente);
   * null = fora do motor, não entra na conta.
   */
  uptimeGroup: "always" | "weak" | "cond" | "custom" | null;
  modeled: boolean; // entra na fórmula de dano
}

export interface Calculated {
  optimals: Optimal[];
  optimalRealistic: OptimalRealistic[];
  frontier: FrontierEntry[];
  matchup: MatchupOptimum[];
  presets: Preset[];
  season1Presets: Preset[];
  squadCross: SquadCross[];
}

export interface ConditionalBuff {
  skill: string;
  skillId: string;
  level: number;
  uptimeGroup: "always" | "weak" | "cond" | "custom" | null;
  /** Fração da rotação afetada (Damage Share), 0–1. */
  share: number;
  /** 0 quando a skill não conta nem no teto (inactive teórico). */
  uptimeTheoretical: 0 | 1;
  uptimeRealistic: number; // 0–1, perfil solo
  /** share × uptimeRealistic: fator efetivo no realisticDamage. */
  effectiveFactorRealistic: number;
  /**
   * Skill presente mas desligada no contexto (auditoria #8):
   * Sentido/Frenesi Radiante fora do Radiante, Impecável suprimido
   * por Desesperança/Destemido maior do trio. Fator 0 e fora de
   * reason.lostConditions. (Instinto de Caça não é caso de inactive:
   * desde a v5.72 é modeled: false e saiu de conditionalBuffs.)
   */
  inactive?: true;
  inactiveNote?: string;
}

/** Enxuto (v5.64): o boilerplate mora em meta.solverConfig. */
export interface OptimalAssumptions {
  conditionalBuffs: ConditionalBuff[];
  overrides?: {
    desperancaLocked?: string;
    /** Só skills presentes na build (auditoria #8). */
    bySkillByHunter?: Record<string, number>;
  };
}

export interface OptimalWeapon {
  name: string;
  atk: number;
  elem: number;
  element: ElementName;
  affinity: number;
  type: string;
  /** Temporada da arma (v5.67); build calculada não usa S0 havendo S1. */
  season?: "S0" | "S1";
}

/**
 * Núcleo de toda build resolvida pelo solver (auditoria #6): os 14
 * campos repetidos de Optimal, OptimalRealistic, FrontierProfile
 * (comfort/noHeavy) e MatchupOptimum. piecesBySlot é Record — o
 * solver sempre preenche os 5 slots; Partial só faz sentido em Preset.
 */
export interface SolvedBuildCore {
  weapon: OptimalWeapon;
  weaponId: string;
  piecesBySlot: Record<Slot, string>;
  pieceIds: string[];
  skills: PieceSkillRef[];
  visage: string;
  visageCoreId: string | null;
  visageInkId: string | null;
  buddy: string | null;
  buddyId: string | null;
  affinity: number | null;
  physDamage: number | null;
  elemDamage: number | null;
  passiveMult: number | null;
}

export type MatchupWindowId = "completo" | "atual" | "pre-s1" | "apex" | "r16" | "r17";

/**
 * Ótimo de matchup (v5.67): caçador x monstro da Temporada 1 x janela
 * de conteúdo, inclusive matchup desfavorável (arma fora da fraqueza
 * publicada entra com razão física 2:1). Fraqueza é dado publicado; a
 * razão físico/elemental é premissa do painel (ratioPublished false).
 */
export interface MatchupOptimum extends SolvedBuildCore {
  hunterId: string;
  hunter: string;
  mode: Mode;
  monster: string;
  window: {
    id: "pre-s1" | "apex" | "r17";
    label: string;
    opensAt: IsoDateTime | null;
    poolPieces: number;
  };
  weakness: ElementName[]; // publicada no catálogo
  weaknessPublished: true;
  weaponElementInWeakness: boolean;
  ratio: string; // "físico:elemental 1:2 ..." (premissa)
  ratioPublished: false;
  peProfile: "elemental" | "fisico";
  premise: string;
  /** Travas mínimas aplicadas; [] na tabela (no Solver é restrição). */
  traps: { skill: string; level: number }[];
  damage: number;
  /** Predestinado: elemento da variante; null nos demais. */
  variantElement: ElementName | null;
  defense: number | null;
  proven: true;
}

export interface Optimal extends SolvedBuildCore {
  hunterId: string;
  hunter: string;
  mode: Mode;
  /** Teto teórico (uptime 1.0, Damage Share aplicado) — não é DPS. */
  damage: number;
  /** Mesma build, uptime realista solo + uBuddy (premissa do painel). */
  realisticDamage: number;
  assumptions: OptimalAssumptions;
  documentedWeapon?: OptimalWeapon;
  documentedWeaponId?: string;
  documentedDamage: number | null;
  gainVsDocumentedPct: number | null;
  /** Desliga só a condicional do kit; pode superar realisticDamage. */
  noKitCondDamage: number | null;
  /** Ablação no teto teórico (scenario: "theoretical"). */
  attribution: Attribution;
  // Sem marginalGain (auditoria #6): o caminho ótima realista → teto
  // teórico mora só em OptimalRealistic, sem duplicação.
  gameWith?: {
    damage: number;
    noKitCondDamage: number | null;
    buddy: string;
    buddyId: string | null;
    piecesBySlot: Record<Slot, string>;
    pieceIds: string[];
    skills: PieceSkillRef[];
  };
}

/**
 * Ótimo realista (v5.65): segundo passe do solver otimizando direto
 * para o perfil solo, ao lado do teto teórico. Invariantes validadas
 * pré-export: damage ≤ theoreticalDamage e damage ≥
 * realisticDamageOfTheoretical (se nada melhor existir, é a própria
 * build teórica reavaliada — nunca pior).
 */
export interface OptimalRealistic extends SolvedBuildCore {
  hunterId: string;
  hunter: string;
  mode: Mode;
  /** Dano da build re-otimizada no perfil solo (premissa do painel). */
  damage: number;
  /** Teto teórico do ótimo correspondente (optimals[].damage). */
  theoreticalDamage: number;
  /** realisticDamage da build teórica (optimals[].realisticDamage). */
  realisticDamageOfTheoretical: number;
  /** damage vs teto teórico, % com 1 casa (≤ 0). */
  deltaVsTheoreticalPct: number;
  /** damage vs realisticDamage da teórica, % com 1 casa (≥ 0). */
  gainVsRealisticOfTheoreticalPct: number;
  /** Queda da build teórica no solo vs teto, % com 1 casa (≤ 0). */
  theoreticalDropPct: number;
  assumptions: OptimalAssumptions;
  // affinity (do SolvedBuildCore) aqui é a efetiva já no perfil solo,
  // podendo ser fracionária.
  reason: {
    sameBuildAsTheoretical: boolean;
    changedPieces: { slot: Slot; from: string; to: string }[];
    buddyChange: { from: string | null; to: string | null } | null;
    /** Condições que a build teórica perdia no perfil solo. */
    lostConditions: {
      skill: string;
      skillId: string;
      level: number;
      share: number;
      uptimeRealistic: number;
      effectiveFactorRealistic: number;
      note: string;
    }[];
    buddyWindow: {
      buddy: string;
      bonusPct: number;
      uBuddy: number;
      note: string;
    } | null;
    /**
     * Janela da tinta da visagem (auditoria #9): termo 4p a uInk
     * (0,8) no perfil solo; null sem tinta elemental na visagem.
     * Fecha a explicação das quedas sem lostConditions/buddyWindow.
     */
    visageInkWindow: {
      ink: string;
      inkId: string | null;
      element: string;
      factors: number[] | null;
      uInk: number;
      note: string;
    } | null;
    skillChanges: {
      skill: string;
      theoreticalLevel: number;
      realisticLevel: number;
    }[];
    summary: string;
  };
  /** Ablação no perfil solo (scenario: "solo"). */
  attribution: Attribution;
  /**
   * Ótima realista → teto teórico, ordem de farm. Só aqui.
   * null quando a build realista é a mesma da teórica (auditoria #8).
   */
  marginalGain: MarginalGain | null;
}

/**
 * Atribuição de dano por ablação (v5.66): contribuição de cada peça
 * (removendo só ela) e de cada skill (desligando só ela), mesmo Amigo,
 * arma e visagem. Não é partição — interações somam mais de 100%.
 */
export interface Attribution {
  method: string;
  /**
   * Modelo da ablação (auditoria #6): "theoretical" em Optimal e nos
   * perfis comfort/noHeavy da fronteira; "solo" em OptimalRealistic.
   */
  scenario: AttributionScenario;
  /** Dano cheio da build no modelo de scenario (= damage da build). */
  damage: number;
  buddy: string | null;
  buddyId: string | null;
  pieces: {
    piece: string;
    pieceId: string;
    slot: Slot;
    damageWithout: number;
    contributionPct: number;
  }[];
  skills: {
    skill: string;
    skillId: string;
    level: number;
    modeled: boolean;
    damageWithout: number;
    contributionPct: number;
    /** Modelada mas desligada no contexto (arma/modo/trio; auditoria #10). */
    inactive?: true;
    inactiveNote?: string;
  }[];
}

/**
 * Caminho de upgrade (v5.66): ganho marginal de forjar cada peça
 * seguinte — troca isolada na build-base com o melhor Amigo
 * recalculado, ordenado do maior ganho para o menor.
 */
export interface MarginalGain {
  method: string;
  /**
   * true quando nenhuma troca isolada sobe o dano (auditoria #8):
   * rows é a perda de cada peça solta, não ordem de equipar.
   */
  requiresBundleSwap: boolean;
  /** false = não equipar peça solta; forjar o bloco e equipar junto. */
  equipImmediately: boolean;
  /**
   * Menor bloco de peças que, equipado junto, já sobe o dano
   * (só com requiresBundleSwap; null se nem o conjunto supera a base).
   */
  smallestPositiveBundle: {
    size: number;
    slots: Slot[];
    pieces: {
      slot: Slot;
      fromPiece: string;
      fromPieceId: string;
      toPiece: string;
      toPieceId: string;
    }[];
    damageAfter: number;
    gainPct: number; // > 0
    buddyAfter: string | null;
    buddyAfterId: string | null;
  } | null;
  baseline: MarginalGainSide;
  target: MarginalGainSide;
  rows: {
    rank: number; // 1 = forjar primeiro
    slot: Slot;
    fromPiece: string;
    fromPieceId: string;
    toPiece: string;
    toPieceId: string;
    damageAfter: number;
    gainPct: number;
    buddyAfter: string | null;
    buddyAfterId: string | null;
    /** gainPct > 0 (auditoria #9): esta troca isolada já sobe o dano. */
    equipImmediately: boolean;
  }[];
}

export interface MarginalGainSide {
  label: string;
  damage: number;
  piecesBySlot: Record<Slot, string>;
  pieceIds: string[];
  buddy: string | null;
  buddyId: string | null;
}

export type FrontierProfileId = "max" | "comfort" | "noHeavy";

/** Fronteira DPS × Conforto de um caçador/modo (contexto padrão). */
export interface FrontierEntry {
  hunterId: string;
  hunter: string;
  mode: Mode;
  /** = optimals[].damage do mesmo caçador/modo. */
  maxDamage: number;
  /** EHP da build de dano máximo (referência do critério de
   *  conforto da auditoria #12; fórmula em solverConfig.ehpModel). */
  maxEhp: number;
  /**
   * Sempre [max, comfort, noHeavy], builds fisicamente distintas
   * (canonicalId com aliasOf resolvido), salvo noHeavy referenciando
   * o comfort. O max é referência ao ótimo teórico — a build mora em
   * calculated.optimals, sem triplicação (auditoria #6).
   */
  profiles: FrontierProfile[];
}

interface FrontierCondition {
  desesperancaLevel: number;
  surtoLevel: number;
  healthBoostLevel: number;
  blessingLevel: number;
  /** EHP da build (fórmula em meta.solverConfig.ehpModel). */
  ehp: number;
  /** Critério da auditoria #12: sem Desesperança/Surto, ou
   *  remoção/queda vs máximo com EHP maior, ou EHP ≥ maxEhp × 1,05. */
  qualifiesComfort: boolean;
  /** Via que qualificou o conforto; null = não qualifica. */
  comfortBasis:
    | "sem-desesperanca-surto"
    | "remocao-ou-queda-ehp"
    | "ehp-mais-5"
    | null;
  qualifiesNoHeavy: boolean;
  heavySkillsPresent: PieceSkillRef[];
}

/** DPS máximo: referência ao ótimo teórico, sem repetir a build. */
export interface FrontierMaxProfile {
  profile: "max";
  label: string;
  damage: number; // = maxDamage = optimals[].damage
  lossVsMaxPct: 0;
  withinLossCap: null;
  marginalGain: null;
  /** Ótimo teórico correspondente em calculated.optimals. */
  ref: { hunterId: string; mode: Mode };
}

interface FrontierSolvedProfile extends SolvedBuildCore {
  label: string;
  damage: number; // ≤ maxDamage
  lossVsMaxPct: number;
  condition: FrontierCondition;
  defense: number;
  ehp: number;
  /** "comfort" quando o noHeavy é a mesma build do comfort livre de pesados. */
  referencesProfile: "comfort" | null;
  proven: true;
  /** Ablação no teto teórico (scenario: "theoretical"). */
  attribution: Attribution;
  /** Perfil → DPS máximo, ordem de farm. */
  marginalGain: MarginalGain;
}

export interface FrontierComfortProfile extends FrontierSolvedProfile {
  profile: "comfort";
  /** Perda ≤ teto de 3% (fora do teto, a mais próxima com perda real). */
  withinLossCap: boolean;
}

export interface FrontierNoHeavyProfile extends FrontierSolvedProfile {
  profile: "noHeavy";
  withinLossCap: null;
}

/** União discriminada por profile (auditoria #6). */
export type FrontierProfile =
  | FrontierMaxProfile
  | FrontierComfortProfile
  | FrontierNoHeavyProfile;

export interface Preset {
  id: string;
  hunterId: string;
  hunterName?: string;
  mode?: Mode;
  name: string;
  origin: string;
  weapon: string;
  weaponId: string;
  /** Temporada da arma citada (v5.67); S0 = registro histórico. */
  weaponSeason: "S0" | "S1" | null;
  weaponSeasonNote?: string;
  apexWeaponId?: string;
  weaponType?: string;
  element?: string;
  /** Um slot, uma peça. Slot com opções da fonte fica fora daqui. */
  piecesBySlot: Partial<Record<Slot, string>>;
  /**
   * Opções alternativas da fonte para o mesmo slot (2+ peças; ex.:
   * preset S1 do Rhodes com dois elmos). O slot não aparece em
   * piecesBySlot; pieceIds mantém todas as peças citadas.
   */
  alternativePiecesBySlot?: Partial<Record<Slot, string[]>>;
  pieceIds: (string | null)[];
  visage: string;
  visageCoreId?: string | null;
  visageInkId?: string | null;
  visageParts?: {
    core?: string;
    coreId?: string | null;
    ink?: string;
    inkId?: string | null;
    label?: string;
    note?: string;
    join?: string;
  }[];
  buddy: string;
  buddyId: string | null;
  note: string;
  createdAt?: string;
}

/**
 * Origem da build do membro: Top 3 individual (ótima, documentada,
 * GameWith ou melhor troca de 1 peça a partir da ótima) ou Main
 * re-otimizado sob os buffs do esquadrão.
 */
export type SquadCrossOrigin =
  | "otima" | "documentada" | "gamewith" | "reotimizada-esquadrao"
  | `troca-1-peca-${Slot}`;

/** Buff de passiva do caçador ou bônus de esquadrão do Amigo. */
export type SquadCrossBuffKind =
  | SquadBuffKind
  | "buddySquadPct" | "buddySquadBonus"
  | "buddySquadDebuffPct" | "buddySquadAerialPct";

export interface SquadCrossMember {
  hunterId: string;
  /** 1–3 no Top 3 individual; null na build re-otimizada do Main. */
  rank: number | null;
  origin: SquadCrossOrigin;
  pieces: string[];
  pieceIds: string[]; // ordem canônica de slots
  piecesBySlot: Record<Slot, string>;
  buddy: string | null;
  buddyId: string | null; // sem repetir no time
  damage: number; // dano solo da build
  adjustedDamage: number; // com buffs do esquadrão
  weight: number; // 0.45 principal; 0.25/0.15/0.15 por dano ajustado
  def: number;
}

export interface SquadCross {
  mainHunterId: string;
  companionIds: string[];
  mode: Mode; // geral e radiant (32 cruzamentos)
  method: string;
  /** Top 3³ + Main re-otimizado, sem combinações com Amigo repetido. */
  combosEvaluated: number;
  combosSkippedDuplicateBuddy: number;
  mainReoptimized: boolean;
  weightedTotal: number;
  /** Só buffs que incidem em algum membro (appliedTo não vazio). */
  buffsApplied: {
    hunterId: string;
    kind: SquadCrossBuffKind;
    pct: number | null;
    element?: ElementName | null;
    target?: string;
    affectsSelf: boolean;
    component: "total" | "elemental" | "affinity" | "qualitative";
    appliedTo: string[];
    buddy?: string;
    buddyId?: string;
    note?: string;
  }[];
  members: SquadCrossMember[];
}

/* ============================================================================
   v5.90 — Tipos de UI, interligação entre abas e verificações do Solver
   (Aditivos: não alteram a estrutura de schemaVersion 3 do export JSON.)
   ============================================================================ */

export type TabId = "cacadores" | "build" | "presets" | "time" | "season";

export type SeasonGroup = "all" | "novo" | "cat" | "patch";

export type OvercapKind = "aff" | "skill" | "cap";

export interface OvercapItem {
  kind: OvercapKind;
  skill: string | null;
  lv: number;
  line: string;
  suggest: string;
  piece: string | null;
}

export interface OvercapReport {
  affTotal: number;
  affExcess: number;
  items: OvercapItem[];
}

export interface UpgradeCandidate {
  slot: string;
  from: { name: string; canonicalId?: string };
  to: { name: string; canonicalId?: string };
  delta: number;
  dmg: number;
}

export type SmartTipAction = "upg" | "team";

export interface SearchSynonymMap {
  readonly [alias: string]: string;
}

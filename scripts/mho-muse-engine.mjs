#!/usr/bin/env node
/**
 * mho-muse-engine.mjs
 * Motor auxiliar de cálculo + Gatekeeper automatizado (Painel MHO v5.74)
 * Zero dependências externas | Node.js 18+ (ESM)
 * Mesma lógica do módulo portado para dentro do painel (script
 * mho-core do index.html); aqui ela roda como CLI de auditoria:
 *   node scripts/mho-muse-engine.mjs audit <export.json> [...] [--json] [--limit=40]
 *   node scripts/mho-muse-engine.mjs pool-stats <export.json>
 * Aceita o export completo ou vários arquivos parciais
 * (frontier/matchup/squadCross) juntos. Exit 1 quando errors > 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* ============================================================================
   MOTOR AUXILIAR + GATEKEEPER (v5.74 — cópia de dev/CLI do módulo portado)
   Módulos puros do script do auditor (Node ESM, zero dependências),
   portados para dentro do painel como fonte única de verdade do pool
   canônico, da ordem de slots, do matchup do caçador flexível, da
   re-otimização exata do Main e da auditoria do export. A cópia de
   dev/CLI segue em scripts/mho-muse-engine.mjs, com a mesma lógica.
   A cópia que roda no painel mora dentro do script mho-core do
   index.html (o Web Worker do Solver recebe o texto do mho-core);
   este arquivo é a mesma lógica como ferramenta de dev/CLI em Node,
   para auditar exports fora do navegador.

   Reconciliação com os dados do painel (v5.73 é a baseline verificada;
   onde o script divergia, o painel venceu e a divergência fica
   registrada aqui):
   - buildCanonicalPool: o script fundia os 27 pares aliasOf e devolvia
     267 peças. O painel mantém os 6 aliases S1 de habilidades vazias
     como peças distintas do pool de busca (sem herdar stats da base —
     decisão das auditorias #10/#11), então o pool canônico é 273.
     canonicalIdOf continua resolvendo os 27 pares para a base R14:
     é a identidade física da build (fronteira), não a lista de busca.
   - Raiz canônica é sempre a peça-base R14 (não-S1) do par, não a
     heurística de score do script; defesa e habilidades da base não
     herdam máximo do clone.
   - ELEMENT_VISAGE_DEFAULTS conferido peça a peça contra
     catalog.visages + svVisageComboFor (Fuzilarco Pesado): Fogo
     rathian-radiante/tinta-das-chamas, Raio sem núcleo/tinta-do-raio,
     Água barroth/tinta-da-agua, Gelo radobaan-radiante/tinta-de-gelo,
     Dragão ruger-aidal-umbral/unyielding-destroyer. É o recorte do
     kit do Predestinado; arma de guarda em Gelo usa outra tinta
     (Lord of the Storm) e segue derivada do catálogo.
   - SKILL_SYNONYMS_EN_TO_PT conferido: Carve Master =
     Mestre da Extração (mestre-da-extracao) e Hunting Instinct =
     Instinto de Caça (instinto-de-caca), os dois modeled:false.
   - NON_MONOTONIC_SKILLS: Surto de Poder Radiante + Reforço de Vida
     (Surto Lv3 + Reforço Lv2+ trava a Desesperança). Desesperança não
     entra na lista: com Surto/Reforço iguais, mais Desesperança nunca
     piora o dano teórico do squadCross.
   - Stamina (Acúmulo de Energização): fallback solo 0,5 do painel
     nunca se aplica — os 16 caçadores com dano têm calibração própria
     (0,2–0,4 solo; Luka 0,25 e Stylia/Madelyn/Rhodes 0,3, dentro da
     faixa 0,25–0,35 sugerida pelo script). Valores do painel mantidos.
   - Nome da arma S0 do Predestinado é o do painel (Power Shooter VI
     no geral/Fogo, Baioneta Cintilante (elemento) no Radiante), não o
     genérico "Fuzilarco Pesado de <elemento>" do script — stats,
     temporada e visagem já batiam; só o nome divergia.
   - pruneSlotPareto ganhou as guardas que o solver do painel já tinha
     e o script não: bônus de conjunto (peça que fecha bônus não é
     dominada por peça de outro conjunto) e Elemento Crítico com
     afinidade negativa. O cache de folha do reoptimize inclui
     conjuntos e soma não modelada na chave — só o vetor de skills
     colidia builds com bônus de conjunto diferente.
   ============================================================================ */
export const CANONICAL_SLOTS = ["head", "chest", "arms", "waist", "legs"];
export const SKILL_SYNONYMS_EN_TO_PT = {
  "Carve Master": { name: "Mestre da Extração", id: "mestre-da-extracao" },
  "Hunting Instinct": { name: "Instinto de Caça", id: "instinto-de-caca" }
};
export const ELEMENT_VISAGE_DEFAULTS = {
  "Fogo": { coreId: "rathian-radiante", inkId: "tinta-das-chamas",
    label: "Núcleo Rathian Radiante +10% + Tinta das Chamas 4p" },
  "Raio": { coreId: null, inkId: "tinta-do-raio",
    label: "Tinta do Raio 4p (sem núcleo de dano S1 publicado)" },
  "Água": { coreId: "barroth", inkId: "tinta-da-agua",
    label: "Núcleo Barroth +7% + Tinta da Água 4p" },
  "Gelo": { coreId: "radobaan-radiante", inkId: "tinta-de-gelo",
    label: "Núcleo Radobaan Radiante +10% + Tinta de Gelo 4p" },
  "Dragão": { coreId: "ruger-aidal-umbral", inkId: "unyielding-destroyer",
    label: "Núcleo Ruger Aidal Umbral β +15% + Unyielding Destroyer 4p" }
};
export const NON_MONOTONIC_SKILLS = ["Surto de Poder Radiante", "Reforço de Vida"];

/* Arredondamento de serialização: affinity 2 casas, passiveMult 4 —
   sem ruído IEEE-754 (-3.5999999999999996) no export. */
export function roundMetric(value, decimals){
  if(typeof value !== "number" || !isFinite(value)) return value;
  var factor = Math.pow(10, decimals === undefined ? 2 : decimals);
  var rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}
export function hasFloatNoise(value){
  if(typeof value !== "number" || !isFinite(value)) return false;
  return /(?:99999|00000)\d+$/.test(String(value));
}
function mhoEngineSlug(name){
  return String(name || "").toLowerCase().normalize("NFD")
    .replace(/[̀-ͯ]/g, "").replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function mhoMapGet(mapOrObj, key){
  if(!mapOrObj) return undefined;
  return (typeof mapOrObj.get === "function") ? mapOrObj.get(key) : mapOrObj[key];
}

/* Pool canônico de busca + identidade física das builds.
   - Clone S1 com habilidades idênticas (não-vazias) à base R14 sai do
     pool de busca: é a mesma build física e só duplicava combinações
     (raiz do comfort = max na fronteira).
   - Alias S1 de habilidades vazias fica no pool como peça distinta,
     sem herdar stats da base (sem dado publicado, nada inventado).
   - canonicalIdOf resolve todo par aliasOf para a base R14: trocar a
     peça PT-BR pelo clone EN não cria build distinta.
   Devolve referências às peças de entrada (identidade preservada para
   trava/inventário do Solver); só copia a peça se a normalização de
   skill EN→PT mudar as habilidades dela. */
export function buildCanonicalPool(pieces){
  pieces = pieces || [];
  var byId = {};
  pieces.forEach(function(p){ if(p && p.id) byId[p.id] = p; });
  function habilidadesKey(p){
    var hab = (p && p.habilidades) || {};
    return Object.keys(hab).sort().map(function(k){
      return k + ":" + hab[k];
    }).join("|");
  }
  var canonicalIdOf = new Map();
  var aliasIdenticalIds = [];
  var aliasGroups = {};
  pieces.forEach(function(p){
    if(!p || !p.id) return;
    var other = p.aliasOf ? byId[p.aliasOf] : null;
    /* Base canônica = peça R14 (não-S1) do par; sem par, a própria. */
    var base = (p.s1 && other) ? other : p;
    canonicalIdOf.set(p.id, base.id);
    if(p.s1 && other){
      (aliasGroups[base.id] = aliasGroups[base.id] || []).push(p.id);
      var key = habilidadesKey(p);
      if(key && key === habilidadesKey(other)) aliasIdenticalIds.push(p.id);
    }
  });
  var identical = {};
  aliasIdenticalIds.forEach(function(id){ identical[id] = 1; });
  var canonicalPieces = [];
  pieces.forEach(function(p){
    if(!p || !p.slot || p.unmapped || identical[p.id]) return;
    var hab = p.habilidades || {}, normalized = null;
    Object.keys(hab).forEach(function(name){
      var mapped = SKILL_SYNONYMS_EN_TO_PT[name];
      if(!mapped) return;
      if(!normalized){
        normalized = {};
        Object.keys(hab).forEach(function(k){ normalized[k] = hab[k]; });
      }
      delete normalized[name];
      normalized[mapped.name] =
        Math.max(normalized[mapped.name] || 0, hab[name]);
    });
    if(normalized){
      var copy = {};
      Object.keys(p).forEach(function(k){ copy[k] = p[k]; });
      copy.habilidades = normalized;
      canonicalPieces.push(copy);
    } else canonicalPieces.push(p);
  });
  return {
    canonicalPieces: canonicalPieces,
    canonicalIdOf: canonicalIdOf,
    aliasIdenticalIds: aliasIdenticalIds,
    aliasGroups: aliasGroups,
    rawUsableCount: pieces.filter(function(p){
      return p && p.slot && !p.unmapped;
    }).length,
    dedupedCount: canonicalPieces.length
  };
}
/* Chave física da build: ids resolvidos para a base canônica,
   ordenados — igualdade de chave = mesma build física. */
export function getCanonicalBuildKey(pieceIds, canonicalIdOf){
  return (pieceIds || []).map(function(id){
    return mhoMapGet(canonicalIdOf, id) || id;
  }).slice().sort().join("|");
}
/* pieceIds sempre na ordem canônica [head, chest, arms, waist, legs].
   piecesBySlot (nome por slot) manda quando resolve os 5; senão ordena
   pelos slots das peças (estável: alternativa do mesmo slot e peça sem
   slot mantêm a ordem de entrada, sem slot no fim). */
export function canonicalizeSlotOrder(piecesBySlot, pieceIds, piecesById){
  pieceIds = pieceIds || [];
  var byId = piecesById || null;
  function pieceOf(id){ return byId ? mhoMapGet(byId, id) : null; }
  if(piecesBySlot && byId){
    var byNameSlot = {};
    var all = (typeof byId.values === "function")
      ? Array.from(byId.values()) : Object.keys(byId).map(function(k){
          return byId[k];
        });
    all.forEach(function(p){
      if(p && p.slot) byNameSlot[p.slot + "::" + p.name] = p.id;
    });
    var ordered = CANONICAL_SLOTS.map(function(slot){
      var name = piecesBySlot[slot];
      if(!name) return null;
      return byNameSlot[slot + "::" + name] || pieceIds.filter(function(id){
        var pc = pieceOf(id);
        return pc && pc.slot === slot;
      })[0] || null;
    }).filter(Boolean);
    if(ordered.length === 5) return ordered;
  }
  return pieceIds.map(function(id, i){ return { id: id, i: i }; })
    .sort(function(a, b){
      var pa = pieceOf(a.id), pb = pieceOf(b.id);
      var sa = pa ? CANONICAL_SLOTS.indexOf(pa.slot) : -1;
      var sb = pb ? CANONICAL_SLOTS.indexOf(pb.slot) : -1;
      var d = (sa === -1 ? 99 : sa) - (sb === -1 ? 99 : sb);
      return d !== 0 ? d : a.i - b.i;
    }).map(function(x){ return x.id; });
}

/* Armas S1 R15 publicadas indexadas por (tipo, elemento): arma é
   compartilhada por tipo/elemento, então quem não tem arma própria
   publicada usa a do mesmo par (Ryunosuke usa a da Midori; o
   Predestinado em Água usa a Radiant Dual Threat R15 da Pepper). */
export function buildSharedS1WeaponIndex(hunters){
  var index = new Map();
  (hunters || []).forEach(function(h){
    ["geral", "radiant"].forEach(function(mode){
      var cfg = h && h[mode];
      if(!cfg || cfg.weaponSeason !== "S1" || !cfg.weaponStats) return;
      var key = cfg.weaponStats.type + "::" + cfg.weaponStats.el;
      var existing = index.get(key);
      if(!existing || cfg.weaponStats.atk > existing.weaponStats.atk){
        index.set(key, {
          weaponId: cfg.weaponId || mhoEngineSlug(cfg.weapon),
          name: cfg.weapon,
          weaponStats: cfg.weaponStats,
          sourceHunterId: h.id,
          season: "S1"
        });
      }
    });
  });
  return index;
}
/* Melhor configuração de matchup do caçador flexível (Predestinado):
   testa todas as fraquezas publicadas do monstro, deriva núcleo/tinta
   do elemento ativo e compartilha a arma S1 R15 do (tipo, elemento)
   fora da janela pre-s1. Sem arma S1 publicada para o par, mantém a
   base S0 do modo marcada — nenhum stat inventado. O nome da arma S0
   é o do painel (resolveWeaponName opcional; padrão: nome do kit no
   elemento base, "<tipo> de <elemento>" nos demais). */
export function resolveBestMatchupConfig(args){
  args = args || {};
  var hunter = args.hunter || {};
  var mode = args.mode || "geral";
  var windowId = args.windowId || "apex";
  var cfg = hunter[mode] || hunter.geral || {};
  var baseStats = cfg.weaponStats || {};
  var isFlexible = hunter.element === "Qualquer";
  var candidateElements = [];
  if(isFlexible && (args.monsterWeaknesses || []).length){
    args.monsterWeaknesses.forEach(function(el){
      if(candidateElements.indexOf(el) < 0) candidateElements.push(el);
    });
  } else if(baseStats.el) candidateElements = [baseStats.el];
  var weaponType = baseStats.type;
  var evaluated = candidateElements.map(function(element){
    var sharedS1 = (windowId !== "pre-s1" && args.s1WeaponIndex)
      ? args.s1WeaponIndex.get(weaponType + "::" + element) : null;
    var visage = isFlexible
      ? (ELEMENT_VISAGE_DEFAULTS[element] || {
          coreId: cfg.visageCoreId || null, inkId: cfg.visageInkId || null,
          label: cfg.visage || "" })
      : { coreId: cfg.visageCoreId || null,
          inkId: cfg.visageInkId || null, label: cfg.visage || "" };
    var weapon;
    if(sharedS1){
      weapon = { weaponId: sharedS1.weaponId, name: sharedS1.name,
        season: "S1", tier: "R15", shared: true,
        atk: sharedS1.weaponStats.atk, elem: sharedS1.weaponStats.elem,
        el: sharedS1.weaponStats.el, aff: sharedS1.weaponStats.aff,
        type: sharedS1.weaponStats.type };
    } else {
      var name = null;
      if(typeof args.resolveWeaponName === "function")
        name = args.resolveWeaponName({ element: element, mode: mode,
          weaponType: weaponType, baseWeapon: cfg });
      if(!name)
        name = (isFlexible && element !== baseStats.el)
          ? weaponType + " de " + element : (cfg.weapon || weaponType);
      weapon = { weaponId: mhoEngineSlug(name), name: name, season: "S0",
        atk: baseStats.atk, elem: baseStats.elem, el: element,
        aff: baseStats.aff, type: weaponType };
    }
    var result = (typeof args.solveForCandidate === "function")
      ? args.solveForCandidate({ element: element, weapon: weapon,
          visage: visage, mode: mode, windowId: windowId }) : null;
    return { element: element, weapon: weapon, visage: visage,
      result: result };
  });
  evaluated.sort(function(a, b){
    return ((b.result && b.result.damage) || 0) -
      ((a.result && a.result.damage) || 0);
  });
  return { best: evaluated[0] || null, alternatives: evaluated.slice(1) };
}

/* Poda de dominância Pareto por slot: peça dominada em defesa e em
   todas as skills relevantes sai, protegendo peça documentada/travada,
   níveis diferentes de skill não monotônica, bônus de conjunto que a
   dominada pode fechar e Elemento Crítico sob afinidade negativa. */
export function pruneSlotPareto(slotPieces, relevantSkills, protectedPieceIds, opts){
  opts = opts || {};
  var protectedIds = protectedPieceIds || new Set();
  var isProtected = function(id){
    return (typeof protectedIds.has === "function")
      ? protectedIds.has(id) : !!protectedIds[id];
  };
  var nonMono = relevantSkills.filter(function(s){
    return NON_MONOTONIC_SKILLS.indexOf(s) >= 0;
  });
  var vectors = (slotPieces || []).map(function(p){
    return { piece: p, def: p.def || 0,
      vec: relevantSkills.map(function(s){
        return (p.habilidades && p.habilidades[s]) || 0;
      }) };
  });
  return vectors.filter(function(a, i){
    if(isProtected(a.piece.id)) return true;
    for(var j = 0; j < vectors.length; j++){
      if(j === i) continue;
      var b = vectors[j];
      var sameNonMono = nonMono.every(function(s){
        var idx = relevantSkills.indexOf(s);
        return a.vec[idx] === b.vec[idx];
      });
      if(!sameNonMono) continue;
      if(opts.negativeAffinity){
        var ecIdx = relevantSkills.indexOf("Elemento Crítico");
        if(ecIdx >= 0 && a.vec[ecIdx] !== b.vec[ecIdx]) continue;
      }
      /* Bônus de conjunto: dominada de conjunto que pode fechar bônus
         relevante não sai por peça de outro conjunto. */
      if(a.piece.set !== b.piece.set && opts.setBonusSets &&
         opts.setBonusSets[a.piece.set]) continue;
      var geAll = b.def >= a.def, gtAny = b.def > a.def;
      for(var k = 0; k < a.vec.length && geAll; k++){
        if(b.vec[k] < a.vec[k]) geAll = false;
        else if(b.vec[k] > a.vec[k]) gtAny = true;
      }
      if(geAll && (gtAny || b.piece.id < a.piece.id)) return false;
    }
    return true;
  }).map(function(v){ return v.piece; });
}
/* Re-otimização exata do Main sob os buffs do esquadrão: DFS com poda
   Pareto por slot + branch-and-bound (evaluateUpperBound nunca
   subestima) sobre o pool utilizável — substitui a busca local de
   1 peça, que travava no vale de energia de 2–3 peças. O dano de
   folha e o limitante são do painel (evaluateLeaf/evaluateUpperBound);
   aqui mora a busca. Desempate: dano → defesa → soma não modelada →
   chave lexicográfica dos pieceIds. */
export function reoptimizeSquadMainExact(args){
  args = args || {};
  var relevantSkills = args.relevantSkills || [];
  var skillCaps = args.skillCaps || [];
  var nSkills = relevantSkills.length;
  var slots = CANONICAL_SLOTS.map(function(slot){
    return pruneSlotPareto((args.piecesBySlotPool || {})[slot] || [],
      relevantSkills, args.protectedPieceIds, args.pruneOpts);
  });
  var suffixMax = [];
  for(var s = 0; s < 6; s++) suffixMax.push(new Int32Array(nSkills));
  for(var si = 4; si >= 0; si--){
    var slotMax = new Int32Array(nSkills);
    slots[si].forEach(function(p){
      for(var k = 0; k < nSkills; k++){
        var lv = (p.habilidades && p.habilidades[relevantSkills[k]]) || 0;
        if(lv > slotMax[k]) slotMax[k] = lv;
      }
    });
    for(var k2 = 0; k2 < nSkills; k2++)
      suffixMax[si][k2] = suffixMax[si + 1][k2] + slotMax[k2];
  }
  var seed = args.seedBuild || null;
  var best = seed
    ? { damage: seed.damage, def: seed.def || 0,
        unmodeledSum: seed.unmodeledSum || 0,
        pieceIds: seed.pieceIds.slice(), pieces: (seed.pieces || []).slice(),
        buddy: seed.buddy || null, key: seed.pieceIds.join("|") }
    : { damage: -1, def: -1, unmodeledSum: -1, pieceIds: [], pieces: [],
        buddy: null, key: "" };
  var currentLevels = new Int32Array(nSkills);
  var optimisticLevels = new Int32Array(nSkills);
  var chosen = new Array(5);
  var leafCache = new Map();
  var nodesVisited = 0, prunedBranches = 0;
  function isBetter(cand, incumbent){
    if(cand.damage !== incumbent.damage)
      return cand.damage > incumbent.damage;
    if(cand.def !== incumbent.def) return cand.def > incumbent.def;
    if(cand.unmodeledSum !== incumbent.unmodeledSum)
      return cand.unmodeledSum > incumbent.unmodeledSum;
    return cand.key < incumbent.key;
  }
  function unmodeledOfChosen(){
    var n = 0;
    chosen.forEach(function(p){
      Object.keys(p.habilidades || {}).forEach(function(sk){
        if(relevantSkills.indexOf(sk) < 0) n += p.habilidades[sk] || 0;
      });
    });
    return n;
  }
  function dfs(slotIdx){
    nodesVisited++;
    if(slotIdx === 5){
      var capped = new Int32Array(nSkills);
      for(var k = 0; k < nSkills; k++)
        capped[k] = Math.min(currentLevels[k],
          skillCaps[k] === undefined ? 7 : skillCaps[k]);
      /* Chave do cache: vetor capado + conjuntos (bônus) + soma fora
         do vetor — só o vetor colidia builds de bônus diferente. */
      var sig = capped.join(",") + "#" +
        chosen.map(function(p){ return p.set || ""; }).sort().join(",") +
        "#" + unmodeledOfChosen();
      var baseScore = leafCache.get(sig);
      if(baseScore === undefined){
        baseScore = args.evaluateLeaf(capped, chosen.slice(),
          args.squadContext);
        leafCache.set(sig, baseScore);
      }
      var pieceIds = chosen.map(function(p){ return p.id; });
      var cand = {
        damage: baseScore.damage,
        def: chosen.reduce(function(acc, p){ return acc + (p.def || 0); }, 0),
        unmodeledSum: baseScore.unmodeledSum || 0,
        pieceIds: pieceIds,
        pieces: chosen.map(function(p){ return p.name; }),
        buddy: baseScore.buddy || null,
        key: pieceIds.join("|")
      };
      if(isBetter(cand, best)) best = cand;
      return;
    }
    if(best.damage > 0 && typeof args.evaluateUpperBound === "function"){
      for(var k3 = 0; k3 < nSkills; k3++)
        optimisticLevels[k3] = Math.min(
          currentLevels[k3] + suffixMax[slotIdx][k3],
          skillCaps[k3] === undefined ? 7 : skillCaps[k3]);
      if(args.evaluateUpperBound(optimisticLevels, args.squadContext) <
         best.damage){
        prunedBranches++;
        return;
      }
    }
    slots[slotIdx].forEach(function(p){
      chosen[slotIdx] = p;
      for(var k = 0; k < nSkills; k++)
        currentLevels[k] +=
          (p.habilidades && p.habilidades[relevantSkills[k]]) || 0;
      dfs(slotIdx + 1);
      for(var k4 = 0; k4 < nSkills; k4++)
        currentLevels[k4] -=
          (p.habilidades && p.habilidades[relevantSkills[k4]]) || 0;
    });
  }
  dfs(0);
  return {
    best: best,
    mainReoptimized: !!(seed && best.key !== seed.pieceIds.join("|")),
    stats: { nodesVisited: nodesVisited, prunedBranches: prunedBranches,
      cacheSize: leafCache.size,
      prunedPoolSizes: slots.map(function(arr){ return arr.length; }) }
  };
}

/* Gatekeeper do export (segunda camada do validateMhoExport): regras
   do auditor sobre o objeto do export ao vivo. Erro barra o download
   com ruleId/path/fixHint; aviso não barra, mas fica registrado.
   Roda tanto no export completo quanto em arquivos parciais
   (frontier/matchup/squadCross) — regra sem dado no arquivo não
   dispara. */
export function auditExport(data){
  data = data || {};
  var issues = [];
  function push(severity, ruleId, pathStr, message, fixHint){
    issues.push({ severity: severity, ruleId: ruleId, path: pathStr,
      message: message, fixHint: fixHint });
  }
  var pieces = (data.catalog && data.catalog.pieces) || [];
  var hunters = (data.catalog && data.catalog.hunters) || [];
  var piecesById = new Map(pieces.map(function(p){ return [p.id, p]; }));
  var poolInfo = buildCanonicalPool(pieces);
  var s1WeaponIndex = buildSharedS1WeaponIndex(hunters);

  /* Regra 1: skill em EN duplicando skill PT-BR no catálogo. */
  pieces.forEach(function(p){
    Object.keys(p.habilidades || {}).forEach(function(skName){
      var target = SKILL_SYNONYMS_EN_TO_PT[skName];
      if(target) push("error", "UNNORMALIZED_SKILL_ALIAS",
        "catalog.pieces[" + p.id + "].habilidades",
        "Skill \"" + skName + "\" não normalizada em PT-BR (duplica \"" +
          target.name + "\").",
        "Substituir \"" + skName + "\" por \"" + target.name +
          "\" (skillId: \"" + target.id + "\").");
    });
  });

  /* Regra 2: pool canônico confere com a cobertura do Oráculo. O
     catálogo guarda os aliases de propósito (ponte PT/EN); o que não
     pode é o pool de busca divergir do registrado. Sem cobertura no
     arquivo (parcial), alias redundante vira aviso. */
  var coverage = data.meta && data.meta.oracle && data.meta.oracle.coverage;
  if(pieces.length && coverage &&
     typeof coverage.canonicalPoolPieces === "number"){
    if(coverage.canonicalPoolPieces !== poolInfo.dedupedCount)
      push("error", "CANONICAL_POOL_MISMATCH",
        "meta.oracle.coverage.canonicalPoolPieces",
        "coverage.canonicalPoolPieces " + coverage.canonicalPoolPieces +
          " ≠ pool canônico " + poolInfo.dedupedCount + " (" +
          poolInfo.rawUsableCount + " utilizáveis, " +
          poolInfo.aliasIdenticalIds.length +
          " clones idênticos fora da busca).",
        "Regenerar o Oráculo sobre buildCanonicalPool() ou corrigir a cobertura.");
  } else if(poolInfo.rawUsableCount > poolInfo.dedupedCount){
    push("warn", "REDUNDANT_POOL_ALIASES", "catalog.pieces",
      "Pool utilizável tem " + poolInfo.rawUsableCount +
        " peças, mas apenas " + poolInfo.dedupedCount + " são canônicas (" +
        (poolInfo.rawUsableCount - poolInfo.dedupedCount) +
        " clones idênticos fora da busca).",
      "Usar buildCanonicalPool() antes do solver/Oráculo e canonicalizar builds proibidas na frontier.");
  }

  /* Regra 3: deriva documental em meta.solverConfig. */
  var solverCfg = (data.meta && data.meta.solverConfig) || {};
  var s1Source = (solverCfg.weapons &&
    solverCfg.weapons.s1WeaponSource) || "";
  var hasRealS1Aff = hunters.some(function(h){
    return h.geral && h.geral.weaponSeason === "S1" &&
      ((h.geral.weaponStats && h.geral.weaponStats.aff) || 0) !== 0;
  });
  if(hasRealS1Aff && /assumida 0/i.test(s1Source))
    push("error", "META_S1_SOURCE_DRIFT",
      "meta.solverConfig.weapons.s1WeaponSource",
      "Texto afirma \"afinidade assumida 0\", mas catalog.hunters já usa afinidades S1 reais.",
      "Atualizar s1WeaponSource para refletir a conferência com afinidades publicadas.");
  var weaponNote = (solverCfg.matchup &&
    solverCfg.matchup.weaponNote) || "";
  var s1Count = ((solverCfg.weapons &&
    solverCfg.weapons.s1WeaponHunters) || []).length;
  if(s1Count >= 10 &&
     weaponNote.indexOf("(Midori, Ryunosuke, Pepper, Keres, Freya, Rhodes)") >= 0)
    push("error", "META_MATCHUP_WEAPON_NOTE_DRIFT",
      "meta.solverConfig.matchup.weaponNote",
      "Lista fixa de 6 caçadores está defasada; s1WeaponHunters já possui " +
        s1Count + " caçadores.",
      "Referenciar weapons.s1WeaponHunters em matchup.weaponNote em vez de lista fixa.");

  /* Regra 4: calibração de Acúmulo de Energização por caçador. */
  var uptime = solverCfg.uptimeProfiles || {};
  var soloByHunter = (uptime.solo && uptime.solo.bySkillByHunter) || {};
  var staminaFallback = (uptime.solo && uptime.solo.bySkill &&
    uptime.solo.bySkill["Acúmulo de Energização"]);
  var missingStamina = hunters.filter(function(h){
    return !h.noDamage &&
      !(soloByHunter[h.id] &&
        soloByHunter[h.id]["Acúmulo de Energização"]);
  }).map(function(h){ return h.id; });
  if(hunters.length && missingStamina.length)
    push("warn", "STAMINA_CALIBRATION_GAP",
      "meta.solverConfig.uptimeProfiles.solo.bySkillByHunter",
      "Caçadores sem calibração individual de Acúmulo de Energização (caem no fallback " +
        (typeof staminaFallback === "number" ? staminaFallback : 0.5) +
        "): " + missingStamina.join(", ") + ".",
      "Adicionar calibração por consumo de vigor do kit (Arco/Martelo: 0,25–0,35 solo).");

  /* Regra 5: frontier — comfort duplicando max via aliasOf, noHeavy
     redundante e ruído de ponto flutuante. */
  var frontier = (data.calculated && data.calculated.frontier) || [];
  var optimalsByKey = new Map(
    ((data.calculated && data.calculated.optimals) || []).map(function(o){
      return [o.hunterId + "|" + o.mode, o];
    }));
  frontier.forEach(function(entry){
    var profiles = entry.profiles || [];
    var comfort = profiles.filter(function(p){
      return p.profile === "comfort"; })[0];
    var noHeavy = profiles.filter(function(p){
      return p.profile === "noHeavy"; })[0];
    var maxRef = optimalsByKey.get(entry.hunterId + "|" + entry.mode);
    var comfortKey = comfort && comfort.pieceIds
      ? getCanonicalBuildKey(comfort.pieceIds, poolInfo.canonicalIdOf)
      : null;
    var targetIds = comfort && comfort.marginalGain &&
      comfort.marginalGain.target && comfort.marginalGain.target.pieceIds;
    if(comfortKey && targetIds &&
       comfortKey === getCanonicalBuildKey(targetIds,
         poolInfo.canonicalIdOf))
      push("error", "ALIAS_COLLISION_FRONTIER",
        "calculated.frontier[" + entry.hunterId + "|" + entry.mode +
          "].comfort",
        "Perfil Conforto é a mesma build física do DPS máximo disfarçada por peça aliasOf.",
        "Canonicalizar pieceIds via aliasOf na lista de builds proibidas da fronteira.");
    else if(comfortKey && maxRef && maxRef.pieceIds &&
       comfortKey === getCanonicalBuildKey(maxRef.pieceIds,
         poolInfo.canonicalIdOf))
      push("error", "ALIAS_COLLISION_FRONTIER",
        "calculated.frontier[" + entry.hunterId + "|" + entry.mode +
          "].comfort",
        "Perfil Conforto duplica DPS máximo via aliasOf.",
        "Canonicalizar pieceIds via aliasOf na fronteira.");
    /* Critério de conforto (auditoria #12): recalculado dos campos
       do export — sem Desesperança/Surto; ou remoção/queda vs máximo
       com EHP maior; ou EHP ≥ +5% (máximo com Desesperança/Surto).
       "+2 de defesa" mantendo Desesperança + Surto é erro. */
    if(comfort && comfort.condition && maxRef){
      var maxLv = {};
      (maxRef.skills || []).forEach(function(x){ maxLv[x.skill] = x.level; });
      var maxD = maxLv["Desesperança"] || 0;
      var maxS = maxLv["Surto de Poder Radiante"] || 0;
      var cc = comfort.condition;
      var comfortOk = (!cc.desesperancaLevel && !cc.surtoLevel) ||
        (((maxD > 0 && !cc.desesperancaLevel) || cc.surtoLevel < maxS) &&
          cc.ehp > entry.maxEhp) ||
        ((maxD > 0 || maxS > 0) && cc.ehp >= entry.maxEhp * 1.05);
      if(!comfortOk || cc.qualifiesComfort !== true)
        push("error", "FRONTIER_COMFORT_CRITERION",
          "calculated.frontier[" + entry.hunterId + "|" + entry.mode +
            "].comfort",
          "Conforto não cumpre o critério (Desesperança Lv" +
            cc.desesperancaLevel + ", Surto Lv" + cc.surtoLevel +
            ", EHP " + cc.ehp + " vs maxEhp " + entry.maxEhp +
            "; máximo com Desesperança Lv" + maxD + " e Surto Lv" + maxS + ").",
          "Exigir sem Desesperança/Surto, ou remoção/queda vs máximo com EHP maior, ou EHP pelo menos 5% maior que o do máximo.");
    }
    if(comfort && comfort.condition &&
       comfort.condition.qualifiesNoHeavy && noHeavy &&
       noHeavy.damage === comfort.damage &&
       noHeavy.referencesProfile !== "comfort")
      push("warn", "FRONTIER_NOHEAVY_REDUNDANT",
        "calculated.frontier[" + entry.hunterId + "|" + entry.mode +
          "].noHeavy",
        "Conforto já é livre de condicionais pesados (" + comfort.damage +
          "), forçando noHeavy a escolher variante inferior/empatada.",
        "Permitir que noHeavy referencie comfort quando comfort.condition.qualifiesNoHeavy === true.");
    [comfort, noHeavy].filter(Boolean).forEach(function(prof){
      if(hasFloatNoise(prof.affinity) || hasFloatNoise(prof.passiveMult))
        push("warn", "FLOAT_NOISE",
          "calculated.frontier[" + entry.hunterId + "|" + entry.mode +
            "]." + prof.profile,
          "Ruído IEEE-754 detectado (affinity=" + prof.affinity +
            ", passiveMult=" + prof.passiveMult + ").",
          "Aplicar roundMetric(v, 2) em affinity e roundMetric(v, 4) em passiveMult.");
    });
  });

  /* Regra 6: matchup — ordem de slots, visagem/arma S1 do Predestinado
     e fraqueza dupla subótima. Entrada S0 fora do pre-s1 sem arma S1
     compartilhável do (tipo, elemento) não é erro: fica contada em
     summary.fatedS0OutsidePreS1 como justificada. */
  var matchups = (data.calculated && data.calculated.matchup) || [];
  var fatedS0 = { count: 0, justified: 0, byElement: {} };
  var fatedMulti = [];
  matchups.forEach(function(m){
    var windowId = m.window && m.window.id;
    if(piecesById.size && Array.isArray(m.pieceIds) &&
       m.pieceIds.length === 5){
      var slots = m.pieceIds.map(function(id){
        var pc = piecesById.get(id);
        return pc ? pc.slot : null;
      });
      if(slots.every(Boolean) &&
         slots.join(",") !== CANONICAL_SLOTS.join(","))
        push("error", "SLOT_ORDER_DRIFT",
          "calculated.matchup[" + m.hunterId + "|" + m.monster + "|" +
            windowId + "].pieceIds",
          "pieceIds fora da ordem canônica: [" + slots.join(", ") + "].",
          "Aplicar canonicalizeSlotOrder() antes da serialização.");
    }
    /* skills[] determinísticas (auditoria #12 item 13): nível desc,
       nome asc — a mesma build não troca a ordem entre janelas. */
    if(Array.isArray(m.skills)){
      var sortedSkills = m.skills.slice().sort(function(a, b){
        return b.level - a.level ||
          (a.skill < b.skill ? -1 : a.skill > b.skill ? 1 : 0);
      });
      if(JSON.stringify(sortedSkills) !== JSON.stringify(m.skills))
        push("error", "MATCHUP_SKILLS_ORDER",
          "calculated.matchup[" + m.hunterId + "|" + m.monster + "|" +
            windowId + "].skills",
          "skills[] fora da ordem determinística (nível desc, nome asc).",
          "Ordenar skills[] por level desc, skill asc antes de serializar.");
    }
    if(m.hunterId !== "fated" || !m.variantElement) return;
    var expected = ELEMENT_VISAGE_DEFAULTS[m.variantElement];
    if(expected && (m.visageInkId !== expected.inkId ||
       (m.visageCoreId || null) !== expected.coreId))
      push("error", "FATED_VISAGE_MISMATCH",
        "calculated.matchup[fated|" + m.monster + "|" + windowId + "]",
        "variantElement=\"" + m.variantElement + "\" usando núcleo \"" +
          m.visageCoreId + "\" + tinta \"" + m.visageInkId +
          "\" (esperado \"" + expected.coreId + "\" + \"" +
          expected.inkId + "\").",
        "Derivar visageCoreId e visageInkId dinamicamente de variantElement.");
    if(windowId !== "pre-s1" && m.weapon && m.weapon.season === "S0"){
      fatedS0.count++;
      fatedS0.byElement[m.variantElement] =
        (fatedS0.byElement[m.variantElement] || 0) + 1;
      var shared = s1WeaponIndex.get(
        m.weapon.type + "::" + m.variantElement);
      if(shared)
        push("error", "FATED_S1_WEAPON_MISSING",
          "calculated.matchup[fated|" + m.monster + "|" + windowId + "]",
          "Usando arma S0 \"" + m.weapon.name +
            "\" havendo R15 S1 compartilhável \"" + shared.name + "\" (" +
            shared.weaponStats.atk + "/" + shared.weaponStats.elem + ").",
          "Usar buildSharedS1WeaponIndex() para atribuir arma S1 por (tipo, variantElement) fora de pre-s1.");
      else fatedS0.justified++;
    }
    if(m.weakness && m.weakness.length > 1) fatedMulti.push(m);
  });
  var fatedBestByElement = {};
  matchups.forEach(function(m){
    if(m.hunterId === "fated" && m.mode === "geral" && m.variantElement){
      var k = m.variantElement + "|" + (m.window && m.window.id);
      fatedBestByElement[k] =
        Math.max(fatedBestByElement[k] || 0, m.damage);
    }
  });
  fatedMulti.forEach(function(m){
    if(m.mode !== "geral") return;
    m.weakness.forEach(function(altEl){
      if(altEl === m.variantElement) return;
      var altDmg = fatedBestByElement[altEl + "|" +
        (m.window && m.window.id)];
      if(altDmg && altDmg > m.damage)
        push("error", "FATED_MULTI_WEAKNESS_SUBOPTIMAL",
          "calculated.matchup[fated|" + m.monster + "|" +
            (m.window && m.window.id) + "]",
          "Escolheu " + m.variantElement + " (" + m.damage +
            "), mas outra fraqueza do monstro (" + altEl + ") atinge " +
            altDmg + ".",
          "Usar resolveBestMatchupConfig() para testar todas as fraquezas da lista.");
    });
  });

  /* Regra 7: squadCross estagnado (busca local nunca muda o Main). */
  var squadCross = (data.calculated && data.calculated.squadCross) || [];
  if(squadCross.length &&
     !squadCross.some(function(s){ return s.mainReoptimized; }))
    push("warn", "SQUADCROSS_STAGNATION", "calculated.squadCross",
      "mainReoptimized é false em 0/" + squadCross.length +
        " cruzamentos (busca local de 1 peça presa em vale de energia).",
      "Trocar busca local de 1 peça por reoptimizeSquadMainExact() sob os buffs do time.");

  var byRule = {};
  issues.forEach(function(iss){
    byRule[iss.ruleId] = (byRule[iss.ruleId] || 0) + 1;
  });
  return {
    appVersion: (data.meta && data.meta.appVersion) || "unknown",
    summary: {
      totalIssues: issues.length,
      errors: issues.filter(function(i){
        return i.severity === "error"; }).length,
      warnings: issues.filter(function(i){
        return i.severity === "warn"; }).length,
      byRule: byRule,
      poolReduction: {
        rawUsable: poolInfo.rawUsableCount,
        canonical: poolInfo.dedupedCount,
        aliasesRemoved: poolInfo.rawUsableCount - poolInfo.dedupedCount
      },
      fatedS0OutsidePreS1: fatedS0
    },
    issues: issues
  };
}
export const MHO_ENGINE = {
  CANONICAL_SLOTS: CANONICAL_SLOTS,
  SKILL_SYNONYMS_EN_TO_PT: SKILL_SYNONYMS_EN_TO_PT,
  ELEMENT_VISAGE_DEFAULTS: ELEMENT_VISAGE_DEFAULTS,
  NON_MONOTONIC_SKILLS: NON_MONOTONIC_SKILLS,
  roundMetric: roundMetric,
  hasFloatNoise: hasFloatNoise,
  buildCanonicalPool: buildCanonicalPool,
  getCanonicalBuildKey: getCanonicalBuildKey,
  canonicalizeSlotOrder: canonicalizeSlotOrder,
  buildSharedS1WeaponIndex: buildSharedS1WeaponIndex,
  resolveBestMatchupConfig: resolveBestMatchupConfig,
  pruneSlotPareto: pruneSlotPareto,
  reoptimizeSquadMainExact: reoptimizeSquadMainExact,
  auditExport: auditExport
};


/* ============================================================================
   CLI (só Node — não roda no navegador)
   ============================================================================ */
function loadAndMergeJson(filePaths) {
  const merged = { meta: {}, catalog: {}, calculated: {} };
  for (const fp of filePaths) {
    const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
    if (raw.meta) Object.assign(merged.meta, raw.meta);
    if (raw.catalog) Object.assign(merged.catalog, raw.catalog);
    if (raw.calculated) Object.assign(merged.calculated, raw.calculated);
  }
  return merged;
}

function runCli() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const jsonFlag = args.includes('--json');
  const maxShowArg = args.find((a) => a.startsWith('--limit='));
  const limit = maxShowArg ? Number(maxShowArg.split('=')[1]) : 40;
  const files = args.slice(1).filter((a) => !a.startsWith('--'));

  if (!cmd || cmd === '--help' || files.length === 0) {
    console.log([
      'Uso:',
      '  node scripts/mho-muse-engine.mjs audit <export1.json> [export2.json ...] [--json] [--limit=40]',
      '  node scripts/mho-muse-engine.mjs pool-stats <export.json>',
    ].join('\n'));
    process.exit(0);
  }

  const data = loadAndMergeJson(files);

  if (cmd === 'pool-stats') {
    const pool = buildCanonicalPool(data.catalog?.pieces || []);
    const s1Weapons = [...buildSharedS1WeaponIndex(data.catalog?.hunters || []).entries()].map(
      ([k, v]) => ({ key: k, weapon: v.name, atk: v.weaponStats.atk, elem: v.weaponStats.elem, aff: v.weaponStats.aff })
    );
    console.log(JSON.stringify({
      rawUsablePieces: pool.rawUsableCount,
      canonicalPieces: pool.dedupedCount,
      duplicatesRemoved: pool.rawUsableCount - pool.dedupedCount,
      sharedS1WeaponsCount: s1Weapons.length,
      sharedS1Weapons: s1Weapons,
    }, null, 2));
    process.exit(0);
  }

  if (cmd === 'audit') {
    const report = auditExport(data);
    if (jsonFlag) {
      console.log(JSON.stringify(
        { ...report, issues: report.issues.slice(0, limit) }, null, 2));
    } else {
      console.log(`=== MHO Muse Gatekeeper (${report.appVersion}) ===`);
      console.log(`Erros: ${report.summary.errors} | Avisos: ${report.summary.warnings}`);
      console.log(`Pool: ${report.summary.poolReduction.rawUsable} -> ${report.summary.poolReduction.canonical} canônicas`);
      console.log('Predestinado S0 fora do pre-s1:',
        report.summary.fatedS0OutsidePreS1);
      console.log('Por regra:', report.summary.byRule);
      console.log('---');
      for (const iss of report.issues.slice(0, limit)) {
        console.log(`[${iss.severity.toUpperCase()}] ${iss.ruleId} @ ${iss.path}`);
        console.log(`  Problema: ${iss.message}`);
        console.log(`  Correcao: ${iss.fixHint}`);
      }
      if (report.issues.length > limit)
        console.log(`... e mais ${report.issues.length - limit} ocorrencias (use --limit=500 para ver tudo).`);
    }
    process.exit(report.summary.errors > 0 ? 1 : 0);
  }
}

if (process.argv[1] &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}

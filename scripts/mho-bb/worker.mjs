/* Worker do Solver B&B (v5.84) — module worker, sem dependência de Node.
   Carrega o bundle do kit (kit/browser.js) + os dados derivados do export
   v5.82 (data/*.json) e resolve UM job por vez. O motor atual do painel
   continua intacto: qualquer erro aqui faz o BbRunner voltar para ele.
   Matchup (monstro) NÃO passa por aqui — continua no motor atual. */
import { compileSolverIR, solveBranchAndBound, MhoTranslator, BbAbortError } from './kit/browser.js';

const DATA = new URL('./data/', import.meta.url);

let bundleP = null;
function loadBundle() {
  if (!bundleP) {
    bundleP = (async () => {
      async function loadJson(name) {
        const r = await fetch(new URL(name, DATA));
        if (!r.ok) throw new Error(name + ' HTTP ' + r.status);
        return r.json();
      }
      const [domain, modelConfig, i18n] = await Promise.all([
        loadJson('domain.json'),
        loadJson('model-config.json'),
        loadJson('i18n-catalog.json'),
      ]);
      return { domain, modelConfig, i18n, translator: new MhoTranslator(i18n) };
    })();
    bundleP.catch(() => { bundleP = null; });
  }
  return bundleP;
}

const aborts = new Map(); // job id -> true quando cancelado

/* Família do kit (slug do set sem '-radiante') a partir de uma peça de
   prova do painel: o painel exclui por nome de família em pt-BR
   ('Diablos Negra'); o kit, por slug ('diablos-negra'). */
function familySlug(bundle, probePieceName) {
  const id = bundle.translator.resolveId('pieces', probePieceName);
  if (!id) throw new Error('Peça desconhecida para exclusão: ' + probePieceName);
  const piece = bundle.domain.pieces.find((p) => p.id === id);
  if (!piece) throw new Error('Peça fora do domínio: ' + probePieceName);
  return piece.setId.replace(/-radiante$/, '');
}

self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.cancel !== undefined && m.cancel !== null) { aborts.set(m.cancel, true); return; }
  const job = m.job;
  if (!job || m.id === undefined || m.id === null) return;
  try {
    const b = await loadBundle();
    const lockedSlots = {};
    for (const slot of Object.keys(job.lockedBySlot || {})) {
      const name = job.lockedBySlot[slot];
      if (!name) continue;
      const id = b.translator.resolveId('pieces', name);
      if (!id) throw new Error('Peça travada desconhecida: ' + name);
      lockedSlots[slot] = id;
    }
    const excludedMonsterFamilies = (job.familyProbes || []).map((p) => familySlug(b, p.pieceName));
    const req = {
      hunterId: job.hid,
      mode: job.mode,
      scenario: job.scenario || 'theoretical',
      profile: 'max',
      window: 'completo',
      lockedSlots: Object.keys(lockedSlots).length ? lockedSlots : undefined,
      excludedMonsterFamilies: excludedMonsterFamilies.length ? excludedMonsterFamilies : undefined,
    };
    const ir = compileSolverIR(b.domain, b.modelConfig, req);
    const res = solveBranchAndBound(b.domain, b.modelConfig, ir, req, {
      onProgress: (pr) => {
        try { self.postMessage({ id: m.id, t: 'p', pr }); } catch (_) { /* worker encerrado */ }
      },
      shouldAbort: () => !!aborts.get(m.id),
    });
    /* O painel reidrata por NOME (SV_PIECE_BY_NAME); os ids do kit são
       slugs — manda os nomes junto (o id fica para depuração). Usa o
       entity() do tradutor: 50 peças só têm nome em EN no catálogo
       (pt nulo, ex.: Lavasioth Vambraces VI) e o fallback pt→en é
       obrigatório — `rec.pt || id` devolvia o slug e a reidratação
       falhava (4 peças, fallback no painel). */
    const pieceNamesBySlot = {};
    for (const slot of Object.keys(res.piecesBySlot)) {
      const id = res.piecesBySlot[slot];
      pieceNamesBySlot[slot] = b.translator.entity('pieces', id, 'pt').value;
    }
    self.postMessage({ id: m.id, t: 'd', out: {
      piecesBySlot: res.piecesBySlot,
      pieceNamesBySlot,
      pieceIds: res.pieceIds,
      kitDamage: res.evaluation.damage,
      kitPhys: res.evaluation.physDamage,
      kitElem: res.evaluation.elemDamage,
      kitAff: res.evaluation.affinity,
      kitDef: res.evaluation.defTotal,
      weaponId: res.weapon.id,
      buddyId: res.evaluation.buddyId,
      ms: res.searchStats.elapsedMs,
      nodes: res.searchStats.nodesVisited,
    } });
  } catch (err) {
    if (err instanceof BbAbortError || (err && err.name === 'BbAbortError')) {
      self.postMessage({ id: m.id, t: 'd', out: { cancelled: true } });
    } else {
      self.postMessage({ id: m.id, t: 'd', out: { bbError: String((err && err.message) || err) } });
    }
  } finally {
    aborts.delete(m.id);
  }
};

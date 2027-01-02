// Regles de combat d'Ascendance, reecrites depuis le C++ (TurnManager_*.cpp). Aucun affichage ici.
// Tout l'etat est un objet simple et le hasard vient de etat.rng : deux navigateurs qui jouent
// les memes actions obtiennent exactement le meme combat (c'est la base du PvP).
export const NIVEAU = 50, SEUIL = 100;
const SOL = { explosion: 0.8, electro: 0.35, aurore: 0.4, gel: 30, vapeur: 0.5, detonation: 1.5 }; // vapeur : part des degats qui passe
const SOMMEIL = .15; // part des PV que Bjorn recupere a chaque tour d'hibernation
const PROLONGATION = { debut: 60, bonus: 5 };
const R = Math.round;

const PAIRES = { 'Feu+Foudre': 'EXPLOSION', 'Eau+Foudre': 'ÉLECTROCUTION', 'Eau+Glace': 'GEL', 'Feu+Glace': 'CHOC THERMIQUE', 'Eau+Feu': 'VAPEUR', 'Foudre+Glace': 'AURORE' };
export const elSort = (p, s) => s?.el || s?.eff === 'lameTrempee' && p.lame || p.el; // Castor et Lumi ont un sort d'un autre element que le leur, Isolde frappe avec celui qu'elle a avale
const DUO = {}; for (const k in PAIRES) { const [a, b] = k.split('+'); (DUO[a] ||= {})[b] = (DUO[b] ||= {})[a] = PAIRES[k]; }
export const reaction = (a, b) => (a && b && DUO[a]?.[b]) || '';

// ---------- hasard reproductible (mulberry32)
function hasard(e) {
  e.rng = (e.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(e.rng ^ (e.rng >>> 15), 1 | e.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (e, a, b) => a + (b - a) * hasard(e);

// ---------- acces
export const perso = (e, id) => e.persos[id];
export const vivant = p => p.pv > 0;
export const camp = (e, c) => e.persos.filter(p => p.camp === c);
const present = p => p.pv > 0 && p.fige < 0; // en vie et pas fige par l'Arret du temps d'Ottilie
const vivants = (e, c) => e.persos.filter(p => p.camp === c && present(p)), debout = (e, c) => e.persos.filter(p => p.camp === c && p.pv > 0); // debout compte aussi les figes : pour les bonus d'equipe
const passif = (p, t) => p.passif.t === t ? p.passif : null;
const equipier = (e, p, t) => e.persos.find(q => q.camp === p.camp && q.pv > 0 && q.passif.t === t)?.passif || null; // passif d'equipe : un porteur en vie suffit
const oter = (p, champ, n) => { p[champ] = { ...p[champ] }; delete p[champ][n]; };

const CHOC = d => Math.round(200 + 4 * d) / 100, dupBoost = (e, p, reac) => e.persos.find(q => q.camp === p.camp && q.pv > 0 && q.passif.t === 'boost' && q.passif.reac === reac)?.passif.dup || 0; // Ember et Solenne : leurs doublons renforcent le Choc thermique et la Vapeur
// Doublons : +10 % par doublon sur les bonus du passif. Les seuils, durees, plafonds et malus ne bougent pas (BoosterPassifs).
// le texte suit les doublons. Seuils, malus et plafonds ne bougent pas. AUTRES : chiffres ecrits dans le texte mais calcules a partir de v
const AUTRES = { bobine: [12], grace: [50, 18, 6], abois: [80, 200], instable: [30] }, sansBonus = q => q.v / (1 + .1 * (q.dup || 0)); // sansBonus : la valeur sans doublon, pour les malus
function texteBooste(q, o, k) {
  const suit = [q.v, q.equipe, q.reduc, ...(AUTRES[q.t] || [])], ecrit = x => String(Math.round(x * 10) / 10).replace('.', ','); let inflige = q.t === 'vaBanque';
  const t = q.desc.replace(/\d+(?= %)/g, (m, i) => { if (/(perd|subit \+) ?$/.test(q.desc.slice(0, i))) return m; if (inflige) { inflige = false; return ecrit((o.inflige - 1) * 100); } return suit.includes(+m) ? ecrit(q.t === 'regeneration' ? o.v : m * k) : m; });
  const mots = { premierSang: ['2 fois', ecrit(1 + o.v / 100) + ' fois'], decisif: ['de la cible :', `de la cible et inflige +${5 * o.dup} % de dégâts :`], leger: ['deux fois moins d\'effet', `${ecrit(o.v)} % d'effet en moins`], VAPEUR: ['de moitié', `de ${50 + 2 * o.dup} %`], 'CHOC THERMIQUE': ['double les', `multiplie par ${String(CHOC(o.dup)).replace('.', ',')} les`], augures: ['20 points', ecrit(o.v) + ' points'], '': [GAIN + ' $', GAIN * k + ' $'] }[q.reac || q.t];
  return mots ? t.replace(...mots) : t;
}
export const booster = (q, d) => { if (!d) return q; if (q.t === 'endurance' || q.t === 'horloge') return { ...q, dup: d }; /* un plafond plus haut rendrait Brannok plus fragile */ const k = 1 + .1 * d, o = { ...q, dup: d }; if (q.t === 'leger') o.v = 50; for (const x of ['v', 'equipe', 'reduc']) if (typeof o[x] === 'number') o[x] = q.t === 'regeneration' ? R(o[x] * k) : o[x] * k; if (o.inflige > 1) o.inflige = 1 + (o.inflige - 1) * k; if (o.subi < 1) o.subi = Math.max(.05, 1 - (1 - o.subi) * k); if (q.desc) o.desc = texteBooste(q, o, k); return o; };

// equipes = [[cle, ...4], [cle, ...4]], donnees = data.json. Une cle seule = niveau 50 sans rien d'autre (PvP).
// En solo une place est { c: cle, niv: niveau de combat, pv: +% PV, def: +% DEF, dup: doublons, sorts: sorts appris }.
// etage = { boss, mod, multPV, multAtk, bonus } (chateau.js, expedition.js) : le camp 1 est celui de l'etage
export function creer(donnees, equipes, graine, etage = null) {
  const e = { rng: graine | 0, sol: null, brume: [0, 0], fendues: [], tour: 0, actif: -1, fin: -1, main: graine & 1, reagit: false, meca: null, regen: 0, encore: false, dist: null, copie: [null, null], rouge: null, liens: [], reactions: [0, 0], persos: [] };
  equipes.forEach((eq, c) => eq.forEach(x => {
    const v = typeof x === 'string' ? { c: x } : x, cle = v.c, d = donnees.persos[cle], q = booster(d.passif, v.dup), pv = R(d.pv * (1 + (v.pv || 0) / 100));
    e.persos.push({ id: e.persos.length, cle, nom: d.nom, camp: c, el: d.el, niv: v.niv ?? NIVEAU, pv, pvMax: pv, atk: d.atk, def: R(d.def * (1 + (v.def || 0) / 100)), vit: d.vit, pc: d.pc, pcMax: d.pc,
      passif: q, sorts: v.sorts?.length ? [...d.sorts, ...v.sorts] : d.sorts, init: 0, bouclier: 0, bouclierTours: 0, garde: false, mult: q.t === 'vaBanque' ? q.inflige : 1, recu: q.t === 'vaBanque' ? q.subi : 1,
      bonus: {}, inflige: 0, subi: 0, veng: 0, morts: 0, tue: false, rejoue: 0, reserve: false, pacte: null, releve: false, focus: null, meneur: 0,
      cd: Object.fromEntries((v.sorts?.length ? [...d.sorts, ...v.sorts] : d.sorts).filter(s => s.eff === 'surcharge').map(s => [s.id, 3])), buffs: [], provoque: null, charge: null, echo: null, // Surcharge : pas avant son 3e tour
      surchargePc: 0, joues: 0,
      coups: {}, rencontres: {}, touches: {}, rage: 0, rageTouche: false, rebond: false, immunise: false, combo: null, phase: null,
      absorbe: false, double: false, posture: false, crois: 1, defCum: 1, sceau: 1, argent: 0, gainArgent: 1, prochainX2: false, boost: false, coupsDonnes: 0, meute: null, souffle: false,
      abri: -1, clone: 0, cloneBrise: false, lame: null, traque: null, charme: false, aube: null, fige: -1, cache: -1, photo: pv,
      ardoise: 0, tournee: false, pantin: -1, balle: 0, elan: 0, fleur: 0, gestes: [], geste: null, fioles: [], heritier: -1, legue: false, socle: null, augure: -1, malheur: -1, bulle: null, dort: 0, taniere: 0, ambi: 0, sifflets: 0, derniere: null });
  }));
  for (const c of [0, 1]) {
    const eq = camp(e, c);
    if (new Set(eq.map(p => p.el).filter(Boolean)).size >= 4)
      for (const p of eq) { p.pvMax = p.pv = R(p.pv * (1 + donnees.harmonie / 100)); p.def = R(p.def * (1 + donnees.harmonie / 100)); }
  }
  for (const c of [0, 1]) { const a = camp(e, c).find(p => passif(p, 'aguerri')); if (a) for (const x of camp(e, 1 - c)) x.provoque = { par: a.id, tours: 1 }; }
  if (etage) preparerEtage(e, etage);
  for (const p of e.persos) if (passif(p, 'testament')) p.socle = { atk: p.atk, def: p.def, vit: p.vit }; // Alienor legue ses stats de depart
  { const z = e.persos.find(p => passif(p, 'envers')); if (z) { e.dist = { tours: z.passif.tours, d: {} }; distordre(e, true); } for (const p of e.persos) p.photo = p.pv; }
  for (const p of e.persos) if (passif(p, 'grace')) { gracier(p, 1); p.pv = p.pvMax; } // Aurelle entre avec son bonus et tous ses PV
  return e;
}

// Copie rapide pour la recherche de l'IA (les donnees fixes restent partagees).
export function copier(e) {
  return { ...e, meca: e.meca && { ...e.meca }, liens: e.liens.slice(), reactions: e.reactions.slice(), copie: e.copie.slice(), brume: e.brume.slice(), fendues: e.fendues.slice(), persos: e.persos.map(p => ({ ...p, cd: { ...p.cd }, buffs: p.buffs.map(b => ({ ...b })), meute: p.meute && { ...p.meute, eq: { ...p.meute.eq } },
    provoque: p.provoque && { ...p.provoque }, coups: { ...p.coups }, rencontres: { ...p.rencontres }, touches: { ...p.touches } })) };
}

// ---------- degats
const nbSol = e => e.sol ? 2 : 0;
export const solVerrouille = e => e.persos.some(p => p.pv > 0 && p.buffs.some(b => b.t === 'verrou')); // Verrou de Sybille et d'Edvard
const sceauContre = (e, p) => e.persos.find(q => q.pv > 0 && q.camp !== p.camp && q.buffs.some(b => b.t === 'verrou')); // le sol scelle ne sert qu'a l'equipe qui l'a scelle
// Ce que le sort declenche avec le sol : la Fission l'avale, elle ne reagit pas
const aubeOuNuit = (e, p) => { const el = p.el === 'Glace' ? 'Glace' : 'Feu', autre = el === 'Feu' ? 'Glace' : 'Feu'; return e.sol === el ? [autre, el] : [el, autre]; }; // Crepuscule de Nyx : si le sol a deja son element, elle commence par l'autre, sinon le Choc thermique ne partirait pas
export const reactionDe = (e, p, s) => { if (s?.eff === 'ficelles') return ''; if (s?.eff === 'lancer') return p.fioles[0] || ''; if (s?.eff === 'crepuscule' && !s.el) return sceauContre(e, p) ? '' : reaction(e.sol, aubeOuNuit(e, p)[0]) || 'CHOC THERMIQUE'; if (s?.eff === 'jumeau') s = { ...aRelancer(e, p), el: p.el }; return s?.eff === 'fission' || sceauContre(e, p) ? '' : reaction(e.sol, elSort(p, s)); };
function multiplicateur(e, a, c) { // tout ce qui multiplie un coup, sans consommer aucun etat
  let m = (1 + a.niv / 100) * a.mult * c.recu, q;
  if ((q = passif(a, 'exploiteur')) && e.sol === a.el) m *= 1 + q.v / 100;
  if (q = passif(a, 'fureur')) m *= 1 + (a.coups[c.id] || 0) * q.v / 100;
  if ((q = passif(a, 'premierSang')) && !a.touches[c.id]) m *= 1 + q.v / 100;
  if ((q = passif(a, 'sangFroid')) && a.pv / a.pvMax * 100 < q.seuil) m *= 1 + q.v / 100;
  if (a.prochainX2) m *= 2;
  if (a.elan) m *= 1 + a.elan / 100; // Calixte vient de tourner le barillet
  if ((q = passif(a, 'barillet')) && a.balle === 5) m *= 1 + q.v / 100;
  if ((q = passif(a, 'kata')) && a.gestes.length > 3 && e.actif === a.id) m *= 1 + q.v / 100; // Lian, quatre etoiles
  if (a.fleur > 2 && (q = equipier(e, a, 'fleurs'))) m *= 1 + q.v / 100; // Nivia
  if (q = e.persos.find(x => x.camp === a.camp && x.pv > 0 && x.ambi && passif(x, 'ambiance'))) m *= 1 + q.ambi * q.passif.v / 100; // Jett
  if (c.dort) m /= 2; // Bjorn hiberne
  if (q = passif(a, 'rage')) m *= 1 + a.rage * q.v / 100;
  if (c.abri >= 0) m *= ABRI;
  if (q = passif(c, 'aguerri')) m *= 1 - Math.min((c.rencontres[a.id] || 0) * q.v, q.max) / 100;
  if ((q = passif(a, 'chasseur')) && c.pv / c.pvMax < a.pv / a.pvMax) m *= 1 + q.v / 100;
  if (passif(a, 'karma') && a.subi > a.inflige) m *= 1 + a.passif.v / 100;
  if (passif(c, 'karma') && c.inflige > c.subi) m *= 1 + sansBonus(c.passif) / 100;
  if (c.pv / c.pvMax < .25 && (q = equipier(e, c, 'gardien'))) m *= 1 - q.v / 100;
  if (c.garde) m /= 2;
  if (c.posture) m *= .6;
  if (e.meca) m *= multMeca(e, a, c);
  if (e.fendues.includes(c.id)) m *= CHOC(dupBoost(e, a, 'CHOC THERMIQUE'));
  if (e.brume[c.camp] > 0) m *= SOL.vapeur - .02 * dupBoost(e, c, 'VAPEUR');
  return m;
}
const plafond = (c, d) => passif(c, 'endurance') ? Math.min(d, c.pvMax * c.passif.v / 100) : d; // Brannok
const coeur = (a, c, perce) => Math.max(2 * a.atk - (perce ? 0 : c.def), 0.5 * a.atk);
const forceDecisif = a => perceProchain(a) ? 1 + .05 * (a.passif.dup || 0) : 1;
const perceProchain = a => !!passif(a, 'decisif') && a.coupsDonnes % 3 === 2; // Hayate : le 3e, le 6e...
const perforante = a => !!passif(a, 'barillet') && a.balle === 2; // la 3e balle de Calixte
export const estimer = (e, a, c, mult = 1, perce = false) => Math.max(1, plafond(c, coeur(a, c, perce || perceProchain(a) || perforante(a)) * mult * forceDecisif(a) * multiplicateur(e, a, c))); // sans hasard

const elan = (e, a) => { const z = e.dist?.d[a.id] > 0 && equipier(e, a, 'envers'); return z ? 1 + z.v / 100 : 1; }; // Zahir : ses allies accelerees par la Distorsion tapent plus fort
function calculer(e, a, c, mult, perce, ev) {
  if (perceProchain(a)) { perce = true; mult *= forceDecisif(a); ev?.push({ t: 'passif', id: a.id, quoi: 'decisif', sur: c.id }); }
  if (passif(a, 'decisif')) a.coupsDonnes++; if (perforante(a)) perce = true;
  let d = coeur(a, c, perce) * entre(e, 0.85, 1.15) * mult * multiplicateur(e, a, c) * elan(e, a);
  if (e.tour > PROLONGATION.debut) d *= 1 + (e.tour - PROLONGATION.debut) * PROLONGATION.bonus / 100;
  const i = e.fendues.indexOf(c.id); if (i >= 0) e.fendues.splice(i, 1);
  a.prochainX2 = false; // deja compte dans multiplicateur
  if (passif(c, 'endurance') && d > c.pvMax * c.passif.v / 100) ev?.push({ t: 'passif', id: c.id, quoi: 'endurance' });
  d = Math.max(1, plafond(c, d)); const n = R(d); a.inflige += n; c.subi += n; if (a.pacte) a.pacte = { ...a.pacte, deg: a.pacte.deg + n };
  return d;
}
function relever(e, c, ev) { // Taran : ses ancetres le relevent, une fois
  if (c.pv > 0 && passif(c, 'grace')) gracier(c);
  if (c.pv <= 0 && c.aube && vivant(e.persos[c.aube.par])) { c.pv = Math.max(1, R(c.pvMax * c.aube.v / 100)); c.aube = null; ev.apres = { t: 'aubeSauve', id: c.id, pv: c.pv }; return; } // Solenne
  if (c.pv > 0 || c.releve || !passif(c, 'ancetres')) return; c.releve = true; c.pv = Math.max(1, R(c.pvMax * c.passif.v / 100)); ev.apres = { t: 'passif', id: c.id, quoi: 'ancetres', pv: c.pv };
}
const suite = ev => { if (ev.apres) { ev.push(ev.apres); delete ev.apres; } };
const ABRI = .7; // part des degats que subit celui qui abrite un allie
const garant = (e, c) => e.persos.find(p => p.abri === c.id && present(p) && !p.bulle) || c; // Nereus prend les degats a la place de l'allie qu'il abrite
function abrite(e, c, ev) { const g = garant(e, c); if (g !== c && !ev.some(x => x.t === 'abrite' && x.sur === c.id)) ev.push({ t: 'abrite', id: g.id, sur: c.id }); return g; }
function esquive(e, a, c, ev) { // Kagero : toute l'attaque passe dans le clone, qui explose sur l'attaquant
  if (c.cloneBrise || c.fige >= 0) return true; if (!c.clone) return false;
  const n = R(c.pvMax * c.clone / 100); c.clone = 0; c.cloneBrise = true; ev.push({ t: 'clone', id: c.id, sur: a.id }); infliger(e, a, n, ev, { par: c.id, clone: true }); return true;
}
export const lies = (e, c) => { const L = e.liens.find(l => l.ids.includes(c.id)), M = L ? L.ids.map(i => e.persos[i]).filter(present) : []; return M.length > 1 ? M : null; }; // ceux qui partagent ses degats
function infliger(e, c, d, ev, extra) { // le Fil rouge de Colombe : l'autre bout prend une part du coup
  const F = e.rouge, o = F && d > 0 && extra.fil === undefined && c.fige < 0 && !c.bulle && (c.id === F.a || c.id === F.b) ? e.persos[c.id === F.a ? F.b : F.a] : null, n = partager(e, c, d, ev, extra);
  if (o && present(o)) partager(e, o, Math.max(1, R(d * F.v / 100)), ev, { ...extra, fil: c.id }); return n;
}
function partager(e, c, d, ev, extra) { // un lien partage le coup a parts egales entre ceux qui restent
  if (d <= 0 || c.fige >= 0) return 0; c = abrite(e, c, ev);
  const M = lies(e, c); if (!M) return encaisser(e, c, d, ev, extra);
  const part = Math.max(1, R(d / M.length)); let r = 0; for (const m of M) { const n = encaisser(e, m, part, ev, m === c ? extra : { ...extra, lien: c.id }); if (m === c) r = n; } return r;
}
const bas = (e, c) => e.tuto ? Math.min(c.pv, R(c.pvMax / 4)) : 0; // pendant les tours ecrits du tutoriel, personne ne meurt
const maudit = p => p.buffs.some(b => b.t === 'malediction'); // Vesper : ni soin ni bouclier
function bloque(p, ev) { if (!maudit(p)) return false; ev.push({ t: 'soinBloque', id: p.id }); return true; }
function abriter(e, c, n, ev, tours = 2) { if (bloque(c, ev)) return false; const t = dureeBien(e, c, tours); c.bouclierTours = c.bouclier > 0 ? Math.max(c.bouclierTours, t) : t; c.bouclier += n; return true; } // un bouclier pose tient 2 tours de son porteur
const tremper = (e, c, tours, ev) => { c.buffs = c.buffs.filter(b => b.t !== 'trempe'); c.buffs.push({ t: 'trempe', tours: dureeMal(e, c, tours), mal: true }); ev.push({ t: 'trempe', id: c.id }); };
function percer(e, c, d, ev, par) { // la bulle d'Ondine prend tout le coup a la place de celui qu'elle enferme. -1 : il n'a pas ete touche
  const n = Math.max(1, R(d)), b = c.bulle, pv = Math.max(0, b.pv - n), a = e.persos[par], q = passif(e.persos[b.par], 'eclabousse'); c.bulle = pv ? { ...b, pv } : null; ev.push({ t: 'bulleCoup', id: c.id, n, reste: pv, par });
  if (!pv) { ev.push({ t: 'bulleFin', id: c.id }); if (q && a && vivant(a)) tremper(e, a, q.tours, ev); } return -1;
}
function accomplir(e, q, ev, c) { // Cassandre l'avait dit : son equipe accelere
  const n = passif(q, 'augures')?.v || 0; if (n) for (const p of vivants(e, q.camp)) if (!impassible(p)) p.init = Math.min(SEUIL, p.init + n); ev.push({ t: 'accompli', id: q.id, sur: c.id, n: R(n) });
}
function noter(e, c, d, ev) { // Anton : une part du coup va sur son ardoise, et la moitie de ceux de ses allies pendant sa tournee
  const T = e.persos.find(p => p.tournee && p.camp === c.camp && p !== c && present(p)), q = passif(c, 'ardoise'); if (!T && !q) return d; let r = d;
  if (T) { T.ardoise += r / 2; r /= 2; ev.push({ t: 'ardoise', id: T.id, n: R(T.ardoise) }); }
  if (q) { c.ardoise += r * q.v / 100; r *= 1 - q.v / 100; ev.push({ t: 'ardoise', id: c.id, n: R(c.ardoise) }); } return Math.max(1, R(r));
}
function encaisser(e, c, d, ev, extra) { // passe par le bouclier
  if (d <= 0) return 0; if (c.bulle) return percer(e, c, d, ev, extra.par);
  if (c.absorbe) { c.absorbe = false; ev.push({ t: 'absorbe', id: c.id }); soigner(c, d, ev); return 0; }
  if (c.augure >= 0 && extra.lien === undefined && e.persos[extra.par] && e.persos[extra.par].camp !== c.camp) { const q = e.persos[c.augure]; c.augure = -1; if (vivant(q)) { d = Math.max(1, R(d / 2)); accomplir(e, q, ev, c); } }
  d = noter(e, c, d, ev);
  const absorbe = Math.min(c.bouclier, d);
  c.bouclier -= absorbe;
  if (c.immunise && c.bouclier <= 0) c.immunise = false;
  const reel = d - absorbe; c.pv = Math.max(bas(e, c), c.pv - reel); relever(e, c, ev);
  ev.push({ t: 'degats', id: c.id, n: reel, absorbe, pv: c.pv, bouclier: c.bouclier, mort: c.pv <= 0, ...extra }); suite(ev); chasse(e, c, extra.par);
  if (e.meca) mecaDegats(e, c, reel, ev, extra);
  souffle(e, c, extra.par, ev);
  return reel;
}
function brut(e, c, d, ev, extra) { // reaction : traverse le bouclier
  c = abrite(e, c, ev); if (c.pv <= 0) return; if (c.bulle) return percer(e, c, d, ev, extra.par); d = noter(e, c, d, ev);
  const n = Math.max(1, R(d)); c.pv = Math.max(bas(e, c), c.pv - n); relever(e, c, ev);
  ev.push({ t: 'degats', id: c.id, n, absorbe: 0, pv: c.pv, bouclier: c.bouclier, mort: c.pv <= 0, ...extra }); suite(ev); chasse(e, c, extra.par);
  if (e.meca) mecaDegats(e, c, n, ev, extra);
  souffle(e, c, extra.par, ev);
}
function perdre(e, a, n, ev, extra) { // des PV perdus sans attaque : une ardoise a payer, un malheur annonce
  n = R(n); if (n < 1 || !vivant(a)) return; a.pv = Math.max(0, a.pv - n); relever(e, a, ev); ev.push({ t: 'degats', id: a.id, n, absorbe: 0, pv: a.pv, bouclier: a.bouclier, mort: a.pv <= 0, ...extra }); suite(ev); if (e.meca) mecaDegats(e, a, n, ev, extra);
}
function deborder(e, a, c, reste, ev) { // Thalia : ce qui depasse les PV du mort part sur l'ennemi le plus blesse, et ainsi de suite
  const q = passif(a, 'deborde'); if (!q || vivant(c)) return; reste *= q.v / 100;
  while (!vivant(c) && reste >= 1) { const x = vivants(e, c.camp).sort((p, q) => p.pv / p.pvMax - q.pv / q.pvMax || p.id - q.id)[0]; if (!x) return; const pv = x.pv; ev.push({ t: 'deborde', id: x.id, de: c.id }); reste = infliger(e, x, R(plafond(x, reste)), ev, { par: a.id, deborde: c.id }) - pv; c = x; }
}
function tirer(a, ev) { // Calixte : la balle suivante monte dans le canon
  a.elan = 0; if (!passif(a, 'barillet')) return; a.balle = (a.balle + 1) % 6; if (a.balle === 5 || a.balle === 2) ev.push({ t: 'passif', id: a.id, quoi: 'barillet', n: a.balle });
}
const attacher = (a, c, ev) => { if (!passif(a, 'pantin') || a.camp === c.camp || !vivant(c) || a.pantin === c.id) return; a.pantin = c.id; ev.push({ t: 'passif', id: a.id, quoi: 'pantin', sur: c.id }); }; // Colombe
const chasse = (e, c, par) => { const a = e.persos[par]; if (a && c.pv <= 0 && passif(a, 'instinct')) a.tue = true; }; // Wolf
function souffle(e, c, par, ev) { // Kagero : en mourant, il frappe celui qui l'a tue
  const q = passif(c, 'souffle'), a = e.persos[par]; if (!q || c.pv > 0 || c.souffle || !a || a === c || a.pv <= 0) return;
  c.souffle = true; ev.push({ t: 'passif', id: c.id, quoi: 'souffle', sur: a.id });
  infliger(e, a, Math.max(1, R(c.pvMax * q.v / 100)), ev, { par: c.id, souffle: true });
}
function grandir(p, stats, champ, v, max) { // bonus permanent qui se cumule, jusqu'a max fois la stat de depart
  if (p[champ] >= max) return false;
  const n = Math.min(p[champ] * (1 + v / 100), max), k = n / p[champ] - 1; p[champ] = n;
  for (const s of stats) { const g = R(p[s] * k); p[s] += g; if (s === 'pvMax') p.pv += g; }
  return true;
}
const TOUT = ['atk', 'def', 'vit', 'pvMax'];
function apresCoup(e, a, c, ev, d = 0, reel = 0, zone = false) { // reel : ce qui a passe le bouclier
  if (reel < 0) return; // c'est une bulle qui a tout pris
  if (c.fleur && d > 0 && !zone && a.camp !== c.camp) { c.fleur--; if (c.fleur === 2) ev.push({ t: 'fleur', id: c.id, n: 2, fane: true }); }
  if (c.dort && d > 0 && !zone && a !== c && vivant(c)) { // Bjorn : il ne fallait pas le reveiller
    c.dort = 0; ev.push({ t: 'reveil', id: c.id, sur: a.id }); const o = passif(c, 'ours'); if (o && vivant(a)) { const n = calculer(e, c, a, 1 + o.v / 100, false, ev); infliger(e, a, R(n), ev, { par: c.id, riposte: true }); }
  }
  c.veng++; for (const m of vivants(e, a.camp)) if (m.focus && m.focus.c === c.id && !m.focus.fait && !m.focus.par.includes(a.id)) { // Selka : deux allies sur la meme proie
    const par = [...m.focus.par, a.id]; m.focus = { ...m.focus, par, fait: par.length >= 2 }; if (par.length >= 2) { const n = R(m.atk * m.passif.v / 100); ev.push({ t: 'passif', id: m.id, quoi: 'focus', sur: c.id }); for (const x of vivants(e, m.camp)) { x.atk += n; x.buffs.push({ t: 'stat', stat: 'atk', n, tours: dureeBien(e, x, 2) }); ev.push({ t: 'stat', id: x.id, stat: 'atk', plus: true }); } }
  }
  if (passif(c, 'vengeance') && d > 0 && vivant(a) && a !== c) { ev.push({ t: 'passif', id: c.id, quoi: 'vengeance', sur: a.id }); infliger(e, a, Math.max(1, R(d * c.passif.v / 100)), ev, { par: c.id, riposte: true }); }
  let g = passif(c, 'coriace'); if (g && vivant(c) && grandir(c, ['def'], 'defCum', g.v, g.max)) ev.push({ t: 'passif', id: c.id, quoi: 'coriace', n: c.defCum });
  const w = a.camp !== c.camp && d > 0 && vivant(a) && (c.posture ? vivant(c) && c : vivants(e, c.camp).find(p => p.posture)); // Akatsuki contre aussi pour ses allies, jamais si le coup la tue
  if (w) { w.posture = false; ev.push({ t: 'riposte', id: w.id, sur: a.id }); brut(e, a, d * 1.5, ev, { par: w.id, riposte: true }); }
  if (passif(c, 'aguerri')) c.rencontres[a.id] = (c.rencontres[a.id] || 0) + 1;
  if (passif(a, 'premierSang') && !a.touches[c.id]) { a.touches[c.id] = 1; ev.push({ t: 'passif', id: a.id, quoi: 'premierSang', sur: c.id }); }
  if (passif(a, 'fureur')) { a.coups[c.id] = (a.coups[c.id] || 0) + (a.provoque?.duel && a.provoque.par === c.id ? 2 : 1); ev.push({ t: 'passif', id: a.id, quoi: 'fureur', sur: c.id, n: a.coups[c.id] }); }
  const q = passif(c, 'rebond');
  if (q && !c.rebond && c.pv / c.pvMax * 100 < q.seuil) {
    c.rebond = true; if (abriter(e, c, R(c.pvMax * q.v / 100), ev)) { c.immunise = true; ev.push({ t: 'passif', id: c.id, quoi: 'rebond', bouclier: c.bouclier }); }
  }
  if (passif(c, 'rage') && reel > 0) { c.rageTouche = true; if (c.rage > 0) { c.rage = zone ? c.rage - 1 : 0; ev.push({ t: 'passif', id: c.id, quoi: 'rageBrisee', n: c.rage }); } } // une zone n'en retire qu'une
}

// ---------- le sol
const protege = p => p.immunise || p.passif.t === 'sceau';
const impassible = p => p.passif.t === 'impassible'; // Suiren
const leger = (e, c) => { const q = equipier(e, c, 'leger'); return q ? 1 - Math.min(100, q.v || 50) / 100 : 1; }; // Lila
const trempe = p => p.buffs.some(b => b.t === 'trempe'), PAIRES_DE = (nom, el) => Object.keys(PAIRES).find(k => PAIRES[k] === nom).split('+').find(x => x !== el);
function reagir(e, a, c, ev, s = null) { // un sort du meme element que le sol le vide. s.fiole : une reaction mise en bouteille par Celsia, le sol ne bouge pas
  const fiole = s?.fiole, [el1, el2] = fiole ? Object.keys(PAIRES).find(k => PAIRES[k] === fiole).split('+') : [e.sol, elSort(a, s)], el = el2; if (!el) return; const avant = el1, fission = s?.eff === 'fission', prevue = fiole || (fission ? '' : reaction(avant, el)), sceau = !fiole && prevue && sceauContre(e, a), nom = sceau ? '' : prevue;
  const zap = !fiole && el === 'Foudre' && !fission && (s?.aoe ? vivants(e, 1 - a.camp).find(trempe) : trempe(c) && a.camp !== c.camp && c); // Elizabeth : l'Electrocution part quel que soit le sol
  const nourrir = () => { for (const p of vivants(e, 1 - a.camp)) { const q = passif(p, 'sceau'); if (q && grandir(p, TOUT, 'sceau', q.v, q.max)) ev.push({ t: 'passif', id: p.id, quoi: 'sceau', n: p.sceau, pv: p.pv }); } }; // Sybille
  if (!fiole && !solVerrouille(e)) e.sol = fission || avant === el ? null : el;
  if (e.meca && !(fiole && e.meca.t === 'sorciere')) mecaSol(e, a, c, avant, nom, ev, el);
  if (sceau) { ev.push({ t: 'scelle', id: sceau.id, nom: prevue }); nourrir(); }
  const choc = nom => {
    const brume = e.brume; e.brume = [0, 0]; const base = estimer(e, a, garant(e, c)); e.brume = brume; // la Vapeur ne reduit que le coup, pas la reaction
    const b = vivants(e, a.camp).find(p => p.passif.t === 'boost' && p.passif.reac === nom), fois = passif(a, 'jumelle') ? 2 : 1, deton = s?.eff === 'detonation', k = (b ? 1 + b.passif.v / 100 : 1) * (deton ? SOL.detonation : 1) * fois, coups = (1 + !!b + deton) * fois; e.reactions[a.camp]++;
    if (fois > 1) ev.push({ t: 'passif', id: a.id, quoi: 'jumelle', nom });
    if (b) ev.push({ t: 'passif', id: b.id, quoi: 'boost', nom });
    const q = passif(a, 'combo');
    if (q && !a.combo) { a.combo = { atk: R(a.atk * q.v / 100), vit: R(a.vit * q.v / 100) }; a.atk += a.combo.atk; a.vit += a.combo.vit; ev.push({ t: 'passif', id: a.id, quoi: 'combo' }); }
    ev.push({ t: 'reaction', nom, avant: PAIRES_DE(nom, el), el, par: a.id, sur: c.id }); if (!fiole) ev.push({ t: 'sol', el: e.sol });
    nourrir();
    let dit = false; const subir = (p, f) => { // Edvard prend la reaction de ses allies, a moitie
      if (!vivant(p) || p.cloneBrise || protege(p)) return; const g = vivants(e, p.camp).find(x => x !== p && x.passif.t === 'serment' && !protege(x)); if (!g || p.passif.t === 'serment') return f(p, 1);
      if (!dit) ev.push({ t: 'passif', id: g.id, quoi: 'serment', sur: p.id }); dit = true; f(g, .5); };
    const parts = new Map(), heurter = (p, d) => { const M = lies(e, p); if (!M) return brut(e, p, d, ev, { reac: nom, par: a.id }); for (const m of M) parts.set(m, (parts.get(m) || 0) + d / M.length); }; // un lien partage aussi la reaction, chacun n'est touche qu'une fois
    if (nom === 'EXPLOSION') subir(c, (p, x) => heurter(p, base * SOL.explosion * k * x));
    else if (nom === 'ÉLECTROCUTION') { for (const p of vivants(e, 1 - a.camp)) subir(p, (q, x) => heurter(q, base * SOL.electro * k * x)); }
    else if (nom === 'GEL') subir(c, (p, x) => { if (impassible(p)) return; p.init -= SOL.gel * k * x * leger(e, p); ev.push({ t: 'gel', id: p.id }); });
    else if (nom === 'CHOC THERMIQUE') subir(c, p => { e.fendues = e.fendues.filter(i => i !== p.id); for (let i = 0; i < coups; i++) e.fendues.push(p.id); ev.push({ t: 'fendu', id: p.id }); });
    else if (nom === 'VAPEUR') { e.brume[a.camp] = Math.max(e.brume[a.camp], Math.min(2, coups)); ev.push({ t: 'brume', camp: a.camp, n: e.brume[a.camp] }); }
    else for (const p of vivants(e, a.camp)) soigner(p, R(base * SOL.aurore * k), ev);
    for (const [m, d] of parts) brut(e, m, d, ev, { reac: nom, par: a.id, lien: c.id });
    for (const p of e.persos) if (vivant(p)) {
      if (passif(p, 'fioles') && !fiole) { p.fioles = [...p.fioles, nom].slice(-2); ev.push({ t: 'fiole', id: p.id, nom }); }
      if (!passif(p, 'ambiance')) continue;
      if (p.camp === a.camp) { if (p.ambi < 5) { p.ambi++; ev.push({ t: 'ambiance', id: p.id, n: p.ambi }); } }
      else if (p.ambi) { if (++p.sifflets > 1) { p.sifflets = 0; p.ambi--; ev.push({ t: 'ambiance', id: p.id, n: p.ambi, baisse: true }); } else ev.push({ t: 'ambiance', id: p.id, n: p.ambi, fissure: true }); } // deux reactions ennemies font baisser d'un cran
    }
  };
  if (nom) choc(nom); else if (!fiole && avant !== e.sol) ev.push({ t: 'sol', el: e.sol });
  if (zap && nom !== 'ÉLECTROCUTION') { zap.buffs = zap.buffs.filter(b => b.t !== 'trempe'); ev.push({ t: 'zap', id: zap.id }); c = zap; choc('ÉLECTROCUTION'); }
}
function soigner(p, n, ev) { const v = Math.min(p.pvMax - p.pv, n); if (v > 0 && !bloque(p, ev)) { p.pv += v; ev.push({ t: 'soin', id: p.id, n: v, pv: p.pv }); } }
const voilee = (e, c, s) => e.brume[c.camp] > 0 && (!s || s.pui > 0); // un sort sans degats ne dissipe pas la Vapeur
function frapper(e, a, c, s, ev, coups) { // toute l'action est reduite, zone comprise, puis la Vapeur perd une charge
  const v = voilee(e, c, s); if (v) ev.push({ t: 'voile', id: c.id, par: a.id });
  coups(); if (v) { e.brume[c.camp]--; ev.push({ t: 'brume', camp: c.camp, n: e.brume[c.camp] }); }
}

// ---------- actions
export const muet = p => p.buffs.some(b => b.t === 'silence');
export const cout = (e, p, s) => { if (passif(p, 'kata')) return 0; const q = equipier(e, p, 'efficacite'); return q ? Math.max(0, R(s.cout * (1 - q.v / 100))) : s.cout; }; // Cyrus
export const boutique = p => !!p.sorts[0] && p.sorts[0].prix !== undefined; // Joker : ses sorts sont des achats, payes en argent
export const zoneInterdite = (e, p, s) => !!s.aoe && s.type !== 'buff' && !!p.provoque?.duel && vivant(e.persos[p.provoque.par]); // en duel, pas d'attaque de zone
const RARES = ['cueillir', 'bis', 'couronner', 'ficelles', 'filRouge'], surBulle = s => !s || s.type !== 'buff' && !s.aoe && s.pui > 0 && s.prix === undefined && !['charge', 'ficelles'].includes(s.eff); // ceux qui n'ont pas toujours une cible ; ce qui peut casser une bulle d'Ondine
export const peutLancer = (e, p, s) => !zoneInterdite(e, p, s) && !(p.bulle && !viseAllie(s) && !surBulle(s)) && !(RARES.includes(s.eff) && !cibles(e, p, s).length) && !(s.eff === 'passer' && p.ardoise < 1) && !((s.eff === 'lancer' || s.eff === 'boire') && !p.fioles.length) && !(s.eff === 'eclats' && !vivants(e, p.camp).some(q => q.bouclier > 0)) && !(s.eff === 'jumeau' && !aRelancer(e, p)) && !(s.eff === 'fige' && vivants(e, 1 - p.camp).length < 2) && !(s.eff === 'traversee' && !tombes(e, p).length) && !(p.cd[s.id] > 0) && p.argent >= (s.prix || 0) && !muet(p) && p.pc >= cout(e, p, s);
const tombes = (e, p) => camp(e, p.camp).filter(c => c.pv <= 0 && !c.larve); export const cacheVrai = (e, c) => c.cache >= 0 && present(e.persos[c.cache]), auChaud = (e, c) => e.persos.find(q => q.taniere && q !== c && q.camp === c.camp && present(q) && c.pv / c.pvMax * 100 < q.taniere); // auChaud : la Taniere de Bjorn cache ses allies blesses. Avant : // Acheron : ceux qu'il peut ramener, ceux que sa barque cache
const ATTAQUES = ['AttaqueElementaireBase', 'AttaqueElementaireBaseAoe'], INCOPIABLES = ['charge', 'surcharge', 'provocation', 'duel', 'traque', 'clone', 'dette', 'dechainement', 'vengeance', 'lameTrempee', 'balance', 'ancetres', 'abordage', 'jumeau', 'crepuscule', 'ficelles', 'filRouge', 'passer', 'eclats', 'vider', 'lancer', 'malheur', 'volontes', 'bulle', 'solo']; // lies a leur lanceur : Castor ne les relance pas
export const aRelancer = (e, p) => { const q = e.copie[p.camp]; return q && q.par !== p.id ? q.s : null; }; // Gemellite, de Castor
const SURSOI = ['doubleOuRien', 'buffHasard', 'boostTotal', 'verrou', 'posture', 'distorsion', 'lien', 'rempart', 'reinit', 'tournee', 'tourner', 'muraille', 'redoux', 'hiberner', 'taniere']; // le sort touche tout le monde ou soi : rien a viser
export const viseAllie = s => !!s && s.type === 'buff';
export function cibles(e, p, s) {
  if (s?.eff === 'traversee') return tombes(e, p);
  if (viseAllie(s)) return s.aoe || SURSOI.includes(s.eff) ? [p] : vivants(e, p.camp).filter(c => (!['celerite', 'abri', 'barque', 'couronner', 'bis'].includes(s.eff) || c !== p) && (s.eff !== 'cueillir' || c.fleur) && (s.eff !== 'bis' || c.derniere && !c.bulle && !c.dort && !(c.derniere.s && muet(c))));
  if (p.bulle) return surBulle(s) ? [p] : []; // enferme, il ne peut frapper que sa bulle
  const v = p.provoque && e.persos[p.provoque.par];
  const pantin = s?.eff === 'ficelles' || s?.eff === 'filRouge' ? p.pantin : -2; if (pantin === -1 || pantin >= 0 && !present(e.persos[pantin])) return []; // Colombe n'a pas de marionnette
  if (v && present(v) && !(s && s.aoe) && s?.eff !== 'ficelles') return v.id === pantin ? [] : [v];
  const T = vivants(e, 1 - p.camp).filter(c => c.id !== pantin), V = s && s.aoe ? T : T.filter(c => !cacheVrai(e, c) && !auChaud(e, c)), L = V.length ? V : T; return surBulle(s) ? [...L, ...vivants(e, p.camp).filter(c => c.bulle)] : L; // on peut aussi casser la bulle d'un allie
}
// Une action = { s: index du sort, -1 attaque simple ou -2 garde, c: id de la cible }
export function actions(e, p) {
  const L = cibles(e, p, null).map(c => ({ s: -1, c: c.id }));
  p.sorts.forEach((s, i) => { if (peutLancer(e, p, s)) { const C = cibles(e, p, s); (s.aoe ? C.slice(0, 1) : C).forEach(c => L.push({ s: i, c: c.id })); } });
  L.push({ s: -2, c: p.id });
  return L;
}
export function valide(e, x) {
  const p = e.persos[e.actif];
  return e.fin < 0 && !!p && !!x && actions(e, p).some(y => y.s === x.s && (y.c === x.c || (x.s >= 0 && p.sorts[x.s].aoe && e.persos[x.c] && e.persos[x.c].camp !== p.camp && vivant(e.persos[x.c]))));
}

const NOMSTAT = { augmenteAttaque: 'atk', augmenteVitesse: 'vit', baisseAttaque: 'atk', baisseVitesse: 'vit', baisseDefense: 'def' };
const dureeMal = (e, p, n) => equipier(e, p, 'discipline') ? Math.max(1, n - 1) : n, dureeBien = (e, p, n) => n + (equipier(e, p, 'ancrage') ? 1 : 0); // Vesta, Anselme
export function modifier(e, p, stat, pour, tours, ev) { // hausse ou baisse d'une stat, rendue quand la duree est finie
  const n = R(p[stat] * pour / 100); p[stat] += n; tours = n < 0 ? dureeMal(e, p, tours) : dureeBien(e, p, tours); p.buffs.push({ t: 'stat', stat, n, tours, mal: n < 0 }); ev.push({ t: 'stat', id: p.id, stat, plus: n > 0 });
  if (n > 0) for (const x of vivants(e, 1 - p.camp)) { const q = passif(x, 'commission'); if (!q) continue; const k = R(x[stat] * pour * q.v / 1e4); x[stat] += k; x.buffs.push({ t: 'stat', stat, n: k, tours }); ev.push({ t: 'passif', id: x.id, quoi: 'commission', sur: p.id, stat }); } // Nadja prend sa part
}
function encaisse(p, b, ev) { p.recu *= b.recu; p.buffs.push(b); ev.push({ t: b.recu > 1 ? 'marque' : 'rempart', id: p.id }); } // prend plus ou moins de degats, pour un temps
function talion(e, a, c, s, ev) { // Azar : le malus repart vers celui qui l'a lance, et il en tire la moitie
  if (!passif(c, 'talion') || !vivant(a) || !vivant(c) || a.camp === c.camp) return; const m = s.v / 200;
  if (s.eff === 'baisseVitesse' || s.eff === 'baisseAttaque' || s.eff === 'baisseDefense') { ev.push({ t: 'passif', id: c.id, quoi: 'talion', sur: a.id }); modifier(e, a, NOMSTAT[s.eff], -s.v * (s.eff === 'baisseVitesse' ? leger(e, a) : 1), s.duree, ev); modifier(e, c, NOMSTAT[s.eff], s.v / 2, s.duree, ev); }
  else if (s.eff === 'marque') { ev.push({ t: 'passif', id: c.id, quoi: 'talion', sur: a.id }); encaisse(a, { t: 'marque', tours: dureeMal(e, a, s.duree), recu: 1 + s.v / 100, mal: true }, ev); encaisse(c, { t: 'rempart', tours: dureeBien(e, c, s.duree), recu: 1 - m }, ev); }
  else if (s.eff === 'silence') { ev.push({ t: 'passif', id: c.id, quoi: 'talion', sur: a.id }); a.buffs.push({ t: 'silence', tours: dureeMal(e, a, s.duree), mal: true }); ev.push({ t: 'silence', id: a.id }); }
  else if (s.eff === 'provocation') { ev.push({ t: 'passif', id: c.id, quoi: 'talion', sur: a.id }); a.provoque = { par: c.id, tours: dureeMal(e, a, s.duree) }; ev.push({ t: 'provoque', id: a.id, par: c.id }); }
}
function retirer(p, b) { if (b.gain) p.gainArgent -= b.gain; if (b.recu) p.recu /= b.recu; if (b.stat) p[b.stat] -= b.n; }
export const nbMalus = p => p.buffs.filter(b => b.mal).length + (p.provoque ? 1 : 0);
const dechaine = (a, s) => (1 + a.rage * s.v / 100) / (1 + a.rage * (passif(a, 'rage')?.v || 0) / 100); // remplace le bonus du passif par celui du sort
const glace = (c, s) => 1 + Math.max(0, SEUIL - c.init) * s.v / 100; // Gaiane : plus la cible est loin de jouer, plus elle prend cher
const lames = s => s.eff === 'doubleLame' ? [[s, 1 / 3], [{ ...s, gros: true }, 2 / 3]] : [[s, 1]]; // un petit coup, puis le gros
const redouble = a => { const x = a.double; a.double = false; return x ? [1, +x] : [1]; }; // Raffle : 2 coups pleins, Frenesie : le 2e a moitie
function traquer(e, a, L, ev) { // Scarlet frappe la proie avec ses allies, sans toucher au sol
  for (const m of vivants(e, a.camp)) { const q = m.traque, c = q && e.persos[q.c]; if (!q || m === a || !vivant(c) || !L.includes(c)) continue;
    m.traque = q.nb > 1 ? { ...q, nb: q.nb - 1 } : null; const v = abrite(e, c, ev); if (esquive(e, m, v, ev)) continue; ev.push({ t: 'traqueFrappe', id: m.id, sur: v.id });
    const d = calculer(e, m, v, q.v / 10, false, ev); apresCoup(e, m, v, ev, d, infliger(e, v, R(d), ev, { par: m.id, traque: true })); tirer(m, ev); }
}
function renfort(e, a, m, c, pui, ev, fils = false) { // un autre perso de l'equipe frappe la cible de a, sans toucher au sol. Un mort peut frapper : il ne craint plus rien
  if (!vivant(c)) return; const v = abrite(e, c, ev); if (esquive(e, vivant(m) ? m : a, v, ev)) return;
  ev.push({ t: 'renfort', id: m.id, sur: v.id, esprit: !vivant(m), fils }); const d = calculer(e, m, v, pui / 10, false, ev); apresCoup(e, m, v, ev, d, infliger(e, v, R(d), ev, { par: m.id, renfort: true })); tirer(m, ev);
}
const NON_BIS = [...INCOPIABLES, 'curee', 'raffle'], retenir = (a, s, c) => { a.derniere = s && (s.prix !== undefined || NON_BIS.includes(s.eff)) ? null : { s, c: c.id }; }; // ce que Bis ! peut faire refaire
function bisser(e, j, m, k, ev) { // Jett : un allie refait sa derniere attaque, avec son Attaque et son passif. Elle touche le sol
  const s = m.derniere.s, T = vivants(e, 1 - m.camp), c = T.find(q => q.id === m.derniere.c) || T.sort((p, q) => p.pv / p.pvMax - q.pv / q.pvMax || p.id - q.id)[0]; if (!c) return;
  ev.push({ t: 'bis', id: m.id, sur: c.id, par: j.id, nom: s?.nom || 'Attaque', el: s ? elSort(m, s) || '' : '', zone: !!s?.aoe });
  if (!s) frapper(e, m, c, null, ev, () => { const v = abrite(e, c, ev); if (esquive(e, m, v, ev)) return; const pv = v.pv, d = calculer(e, m, v, k, false, ev), reel = infliger(e, v, R(d), ev, { par: m.id }); apresCoup(e, m, v, ev, d, reel); deborder(e, m, v, reel - pv, ev); });
  else { e.reagit = !!reactionDe(e, m, s); frapper(e, m, c, s, ev, () => { for (const t of s.aoe ? vivants(e, c.camp) : [c]) for (const [x, part] of lames(s)) if (vivant(t)) coupDeSort(e, m, t, x, ev, k * part); }); reagir(e, m, c, ev, s); e.reagit = false; }
  tirer(m, ev);
}
const prochain = (e, a) => e.persos[ordre(e, 24).find(i => i !== a.id && e.persos[i].camp === a.camp)] || a; // Nadja : l'allie qui joue le prochain
function coupDeSort(e, a, vise, s, ev, k = 1) { // k : part du coup (2e coup de la Frenesie, lames de la Double lame)
  let d = 0, c = vise;
  if (s.eff === 'troc' && vivant(c) && !c.bulle) { // Nadja se sert avant de frapper, sinon elle casserait le bouclier
    const x = prochain(e, a), B = c.buffs.filter(b => b.stat && b.n > 0), M = x === a ? [] : x.buffs.filter(b => b.stat && b.mal), b = maudit(x) ? 0 : c.bouclier;
    for (const [de, vers, L] of [[c, x, B], [x, c, M]]) { for (const y of L) { retirer(de, y); vers.buffs.push({ ...y }); vers[y.stat] += y.n; } de.buffs = de.buffs.filter(y => !L.includes(y)); }
    if (b > 0) { x.bouclierTours = Math.max(x.bouclierTours, c.bouclierTours, 1); x.bouclier += b; c.bouclier = 0; c.immunise = false; ev.push({ t: 'bouclierFin', id: c.id }); }
    if (b > 0 || B.length || M.length) ev.push({ t: 'troc', id: x.id, sur: c.id, bouclier: x.bouclier, pris: R(b), n: B.length, m: M.length });
  }
  if (s.pui > 0 && s.eff !== 'ficelles') {
    c = abrite(e, vise, ev); if (esquive(e, a, c, ev)) return;
    let m = s.pui / 10 * k;
    if (s.eff === 'amplificateur' && !e.sol) m *= 1 + 2 * s.v / 100;
    if (s.eff === 'coupDeGrace' && c.pv / c.pvMax * 100 < s.seuil) m *= s.v;
    if (s.eff === 'charge') m *= s.v;
    if (s.eff === 'surcharge') { m *= 1 + a.surchargePc * s.v / 100; a.surchargePc = 0; }
    if (s.eff === 'renversement' && !impassible(c)) m *= 1 + Math.max(0, c.init) * s.v / 100;
    if (s.eff === 'rites') m *= 1 + camp(e, a.camp).filter(p => p.pv <= 0 && !p.larve).length * s.v / 100;
    if (s.eff === 'vengeance') { m *= 1 + a.veng * s.v / 100; a.veng = 0; }
    if (s.eff === 'dechainement') m *= dechaine(a, s);
    if (s.eff === 'volontes') m *= 1 + (1 - a.pv / a.pvMax) * s.v / 100;
    if (s.eff === 'solo') m *= 1 + a.ambi * s.v / 100;
    if (s.eff === 'couronne' && a.el === 'Feu') m *= 1 + s.v / 100;
    if (s.eff === 'prise' && !impassible(c)) m *= glace(c, s);
    if (s.gros && perceProchain(a)) m *= 1 + s.v / 100;
    const atk = a.atk; if (s.eff === 'coupRempart') a.atk = a.def; // Garran frappe avec sa Defense
    d = calculer(e, s.eff === 'miroir' ? c : a, c, m, s.perce, ev); a.atk = atk;
    const pv = c.pv, reel = infliger(e, c, R(d), ev, { par: a.id }); apresCoup(e, a, c, ev, d, reel, s.aoe); deborder(e, a, c, reel - pv, ev);
    if (s.eff === 'couronne' && a.el === 'Glace' && vivant(a) && reel > 0) soigner(a, R(reel * s.v / 100), ev);
    if (s.eff === 'morsure' && vivant(a) && reel > 0) soigner(a, R(reel), ev);
    if (s.eff === 'fission' && vivant(c) && e.sol) infliger(e, c, R(d * nbSol(e) * s.v / 100), ev, { par: a.id, fission: true });
  }
  c = vise; // les malus restent sur celui qui est vise
  if (s.eff === 'baisseVitesse' && horloge(e) && c.id === e.meca.id && e.meca.compte < 5) { e.meca.compte++; ev.push({ t: 'sentence', id: c.id, n: e.meca.compte, recule: true }); }
  if (s.eff === 'baisseVitesse' || s.eff === 'baisseAttaque' || s.eff === 'baisseDefense') modifier(e, c, NOMSTAT[s.eff], -s.v * (s.eff === 'baisseVitesse' ? leger(e, c) : 1), s.duree, ev);
  if (s.eff === 'marque' && vivant(c)) encaisse(c, { t: 'marque', tours: dureeMal(e, c, s.duree), recu: 1 + s.v / 100, mal: true }, ev);
  if (s.eff === 'silence') { c.buffs.push({ t: 'silence', tours: dureeMal(e, c, s.duree), mal: true }); ev.push({ t: 'silence', id: c.id }); }
  if (s.eff === 'bombe') { c.buffs.push({ t: 'bombe', deg: s.deg, tours: dureeMal(e, c, s.duree), mal: true }); ev.push({ t: 'bombe', id: c.id }); }
  if (s.eff === 'contagion') { const L = vivants(e, c.camp).filter(p => p !== c), M = c.buffs.filter(b => b.mal); if (L.length && (M.length || c.provoque)) { const x = L[Math.floor(hasard(e) * L.length)]; for (const b of M) { x.buffs.push({ ...b }); if (b.recu) x.recu *= b.recu; if (b.stat) x[b.stat] += b.n; } if (c.provoque) x.provoque = { ...c.provoque }; ev.push({ t: 'contagion', id: x.id, de: c.id }); } }
  if (s.eff === 'trempe' && vivant(c)) tremper(e, c, s.duree, ev);
  if (s.eff === 'malediction') { c.buffs = c.buffs.filter(b => b.t !== 'malediction'); c.buffs.push({ t: 'malediction', tours: dureeMal(e, c, s.duree), mal: true }); ev.push({ t: 'malediction', id: c.id }); }
  if (s.eff === 'vole' && e.dist && vivant(c) && !impassible(c)) { // Zahir : la jauge va a l'allie le plus pres de jouer
    const x = vivants(e, a.camp).filter(p => p !== a && !impassible(p)).sort((p, q) => q.init - p.init || p.id - q.id)[0], n = Math.min(s.v, Math.max(0, c.init));
    if (x && n > 0) { c.init -= n; x.init = Math.min(SEUIL, x.init + n); ev.push({ t: 'vole', id: x.id, sur: c.id, n: R(n) }); }
  }
  if (s.eff === 'courant' && !impassible(c)) { const x = vivants(e, a.camp).filter(p => p !== a && !impassible(p)).sort((p, q) => p.init - q.init || p.id - q.id)[0]; if (x && x.init < c.init) { [x.init, c.init] = [c.init, x.init]; ev.push({ t: 'courant', id: x.id, sur: c.id }); } }
  if (s.eff === 'balance' && !c.boss) {
    const m = (a.pv / a.pvMax + c.pv / c.pvMax) / 2; ev.push({ t: 'balance', id: a.id, sur: c.id });
    for (const p of [c, a]) { const n = Math.max(1, R(p.pvMax * m)) - p.pv; if (n > 0) soigner(p, n, ev); else if (n < 0) { p.pv += n; ev.push({ t: 'degats', id: p.id, n: -n, absorbe: 0, pv: p.pv, bouclier: p.bouclier, mort: false, par: a.id, balance: true }); } if (passif(p, 'grace')) gracier(p); }
  }
  if (s.eff === 'maree' && vivant(c)) brut(e, c, c.pv * (c.boss ? 5 : s.v) / 100, ev, { par: a.id }); // un boss a trop de PV pour en perdre 30 %
  if (s.eff === 'eclats') { // Sigrid : tous les boucliers de l'equipe partent sur la cible
    let n = 0; for (const q of vivants(e, a.camp)) if (q.bouclier > 0) { n += q.bouclier; q.bouclier = q.bouclierTours = 0; q.immunise = false; ev.push({ t: 'bouclierFin', id: q.id, brise: true }); }
    const v = abrite(e, c, ev); n = R(Math.min(n, v.pvMax * s.v / 100)); if (n > 0 && !esquive(e, a, v, ev)) apresCoup(e, a, v, ev, n, infliger(e, v, n, ev, { par: a.id, eclats: true }));
  }
  if ((s.eff === 'balayage' || s.eff === 'tourbillon') && vivant(c) && !impassible(c)) { const n = s.v * (s.eff === 'tourbillon' && trempe(c) ? 2 : 1) * leger(e, c); c.init -= n; ev.push({ t: 'recule', id: c.id, n: R(n) }); }
  if (s.eff === 'passer' && vivant(c) && a.ardoise >= 1) { ev.push({ t: 'ardoisePasse', id: c.id, par: a.id, n: R(a.ardoise) }); c.ardoise += a.ardoise; a.ardoise = 0; }
  if (s.eff === 'ficelles' && e.persos[a.pantin] && present(e.persos[a.pantin])) renfort(e, a, e.persos[a.pantin], c, s.pui, ev, true);
  if (s.eff === 'filRouge' && vivant(c) && a.pantin >= 0) { e.rouge = { a: a.pantin, b: c.id, par: a.id, v: s.v }; ev.push({ t: 'filRouge', id: a.id, ids: [a.pantin, c.id] }); }
  if (s.eff === 'racket' && vivant(c)) { const x = prochain(e, a), n = R(c.atk * s.v / 100), tours = dureeBien(e, x, s.duree); modifier(e, c, 'atk', -s.v, s.duree, ev); x.atk += n; x.buffs.push({ t: 'stat', stat: 'atk', n, tours }); ev.push({ t: 'racket', id: x.id, sur: c.id, n }); }
  if (s.eff === 'malheur' && vivant(c)) { c.malheur = a.id; ev.push({ t: 'malheur', id: c.id, par: a.id }); }
  if (s.eff === 'charme') { c.charme = true; ev.push({ t: 'charme', id: c.id, par: a.id }); }
  if (s.eff === 'duel') { c.provoque = { par: a.id, tours: dureeMal(e, c, s.duree), duel: true }; a.provoque = { par: c.id, tours: s.duree, duel: true }; ev.push({ t: 'duel', id: c.id, par: a.id }); if (passif(a, 'fureur')) { a.coups[c.id] = (a.coups[c.id] || 0) + 1; ev.push({ t: 'passif', id: a.id, quoi: 'fureur', sur: c.id, n: a.coups[c.id] }); } }
  if (s.eff === 'traque' && vivant(c)) { a.traque = { c: c.id, nb: s.nb, v: s.v }; ev.push({ t: 'traque', id: c.id, par: a.id }); }
  if (s.eff === 'provocation') { c.provoque = { par: a.id, tours: 1, tient: true }; /* tient : jusqu'au prochain tour du provocateur, quel que soit le nombre de tours que joue la cible */ ev.push({ t: 'provoque', id: c.id, par: a.id }); }
  if (vivant(c)) talion(e, a, c, s, ev);
  if (s.eff === 'echo' && d > 0 && vivant(c)) { a.echo = { c: c.id, n: Math.max(1, R(d * s.v / 100)) }; ev.push({ t: 'echoPose', id: c.id, par: a.id }); }
  if (s.eff === 'chaine' && d > 0) {
    const autres = vivants(e, c.camp).filter(p => p !== c);
    for (let i = 0; i < s.nb && autres.length; i++) {
      const x = autres.splice(Math.floor(hasard(e) * autres.length), 1)[0];
      if (!esquive(e, a, abrite(e, x, ev), ev)) infliger(e, x, R(d * s.v / 100), ev, { par: a.id, chaine: c.id });
    }
  }
}

// ---------- Joker : l'argent et la boutique (TurnManager_Boutique.cpp, AppliquerArgentAttaque)
const GAIN = 200, PERTE = 50;
function argent(a, c, ev) { // une fois par cible attaquee, meme si le coup frappe deux fois
  if (boutique(a)) { const n = GAIN * a.gainArgent * (10 + (a.passif.dup || 0)) / 10; a.argent += n; ev.push({ t: 'argent', id: a.id, n, total: a.argent }); }
  if (boutique(c)) { const n = Math.min(PERTE, c.argent); c.argent -= n; if (n) ev.push({ t: 'argent', id: c.id, n: -n, total: c.argent }); }
}
function acheter(e, a, s, ev) { // les trois achats sans cible
  if (s.eff === 'doubleOuRien') { const mise = a.argent, gagne = hasard(e) < .5; a.argent = gagne ? mise * 2 : 0; ev.push({ t: 'pari', id: a.id, gagne, mise, total: a.argent }); return; }
  if (s.eff === 'boostTotal') { for (const x of ['atk', 'def', 'vit']) a[x] += R(a[x] * s.v / 100); a.gainArgent += 1; a.boost = true; ev.push({ t: 'achat', id: a.id, quoi: 'boost' }); return; }
  const quoi = ['atk', 'action', 'x2', 'argent'][Math.floor(hasard(e) * 4)], tours = dureeBien(e, a, s.duree);
  if (quoi === 'atk') { const n = R(a.atk * .5); a.atk += n; a.buffs.push({ t: 'stat', stat: 'atk', n, tours }); }
  else if (quoi === 'action') a.buffs.push({ t: 'action', tours }); else if (quoi === 'x2') a.prochainX2 = true; else { a.gainArgent += 1; a.buffs.push({ t: 'argent', gain: 1, tours }); }
  ev.push({ t: 'achat', id: a.id, quoi });
}

// Joue l'action x du perso actif. Rend la liste des evenements a montrer, dans l'ordre.
export function jouer(e, x) {
  const ev = [], a = e.persos[e.actif], c = e.persos[x.c]; a.geste = x.s;
  if (x.s === -2) { a.garde = true; ev.push({ t: 'action', id: a.id, sort: -2 }); return finir(e, a, ev); }
  let s = x.s >= 0 ? a.sorts[x.s] : null;
  ev.push({ t: 'action', id: a.id, sort: x.s, c: c.id });
  if (c.bulle && c.camp === a.camp && !viseAllie(s)) { // il casse la bulle qui l'enferme, ou celle d'un allie. Le sol ne bouge pas
    if (s) { a.pc -= cout(e, a, s); if (s.cd > 0) a.cd[s.id] = s.cd; }
    percer(e, c, Math.max(2 * a.atk - e.persos[c.bulle.par].def, a.atk / 2) * entre(e, 0.85, 1.15) * (s ? s.pui / 10 : 1) * (1 + a.niv / 100) * a.mult, ev, a.id); return finir(e, a, ev, true);
  }
  if (!s) {
    frapper(e, a, c, null, ev, () => {
      for (const k of redouble(a)) if (vivant(c) && vivant(a)) { const v = abrite(e, c, ev); if (esquive(e, a, v, ev)) continue; const pv = v.pv, d = calculer(e, a, v, k, false, ev), reel = infliger(e, v, R(d), ev, { par: a.id }); apresCoup(e, a, v, ev, d, reel); deborder(e, a, v, reel - pv, ev); }
      traquer(e, a, [c], ev); argent(a, c, ev);
    });
    retenir(a, null, c); attacher(a, c, ev); return finir(e, a, ev, true);
  }
  const prix = cout(e, a, s); a.pc -= prix;
  if (s.prix !== undefined) { // un achat : l'attaque elementaire et la percante tirent leur puissance, et la premiere son element
    a.argent -= s.prix; if (SURSOI.includes(s.eff)) { acheter(e, a, s, ev); return finir(e, a, ev); }
    s = { ...s, pui: s.pmin + Math.floor(hasard(e) * (s.pmax - s.pmin + 1)), ...(s.hasard && { el: CYCLE_EL[Math.floor(hasard(e) * 4)] }) }; ev[0].el = s.el || ''; ev[0].pui = s.pui;
  }
  if (s.eff === 'jumeau') { s = { ...aRelancer(e, a), id: s.id, cd: s.cd, el: a.el }; ev[0].copie = s.nom; } else if (s.type !== 'buff' && s.prix === undefined && !ATTAQUES.includes(s.id) && !INCOPIABLES.includes(s.eff) && !a.sorts.some(x => x.eff === 'jumeau')) e.copie[a.camp] = { s, par: a.id };
  if (s.type !== 'buff') retenir(a, s, c);
  if (s.eff === 'surcharge') { a.surchargePc = a.pc; a.pc = 0; }
  if (s.cd > 0) a.cd[s.id] = s.cd;
  if (s.type === 'buff') {
    if (s.eff === 'bouclier') { if (abriter(e, c, R(c.pvMax * s.pui / 100), ev)) ev.push({ t: 'bouclier', id: c.id, n: c.bouclier }); }
    else if (s.eff === 'tournee') { a.tournee = true; ev.push({ t: 'tournee', id: a.id }); }
    else if (s.eff === 'tourner') { a.balle = a.balle < 3 ? 2 : 5; /* droit a la percante ou a la fatale */ a.elan = s.v; a.rejoue++; ev.push({ t: 'barillet', id: a.id, n: a.balle }); }
    else if (s.eff === 'muraille') for (const p of vivants(e, a.camp)) { if (abriter(e, p, R(p.pvMax * s.pui / 100), ev, s.duree)) ev.push({ t: 'bouclier', id: p.id, n: p.bouclier }); }
    else if (s.eff === 'cueillir') { const n = c.fleur; c.fleur = 0; ev.push({ t: 'cueillie', id: c.id, n }); soigner(c, R(c.pvMax * s.v / 100 * n), ev); }
    else if (s.eff === 'redoux') for (const p of vivants(e, a.camp)) { p.fleur = Math.min(3, p.fleur + 1); ev.push({ t: 'fleur', id: p.id, n: p.fleur }); }
    else if (s.eff === 'boire') { ev.push({ t: 'fioleBue', id: c.id, nom: a.fioles.at(-1) }); a.fioles = a.fioles.slice(0, -1); soigner(c, R(c.pvMax * s.v / 100), ev); }
    else if (s.eff === 'couronner') {
      const q = passif(a, 'testament'), h = e.persos[a.heritier]; if (q) { if (h && h !== c) recalculer(h, 'regne', {}); recalculer(c, 'regne', { atk: q.equipe }); a.heritier = c.id; ev.push({ t: 'sacre', id: c.id, par: a.id }); }
      if (abriter(e, c, R(c.pvMax * s.pui / 100), ev)) ev.push({ t: 'bouclier', id: c.id, n: c.bouclier });
    }
    else if (s.eff === 'prophetie') { c.augure = a.id; ev.push({ t: 'prophetie', id: c.id, par: a.id }); }
    else if (s.eff === 'hiberner') { a.dort = s.duree; ev.push({ t: 'dort', id: a.id, n: a.dort, debut: true }); }
    else if (s.eff === 'taniere') { a.taniere = s.v; ev.push({ t: 'taniere', id: a.id }); }
    else if (s.eff === 'bis') bisser(e, a, c, s.v / 100, ev);
    else if (s.eff === 'abri') { a.abri = c.id; ev.push({ t: 'abri', id: c.id, par: a.id }); }
    else if (s.eff === 'aube') { c.aube = { par: a.id, v: s.v }; ev.push({ t: 'aube', id: c.id, par: a.id }); }
    else if (NOMSTAT[s.eff]) modifier(e, c, NOMSTAT[s.eff], s.pui, s.duree, ev);
    else if (s.eff === 'celerite') { if (!impassible(c)) c.init = 100; ev.push({ t: 'celerite', id: c.id }); }
    else if (s.eff === 'rempart') for (const p of vivants(e, a.camp)) encaisse(p, { t: 'rempart', tours: dureeBien(e, p, s.duree), recu: 1 - s.pui / 100 }, ev);
    else if (s.eff === 'distorsion') { distordre(e, false); e.dist = { tours: dureeBien(e, a, s.duree), d: {} }; distordre(e, true); for (const p of e.persos) if (p !== a && present(p) && !impassible(p)) p.init = Math.max(0, Math.min(SEUIL, SEUIL - p.init)); ev.push({ t: 'distorsion', id: a.id }); } // elle retourne aussi les jauges
    else if (s.eff === 'barque') { c.cache = a.id; ev.push({ t: 'barque', id: c.id, par: a.id }); soigner(c, R(c.pvMax * s.v / 100), ev); }
    else if (s.eff === 'retour') { const L = c.buffs.filter(b => b.mal); for (const b of L) retirer(c, b); c.buffs = c.buffs.filter(b => !b.mal); ev.push({ t: 'retour', id: c.id, par: a.id }); soigner(c, Math.min(c.photo, c.pvMax) - c.pv, ev); }
    else if (s.eff === 'traversee') {
      for (const b of c.buffs) retirer(c, b);
      Object.assign(c, { pv: R(c.pvMax * s.v / 100), pc: c.pcMax, cd: {}, buffs: [], init: 0, bouclier: 0, bouclierTours: 0, provoque: null, charge: null, echo: null, traque: null, aube: null, charme: false, garde: false, posture: false, absorbe: false, abri: -1, clone: 0, cache: -1, fige: -1,
        ardoise: 0, tournee: false, pantin: -1, balle: 0, elan: 0, fleur: 0, gestes: [], geste: null, fioles: [], augure: -1, malheur: -1, bulle: null, dort: 0, taniere: 0, ambi: 0, sifflets: 0, derniere: null });
      for (const q of e.persos) if (q.morts) q.morts = Math.min(q.morts, e.persos.filter(x => x.pv <= 0 && !x.larve && (passif(q, 'peage') || x.camp === q.camp)).length); // qui compte les morts ne perd pas le fil
      const n = a.pv; a.pv = a.bouclier = 0; ev.push({ t: 'degats', id: a.id, n, absorbe: 0, pv: 0, bouclier: 0, mort: true, sacrifice: true }, { t: 'traversee', id: c.id, par: a.id, pv: c.pv });
    }
    else if (s.eff === 'reinit') for (const p of vivants(e, a.camp)) { const n = p === a ? a.cd[s.id] : 0; p.cd = n ? { [s.id]: n } : {}; ev.push({ t: 'reinit', id: p.id }); }
    else if (s.eff === 'reserve') { c.reserve = true; ev.push({ t: 'reserve', id: c.id }); }
    else if (s.eff === 'lien') { e.liens.push({ ids: vivants(e, a.camp).map(p => p.id), par: a.id }); ev.push({ t: 'lien', id: a.id, ids: e.liens.at(-1).ids }); }
    else if (s.eff === 'pacte') { const n = R(c.atk * s.pui / 100); c.atk += n; c.pacte = { tours: dureeBien(e, a, Math.max(1, s.duree)), atk: n + (c.pacte?.atk || 0), deg: 0, v: s.retour }; ev.push({ t: 'pacte', id: c.id }); }
    else if (s.eff === 'verrou') { a.buffs.push({ t: 'verrou', tours: dureeBien(e, a, s.duree) }); ev.push({ t: 'verrou', id: a.id }); }
    else if (s.eff === 'absorption') { c.absorbe = true; ev.push({ t: 'absorption', id: c.id }); }
    else if (s.eff === 'posture') { a.posture = true; ev.push({ t: 'posture', id: a.id }); }
    else if (s.eff === 'frenesie') for (const p of vivants(e, a.camp)) { p.double ||= s.v / 100; ev.push({ t: 'double', id: p.id }); }
    return finir(e, a, ev);
  }
  if (s.eff === 'charge') { a.charge = { s: x.s, c: c.id }; ev.push({ t: 'charge', id: a.id, sur: c.id }); return finir(e, a, ev); }
  if (s.eff === 'provocation') { a.recu *= 1 - s.v / 100; a.buffs.push({ t: 'provocation', tours: dureeBien(e, a, s.duree), recu: 1 - s.v / 100 }); }
  if (s.eff === 'lameTrempee') ev[0].el = elSort(a, s);
  const K = redouble(a);
  const suite2 = s.eff === 'crepuscule' ? aubeOuNuit(e, a) : null; if (suite2) { s = { ...s, el: suite2[0] }; ev[0].el = s.el; }
  e.reagit = !!reactionDe(e, a, s);
  const touches = s.aoe ? vivants(e, c.camp) : [c];
  frapper(e, a, c, s, ev, () => { if (s.eff === 'vider') { const pris = a.balle; for (let i = pris; i < 6; i++) { a.balle = i; for (const k of K) if (vivant(c) && vivant(a)) coupDeSort(e, a, c, s, ev, i === 5 && passif(a, 'barillet') ? k * s.fin / s.pui : k); a.elan = 0; } /* la fatale garde toute sa puissance */ a.balle = 0; ev.push({ t: 'barillet', id: a.id, n: 0 }); } else for (const t of touches) for (const k of K) for (const [x, part] of lames(s)) if (vivant(t)) coupDeSort(e, a, t, x, ev, k * part); if (s.eff === 'abordage' || s.eff === 'ancetres') for (const m of camp(e, a.camp)) if (m !== a && !m.larve && vivant(m) === (s.eff === 'abordage')) renfort(e, a, m, c, s.v, ev); if (s.pui > 0) traquer(e, a, touches, ev); for (const t of touches) argent(a, t, ev); });
  if (s.eff === 'dechainement') a.rage = 0;
  if (s.eff === 'lancer') { const F = a.fioles; a.fioles = []; for (const fiole of F) { ev.push({ t: 'fioleLance', id: a.id, sur: c.id, nom: fiole }); reagir(e, a, c, ev, { ...s, fiole }); } } // Celsia
  else if (s.eff !== 'ficelles') reagir(e, a, c, ev, s);
  if (s.eff === 'bulle' && vivant(c) && !c.boss) { /* apres la reaction, comme l'Arret du temps */ c.bulle = { pv: s.v, tours: s.duree, par: a.id }; ev.push({ t: 'bulle', id: c.id, par: a.id, n: s.v }); }
  if (s.eff !== 'ficelles' && s.eff !== 'filRouge') attacher(a, c, ev);
  if (s.eff === 'fige' && vivant(c) && !impassible(c) && !c.boss) { /* apres la reaction du sort : une fois fige, rien ne le touche */ c.fige = a.id; ev.push({ t: 'fige', id: c.id, par: a.id }); }
  if (suite2 && vivant(c) && vivant(a)) { const s2 = { ...s, el: suite2[1] }; ev.push({ t: 'crepuscule', id: a.id, sur: c.id, el: s2.el }); e.reagit = !!reactionDe(e, a, s2); frapper(e, a, c, s2, ev, () => coupDeSort(e, a, c, s2, ev)); reagir(e, a, c, ev, s2); } // Nyx : le second element
  e.reagit = false; if (s.eff === 'lameTrempee') a.lame = null; if (s.eff === 'clone' && vivant(a)) { a.clone = s.v; ev.push({ t: 'clonePose', id: a.id }); }
  if (s.eff === 'dette' && vivant(c) && vivant(a)) { const n = Math.min(a.pv - 1, R(a.pvMax * s.v / 100)); if (n > 0) { a.pv -= n; ev.push({ t: 'degats', id: a.id, n, absorbe: 0, pv: a.pv, bouclier: a.bouclier, mort: false, dette: true }); } } // Drago paie si la cible survit
  if (s.eff === 'curee' && !vivant(c) && vivant(a)) { a.pc = Math.min(a.pcMax, a.pc + prix); a.rejoue++; ev.push({ t: 'curee', id: a.id }); }
  if (s.eff === 'raffle' && vivant(a)) { a.double = true; ev.push({ t: 'double', id: a.id }); }
  return finir(e, a, ev, s.eff !== 'vider' && s.eff !== 'ficelles', true);
}
function finir(e, a, ev, tire = false, attaque = tire) { // tire : une balle de Calixte est partie. attaque : il a frappe a ce tour
  if (tire) tirer(a, ev);
  if (passif(a, 'kata') && a.geste !== null) { // Lian : quatre gestes differents, puis le coup
    if (a.gestes.length > 3) { if (attaque) { a.gestes = []; ev.push({ t: 'kata', id: a.id, n: 0 }); } }
    else { a.gestes = a.gestes.includes(a.geste) ? [] : [...a.gestes, a.geste]; ev.push({ t: 'kata', id: a.id, n: a.gestes.length, rate: !a.gestes.length }); }
  } a.geste = null;
  if (a.malheur >= 0) { // Cassandre : s'il a attaque, il subit la moitie de ce qu'il a fait
    const q = e.persos[a.malheur], n = attaque && vivant(q) ? ev.reduce((s, v) => s + (v.t === 'degats' && v.par === a.id && e.persos[v.id].camp !== a.camp ? v.n : 0), 0) : 0; a.malheur = -1; if (n && vivant(a)) { accomplir(e, q, ev, a); perdre(e, a, n / 2, ev, { malheur: true }); }
  }
  if (a.ardoise >= 1 && vivant(a)) { const n = a.ardoise * (passif(a, 'ardoise') ? .5 : 1); a.ardoise = 0; ev.push({ t: 'ardoisePaye', id: a.id, n: R(n) }); perdre(e, a, n, ev, { paye: true }); }
  if (a.sorts.some(s => s.eff === 'retour')) for (const p of debout(e, a.camp)) p.photo = p.pv; // Ottilie retient les PV de la fin de son tour
  for (const p of e.persos) p.cloneBrise = false;
  a.joues++; if (passif(a, 'eclipse') && vivant(a)) { a.el = a.el === 'Feu' ? 'Glace' : 'Feu'; ev.push({ t: 'passif', id: a.id, quoi: 'eclipse', el: a.el }); } if (a.rejoue > 0) { a.rejoue--; if (vivant(a) && !verifierFin(e, ev)) { e.encore = true; return ev; } } // il rejoue tout de suite
  const q = passif(a, 'croissance'); if (q && vivant(a) && grandir(a, TOUT, 'crois', q.v, q.max)) ev.push({ t: 'passif', id: a.id, quoi: 'croissance', n: a.crois, pv: a.pv });
  if (a.provoque && a.provoque.tours <= 0) a.provoque = null;
  if (a.bulle) { const n = a.bulle.tours - 1; a.bulle = n > 0 ? { ...a.bulle, tours: n } : null; if (!a.bulle) ev.push({ t: 'bulleFin', id: a.id }); }
  a.init = 0; if (a.reserve) { a.reserve = false; a.init = 50; } e.actif = -1; verifierFin(e, ev); return ev; }
const degeler = (p, ev) => { p.fige = -1; if (vivant(p)) ev.push({ t: 'figeFin', id: p.id }); };
// Ottilie : tous les 10 tours de combat, c'est a elle. Deux Ottilie se partagent ces tours
const sonneur = (e, tour) => { const H = e.persos.filter(p => present(p) && passif(p, 'horloge') && tour % p.passif.v === 0); return H.length ? H[tour / H[0].passif.v % H.length] : null; };
export const avantHorloge = (e, p) => p.passif.v - e.tour % p.passif.v; // tours avant le prochain tour garanti
function verifierFin(e, ev) {
  if (e.fin >= 0) return true;
  for (const p of e.persos) if (p.fige >= 0 && (!vivant(e.persos[p.fige]) || !vivants(e, p.camp).length)) degeler(p, ev); // Ottilie tombe, ou il est le dernier debout
  for (const p of e.persos) if (p.bulle && !vivant(e.persos[p.bulle.par])) { p.bulle = null; if (vivant(p)) ev.push({ t: 'bulleFin', id: p.id }); } // Ondine tombe
  for (const p of e.persos) if (p.heritier >= 0 && !vivant(p)) { // Alienor tombe : son heritier recoit ses stats, une fois par combat
    const h = e.persos[p.heritier], q = p.passif; p.heritier = -1; recalculer(h, 'regne', {}); if (p.legue || !vivant(h)) continue;
    p.legue = true; for (const x of ['atk', 'def', 'vit']) h[x] += R(p.socle[x] * q.v / 100); ev.push({ t: 'testament', id: h.id, par: p.id });
  }
  const v = [vivants(e, 0).length, vivants(e, 1).length];
  if (v[0] && v[1]) return false;
  e.fin = v[0] ? 0 : v[1] ? 1 : 2; ev.push({ t: 'fin', gagnant: e.fin });
  return true;
}

// ---------- tours
// Egalite parfaite entre les deux camps : chacun passe devant a son tour, sinon le camp 0 jouerait toujours le premier.
const devant = (q, p, a, b, main) => a > b + 1e-6 || (Math.abs(a - b) <= 1e-6 && q.camp !== p.camp && q.camp === main);
// Passe au prochain perso qui doit choisir. Rend les evenements du debut de tour (echo, charge liberee...).
export function suivant(e) {
  const ev = [];
  if (e.encore) { e.encore = false; ev.push({ t: 'rejoue', id: e.actif }); return ev; }
  if (!e.tour) for (const p of e.persos) if (passif(p, 'grace')) { const plein = p.pv === p.pvMax; humeurs(e, p, ev); if (plein) { gracier(p, 1); p.pv = p.pvMax; } } // l'expedition change les PV apres creer
  for (let garde = 0; garde < 60 && e.fin < 0; garde++) {
    const L = e.persos.filter(present);
    const attente = Math.min(...L.map(p => Math.max(0, SEUIL - p.init) / Math.max(1, p.vit)));
    let p = null;
    for (const q of L) { q.init += attente * Math.max(1, q.vit); if (q.init >= 99.99 && (!p || devant(q, p, q.init, p.init, e.main))) p = q; }
    const h = sonneur(e, e.tour + 1), force = h && h !== p; if (force) p = h; else if (L.some(q => q.camp !== p.camp && Math.abs(q.init - p.init) < 1e-6)) e.main = 1 - p.camp;
    e.actif = p.id; e.tour++;
    ev.push({ t: 'tour', id: p.id, tour: e.tour }); if (force) ev.push({ t: 'passif', id: p.id, quoi: 'horloge' });
    for (const q of e.persos) { if (q.cache === p.id) q.cache = -1; if (q.fige === p.id) degeler(q, ev); } if (p.cache >= 0) { p.cache = -1; ev.push({ t: 'barqueFin', id: p.id }); }
    if (e.tour === PROLONGATION.debut + 1) ev.push({ t: 'prolongation' });
    for (const q of e.persos) if (q.provoque?.tient && (q.provoque.par === p.id || !vivant(e.persos[q.provoque.par]))) q.provoque = null; // le provocateur rejoue, ou il est mort
    e.liens = e.liens.filter(l => l.par !== p.id && vivant(e.persos[l.par])); // pareil pour celui qui a pose le lien
    if (p.provoque && !p.provoque.tient) p.provoque.tours--; // il reste provoque pendant tout ce tour, voir finir
    if (p.bouclierTours && --p.bouclierTours <= 0) { if (p.bouclier > 0) ev.push({ t: 'bouclierFin', id: p.id }); p.bouclier = 0; p.immunise = false; }
    { const q = passif(p, 'givre'), n = q && !maudit(p) ? Math.min(R(p.pvMax * .25), p.bouclier + R(p.pvMax * q.v / 100)) : 0; if (n) { p.bouclierTours = Math.max(p.bouclierTours, dureeBien(e, p, 2)); if (n > p.bouclier) { p.bouclier = n; ev.push({ t: 'passif', id: p.id, quoi: 'givre', bouclier: n }); } } } // Sigrid
    for (const q of e.persos) if (q.augure >= 0 && (q.augure === p.id || !vivant(e.persos[q.augure]))) q.augure = -1; if (e.rouge && (e.rouge.par === p.id || [e.rouge.par, e.rouge.a, e.rouge.b].some(i => !vivant(e.persos[i])))) { ev.push({ t: 'filCasse', id: p.id, ids: [e.rouge.a, e.rouge.b] }); e.rouge = null; }
    if (!equipier(e, p, 'fleurs')) p.fleur = 0; else if (p.fleur < 3 && ++p.fleur === 3) ev.push({ t: 'fleur', id: p.id, n: 3 }); // Nivia
    let boum = 0; p.buffs = p.buffs.filter(b => { if (b.t === 'action') { p.rejoue = Math.min(4, p.rejoue + 1); ev.push({ t: 'achat', id: p.id, quoi: 'rejoue' }); } if (--b.tours > 0) return true; retirer(p, b); if (b.t === 'bombe') boum += b.deg; return false; });
    if (boum) { p.pv = Math.max(0, p.pv - boum); relever(e, p, ev); ev.push({ t: 'explose', id: p.id }, { t: 'degats', id: p.id, n: boum, absorbe: 0, pv: p.pv, bouclier: p.bouclier, mort: p.pv <= 0, bombe: true }); suite(ev); if (!vivant(p)) { p.init = 0; e.actif = -1; if (verifierFin(e, ev)) break; continue; } }
    humeurs(e, p, ev); phase(p, ev); caprices(e, p, ev);
    let q = passif(p, 'regeneration'); if (q) { const n = R(p.pvMax * q.v / 100); if (p.pv < p.pvMax) { ev.push({ t: 'passif', id: p.id, quoi: 'regeneration' }); soigner(p, n, ev); } }
    if (passif(p, 'instinct')) { const v = p.tue ? p.passif.v : 0; if (v || p.bonus.instinct) recalculer(p, 'instinct', Object.fromEntries(TOUT.map(x => [x, v]))); if (v) ev.push({ t: 'passif', id: p.id, quoi: 'instinct' }); else p.bonus = { ...p.bonus, instinct: null }; p.tue = false; }
    if (passif(p, 'rage')) {
      if (p.rageTouche) p.rageTouche = false;
      else { p.rage++; ev.push({ t: 'passif', id: p.id, quoi: 'rage', n: p.rage }); }
    }
    if ((q = passif(p, 'forge')) && e.sol && e.sol !== p.el && !solVerrouille(e)) { // Isolde avale le sol
      const el = p.lame = e.sol; e.sol = null; ev.push({ t: 'passif', id: p.id, quoi: 'forge', el }, { t: 'sol', el: null, de: p.id });
      if (el === 'Eau') soigner(p, R(p.pvMax * q.v / 100), ev); else modifier(e, p, el === 'Feu' ? 'atk' : 'vit', q.v, q.tours, ev);
    }
    masque(e, p, ev);
    global(e, ev); if (!vivant(p)) { p.init = 0; e.actif = -1; if (verifierFin(e, ev)) break; continue; }
    if (p.combo) { p.atk -= p.combo.atk; p.vit -= p.combo.vit; p.combo = null; }
    distordre(e, false, true); meneur(e, ev); meute(e, ev);
    p.garde = p.posture = p.tournee = false; p.taniere = 0; p.abri = -1; p.clone = 0; p.traque = null; for (const q of e.persos) if (q.aube?.par === p.id) q.aube = null;
    for (const k in p.cd) if (--p.cd[k] <= 0) delete p.cd[k];
    if (e.regen && p.camp === 1) soigner(p, R(p.pvMax * e.regen / 100), ev);
    if (e.meca && mecaTour(e, p, ev)) { finir(e, p, ev); continue; }
    if (p.echo) {
      const x = p.echo, c = e.persos[x.c]; p.echo = null;
      if (vivant(c)) { ev.push({ t: 'echo', id: c.id, par: p.id }); infliger(e, c, x.n, ev, { par: p.id, echo: true }); if (verifierFin(e, ev)) break; }
    }
    if (p.dort) { p.dort--; p.rejoue = 0; ev.push({ t: 'dort', id: p.id, n: p.dort }); soigner(p, R(p.pvMax * SOMMEIL), ev); finir(e, p, ev); continue; } // Bjorn
    if (p.charme) { // Sylas : il attaque un des siens, sans toucher au sol
      p.charme = false; const L = vivants(e, p.camp).filter(q => q !== p);
      if (L.length) { const c = L[Math.floor(hasard(e) * L.length)]; ev.push({ t: 'charmeAgit', id: p.id, sur: c.id }, { t: 'action', id: p.id, sort: boutique(p) ? -1 : 0, c: c.id, charme: true });
        const v = abrite(e, c, ev); if (!esquive(e, p, v, ev)) { const d = calculer(e, p, v, 1, false, ev); apresCoup(e, p, v, ev, d, infliger(e, v, R(d), ev, { par: p.id })); }
        finir(e, p, ev, true); continue; }
    }
    if (!p.charge) return ev;
    const { s, c: ic } = p.charge, c = e.persos[ic]; p.charge = null;
    if (vivant(c)) {
      ev.push({ t: 'action', id: p.id, sort: s, c: ic, liberee: true });
      const S = p.sorts[s], K = redouble(p); e.reagit = !!reactionDe(e, p, S);
      frapper(e, p, c, S, ev, () => { for (const k of K) if (vivant(c)) coupDeSort(e, p, c, S, ev, k); traquer(e, p, [c], ev); argent(p, c, ev); }); reagir(e, p, c, ev, S); e.reagit = false;
    }
    finir(e, p, ev, true);
  }
  return ev;
}
// ---------- passifs qui bougent a chaque tour
const CYCLE_EL = ['Eau', 'Feu', 'Foudre', 'Glace'];
function recalculer(p, cle, k) { // rend l'ancien bonus, pose le nouveau (en %)
  const d = p.bonus[cle] || {}, n = {}; for (const s of TOUT) { p[s] -= d[s] || 0; n[s] = k[s] ? R(p[s] * k[s] / 100) : 0; p[s] += n[s]; } p.bonus = { ...p.bonus, [cle]: n }; p.pv = Math.min(p.pv, p.pvMax);
}
const partout = v => ({ atk: v, def: v, vit: v, pvMax: v });
// part des PV. Aurelle : par rapport a ses PV max avec le bonus complet, car les siens baissent avec ses PV
export const partPV = p => p.passif.t === 'grace' ? Math.min(1, p.pv / ((p.pvMax - (p.bonus.grace?.pvMax || 0)) * (1 + p.passif.v))) : p.pv / p.pvMax;
function gracier(p, part = partPV(p)) { const v = Math.pow(part, 1.5) * 100 * p.passif.v; recalculer(p, 'grace', { ...partout(v), vit: 0 }); return v; /* la Vitesse reste celle de base */ }
function humeurs(e, p, ev) {
  const q = p.passif; let v;
  if (q.t === 'bobine') { v = e.sol && e.sol !== p.el ? 3 * q.v : 0; recalculer(p, 'bobine', partout(v)); if (v) ev.push({ t: 'passif', id: p.id, quoi: 'bobine' }); }
  else if (q.t === 'grace') { v = gracier(p); if (v >= 1) ev.push({ t: 'passif', id: p.id, quoi: 'grace' }); }
  else if (q.t === 'abois') { v = Math.pow(Math.max(0, 1 - p.pv / p.pvMax), 1.3) * 100 * q.v; recalculer(p, 'abois', { vit: v }); if (v >= 1) ev.push({ t: 'passif', id: p.id, quoi: 'abois' }); }
}
const ROUE = ['atk', 'def', 'vit'];
function caprices(e, p, ev) {
  const q = p.passif, n = p.joues;
  if (q.t === 'focus') { const L = vivants(e, 1 - p.camp).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax || a.id - b.id); p.focus = L.length ? { c: L[0].id, par: [], fait: false } : null; if (L.length) ev.push({ t: 'passif', id: p.id, quoi: 'proie', sur: L[0].id }); }
  else if (q.t === 'boussole') { recalculer(p, 'roue', { [ROUE[n % 3]]: q.v }); ev.push({ t: 'passif', id: p.id, quoi: 'boussole', stat: ROUE[n % 3] }); }
  else if (q.t === 'pileface') { const pile = n % 2 === 0; recalculer(p, 'roue', { [ROUE[n % 3]]: pile ? q.v : -q.malus }); ev.push({ t: 'passif', id: p.id, quoi: pile ? 'pile' : 'face', stat: ROUE[n % 3] }); }
}
function masque(e, p, ev) { // Marlo : un tour il rit, un tour il pleure
  if (p.passif.t !== 'instable') return; const v = p.passif.v, n = p.joues, k = n >> 1;
  if (n % 2) { ev.push({ t: 'passif', id: p.id, quoi: 'pleure' }); modifier(e, p, ['vit', 'atk', 'def'][k % 3], -Math.max(1, R(sansBonus(p.passif) / 2)) * (k % 3 === 0 ? leger(e, p) : 1), 2, ev); return; }
  ev.push({ t: 'passif', id: p.id, quoi: 'joie' });
  if (k % 4 < 2) modifier(e, p, k % 4 ? 'vit' : 'atk', v, 2, ev); else if (k % 4 === 2) { if (abriter(e, p, Math.max(1, R(p.pvMax * v / 200)), ev)) ev.push({ t: 'bouclier', id: p.id, n: p.bouclier }); } else soigner(p, Math.max(1, R(p.pvMax * v / 200)), ev);
}
function global(e, ev) { // ce qui se compte a chaque tour, de n'importe qui
  for (const p of e.persos) if (present(p) && passif(p, 'peage')) { const m = e.persos.filter(x => x.pv <= 0 && !x.larve).length; for (; p.morts < m; p.morts++) { p.atk += R(p.atk * p.passif.v / 100); ev.push({ t: 'passif', id: p.id, quoi: 'peage' }); soigner(p, R(p.pvMax * p.passif.v / 100), ev); } }
  for (const p of e.persos) if (p.pacte && p.fige < 0) { const t = p.pacte.tours - 1; if (t > 0) { p.pacte = { ...p.pacte, tours: t }; continue; } const x = p.pacte; p.pacte = null; p.atk = Math.max(1, p.atk - x.atk); const n = R(x.deg * x.v / 100); if (n > 0 && vivant(p)) { ev.push({ t: 'pacteFin', id: p.id }); brut(e, p, n, ev, { par: -1, pacte: true }); } }
  for (const p of e.persos) if (vivant(p) && passif(p, 'rancoeur')) { const m = camp(e, p.camp).filter(x => x.pv <= 0 && !x.larve).length; if (m > p.morts) { for (; p.morts < m; p.morts++) { p.atk += R(p.atk * p.passif.v / 100); p.recu *= 1 - p.passif.reduc / 100; } ev.push({ t: 'passif', id: p.id, quoi: 'rancoeur' }); } }
}
function distordre(e, pose, tour) { // Suiren : les lents passent devant
  const x = e.dist; if (!x) return; for (const i in x.d) e.persos[i].vit -= x.d[i]; const t = tour ? x.tours - 1 : x.tours; if (!pose && !tour) return; if (t <= 0) { e.dist = null; return; }
  const L = e.persos.filter(vivant), v = L.map(p => p.vit), s = Math.min(...v) + Math.max(...v), d = {}; for (const p of L) if (!impassible(p)) { const n = s - 2 * p.vit; if (n) { p.vit += n; d[p.id] = n; } } e.dist = { tours: t, d };
}
function meneur(e, ev) { // Coraline
  for (const p of e.persos) { const q = passif(p, 'meneur'); if (!q) continue; const L = debout(e, p.camp);
    if (vivant(p) && !p.meneur) { p.meneur = 1; for (const x of L) x.atk = R(x.atk * (1 + q.v / 100)); ev.push({ t: 'passif', id: p.id, quoi: 'meneur' }); }
    else if (!vivant(p) && p.meneur === 1) { p.meneur = 2; for (const x of L) { x.atk = R(x.atk / (1 + q.v / 100)); const n = -R(x.atk * q.malus / 100); x.atk += n; x.buffs.push({ t: 'stat', stat: 'atk', n, tours: dureeBien(e, x, q.tours) }); ev.push({ t: 'stat', id: x.id, stat: 'atk', plus: false }); } } }
}
// ---------- Chateau : effets d'etage et boss (memes nombres que TurnManager_Modes.cpp et MecaniqueBoss.cpp)
const CYCLE = ['Feu', 'Glace', 'Eau', 'Foudre'];
function preparerEtage(e, et) {
  const E = camp(e, 1), nb = !et.boss ? 0 : et.boss === 'jumeaux' ? 2 : 1;
  E.forEach((p, i) => {
    const boss = i < nb; if (et.bonus !== undefined) p.niv = 1 + et.bonus;
    p.pv = p.pvMax = R(p.pvMax * (et.multPV ?? 1) * (boss ? nb === 2 ? 1.6 : 2.2 : 1)); p.atk = R(p.atk * (et.multAtk ?? 1) * (boss ? 1.1 : 1)); if (boss) p.boss = true;
    if (et.mod === 'vitesse') p.vit = R(p.vit * 1.25); if (et.mod === 'attaque') p.atk = R(p.atk * 1.2); if (et.mod === 'defense') p.def = R(p.def * 1.3); if (et.mod === 'bouclier') p.bouclier = R(p.pvMax * .2);
  });
  if (et.mod === 'regeneration') e.regen = 4;
  if (!nb) return; const b = E[0];
  e.meca = { t: et.boss === 'roi' ? 'prisme' : et.boss, roi: et.boss === 'roi', id: b.id, phase: 1, i: 0, tours: 2, compte: 4, joues: 0, charge: 0, recu: 0, tombe: 0, fragile: 0, marais: false, jumeau: nb === 2 ? E[1].id : -1, debout: [0, 0], fil: null, coups: {}, reflet: null, pret: false };
  if (e.meca.t === 'prisme') { b.el = CYCLE[0]; e.sol = b.el; }
  if (nb === 2) { E[0].el = 'Feu'; E[1].el = 'Glace'; }
}
const horloge = e => !!e.meca && e.meca.t === 'horloger', OPPOSE = { Feu: 'Eau', Eau: 'Feu', Foudre: 'Glace', Glace: 'Foudre' };
export const seuilColosse = e => R(e.persos[e.meca.id].pvMax * .35);
export const larves = e => e.persos.filter(p => p.larve && p.pv > 0);
export const maledictions = e => vivants(e, 0).reduce((n, p) => n + nbMalus(p), 0);
export const estBoss = (e, id) => !!e.meca && (id === e.meca.id || id === e.meca.jumeau);
export const soif = e => CYCLE[e.meca.i % 4]; // l'element que le Vampire attend
function multMeca(e, a, c) {
  const M = e.meca, sur = estBoss(e, c.id); let m = 1;
  if (sur && M.t === 'prisme') m = e.reagit ? 1.25 : .25;
  if (sur && M.fragile > 0) m = 1.5;
  if (M.t === 'sorciere' && a.id === M.id && c.camp === 0) m = 1 + .04 * maledictions(e);
  if (sur && M.t === 'jumeaux' && e.sol === c.el) m = .3;
  if (sur && M.t === 'reine') m = Math.max(.25, 1 - .15 * larves(e).length);
  if (sur && M.t === 'miroir') m = Math.max(.4, 1 - .08 * (M.coups[a.id] || 0)) * (e.reagit && M.reflet && reaction(e.sol, a.el) === reaction(M.reflet.avant, M.reflet.el) ? .3 : 1);
  if (M.phase === 3 && a.id === M.id) m *= 1.3; // le Roi enrage
  return m;
}
function mecaDegats(e, c, n, ev, extra) {
  const M = e.meca, b = e.persos[M.id];
  if (M.t === 'colosse' && c === b && M.charge > 0 && c.pv > 0) { M.recu += e.reagit ? 2 * n : n; if (M.recu >= seuilColosse(e)) { M.charge = 0; M.tombe = 1; M.fragile = 2; ev.push({ t: 'brise', id: c.id }); } } // assez de degats pendant la charge le font tomber
  else if (M.t === 'jumeaux' && c.pv <= 0 && estBoss(e, c.id)) { const i = c.id === M.id ? 0 : 1, x = e.persos[i ? M.id : M.jumeau]; if (vivant(x) && !M.debout[i]) { M.debout = M.debout.map((v, k) => k === i ? 2 : v); ev.push({ t: 'jumeau', id: x.id, n: 2 }); } }
  else if (M.t === 'marionnettiste' && M.fil && n > 0 && !extra.fil && M.fil.includes(c.id)) { const x = e.persos[M.fil[0] === c.id ? M.fil[1] : M.fil[0]]; if (vivant(x)) infliger(e, x, Math.floor(n / 2), ev, { par: extra.par, fil: c.id }); } // le fil recopie la moitie du coup
  else if (M.t === 'miroir' && c === b && n > 0 && e.persos[extra.par] && !extra.riposte) M.coups = { ...M.coups, [extra.par]: (M.coups[extra.par] || 0) + 1 };
}
function mecaSol(e, a, c, avant, nom, ev, el) { // ce que changer le sol fait au boss
  const M = e.meca, b = e.persos[M.id]; if (a.camp !== 0) return;
  if (M.t === 'horloger' && vivant(b)) {
    if (nom === 'GEL' && c.id === M.id && !protege(c, e, el)) { M.compte = Math.min(6, M.compte + 2); ev.push({ t: 'sentence', id: b.id, n: M.compte, recule: true }); }
    else if (avant && avant === el && M.compte > 1) { M.compte--; ev.push({ t: 'sentence', id: b.id, n: M.compte }); }
  }
  else if (M.t === 'sorciere') { if (e.sol && avant !== e.sol && M.marais) { M.marais = false; ev.push({ t: 'marais', id: b.id, n: 1, recule: true }); } }
  else if (M.t === 'marionnettiste') { if (nom && M.fil) { ev.push({ t: 'filCoupe', id: b.id, ids: M.fil, recule: true }); M.fil = null; } }
  else if (M.t === 'miroir') { if (nom) { M.reflet = { avant, el }; M.pret = true; ev.push({ t: 'reflet', id: b.id, nom }); } }
  else if (M.t === 'reine' && nom) for (const l of larves(e)) if (l.el === OPPOSE[el]) { l.pv = 0; ev.push({ t: 'degats', id: l.id, n: l.pvMax, absorbe: 0, pv: 0, bouclier: 0, mort: true, par: a.id, reac: nom }); }
}
function maudire(e, p, k, ev) {
  if (k === 3) encaisse(p, { t: 'marque', tours: dureeMal(e, p, 2), recu: 1.15, mal: true }, ev); else modifier(e, p, ['vit', 'atk', 'def'][k], -20 * (k === 0 ? leger(e, p) : 1), 2, ev);
}
function pondre(e, b, ev) { // la Reine : une larve, dans la place d'une morte s'il y en a une
  const el = e.sol || b.el, v = Math.max(500, R(b.pvMax * .06)), vieille = e.persos.find(p => p.larve && p.pv <= 0), garde = e.persos.find(p => p.camp === 1 && !p.larve && p !== b) || b;
  const n = { ...b, ...{ id: vieille ? vieille.id : e.persos.length, cle: garde.cle, nom: 'Larve', el, pv: v, pvMax: v, atk: R(b.atk * .45), def: garde.def, vit: garde.vit, boss: false, larve: true, init: 0, bouclier: 0, passif: { t: '', nom: '', desc: '' }, sorts: garde.sorts.slice(0, 1), garde: false, mult: 1, recu: 1, cd: {}, buffs: [], bonus: {}, provoque: null, charge: null, echo: null, coups: {}, rencontres: {}, touches: {}, meute: null, combo: null, phase: null, veng: 0, joues: 0, focus: null, pacte: null } };
  e.persos[n.id] = n; ev.push({ t: 'larve', id: n.id, de: b.id });
}
function mecaTour(e, p, ev) { // rend vrai si le boss a deja use son tour
  const M = e.meca, b = e.persos[M.id];
  const sol = el => { e.sol = el; ev.push({ t: 'sol', el, de: b.id }); }, frapper = k => { for (const q of vivants(e, 0)) infliger(e, q, R(q.pvMax * k), ev, { par: b.id, boss: true }); };
  if (M.t === 'jumeaux') { // l'un tombe, l'autre le releve deux tours plus tard
    for (const i of [0, 1]) { const mort = e.persos[i ? M.jumeau : M.id], vif = e.persos[i ? M.id : M.jumeau]; if (p !== vif || vivant(mort) || !M.debout[i]) continue;
      const n = M.debout[i] - 1; M.debout = M.debout.map((v, k) => k === i ? n : v); if (n > 0) { ev.push({ t: 'jumeau', id: vif.id, n }); return false; }
      mort.buffs.forEach(x => { if (x.mal) retirer(mort, x); }); mort.buffs = mort.buffs.filter(x => !x.mal); mort.provoque = null; mort.pv = Math.max(1, R(mort.pvMax * .5)); mort.init = 0; ev.push({ t: 'debout', id: mort.id, par: vif.id, pv: mort.pv }); return true; }
    return false;
  }
  if (!vivant(b)) return false;
  if (M.roi) {
    const k = b.pv / b.pvMax;
    if (M.phase === 1 && k <= .66) { M.phase = 2; M.t = 'horloger'; ev.push({ t: 'phase', id: b.id, n: 2 }); sol('Eau'); }
    else if (M.phase === 2 && k <= .33) { M.phase = 3; M.t = 'reine'; M.joues = 0; ev.push({ t: 'phase', id: b.id, n: 3 }); sol('Feu'); }
  }
  if (M.t === 'prisme') {
    if (p === b) { if (--M.tours <= 0) { M.i++; M.tours = 2; b.el = CYCLE[M.i % 4]; ev.push({ t: 'carapace', id: b.id, el: b.el }); sol(b.el); } }
    else if (p.camp === 0 && !e.sol) sol(b.el);
    return false;
  }
  if (p !== b) return false;
  if (M.t === 'horloger') {
    if (--M.compte > 0) { ev.push({ t: 'sentence', id: b.id, n: M.compte }); return false; }
    M.compte = 4; ev.push({ t: 'sentenceTombe', id: b.id }); frapper(.3); return true;
  }
  if (M.t === 'colosse') {
    if (M.fragile > 0) M.fragile--;
    if (M.tombe > 0) { M.tombe--; ev.push({ t: 'aTerre', id: b.id }); return true; }
    if (M.charge > 0) { if (--M.charge > 0) { ev.push({ t: 'colosse', id: b.id, n: M.charge }); return true; } ev.push({ t: 'seisme', id: b.id }); frapper(.4); return true; }
    if (++M.joues % 3 === 0) { M.charge = 2; M.recu = 0; ev.push({ t: 'colosse', id: b.id, n: 2 }); if (e.sol) sol(null); return true; }
  }
  if (M.t === 'sorciere') { // une malediction pour tous, deux si personne n'a change le sol
    const k = Math.floor(hasard(e) * 4), k2 = (k + 1 + Math.floor(hasard(e) * 3)) % 4; ev.push({ t: 'maudit', id: b.id, n: M.marais ? 2 : 1 });
    for (const q of vivants(e, 0)) { maudire(e, q, k, ev); if (M.marais) maudire(e, q, k2, ev); } M.marais = true;
  }
  if (M.t === 'marionnettiste') { const L = vivants(e, 0); if (L.length < 2) M.fil = null; else { const a = Math.floor(hasard(e) * L.length); let c = Math.floor(hasard(e) * (L.length - 1)); if (c >= a) c++; M.fil = [L[a].id, L[c].id]; ev.push({ t: 'fil', id: b.id, ids: M.fil }); } }
  if (M.t === 'vampire') {
    let n = 0; for (const q of vivants(e, 0)) { const x = Math.min(25, q.pc); q.pc -= x; n += x; }
    const boit = !!e.sol && e.sol === soif(e); let g = Math.min(b.pvMax - b.pv, R(n * b.pvMax * .001)); b.pv += g; if (boit) { const h = Math.min(b.pvMax - b.pv, R(b.pvMax * .1)); b.pv += h; g += h; }
    ev.push({ t: 'vampire', id: b.id, pc: n, boit }); if (g > 0) ev.push({ t: 'soin', id: b.id, n: g, pv: b.pv }); if (boit) sol(null); M.i++;
  }
  if (M.t === 'reine' && ++M.joues % 2 === 1) { let n = 0; for (let k = 0; k < 2 && larves(e).length < 4; k++) { pondre(e, b, ev); n++; } if (n) return true; }
  if (M.t === 'miroir' && M.pret) { // il rejoue la derniere reaction du joueur
    const L = vivants(e, 0); M.pret = false; if (L.length) { const sien = b.el, c = L[Math.floor(hasard(e) * L.length)]; e.sol = M.reflet.avant; b.el = M.reflet.el; ev.push({ t: 'refletJoue', id: b.id, c: c.id }); reagir(e, b, c, ev); b.el = sien; }
  }
  return false;
}
function meute(e, ev) { // Ulrika : recalcule a chaque tour, l'equipe vivante peut changer
  for (const p of e.persos) {
    const q = passif(p, 'meute'); if (!q) continue; const m = p.meute;
    if (m) { p.atk -= m.atk; p.def -= m.def; p.vit -= m.vit; for (const i in m.eq) e.persos[i].atk -= m.eq[i]; p.meute = null; }
    const L = debout(e, p.camp); if (!vivant(p) || L.some(x => x.el !== p.el)) continue;
    const n = p.meute = { eq: {} }; for (const s of ['atk', 'def', 'vit']) { n[s] = R(p[s] * q.v / 100); p[s] += n[s]; }
    for (const x of L) if (x !== p) { n.eq[x.id] = R(x.atk * q.equipe / 100); x.atk += n.eq[x.id]; }
    if (!m) ev.push({ t: 'passif', id: p.id, quoi: 'meute' });
  }
}
function phase(p, ev) { // Zephyrine : fort au debut, faible ensuite
  const q = passif(p, 'debutFort'); if (!q) return;
  const d = p.phase || { atk: 0, def: 0, vit: 0, pvMax: 0 }, fort = p.joues < q.tours, k = (fort ? q.v : -q.malus) / 100, n = {};
  for (const x of ['atk', 'def', 'vit', 'pvMax']) { p[x] -= d[x]; n[x] = R(p[x] * k); p[x] += n[x]; }
  if (fort && !p.phase) p.pv += n.pvMax; p.phase = n; p.pv = Math.min(p.pv, p.pvMax);
  if (fort || p.joues === q.tours) ev.push({ t: 'passif', id: p.id, quoi: fort ? 'fort' : 'faible', pv: p.pv });
}

// Ordre des prochains tours, sans rien changer.
export function ordre(e, n = 8) {
  const L = e.persos.filter(present).map(p => ({ id: p.id, camp: p.camp, i: p.id === e.actif ? 0 : p.init, v: Math.max(1, p.vit), plus: p.buffs.filter(b => b.t === 'action').map(b => b.tours) })), O = e.actif >= 0 ? Array(1 + e.persos[e.actif].rejoue).fill(e.actif) : []; let main = e.main, tour = e.tour;
  while (O.length < n && L.length) {
    const a = Math.min(...L.map(q => Math.max(0, SEUIL - q.i) / q.v)); let m = null;
    for (const q of L) { q.i += a * q.v; if (q.i >= 99.99 && (!m || devant(q, m, q.i, m.i, main))) m = q; }
    const h = sonneur(e, ++tour), b = h && L.find(q => q.id === h.id); if (b && b !== m) m = b; else if (L.some(q => q.camp !== m.camp && Math.abs(q.i - m.i) < 1e-6)) main = 1 - m.camp;
    for (let k = Math.min(4, m.plus.filter(t => t > 0).length); k >= 0; k--) O.push(m.id); m.plus = m.plus.map(t => t - 1); m.i = 0; // action en plus achetee par Joker : il joue deux fois de suite
  }
  return O.slice(0, n);
}

// Ce que l'action va faire, pour l'apercu a l'ecran. Rend { degats: {id: n}, reaction, symboles: {id: nom} }
export function apercu(e, x) {
  const a = e.persos[e.actif], s = x.s >= 0 ? a.sorts[x.s] : null, c = e.persos[x.c], r = { degats: {}, reaction: '', voile: false };
  if (x.s === -2 || viseAllie(s)) return r;
  r.voile = voilee(e, c, s) && !(s && s.eff === 'charge');
  const f = copier(e); f.fin = -1;
  if (c.camp === a.camp) { /* il casse une bulle */ }
  else if (s && (s.eff === 'ficelles' || s.eff === 'lancer')) r.reaction = reactionDe(e, a, s);
  else if (s && s.eff !== 'charge' && !s.hasard) { r.reaction = reactionDe(e, a, s); r.scelle = !r.reaction && s.eff !== 'fission' && !!sceauContre(e, a) && !!reaction(e.sol, elSort(a, s)); r.trempe = s.eff !== 'fission' && elSort(a, s) === 'Foudre' && r.reaction !== 'ÉLECTROCUTION' && (s.aoe ? vivants(e, c.camp).some(trempe) : trempe(c)); r.vide = !!e.sol && !solVerrouille(e) && (s.eff === 'fission' || e.sol === elSort(a, s)); }
  if (s && s.eff === 'charge') { r.degats[c.id] = R(estimer(e, a, c, s.pui / 10 * s.v)); r.plusTard = true; return r; }
  const N = 24, S = {};
  for (let i = 0; i < N; i++) { const g = copier(e); g.rng = i * 977 + 5; for (const v of jouer(g, x)) if (v.t === 'bulleCoup') S[v.id] = (S[v.id] || 0) + v.n; else if (v.t === 'degats' && !v.paye) { if (v.dette) r.paie = v.n; else S[v.id] = (S[v.id] || 0) + v.n + v.absorbe; } }
  for (const k in S) r.degats[k] = R(S[k] / N);
  return r;
}

// ---------- IA : essaie chaque action, joue la suite au reflexe, garde la meilleure (hasard a part : ne touche pas etat.rng)
function reflexe(e, h) { // coup rapide et raisonnable
  const L = actions(e, e.persos[e.actif]);
  if (h() < 0.15) return L[Math.floor(h() * L.length)];
  const V = notes(e, L); let m = L[0], mv = -1e9;
  L.forEach((x, i) => { const v = V[i] * (.9 + .2 * h()); if (v > mv) { mv = v; m = x; } });
  return m;
}
export function notes(e, L) { // ce que vaut chaque action a premiere vue
  const p = e.persos[e.actif], V = [];
  for (const x of L) {
    const s = x.s < 0 ? null : p.sorts[x.s].eff === 'jumeau' ? { ...aRelancer(e, p), el: p.el } : p.sorts[x.s], c = e.persos[x.c]; let v; e.reagit = !!(s && reactionDe(e, p, s));
    if (x.s === -2) v = (p.pv < p.pvMax * .25 ? .25 : .02) + (passif(p, 'kata') && p.gestes.length < 4 && !p.gestes.includes(-2) ? .25 : 0);
    else if (c.bulle && c.camp === p.camp && !viseAllie(s)) { e.reagit = false; v = (.15 + .35 * c.atk / 600) * Math.min(1, 1.5 * (2 * p.atk - 320) * (s ? s.pui / 10 : 1) / c.bulle.pv); } // liberer celui qui est dans une bulle
    else if (viseAllie(s)) {
      const frappe = q => q.atk / 1100 * (q.double ? .3 : 1), r = c.pv / c.pvMax;
      if (s.eff === 'tournee') v = .35; else if (s.eff === 'tourner') v = p.balle === 2 || p.balle === 5 ? .2 : .6; else if (s.eff === 'muraille') v = .5; else if (s.eff === 'redoux') v = .12 * vivants(e, p.camp).filter(q => q.fleur < 3).length; else if (s.eff === 'cueillir') v = .12 * c.fleur * Math.min(1, (1 - r) * 3);
      else if (s.eff === 'boire') v = .5 * (1.1 - r); else if (s.eff === 'couronner') v = (c.bouclier > 0 ? .02 : .4 * (1.2 - r)) + (p.heritier === c.id ? 0 : .12 * c.atk / 600); else if (s.eff === 'prophetie') v = c.augure >= 0 ? 0 : .4 * (1.2 - r); else if (s.eff === 'hiberner') v = .7 * (1 - r); else if (s.eff === 'taniere') v = .3 * vivants(e, p.camp).filter(q => q !== p && q.pv / q.pvMax * 100 < s.v).length; else if (s.eff === 'bis') v = .35 * (c.derniere.s ? Math.max(.3, c.derniere.s.pui / 10) * (c.derniere.s.aoe ? 2.5 : 1) : 1) * c.atk / 550;
      else if (s.eff === 'doubleOuRien') v = p.argent >= 200 && p.argent < 900 ? .12 : 0; else if (s.eff === 'buffHasard') v = .6; else if (s.eff === 'boostTotal') v = 1.2;
      else if (s.eff === 'bouclier') v = c.bouclier > 0 ? 0 : .55 * (1.2 - r); else if (s.eff === 'absorption') v = c.absorbe ? 0 : .5 * (1.25 - r);
      else if (s.eff === 'abri') v = .15 + .5 * (1 - r) + (p.pv / p.pvMax < .35 ? -.4 : 0); else if (s.eff === 'aube') v = c.aube ? 0 : .7 * (1.05 - r);
      else if (NOMSTAT[s.eff]) v = c.buffs.some(b => b.stat === NOMSTAT[s.eff] && b.n > 0) ? 0 : .15 + .35 * c.atk / 1100;
      else if (s.eff === 'celerite') v = c.init > 70 ? 0 : (1 - Math.max(0, c.init) / 100) * frappe(c) * .8; else if (s.eff === 'verrou') v = solVerrouille(e) ? 0 : .12 * e.persos.reduce((n, q) => n + (q.pv > 0 && reaction(e.sol, q.el) ? 1 : 0), 0);
      else if (s.eff === 'posture') v = .4 + .3 * r; else if (s.eff === 'rempart') v = .11 * vivants(e, p.camp).filter(q => !q.buffs.some(b => b.t === 'rempart')).length; else if (s.eff === 'distorsion') v = e.dist ? .05 : .3; else if (s.eff === 'barque') v = .55 * (1.15 - r); else if (s.eff === 'retour') v = Math.max(0, c.photo - c.pv) / c.pvMax + .1 * nbMalus(c); else if (s.eff === 'traversee') v = .5 + .8 * (1 - p.pv / p.pvMax); else if (s.eff === 'reserve') v = c.reserve ? 0 : .3 * frappe(c) + .1; else if (s.eff === 'lien') v = e.liens.some(l => e.persos[l.par].camp === p.camp) ? 0 : .25;
      else if (s.eff === 'reinit') v = .12 * vivants(e, p.camp).filter(q => Object.keys(q.cd).length).length; else if (s.eff === 'pacte') v = c.pacte ? 0 : .2 + .4 * c.atk / 1100; else v = vivants(e, p.camp).reduce((n, q) => n + (q.double ? 0 : .22), 0);
    }
    else {
      let mult = s ? s.pui / 10 : 1;
      if (s) { if (s.eff === 'amplificateur' && !e.sol || s.eff === 'fission' && e.sol) mult *= 1 + 2 * s.v / 100; if (s.eff === 'coupDeGrace' && c.pv / c.pvMax * 100 < s.seuil) mult *= s.v; if (s.eff === 'echo') mult *= 1.6; if (s.eff === 'chaine') mult *= 1.8; if (s.eff === 'prise') mult *= glace(c, s); if (s.eff === 'traque') mult *= 1 + .4 * Math.min(3, vivants(e, p.camp).length - 1); if (s.eff === 'clone') mult *= 1.4; if (s.eff === 'couronne' && p.el === 'Feu') mult *= 1 + s.v / 100; if (s.eff === 'crepuscule') mult *= 2; if (s.eff === 'abordage' || s.eff === 'ancetres') mult += s.v / 10 * camp(e, p.camp).filter(q => q !== p && !q.larve && vivant(q) === (s.eff === 'abordage')).length;
        if (s.eff === 'vider') mult *= 5 - p.balle + s.fin / s.pui * (p.balle === 5 ? 1 : 2.5); if (s.eff === 'volontes') mult *= 1 + (1 - p.pv / p.pvMax) * s.v / 100; if (s.eff === 'solo') mult *= 1 + p.ambi * s.v / 100; if (s.eff === 'charge') mult *= s.v * .5; if (s.eff === 'renversement') mult *= 1 + Math.max(0, c.init) * s.v / 100; if (s.eff === 'surcharge') mult *= 1 + (p.pc - s.cout) * s.v / 100; if (s.eff === 'rites') mult *= 1 + camp(e, p.camp).filter(x => x.pv <= 0).length * s.v / 100; if (s.eff === 'vengeance') mult *= 1 + p.veng * s.v / 100; if (s.eff === 'dechainement') mult *= dechaine(p, s); if (s.eff === 'doubleLame' && passif(p, 'decisif') && p.coupsDonnes % 3 === 1) mult *= 1.5; }
      const cs = s && s.aoe ? vivants(e, c.camp) : [c]; v = 0;
      for (const t of cs) { const d = mult > 0 ? estimer(e, s?.eff === 'ficelles' ? e.persos[p.pantin] : s?.eff === 'miroir' ? t : s?.eff === 'coupRempart' ? { ...p, atk: p.def } : p, t, mult, s && s.perce) * (p.double ? 1 + .9 * p.double : 1) : 0; if (s?.eff === 'dette' && d < t.pv + t.bouclier) v -= s.v / 125; v += Math.min(d, t.pv + t.bouclier) / t.pvMax + (d >= t.pv + t.bouclier ? .5 : 0); }
      if (s) { const n = reactionDe(e, p, s); if (n && s.eff !== 'charge') v += (n === 'EXPLOSION' ? .2 : n === 'ÉLECTROCUTION' ? .08 * vivants(e, c.camp).length : .14) * (s.eff === 'detonation' ? 1.5 : 1); if (s.eff === 'provocation') v += .15; if (s.eff === 'maree') v += c.boss ? .05 : s.v / 100 * c.pv / c.pvMax; if (s.eff === 'eclats') v += Math.min(c.pv, c.pvMax * s.v / 100, vivants(e, p.camp).reduce((n, q) => n + q.bouclier, 0)) / c.pvMax; if (s.eff === 'balayage' || s.eff === 'tourbillon') v += .1; if (s.eff === 'passer') v += Math.min(c.pv, p.ardoise) / c.pvMax + p.ardoise / p.pvMax / 2; if (s.eff === 'filRouge') v += .3; if (s.eff === 'racket') v += .12; if (s.eff === 'malheur') v += .25; if (s.eff === 'lancer') v += .2 * p.fioles.length; if (s.eff === 'troc') v += .15 * c.buffs.filter(b => b.stat && b.n > 0).length + Math.min(.4, c.bouclier / c.pvMax * 1.5); if (s.eff === 'bulle') v += c.boss || c.bulle ? 0 : .35 * c.atk / 600; if (s.eff === 'fige') v += impassible(c) || c.boss ? 0 : .35 * c.atk / 600; if (s.eff === 'vole' && e.dist) v += .4 * Math.min(s.v, Math.max(0, c.init)) / 100; if (s.eff === 'couronne' && p.el === 'Glace') v += .4 * (1 - p.pv / p.pvMax); if (s.eff === 'courant') v += .6 * Math.max(0, c.init - Math.min(c.init, ...vivants(e, p.camp).filter(q => q !== p).map(q => q.init))) / 100; if (s.eff === 'balance') v += c.boss ? 0 : 1.2 * Math.max(0, c.pv / c.pvMax - p.pv / p.pvMax); if (s.eff === 'raffle') v += .15; if (s.eff === 'morsure') v += .4 * (1 - p.pv / p.pvMax); if (s.eff === 'trempe') v += trempe(c) ? 0 : .15 * vivants(e, p.camp).filter(q => q.el === 'Foudre').length; if (s.eff === 'malediction') v += maudit(c) ? 0 : .12 + .15 * (1 - c.pv / c.pvMax); if (s.eff === 'charme') v += c.charme || vivants(e, c.camp).length < 2 ? 0 : .5 * c.atk / 600; if (s.eff === 'duel') v += c.provoque?.duel ? 0 : .12 + .1 * p.pv / p.pvMax; if (s.eff === 'marque') v += c.buffs.some(b => b.t === 'marque') ? 0 : .25; if (s.eff === 'silence') v += muet(c) ? 0 : .3 * c.atk / 600; if (s.eff === 'bombe') v = vivants(e, c.camp).reduce((n, t) => n + (t.buffs.some(b => b.t === 'bombe') ? 0 : Math.min(.35, s.deg / t.pvMax)), 0); if (s.eff === 'contagion') v += nbMalus(c) * .12; if (NOMSTAT[s.eff]) v += c.buffs.some(b => b.mal && b.stat === NOMSTAT[s.eff]) ? 0 : .3 * c.atk / 600; }
      if (c.posture) v *= .55; if (c.absorbe) v *= x.s === -1 ? .8 : .2;
    }
    V.push(v);
  }
  e.reagit = false; return V;
}
function valeur(e, c) {
  if (e.fin >= 0) return e.fin === c ? 1 : e.fin === 2 ? .5 : 0;
  const V = [0, 0]; for (const p of e.persos) if (p.pv > 0) V[p.camp] += p.larve ? .12 : .35 + .65 * Math.min(1.2, (p.pv + p.bouclier) / p.pvMax);
  return 1 / (1 + Math.exp(-7 * (V[c] - V[1 - c]) / (V[0] + V[1])));
}
// force : 0 = debutant (coup au reflexe), sinon nombre d'essais. ms : temps maximum.
export function choisirIA(e, force = 400, ms = 250) {
  let g = (Math.random() * 1e9) | 0; const hs = { rng: g }, h = () => hasard(hs);
  const L = actions(e, e.persos[e.actif]), moi = e.persos[e.actif].camp;
  if (!force) return reflexe(e, h);
  if (L.length === 1) return L[0];
  const T = L.map(x => ({ x, n: 0, g: 0 })), fin = performance.now() + ms;
  for (let i = 0; i < force && (i < L.length || performance.now() < fin); i++) {
    let b = T[i]; if (i >= T.length) { let m = -1; for (const t of T) { const u = t.g / t.n + .35 * Math.sqrt(Math.log(i) / t.n); if (u > m) { m = u; b = t; } } }
    const f = copier(e); f.rng = (h() * 1e9) | 0; jouer(f, b.x); suivant(f);
    for (let k = 0; k < 10 && f.fin < 0; k++) { jouer(f, reflexe(f, h)); suivant(f); }
    b.n++; b.g += valeur(f, moi);
  }
  return T.reduce((m, t) => t.n > m.n ? t : m).x;
}

// Affichage d'un coup sur une equipe liee : un seul chiffre par perso, le coup et sa reaction additionnes. Les evenements d'origine ne bougent pas.
export function reunir(ev, etat) {
  const part = e => e.t === 'degats' && !e.riposte && !e.echo && !e.pacte && !e.dette, ids = new Set(ev.filter(e => part(e) && e.lien !== undefined).map(e => e.id)); if (!ids.size) return ev;
  let vus = {}, zone = false; const L = [];
  for (const e of ev) {
    if (['action', 'tour', 'traqueFrappe', 'explose'].includes(e.t)) { vus = {}; zone = e.t === 'action' && !!etat.persos[e.id].sorts[e.sort]?.aoe; }
    if (!part(e) || !ids.has(e.id)) { if (e.pv !== undefined) delete vus[e.id]; L.push(e); continue; } // soigne ou releve entre deux : on repart d'un nouveau chiffre
    const v = vus[e.id]; if (v) { Object.assign(v, { n: v.n + e.n, absorbe: v.absorbe + e.absorbe, pv: e.pv, bouclier: e.bouclier, mort: e.mort }); continue; }
    L.push(vus[e.id] = { ...e }); if (zone) delete vus[e.id].lien;
  }
  return L;
}

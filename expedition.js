// L'Expedition du PC (ExpeditionDonnees.cpp) : 3 actes de 5 lignes, 2 persos au depart, PV gardes entre les combats.
// L'etat X est un simple objet garde dans le profil : on peut quitter et reprendre. Chaque tirage depend de la graine et du pas.
import { flux } from './chateau.js';
export const BASE = 20, ACTES = 3, LIGNES = 5, PREMIERE = 2000;
const LARGEURS = [3, 3, 3, 2, 1], BOSS = ['prisme', 'horloger', 'sorciere', 'colosse', 'jumeaux', 'marionnettiste', 'vampire', 'reine', 'miroir', 'roi'], MODIF = ['', 'vitesse', 'attaque', 'defense', 'bouclier', 'regeneration'];
export const TYPES = { combat: 'COMBAT', elite: 'ÉLITE', evenement: 'ÉVÉNEMENT', repos: 'FEU DE CAMP', marchand: 'MARCHAND', tresor: 'TRÉSOR', boss: 'BOSS' };
export const RELIQUES = { vigueur: ['Cœur de Vigueur', '+15 % de PV max pour toute l\'équipe.'], aiguillon: ['Aiguillon', '+12 % d\'attaque pour toute l\'équipe.'], carapace: ['Carapace', 'Chaque combat commence avec un bouclier de 15 % des PV max.'], elan: ['Plume d\'Élan', 'Ton équipe commence chaque combat avec 50 d\'initiative.'], concentration: ['Pierre de Concentration', '+30 PC max pour toute l\'équipe.'], vampire: ['Calice Vampire', 'Après chaque victoire, l\'équipe récupère 8 % de ses PV.'], bourse: ['Bourse Percée', '+25 % d\'or après chaque combat.'], sagesse: ['Œil du Sage', '4 récompenses au choix après chaque combat au lieu de 3.'], phenix: ['Plume de Phénix', 'Une fois par expédition : un perso tombé se relève à 30 % après un combat gagné.'], rempart: ['Rempart', '+20 % de défense pour toute l\'équipe.'] };
export const EVENEMENTS = [['L\'AUTEL DE SANG', 'Un autel suinte d\'une lueur rouge. Il offre un trésor à qui lui donne un peu de son sang.'], ['LE VOYAGEUR', 'Un combattant fatigué propose de rejoindre ton groupe, contre un peu d\'or pour la route.'], ['LA SOURCE CLAIRE', 'Une source fraîche coule entre les pierres. Tu peux t\'y reposer, ou ramasser les pièces jetées au fond.'], ['LE COFFRE PIÉGÉ', 'Un coffre richement décoré. Le mécanisme a l\'air piégé... une chance sur deux.'], ['LE MAÎTRE D\'ARMES', 'Un vieux maître d\'armes accepte d\'entraîner un de tes persos, mais son entraînement est brutal.']];
const tirage = X => flux((Math.imul(X.graine, 7919) + Math.imul(104729, ++X.pas)) >>> 0), jouables = D => D.ordre.filter(n => D.persos[n].jouable);
const nivRun = l => Math.max(0, l - 1) * 5, pvRun = l => Math.max(0, l - 1) * 3, defRun = l => Math.max(0, l - 1) * 2;
export const vivants = X => X.equipe.map((m, i) => i).filter(i => X.equipe[i].pv > 0), noeud = X => X.carte[X.noeud], niveau = (X, m) => X.niv + m.niv, a = (X, r) => X.reliques.includes(r);
const difficulte = X => X.acte * LIGNES + (noeud(X)?.l || 0), type = X => noeud(X)?.t || 'combat', soigner = (X, n) => { for (const m of X.equipe) if (m.pv > 0) m.pv = Math.min(1, m.pv + n / 100); };
let sortsTous = null; export const sorts = D => sortsTous ||= Object.fromEntries(Object.values(D.persos).flatMap(p => p.sorts).filter(s => s.prix === undefined && !['dechainement', 'doubleLame', 'lameTrempee', 'duel', 'vole', 'couronne', 'passer', 'ficelles', 'filRouge', 'tourner', 'vider', 'lancer', 'boire', 'cueillir', 'redoux', 'couronner', 'prophetie', 'malheur', 'solo'].includes(s.eff)).map(s => [s.id, s.id === 'Morsure' ? { ...s, pui: 10 } : s]).sort((x, y) => x[0] < y[0] ? -1 : 1));
const connait = (D, m, id) => m.sorts.includes(id) || D.persos[m.c].sorts.some(s => s.id === id);
export const nomSort = (D, n, s) => s.id === 'AttaqueElementaireBase' ? D.persos[n].coups[1] : s.id === 'AttaqueElementaireBaseAoe' ? D.persos[n].coups[2] : s.nom;
export const apprendre = (D, n, id) => { const s = sorts(D)[id], C = D.persos[n].clips; return C[s.clip] ? s : { ...s, clip: s.aoe ? 'aoe' : 'elem' }; }; // il n'a pas ce geste : il prend son geste d'element
const offre = (t, v = 0, prix = 0) => ({ t, v, prix });
function relique(X, r) { const L = Object.keys(RELIQUES).filter(k => !a(X, k)); return L.length ? L[r(L.length)] : 'vigueur'; }
function offreSort(X, D, r) { const V = vivants(X), L = Object.keys(sorts(D)); for (let k = 0; V.length && k < 30; k++) { const m = X.equipe[V[r(V.length)]], id = L[r(L.length)]; if (!connait(D, m, id)) return { t: 'sort', c: m.c, s: id, v: 0, prix: 0 }; } return offre('or', 30); }
function offreRecrue(X, D, r) { const L = jouables(D).filter(n => !X.equipe.some(m => m.c === n)); return L.length ? { t: 'recrue', c: L[r(L.length)], v: 0, prix: 0 } : offre('or', 30); }
export function commencer(D, graine) { const X = { graine: graine | 0, pas: 0, etape: 'depart', acte: 0, noeud: -1, carte: [], equipe: [], reliques: [], phenix: false, or: 0, gemmes: 0, combats: 0, niv: 1, depart: [], offres: [], ev: 0, msg: '', gagne: false }, r = tirage(X), L = jouables(D); for (let i = 0; i < 6; i++) X.depart.push(L.splice(r(L.length), 1)[0]); return X; }
export function choisirDepart(X, L) { if (X.etape !== 'depart' || L.length !== 2 || L[0] === L[1] || L.some(n => !X.depart.includes(n))) return false; X.equipe = L.map(c => ({ c, pv: 1, niv: 0, sorts: [] })); X.acte = 0; genererActe(X); X.msg = 'L\'expédition commence. Choisis ta route : les PV ne remontent pas entre les combats.'; return true; }
export function genererActe(X) {
  const r = tirage(X); X.carte = []; X.noeud = -1; X.etape = 'carte';
  const T = [['combat', 'combat', 'combat'], ['combat', 'evenement', r.f() < .5 ? 'tresor' : 'evenement'], ['elite', 'combat', 'marchand'], ['repos', r.f() < .5 ? 'marchand' : 'repos'], ['boss']], debut = [];
  T.forEach((L, l) => { debut.push(X.carte.length); for (let i = L.length - 1; i > 0; i--) { const j = r(i + 1); [L[i], L[j]] = [L[j], L[i]]; } L.forEach((t, c) => X.carte.push({ t, l, c, vers: [], vu: false })); });
  for (let l = 0; l + 1 < LIGNES; l++) {
    const na = LARGEURS[l], nb = LARGEURS[l + 1], entre = Array(nb).fill(false), lier = (c, j) => { const V = X.carte[debut[l] + c].vers, k = debut[l + 1] + j; if (!V.includes(k)) V.push(k); entre[j] = true; };
    for (let c = 0; c < na; c++) { const q = na > 1 ? Math.round(c * (nb - 1) / (na - 1)) : nb >> 1; lier(c, q); const v = q + (r.f() < .5 ? -1 : 1); if (v >= 0 && v < nb && r.f() < .6) lier(c, v); }
    for (let j = 0; j < nb; j++) if (!entre[j]) lier(nb > 1 ? Math.round(j * (na - 1) / (nb - 1)) : 0, j);
  }
}
export const atteignables = X => X.etape !== 'carte' ? [] : X.noeud < 0 ? X.carte.map((n, i) => i).filter(i => X.carte[i].l === 0) : X.carte[X.noeud].vers;
export function entrer(X, i, D) { // rend vrai si un combat commence
  if (!atteignables(X).includes(i)) return false; X.noeud = i; const N = noeud(X); N.vu = true; X.offres = []; X.msg = ''; const r = tirage(X), blesse = vivants(X).length < X.equipe.length, O = X.offres;
  if (['combat', 'elite', 'boss'].includes(N.t)) return true; X.etape = N.t;
  if (N.t === 'repos') { O.push(offre('soin', 35)); if (blesse) O.push(offre('retour', 50)); for (const k of vivants(X)) O.push({ ...offre('entrainement', 2), c: X.equipe[k].c }); }
  else if (N.t === 'marchand') { for (let k = 0; k < 2; k++) O.push({ ...offreSort(X, D, r), prix: 60 }); if (X.equipe.length < 4) O.push({ ...offreRecrue(X, D, r), prix: 90 }); O.push({ ...offre('relique', 0, 120), r: relique(X, r) }, offre('soin', 30, 50)); if (blesse) O.push(offre('retour', 40, 100)); }
  else if (N.t === 'tresor') O.push({ ...offre('relique'), r: relique(X, r) });
  else { X.ev = r(5); if (X.ev === 0) O.push({ ...offre('relique'), r: relique(X, r), cout: 20, chance: 100 }); else if (X.ev === 1) O.push({ ...offreRecrue(X, D, r), prix: 50 }); else if (X.ev === 2) O.push(offre('soin', 25), offre('or', 40)); else if (X.ev === 3) O.push({ ...offre('relique'), r: relique(X, r), cout: 15, chance: 50 }); else { const V = vivants(X); if (V.length) O.push({ ...offre('entrainement', 3), c: X.equipe[V[r(V.length)]].c, cout: 10, chance: 100 }); } if (X.ev !== 2) O.push({ ...offre('or'), partir: true }); }
  return false;
}
export function etageDuNoeud(X, D) { // les ennemis de cette case, dans la meme forme qu'un etage du Chateau
  const d = difficulte(X), t = type(X), r = flux((Math.imul(X.graine, 31) + X.noeud * 977 + X.acte * 13) >>> 0), le = 1 + Math.floor(3 * d / 4), rar = n => D.persos[n].rarete;
  const E = { n: 0, boss: '', mod: '', elite: t === 'elite', bonus: d + nivRun(le), multPV: (.6 + .035 * d) * (1 + pvRun(le) / 100), multAtk: .8 + .015 * d, ennemis: [], tours: 0, decor: ['jardin', 'abysses', 'braise'][X.acte], ia: [30, 120, 300][X.acte] };
  if (E.elite) { E.multPV *= 1.35; E.mod = MODIF[1 + r(5)]; }
  let pool = D.ordre.filter(n => X.acte >= 2 || (X.acte === 1 ? rar(n) !== 'SSR' : rar(n) === 'R')); const PB = D.ordre.filter(n => rar(n) !== 'R'), piocher = L => { const n = L.splice(r(L.length), 1)[0]; pool = pool.filter(x => x !== n); E.ennemis.push(n); };
  if (t === 'boss') { E.boss = BOSS[[[0, 1, 2, 3], [3, 4, 5, 6], [6, 7, 8, 9]][X.acte][r(4)]]; piocher(PB); if (E.boss === 'jumeaux') piocher(PB); for (let k = E.boss === 'jumeaux' || X.acte === 0 ? 1 : 2; k--;) piocher(pool); if (X.acte === 2) E.decor = 'trone'; return E; }
  if (X.acte === 0 && noeud(X)?.l === 0) { E.multPV *= .8; E.multAtk *= .85; }
  for (let k = X.acte === 0 ? E.elite ? 3 : 2 : E.elite || X.acte >= 2 ? 4 : 3; k--;) piocher(pool); return E;
}
export const places = (X, D) => vivants(X).map(i => { const m = X.equipe[i], l = niveau(X, m); return { c: m.c, niv: 1 + BASE + nivRun(l), pv: pvRun(l), def: defRun(l), sorts: m.sorts.map(id => apprendre(D, m.c, id)) }; });
export function preparer(X, e) { // reliques et PV gardes, sur l'etat de combat deja cree
  const V = vivants(X); e.persos.filter(p => p.camp === 0).forEach((p, k) => { if (a(X, 'vigueur')) p.pvMax = Math.round(p.pvMax * 1.15); if (a(X, 'aiguillon')) p.atk = Math.round(p.atk * 1.12); if (a(X, 'rempart')) p.def = Math.round(p.def * 1.2); if (a(X, 'concentration')) { p.pcMax += 30; p.pc += 30; } p.pv = Math.max(1, Math.round(p.pvMax * X.equipe[V[k]].pv)); if (a(X, 'carapace')) p.bouclier = Math.round(p.pvMax * .15); if (a(X, 'elan')) p.init = 50; });
}
export function finCombat(X, gagne, pv, D) { // pv : la part de vie qui reste a chaque perso qui a combattu. Rend les gemmes gagnees
  vivants(X).forEach((i, k) => { X.equipe[i].pv = Math.min(1, Math.max(0, pv[k] || 0)); });
  if (!gagne || !vivants(X).length) { X.etape = 'fin'; X.gagne = false; X.msg = 'Ton équipe est tombée. L\'expédition s\'arrête ici.'; return 0; }
  const r = tirage(X), t = type(X); X.combats++; X.niv += t === 'combat' ? 1 : 2; let msg = `Niveau d'équipe ${X.niv} !  `; const mort = X.equipe.find(m => m.pv <= 0); if (a(X, 'phenix') && !X.phenix && mort) { mort.pv = .3; X.phenix = true; msg += 'Le Phénix relève un perso tombé !  '; }
  soigner(X, 12 + (a(X, 'vampire') ? 8 : 0)); const or = Math.round((25 + 6 * difficulte(X)) * (t === 'boss' ? 3 : t === 'elite' ? 2 : 1) * (a(X, 'bourse') ? 1.25 : 1)), g = t === 'boss' ? 300 : t === 'elite' ? 150 : 60; X.or += or; X.gemmes += g; X.msg = msg + `Victoire : +${or} or, +${g} gemmes.`;
  const O = X.offres = [], nb = a(X, 'sagesse') ? 4 : 3; if (t !== 'combat') O.push({ ...offre('relique'), r: relique(X, r) }); if (X.equipe.length < 4) O.push(offreRecrue(X, D, r)); while (O.length < nb) O.push(O.length === nb - 1 && r.f() < .35 ? offre('soin', 20) : offreSort(X, D, r)); X.etape = 'recompense'; return g;
}
export function prendre(X, i) {
  const O = X.offres[i], tombe = X.equipe.find(m => m.pv <= 0); if (!O || O.pris || O.prix > X.or || O.t === 'recrue' && X.equipe.length >= 4 || O.t === 'retour' && !tombe) return false; const r = tirage(X), m = X.equipe.find(x => x.c === O.c); let msg = '';
  if (O.partir) msg = 'Tu passes ton chemin.';
  else {
    if (O.t === 'sort') { if (m && !m.sorts.includes(O.s)) m.sorts.push(O.s); msg = 'Nouveau sort appris !'; } else if (O.t === 'recrue') { X.equipe.push({ c: O.c, pv: 1, niv: 0, sorts: [] }); msg = 'Un nouveau perso rejoint l\'expédition !'; } else if (O.t === 'relique') { if (!a(X, O.r)) X.reliques.push(O.r); msg = `Relique obtenue : ${RELIQUES[O.r][0]}.`; }
    else if (O.t === 'soin') { soigner(X, O.v); msg = `L'équipe récupère ${O.v} % de ses PV.`; } else if (O.t === 'or') { X.or += O.v; msg = `+${O.v} or.`; } else if (O.t === 'retour') { tombe.pv = O.v / 100; msg = 'Un perso tombé revient dans l\'équipe !'; } else if (O.t === 'entrainement') { if (m) m.niv += O.v; msg = `+${O.v} niveaux pour la suite de l'expédition.`; }
    if (O.cout) { if (1 + r(100) <= O.chance) { for (const x of X.equipe) if (x.pv > 0) x.pv = Math.max(.01, x.pv - O.cout / 100); msg += `  Toute l'équipe perd ${O.cout} % de ses PV.`; } else msg += '  Le piège ne s\'est pas déclenché !'; }
  }
  X.or -= O.prix; O.pris = true; X.msg = msg; if (X.etape !== 'marchand') continuer(X); return true;
}
export function continuer(X) {
  X.offres = []; if (type(X) === 'boss' && X.etape !== 'carte') {
    if (X.acte + 1 < ACTES) { X.acte++; soigner(X, 25); for (const m of X.equipe) if (m.pv <= 0) m.pv = .25; genererActe(X); X.msg += `  Acte ${X.acte + 1} : l'équipe récupère 25 % de ses PV et les persos tombés se relèvent.`; return; }
    X.etape = 'fin'; X.gagne = true; X.gemmes += 800; X.msg = 'L\'expédition est un succès !'; return; }
  X.etape = 'carte';
}
export function texteOffre(O, D, prix = true) {
  if (O.partir) return 'Partir'; const n = O.c && D.persos[O.c].nom; let t = { sort: () => `${n} apprend ${nomSort(D, O.c, sorts(D)[O.s])}`, recrue: () => `Recruter ${n}`, relique: () => `Relique : ${RELIQUES[O.r][0]}`, soin: () => `Soigner l'équipe de ${O.v} %`, or: () => `+${O.v} or`, retour: () => `Relever un perso tombé (${O.v} % PV)`, entrainement: () => `Entraîner ${n} (+${O.v} niveaux)` }[O.t]();
  if (O.cout) t += `  (${O.chance < 100 ? 'risque : ' : ''}-${O.cout} % PV à toute l'équipe)`; if (prix && O.prix) t += `  -  ${O.prix} or`; return t;
}

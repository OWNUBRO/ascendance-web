// Le jeu : relie les menus (hub.js), l'ecran de combat (hud.js), la scene 3D et le PvP.
import * as T from 'three';
import * as G from './regles.js';
import { Scene3D } from './scene.js';
import { charger, reglage } from './persos3d.js';
import { Combat3D } from './combat.js';
import { icone, COUL } from './icones.js';
import { BOSS, NB, etage as etageDe } from './chateau.js';
import { creerProfil, bonusNiv } from './profil.js';
import * as X from './expedition.js';
import * as R from './reseau.js';
import { creerCompte, creerSynchro } from './compte.js';
import { creerCarnet, garder } from './carnet.js';
import { creerCerveau, equipeContre, avisDraft } from './cerveau.js';
import { Fond } from './fond.js';
import { Vitrine } from './vitrine.js';
import { creerHub } from './hub.js';
import { creerHud } from './hud.js';
import { creerFilm } from './film.js';
import { ouvrirDraft } from './page_draft.js';
import { MIN } from './draft.js';
import { EQ_TUTO, ETAGE_TUTO, ETAPES, SUITE_TUTO, preparerEtape, coupEcrit } from './tutoriel.js';
import { son, voix, musique, reveiller, prechauffer, volumes, regler } from './son.js';
import { $, esc, nb, pl, lame, puce, portrait, COULE, notifier, dialogue, maitre } from './ui.js';

const q = new URLSearchParams(location.search), corps = document.body, dormir = ms => new Promise(r => setTimeout(r, ms));
// Puce graphique modeste (telephone, Intel) : modeles legers. Telephone : pas d'ombres portees non plus.
const puceG = (() => { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); const n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n; })();
const qualite = localStorage.qualite || 'auto', petit = qualite === 'basse' || qualite === 'auto' && (matchMedia('(pointer:coarse)').matches || q.has('petit')); const modeste = petit || qualite !== 'haute' && !/NVIDIA|GeForce|RTX|Radeon RX|Apple M\d/i.test(puceG); reglage.suffixe = modeste ? '_l' : '';
const progres = (k, t) => { $('#charge i').style.transform = `scaleX(${k})`; if (t !== undefined) $('#charge small').textContent = t; }; progres(.1, 'Chargement…');
const [donnees, texteRegles] = await Promise.all(['data.json', 'regles.js'].map(async f => (await fetch(f)).text())); progres(.4);
const D = JSON.parse(donnees), stock = q.has('j') ? { getItem: k => sessionStorage.getItem(q.get('j') + k), setItem: (k, v) => sessionStorage.setItem(q.get('j') + k, v) } : localStorage, P = creerProfil(D, stock); // j : deux joueurs dans le meme navigateur, pour les essais
const S = new Scene3D($('#toile'), { simple: petit, modeste }), C = new Combat3D(S, D), V = new Vitrine(D, modeste), F = new Fond(), DECORS = ['ruines', 'jardin', 'givre', 'abysses', 'braise'];
S.vue = F.page; const H = creerHud({ D, C, S }), Film = creerFilm({ D, V, F, S });
const ecran = e => { corps.dataset.ecran = e; corps.classList.toggle('pvp', !!duel); };
let pret = false, E = null, partie = 0, M = null, enPause = false, duel = null, dejaLance = false, montre = null, derniere = null, carnet = null; // M = le combat en cours : { mode, eq, et, n, i }

// ---------- ordinateur : une question a la fois
const ouvrier = new Worker('ia.js', { type: 'module' }); let queue = Promise.resolve();
const penser = (etat, f) => (queue = queue.then(() => new Promise(r => { ouvrier.onmessage = m => r(m.data); ouvrier.postMessage({ etat, force: f }); })));
const forceIA = () => M.et?.ia ?? 60, valable = (id, x) => x && E.persos[id].pv > 0 && G.valide({ ...E, actif: id }, x) && (x.s === -2 || E.persos[x.c].pv > 0);
// IA maitre : elle n'annonce rien et reflechit deja pendant que le coup x s'affiche
let cerveau = null; const prevoir = (x = null) => { if (!M.maitre || E.fin >= 0) return; const f = G.copier(E); G.suivant(f); if (f.fin < 0) (cerveau ||= creerCerveau(petit)).voir(f, x); };
// chaque ennemi annonce ce qu'il prepare ; il s'y tient tant que c'est possible
function intentions(moi) { if (duel || M.maitre) return; for (const p of E.persos) { if (p.camp === C.moi || p.pv <= 0) continue; if (valable(p.id, H.intentionDe(p.id))) continue; const t = M.i < ETAPES.length && M.mode === 'tutoriel' ? ETAPES.slice(M.i).findIndex(k => k[0] === p.cle) : -1; if (t >= 0) { H.intention(p.id, coupEcrit(E, M.i + t)); continue; } if (M.mode === 'tutoriel' && M.i < ETAPES.length) continue; const e = G.copier(E); e.actif = p.id; H.intention(p.id, null); penser(e, forceIA()).then(x => { if (moi === partie && E.actif !== p.id && valable(p.id, x)) H.intention(p.id, x); }); } }

// ---------- un combat, du chargement au resultat
async function combat(m, graine = (Math.random() * 2 ** 31) | 0, faits = null, dits = []) { // faits : les coups deja joues avant un rechargement
  M = { i: 0, moi: duel && !duel.hote ? 1 : 0, ...m, graine, coups: [], reactions: 0, degats: {} }; derniere = m; C.moi = M.moi; dejaLance = false; montre = null; enPause = false; if (duel) duel.horloges = [R.TEMPS.total, R.TEMPS.total];
  const moi = ++partie, et = M.et || null, tuto = M.mode === 'tutoriel', noms = [...new Set(M.eq.flat().map(x => x.c || x))]; ecran('charge'); progres(.05, M.titre || ''); $('#versus').replaceChildren(); E = G.creer(D, M.eq, graine, et); if (M.exp) X.preparer(M.exp, E); carnet = creerCarnet(D, C.moi); garderPlace();
  let n = 0; await Promise.all([S.arene(q.get('ar') || (et?.boss ? 'trone' : tuto ? 'ruines' : M.mode === 'expedition' ? DECORS[(M.exp.acte + 1) % 5] : M.mode === 'chateau' ? et.decor : DECORS[(graine >>> 1) % 5]), et?.boss ? (M.n ? M.n / 5 - 1 : 9) : -1), ...noms.map(c => charger(c).then(() => progres(.05 + .85 * ++n / noms.length)))]); if (moi !== partie) return;
  if (duel && duel.lien.aRejouer() > 1 && !await rattraper(moi)) return; if (faits && !refaire(faits)) { notifier('Ce combat n’a pas pu reprendre', '#ff4a2e'); return menu(); } const boss = E.meca ? [E.meca.id, E.meca.jumeau].filter(i => i >= 0) : [];
  if (!await C.placer(E, boss) || moi !== partie) return; S.vue = null; await preparer(); if (moi !== partie) return;
  H.ouvrir(E, { pvp: !!duel, tuto, intentions: !duel && !M.maitre, boss: et?.boss || '', nomBoss: et?.boss ? BOSS[et.boss][0] : '', pause: () => jeu.pause(), etape: () => tuto && M.i < ETAPES.length && E.actif >= 0 ? coupEcrit(E, M.i) : null });
  prechauffer(['son_impact', 'impact_feu', 'impact_eau', 'impact_foudre', 'impact_glace', 'son_sort', 'son_clic', 'son_confirmation', 'reaction_surcharge', 'reaction_electrocution', 'reaction_blizzard', 'reaction_fonte', 'reaction_vapeur', 'son_soin', ...noms.flatMap(c => ['att1', 'att2', 'elem', 'zone', 'sort', 'touche', 'ko'].map(v => `${c.toLowerCase()}_${v}`))]);
  musique(duel ? 'mus_pvp' : et?.boss ? 'mus_boss' : M.mode === 'chateau' ? 'mus_chateau' : M.mode === 'expedition' ? 'mus_expeditioncombat' : 'mus_combat'); C.planGroupe(1, true); if (M.i < ETAPES.length || !tuto) consigne(); dits.forEach((x, id) => { if (E.persos[id] && valable(id, x)) H.intention(id, x); }); ecran('combat'); if (history.state?.p !== 'combat') history.pushState({ p: 'combat' }, '');
  if (!faits) for (const c of [C.moi, 1 - C.moi]) if (new Set(E.persos.filter(p => p.camp === c).map(p => p.el).filter(Boolean)).size >= 4) H.message('HARMONIE', `+10 % PV et Défense ${c === C.moi ? 'pour ton équipe' : 'pour l’adversaire'}`, c === C.moi ? '#2f8fe0' : '#ff4a2e'); H.presenter(et);
  if (boss.length && !faits) { C.planCible(boss[0], true, 1.7); son('son_boss', .7); await C.attendre(2.2); } C.cam.force = .9; C.planChoix(-1, false); C.cam.force = 1.6; if (!faits) prevoir(); else if (M.maitre && E.fin < 0) (cerveau ||= creerCerveau(petit)).voir(G.copier(E), null); if (!tuto) intentions(moi); await C.attendre(1.5);
  while (moi === partie) {
    if (tuto) { if (M.i < ETAPES.length) { if (!dejaLance && preparerEtape(E, M.i)) C.fx.changerSol(E.sol); } else E.tuto = false; consigne(); intentions(moi); }
    if (!dejaLance) { const ev = noter(G.suivant(E)); await C.lire(ev, E, H.ui); if (moi !== partie) return; if (E.fin >= 0) break; } else if (E.fin >= 0) break; else { dejaLance = false; C.actif = E.actif; H.ui.tour(); }
    const p = E.persos[E.actif], mien = p.camp === C.moi, ecrit = tuto && M.i < ETAPES.length ? coupEcrit(E, M.i) : null; let x; H.plaques.forEach((d, i) => d.classList.toggle('actif', i === E.actif));
    if (duel) { C.planChoix(p.id, false); try { x = mien ? duel.lien.deja('coup') || await moiEnDuel() : await luiEnDuel(); montre = null; } catch (err) { if (moi === partie) finDuel(err.message); return; } if (moi !== partie) return; if (!G.valide(E, x) || x.v !== R.signature(E)) return finDuel('desaccord'); if (R.depenser(duel.horloges, p.camp, x.ms)) { E.fin = 1 - p.camp; break; } }
    else if (mien && !q.has('auto')) x = await H.demander();
    else { C.planChoix(p.id, false); const dit = H.intentionDe(p.id); const [r] = await Promise.all([ecrit || (!mien && valable(p.id, dit) ? dit : M.maitre && !mien ? cerveau.choisir(1800).then(y => valable(p.id, y) ? y : penser(E, 400)) : penser(E, forceIA())), C.attendre(ecrit ? 2.4 : .7)]); x = { s: r.s, c: r.c }; }
    if (moi !== partie) return; M.coups.push([x.s, x.c]); const coup = noter(G.jouer(E, x)); garderPlace(); prevoir(x); await C.lire(coup, E, H.ui); if (moi !== partie) return; H.rafraichir(); if (tuto && M.i < ETAPES.length) M.i++; if (E.fin >= 0) break; if (!tuto) intentions(moi);
  }
  finir(E.fin === C.moi);
}
const noter = ev => { carnet.noter(ev, E); for (const e of ev) if (e.t === 'reaction') M.reactions += +(E.persos[e.par]?.camp === C.moi); else if (e.t === 'degats' && e.par >= 0 && E.persos[e.par] && E.persos[e.par].camp !== E.persos[e.id].camp) M.degats[e.par] = (M.degats[e.par] || 0) + e.n; return ev; };
// Apres un rechargement : refaire sans les montrer les coups deja joues. Le combat est le meme, car tout le hasard vient de la graine.
function refaire(faits) {
  const tuto = M.mode === 'tutoriel';
  for (let k = 0; E.fin < 0; k++) { if (tuto) { if (M.i < ETAPES.length) preparerEtape(E, M.i); else E.tuto = false; } noter(G.suivant(E)); if (E.fin >= 0 || k >= faits.length) break; const [s, c] = faits[k]; if (!G.valide(E, { s, c })) return false; M.coups.push(faits[k]); noter(G.jouer(E, { s, c })); if (tuto && M.i < ETAPES.length) M.i++; }
  if (M.paye) E.fin = M.paye.fin; return dejaLance = true;
}
// Ou en est le joueur : garde dans l'onglet, relu apres un rechargement. Le PvP en cours a sa propre memoire.
const CLEP = 'place' + (q.get('j') || ''); let draftEnCours = null;
function garderPlace() {
  if (!pret) return; try { sessionStorage[CLEP] = JSON.stringify({ version, compte: P.p.compte, hub: hub.etat(), draft: corps.dataset.ecran === 'draft' ? draftEnCours : null, combat: E && M && !duel ? M : null, dits: E && M && !duel ? E.persos.map(p => H.intentionDe(p.id) || null) : [], attente: duel && !duel.lien.pair ? { code: duel.code, hote: duel.hote } : null, cherche: !!recherche }); } catch { /* plus de place : on repartira de l'accueil */ }
}
async function reprendrePlace(s) {
  hub.retablir(s.hub); const meme = s.version === version && s.compte === P.p.compte, page = s.hub.page === 'duel' ? 'pvp' : s.hub.page || 'accueil';
  if (s.combat) { const { i, coups, graine, reactions, degats, ...m } = s.combat; if (meme && (m.paye || !m.exp || JSON.stringify(m.exp) === JSON.stringify(P.p.exp))) return void combat(m, graine, coups, s.dits); notifier('Le jeu ou ta partie a changé : ce combat n’a pas pu reprendre'); }
  else if (s.draft) { if (meme) return void jeu.draft(s.draft); notifier('Le jeu a changé : cette draft n’a pas pu reprendre'); }
  await hub.aller(page, { repris: true }); accueillir(); if (page === 'pvp' && relais) { if (s.attente) { ouvrirDuel(s.attente.code, s.attente.hote); hub.pvp(s.attente.hote ? { code: s.attente.code, hote: true, etat: 'Donne ce code à ton ami.' } : { etat: 'Connexion…' }); } else if (s.cherche) chercher(); }
}
function consigne() { const z = $('#consigne'); if (M?.mode !== 'tutoriel') return void (z.innerHTML = ''); const i = Math.min(M.i, ETAPES.length); z.innerHTML = `<small>ÉTAPE ${i + 1} / ${ETAPES.length + 1}</small>${i < ETAPES.length ? ETAPES[i][4] : SUITE_TUTO}`; }
// Prepare tous les programmes graphiques pendant le chargement, sinon le premier sort saccade.
async function preparer() { const f = C.fx.formes(C.P[0]), sols = Object.values(C.fx.couches).flat(), v = sols.map(m => m.visible); sols.forEach(m => m.visible = true); S.scene.add(...f); await S.rendu.compileAsync(S.scene, S.camera); S.scene.remove(...f); sols.forEach((m, i) => m.visible = v[i]); }

// ---------- resultat (ResultatWidget.cpp)
const MODE = { rapide: 'COMBAT RAPIDE', draft: 'DRAFT CONTRE L’IA', pvp: 'PVP EN LIGNE', chateau: 'LE CHÂTEAU', expedition: 'EXPÉDITION', tutoriel: 'TUTORIEL' };
async function finir(gagne, raison = '') {
  cerveau?.dormir(); const moi = partie, m = M, mode = m.mode, A = E.persos.filter(p => p.camp === C.moi), L = A.map(p => p.cle), sansPerte = A.every(p => p.pv > 0), tours = E.tour, H2 = M, paye = duel ? duel.m.paye?.graine === m.graine && duel.m.paye : m.paye, si = f => paye ? null : f(); /* deja paye avant un rechargement : on remontre sans redonner */ H.fermerChoix(); corps.classList.remove('cine', 'choix'); montre = null;
  if (mode !== 'tutoriel' && !paye) garder(stock, { quand: new Date().toISOString(), version, mode: mode + (m.n ? ` étage ${m.n}` : ''), gagne, tours, raison, texte: carnet.texte(E, m.eq), ...(!m.et && { rejeu: { choisie: !!m.choisie, eq: m.eq, graine: m.graine, moi: C.moi, maitre: !!m.maitre, coups: m.coups } }) }); // rejeu : la partie exacte, pour comparer ses coups a ceux de l'IA maitre
  let choix = null, g = 0, det = [], etoiles = null, suite = null, second = ['RETOUR AU MENU', () => menu()]; const r = { gagne, reactions: H2.reactions, sansPerte, elements: new Set(A.map(p => p.el)).size, taille: A.length };
  if (mode === 'chateau') {
    const bits = gagne ? 1 | (sansPerte ? 2 : 0) | (tours <= m.et.tours ? 4 : 0) : 0; si(() => P.resultat('chateau', r)); const b = paye ? { gemmes: paye.g, choix: paye.choix } : P.finEtage(m.n, bits); choix = b.choix; g = b.gemmes; etoiles = [bits, m.et.tours]; if (b.tickets) det.push(`+${b.tickets} ticket${pl(b.tickets)} d’invocation`); if (b.choix) det.push('Un perso au choix t’attend sur la page du Château !'); if (gagne && !g) det.push('Étage déjà vaincu : les gemmes ne se gagnent qu’une fois par étoile.'); if (!gagne) det.push('Astuce : lis la mécanique de l’étage sur la page du Château et adapte ton équipe.');
    det.push(si(() => P.donnerExp(L, gagne ? 60 + 6 * m.n : 20))); second = ['RETOUR AU CHÂTEAU', () => retourHub('chateau', { etage: m.n })]; suite = b.choix ? ['CHOISIR MON PERSO', 'Sur la page du Château', () => retourHub('chateau')] : gagne ? m.n < NB ? ['ÉTAGE SUIVANT', `Étage ${m.n + 1}`, () => jeu.etage(m.n + 1)] : null : ['RÉESSAYER', `Étage ${m.n}`, () => jeu.etage(m.n)];
  } else if (mode === 'expedition') { si(() => P.resultat('expedition', r)); const avant = P.p.gemmes; det.push(si(() => P.finCombatExp(gagne, A.map(G.partPV)))); g = P.p.gemmes - avant; const fin = P.p.exp?.etape === 'fin'; suite = [fin ? 'VOIR LE BILAN' : 'CHOISIR MA RÉCOMPENSE', fin ? 'L’expédition s’arrête ici' : 'Puis la suite du chemin', () => retourHub('expedition', { intro: false })]; }
  else if (mode === 'tutoriel') { if (gagne) { g = si(() => P.finTuto()); det.push(g ? 'Tutoriel terminé : +500 gemmes offertes !' : 'Tutoriel terminé.'); } else { det.push('Pas grave : relance le tutoriel depuis SOLO quand tu veux.'); suite = ['RÉESSAYER', 'Le tutoriel, depuis le début', () => jeu.tuto()]; } }
  else {
    g = si(() => P.resultat(mode, r)); if (raison) det.push(raison); if (gagne) { const n = P.restantes(); det.push(n ? `Encore ${n} victoire${pl(n)} à pleine récompense aujourd’hui` : 'Plafond du jour atteint : 30 gemmes par victoire jusqu’à demain. Le Château et les missions rapportent plus.'); } det.push(si(() => P.donnerExp(L, gagne ? 150 : 75)));
    suite = mode === 'rapide' ? ['REJOUER', m.choisie ? 'Mêmes équipes' : m.maitre ? 'Elle recompose contre ton équipe' : 'Même équipe, nouveaux adversaires', () => jeu.rapide(m.choisie)] : mode === 'draft' ? ['REJOUER', 'Une nouvelle draft', () => jeu.draft()] : duel ? ['REVANCHE', 'Même adversaire, nouveau choix', () => revanche()] : null;
  }
  if (paye) ({ g, det } = paye); else { m.paye = { graine: m.graine, fin: E.fin, g, det, choix }; if (duel) { duel.m.paye = m.paye; memoire.ecrire(duel.m); } garderPlace(); }
  if (mode === 'rapide' && maitre(P)) second = ['CHANGER LES ÉQUIPES', () => retourHub('adverse')];
  C.victoire(gagne ? C.moi : 1 - C.moi); musique(gagne ? 'mus_victoire' : 'mus_defaite', false); ecran('combat'); corps.classList.add('cine'); await dormir(2400); if (moi !== partie) return; corps.classList.remove('cine');
  const deg = E.persos.map((p, i) => [p, H2.degats[i] || 0]).filter(([p]) => p.camp === C.moi).sort((a, b) => b[1] - a[1]), max = Math.max(1, deg[0][1]); let i = 0; const s = () => `style="--i:${++i}"`; S.vue = null;
  $('#fin').innerHTML = `<div class="pan"><small class="mode" ${s()}>${MODE[mode]}${mode === 'chateau' ? `  ·  ÉTAGE ${m.n}` : ''}  ·  ${tours} TOUR${pl(tours, 'S')}</small><h2 class="${gagne ? '' : 'perdu'}">${gagne ? 'VICTOIRE' : 'DÉFAITE'}</h2>${etoiles ? `<div class="et3" ${s()}>${['Étage vaincu', 'Aucune perte', `${etoiles[1]} tours max`].map((t, k) => `<div class="${etoiles[0] >> k & 1 ? 'on' : ''}" style="--k:${k}">${icone('etoile')}${t}</div>`).join('')}</div>` : ''}
    <div class="eqf" ${s()}>${deg.map(([p, n], k) => `<div class="lf${p.pv <= 0 ? ' ko' : ''}"><i style="background-image:url(${portrait(p.cle)});--ce:${COULE[p.el]}"></i><div><span><b>${esc(p.nom.toUpperCase())}</b><small>${p.pv <= 0 ? 'HORS COMBAT' : !k && n ? 'LE PLUS DE DÉGÂTS' : ''}</small><em>${nb(n)}</em></span><i class="barre"><i style="width:${n / max * 100}%;background:${COULE[p.el]}"></i></i></div></div>`).join('')}</div>
    ${g ? `<b class="gain" ${s()}>+<span>0</span> GEMMES</b>` : ''}<p class="det" ${s()}>${det.filter(Boolean).map(esc).join('\n')}</p><p class="tot" ${s()}>${nb(P.p.gemmes)} gemmes en tout  ·  ${P.p.victoires} victoire${pl(P.p.victoires)}, ${P.p.defaites} défaite${pl(P.p.defaites)}</p>${suite ? `<div ${s()}>${lame('', suite[0], { sous: suite[1], cls: 'or bat bs', h: 9, t: 3.4 })}</div>` : ''}<div ${s()}>${lame('', second[0], { cls: 'bq' + (suite ? '' : ' or'), h: 6, t: 2.4 })}</div></div>`;
  ecran('fin'); const z = $('#fin .gain span'); if (z) { const t0 = performance.now() + 700, f = () => { const k = Math.min(1, Math.max(0, (performance.now() - t0) / 800)); z.textContent = nb(g * (1 - (1 - k) ** 3)); if (k < 1 && z.isConnected) requestAnimationFrame(f); else son('son_gemmes', .6); }; f(); }
  const b1 = $('#fin .bs'), b2 = $('#fin .bq'); if (b1) b1.onclick = () => { son('son_confirmation', .6); suite[2](); }; b2.onclick = () => { son('son_retour', .6); second[1](); }; if (duel) pretRevanche();
}
function vider() { partie++; cerveau?.dormir(); H.fermerChoix(); corps.classList.remove('choix', 'cine', 'vise'); C.vider(); E = null; S.vitesse = 1; enPause = false; }
async function retourHub(p, o = {}) { if (duel) quitterDuel(); vider(); V.mode = ''; hub.oublier(); await hub.aller(p, { volet: true, sans: true, ...o }); }
const menu = () => retourHub('accueil').then(accueillir);
function accueillir() { if (P.cadeauPret()) hub.cadeau(); }

// ---------- pause
function pause() {
  if (corps.dataset.ecran !== 'combat' || !M || corps.classList.contains('cine') && !E) return; const d = $('#fin'); if (d.classList.contains('surpause')) return reprendre(); enPause = !duel; d.classList.add('surpause'); son('son_ouverture', .6); let sur = false;
  const dessiner = () => { const v = volumes(); d.innerHTML = `<div class="pan pause"><h2 style="animation:none">PAUSE</h2>${duel ? '<p class="gris">Le match continue pendant ce temps.</p>' : ''}<div style="--i:0">${lame('', 'REPRENDRE', { cls: 'or br', h: 8, t: 3.2 })}</div><h4 class="j">VOLUME</h4>${[['GÉNÉRAL', 'tout'], ['MUSIQUE', 'musique'], ['EFFETS', 'effets'], ['VOIX', 'voix']].map(([t, k]) => `<div class="op"><span>${t}</span>${[0, .25, .5, .75, 1].map(x => puce('vol', x ? x * 100 + ' %' : 'COUPÉ', { v: k + ':' + x, on: Math.abs(v[k] - x) < .01 })).join('')}</div>`).join('')}<br><div style="--i:0">${lame('', sur ? 'CONFIRMER : C’EST UNE DÉFAITE' : 'ABANDONNER LE COMBAT', { cls: 'ba ' + (sur ? 'rouge' : ''), h: 6, t: 2.3 })}</div></div>`; };
  d.onclick = e => { const b = e.target.closest('button'); if (!b) { if (e.target === d) reprendre(); return; } if (b.dataset.a === 'vol') { const [k, x] = b.dataset.v.split(':'); regler(k, +x); son('son_clic', .5); dessiner(); } else if (b.classList.contains('br')) reprendre(); else if (b.classList.contains('ba')) { if (!sur) { sur = true; son('son_clic', .5); return dessiner(); } reprendre(); abandonner(); } }; dessiner();
}
function reprendre() { const d = $('#fin'); d.classList.remove('surpause'); d.onclick = null; d.replaceChildren(); enPause = false; son('son_retour', .5); }
function abandonner() { if (!E) return; partie++; if (duel) { const d = duel; d.lien.envoyer('abandon', 1); quitterDuel(); } E.fin = 1 - C.moi; finir(false, 'Combat abandonné.'); }
$('#bMenu').onclick = pause;

// ---------- ce que les menus demandent
const place = n => P.place(n), auHasard = (T_, n) => { const L = [...T_], o = []; while (o.length < n && L.length) o.push(L.splice(Math.floor(Math.random() * L.length), 1)[0]); return o; };
const solo = (mode, mienne, eux, titre, choisie = null) => { const b = Math.floor(mienne.reduce((s, n) => s + bonusNiv(P.niv(n)), 0) / Math.max(1, mienne.length)); if (duel) quitterDuel(); return combat({ mode, titre, maitre: maitre(P), choisie, eq: maitre(P) ? [[...mienne], [...eux]] : [mienne.map(place), eux.map(c => ({ c, niv: 1 + b }))] }); }; // IA maitre : regles du PvP, niveau 50 et pas de doublons. IA normale : la moyenne de tes niveaux
let tableDraft = null;
const jeu = {
  async rapide(choisie = null) { const E = P.p.equipe; let eux = choisie; if (maitre(P) && !eux) { const Q = hub.U.adv, montrer = () => { if (corps.dataset.ecran === 'hub' && hub.page === 'adverse') hub.rendre(); }; if (Q.attend) return; Q.attend = true; montrer(); try { notifier('L’IA maître étudie ton équipe…'); eux = await equipeContre(D, [...E], G.NIVEAU, cerveau ||= creerCerveau(petit), petit); } catch { notifier('L’IA maître n’a pas pu choisir son équipe : adversaires au hasard'); } Q.attend = false; if (corps.dataset.ecran === 'hub' && hub.page !== 'adverse') return; } return solo('rapide', E, eux || auHasard(D.ordre, 4), 'Combat rapide', choisie); },
  async draft(deja = []) { if (Object.keys(P.p.persos).length < MIN) return notifier(`Il faut ${MIN} persos pour la draft`, '#ff4a2e'); if (duel) quitterDuel(); vider(); tableDraft ||= await (await fetch('draft_ia.json')).json(); S.vue = F.page; F.humeur([.05, .19, .72]); musique('mus_pvp'); const r = await ouvrirDraft({ D, P, hub, nom: P.p.pseudo || 'JOUEUR 1', table: tableDraft, avis: maitre(P) ? await avisDraft(D).catch(() => null) : null, deja, choix: draftEnCours = [] }); if (!r) return retourHub('solo'); solo('draft', r.eq[0], r.eq[1], 'Draft contre l’IA'); },
  tuto() { if (duel) quitterDuel(); return combat({ mode: 'tutoriel', titre: 'Tutoriel', eq: EQ_TUTO, et: ETAGE_TUTO }, 7); },
  etage(n) { const r = P.raison(); if (r) return notifier(r, '#ff4a2e'); const et = etageDe(n, D); return combat({ mode: 'chateau', n, et, titre: `Étage ${n}`, eq: [P.p.equipe.map(place), et.ennemis] }); },
  expedition() { const x = P.p.exp, et = X.etageDuNoeud(x, D); return combat({ mode: 'expedition', et, titre: `Expédition  ·  Acte ${x.acte + 1}`, eq: [X.places(x, D), et.ennemis], exp: structuredClone(x) }); },
  film: (L, encore) => Film.film(L, encore),
  qualite(v) { if (v === undefined) return localStorage.qualite || 'auto'; localStorage.qualite = v; S.qualite = v === 'basse' ? .75 : Math.min(devicePixelRatio || 1, 2); S.tailler(); notifier('Le reste sera appliqué au prochain lancement'); },
  pause, quitterPvP() { arreterRecherche(); quitterDuel(); Object.assign(hub.U.pvp, { etat: '', code: '', hote: false, err: false }); },
  chercher, creer() { arreterRecherche(); const c = R.nouveauCode(); if (!relais) return hub.pvp({ etat: 'Le PvP a besoin du serveur, qui ne répond pas.', err: true }); ouvrirDuel(c, true); hub.pvp({ code: c, hote: true, etat: 'Donne ce code à ton ami.' }); },
  rejoindre(c) { arreterRecherche(); if (!relais) return hub.pvp({ etat: 'Le PvP a besoin du serveur, qui ne répond pas.', err: true }); ouvrirDuel(c, false); hub.pvp({ etat: 'Connexion…' }); },
  async lien() { const u = new URL(location.pathname, location.origin); u.searchParams.set('d', duel.code); if (q.has('local')) u.searchParams.set('local', ''); try { navigator.share && petit ? await navigator.share({ title: 'Ascendance', url: u.href }) : await navigator.clipboard.writeText(u.href); notifier('Lien copié. Envoie-le à ton ami.'); } catch { hub.pvp({ etat: u.href }); } },
  pret(eq) { duel.equipe = eq; engager(); },
};
const relais = q.has('local') ? 'local' : await fetch('relais.json').then(r => r.ok ? r.json() : null).catch(() => null);
const compte = creerCompte(relais, stock), synchro = creerSynchro(P, compte, { occupe: () => corps.dataset.ecran !== 'hub' && corps.dataset.ecran !== 'charge', change: () => { if (corps.dataset.ecran === 'hub') hub.aller('accueil').then(() => notifier('Ta partie a continué sur un autre appareil : la voici.')); } });
document.addEventListener('visibilitychange', () => { garderPlace(); synchro.maintenant(); }); addEventListener('pagehide', garderPlace);
const hub = creerHub({ D, P, V, F, S, jeu, compte, synchro });

// ---------- PvP : contre un ami par code, ou un inconnu
const version = (await R.empreinte(donnees + texteRegles)).slice(0, 10); // deux jeux aux regles differentes refusent de se relier au lieu de se dedire en plein combat
const CLE = 'duel' + (q.get('j') || ''), memoire = { lire: () => { try { return JSON.parse(sessionStorage[CLE] || 'null'); } catch { return null; } }, ecrire: m => { sessionStorage[CLE] = JSON.stringify(m); }, vider: () => { delete sessionStorage[CLE]; } };
const canal = (code, recu) => relais === 'local' ? R.canalLocal(code, recu) : R.canalRelais(relais, code, recu);
function ouvrirDuel(code, hote, m) {
  quitterDuel(false); const d = duel = { code, hote, m: m || {} }, dire = (t, err) => hub.pvp({ etat: t, err }); d.canal = canal(code, o => d.lien?.recevoir(o));
  d.lien = new R.Lien({ version, canal: d.canal, hote, nom: P.p.pseudo || 'Joueur', memoire: m?.lien && R.reprendre(m.lien), garder: x => { d.m = { ...d.m, code, hote, lien: x }; memoire.ecrire(d.m); } });
  d.lien.emote = i => montrerEmote(i, false); d.lien.quand = e => { if (duel !== d) return; if (e === 'relie') { son('son_succes', .6); choisir(); } else dire(e === 'plein' ? 'Cette partie a déjà deux joueurs.' : 'Vos deux jeux n’ont pas la même version. Rechargez la page.', true); };
  d.debut = Date.now(); d.coeur = setInterval(() => { d.lien.battre(); const s = (Date.now() - (d.lien.vu || d.debut)) / 1000; if (d.lien.etat === 'attente' && !hote && s > 12) dire('Personne avec ce code pour l’instant…', true); if (d.lien.etat === 'relie') { $('#coupure').hidden = s < 9; $('#coupure span').textContent = Math.max(0, Math.ceil(60 - s)); if (s > 60) finDuel('absent'); } }, 2500); d.lien.battre(); return d;
}
function quitterDuel(oublier = true) { $('#coupure').hidden = true; corps.classList.remove('pvp'); if (duel) { clearInterval(duel.coeur); const c = duel.canal; duel.lien.fermer(); setTimeout(() => c.fermer(), 1500); duel = null; } if (oublier) memoire.vider(); }
function choisir() { Object.assign(hub.U.duel, { eq: P.p.equipe.length === 4 ? [...P.p.equipe] : [], vu: '', attend: false }); Object.assign(hub.U.pvp, { etat: '', code: '', hote: false }); if (E) vider(); return hub.aller('duel', { volet: true }); }
async function finDuel(raison) {
  if (!duel || raison === 'ferme') return; const t = { abandon: 'L’autre joueur est parti.', absent: 'L’autre joueur ne répond plus.', desaccord: 'Vos deux jeux ne sont plus d’accord. Rechargez la page tous les deux.', desordre: 'Un message est arrivé dans le désordre.' }[raison]; if (!t) return; const enCombat = E && E.fin < 0 && corps.dataset.ecran === 'combat'; quitterDuel(); partie++;
  if (enCombat && (raison === 'abandon' || raison === 'absent')) { E.fin = C.moi; return finir(true, t); } if (corps.dataset.ecran === 'fin') return notifier(t, '#ff4a2e'); H.fermerChoix(); await dialogue(`<h3 class="j">MATCH ARRÊTÉ</h3><p>${t}</p>`); retourHub('pvp');
}
// adversaire au hasard : tous ceux qui cherchent parlent sur le meme canal, et le plus petit numero invite
let recherche = null;
function arreterRecherche() { if (!recherche) return; clearInterval(recherche.i); recherche.c.fermer(); recherche = null; }
function chercher() {
  if (recherche) { arreterRecherche(); return hub.pvp({ etat: '' }); } if (!relais) return hub.pvp({ etat: 'Le PvP a besoin du serveur, qui ne répond pas.', err: true }); quitterDuel(); const id = R.nouveauCode() + R.nouveauCode(), r = recherche = { t: Date.now(), avec: null, quand: 0 };
  const partir = (code, hote) => { arreterRecherche(); ouvrirDuel(code, hote); hub.pvp({ etat: 'Adversaire trouvé !' }); };
  r.c = canal('file-' + version, o => { if (recherche !== r || !o || o.id === id || typeof o.id !== 'string') return; if (o.k === 'cherche' && id < o.id && Date.now() - r.quand > 4000) { r.avec = o.id; r.code = R.nouveauCode(); r.quand = Date.now(); r.c.envoyer({ k: 'invite', id, pour: o.id, code: r.code }); } else if (o.k === 'invite' && o.pour === id && R.nettoyer(o.code || '') === o.code && o.code.length === 5) { r.c.envoyer({ k: 'accepte', id, pour: o.id, code: o.code }); setTimeout(() => recherche === r && partir(o.code, false), 200); } else if (o.k === 'accepte' && o.pour === id && o.code === r.code) partir(o.code, true); });
  r.i = setInterval(() => { r.c.envoyer({ k: 'cherche', id }); if (hub.page !== 'pvp') return arreterRecherche(); hub.pvp({ etat: 'cherche', s: Math.round((Date.now() - r.t) / 1000) }); }, 1000); hub.pvp({ etat: 'cherche', s: 0 });
}
// Mon tour en PvP : le chrono tourne, et a zero une attaque simple part toute seule (ou l'action deja prete).
async function moiEnDuel() {
  const d = duel, t0 = performance.now(), camp = C.moi, max = Math.min(R.TEMPS.action, d.horloges[camp]); montre = { camp, t0, max, bip: 6 };
  const fin = setTimeout(() => { if (duel !== d || !H.resoudre) return; const r = H.resoudre, c = H.choix, x = c?.c >= 0 && G.valide(E, c) ? { s: c.s, c: c.c } : G.actions(E, E.persos[E.actif])[0]; if ($('#fiche').open) $('#fiche').close(); H.fermerChoix(); r(x); }, max);
  const x = await H.demander(); clearTimeout(fin); x.ms = Math.min(max, Math.round(performance.now() - t0)); x.v = R.signature(E); if (duel === d) d.lien.envoyer('coup', x); return x;
}
// L'autre joueur : au-dela de son temps, plus une marge pour un appareil lent, il a perdu.
function luiEnDuel() { const d = duel, camp = 1 - C.moi, max = Math.min(R.TEMPS.action, d.horloges[camp]); montre = { camp, t0: performance.now(), max, bip: 0 }; let m; return Promise.race([d.lien.prochain('coup'), new Promise((_, r) => { m = setTimeout(() => r(new Error('absent')), max + 25000); })]).finally(() => clearTimeout(m)); }
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
function dessinerChrono() {
  const z = $('#temps'); z.hidden = !duel || corps.dataset.ecran !== 'combat' || !duel.horloges; if (z.hidden) return; const p = montre ? performance.now() - montre.t0 : 0, [a, k, b] = z.children;
  for (const c of [0, 1]) { const e = c === C.moi ? a : b, ici = montre?.camp === c; e.classList.toggle('ici', ici); e.textContent = mmss(duel.horloges[c] - (ici ? Math.min(p, montre.max) : 0)); }
  const r = montre ? Math.max(0, montre.max - p) : 0; k.textContent = montre ? Math.ceil(r / 1000) : ''; k.classList.toggle('vite', !!montre && r < 10000); if (montre && montre.camp === C.moi && r < 5000 && Math.ceil(r / 1000) < montre.bip) { montre.bip = Math.ceil(r / 1000); son('son_onglet', .6, 1.2); }
}
// equipe cachee : on echange d'abord une empreinte, puis les equipes. Personne ne peut changer d'avis apres avoir vu l'autre.
async function engager() {
  const d = duel, l = d.lien, secret = l.deja('engage') ? d.m.secret : null, s = secret || JSON.stringify([d.equipe, R.nouveauCode() + R.nouveauCode()]); if (!secret) { d.m.secret = s; memoire.ecrire(d.m); l.envoyer('engage', await R.empreinte(s)); }
  try {
    const eng = await l.prochain('engage'); if (!l.deja('montre')) l.envoyer('montre', s); const autre = await l.prochain('montre'); if (duel !== d) return; const [e2, s2] = JSON.parse(autre), [e1, s1] = JSON.parse(s);
    if (await R.empreinte(autre) !== eng || !Array.isArray(e2) || e2.length !== 4 || new Set(e2).size !== 4 || !e2.every(n => D.persos[n]?.jouable)) return finDuel('desaccord');
    const g = parseInt((await R.empreinte(d.hote ? s1 + s2 : s2 + s1)).slice(0, 8), 16) | 0; if (l.aRejouer() < 2) await versus(e1, e2, l); if (duel === d) combat({ mode: 'pvp', titre: 'PvP en ligne', eq: d.hote ? [e1, e2] : [e2, e1] }, g);
  } catch (err) { if (duel === d) finDuel(err.message); }
}
async function versus(a, b, l) { const f = (L, n) => `<div><h2>${esc(n.toUpperCase())}</h2><div class="q">${L.map((x, k) => `<i style="background-image:url(${portrait(x)});--ce:${COUL[D.persos[x].el]};--k:${k}"></i>`).join('')}</div></div>`; $('#versus').innerHTML = `<div class="vs">${f(a, l.nom)}${f(b, l.nomPair || 'ADVERSAIRE')}</div><b class="vsx">VS</b>`; ecran('versus'); son('son_boss', .6); await dormir(2800); }
// apres une coupure : refaire tous les tours deja joues sans les montrer
async function rattraper(moi) { const l = duel.lien; noter(G.suivant(E)); while (E.fin < 0 && l.aRejouer() > 0) { const p = E.persos[E.actif], mien = p.camp === C.moi, x = mien ? l.deja('coup') : await l.prochain('coup').catch(e => (finDuel(e.message), null)); if (!x) { if (mien) break; return false; } if (!G.valide(E, x) || x.v !== R.signature(E)) { finDuel('desaccord'); return false; } if (R.depenser(duel.horloges, p.camp, x.ms)) { E.fin = 1 - p.camp; break; } M.coups.push([x.s, x.c]); noter(G.jouer(E, x)); if (E.fin < 0) noter(G.suivant(E)); } dejaLance = true; return moi === partie; }
function pretRevanche() { const d = duel, b = () => $('#fin .bs b'); (async () => { try { await d.lien.prochain('revanche'); if (duel === d) { d.lui = true; if (b()) b().textContent = 'REVANCHE !'; notifier('L’autre joueur veut une revanche'); son('son_succes', .6); if (d.moi) nouvelleManche(d); } } catch (e) { if (duel === d) finDuel(e.message); } })(); if (d.lien.deja('revanche')) { d.moi = true; b().textContent = 'EN ATTENTE…'; } }
// Apres un rechargement : les manches finies sont relues sans etre montrees, puis la manche en cours reprend.
function reprendreManche(d) { const l = d.lien, na = l.sortis.filter(m => m.k === 'revanche').length, nb2 = l.entres.filter(m => m.k === 'revanche').length, n = Math.min(na, nb2), pos = L => { let v = 0; for (let i = 0; i < L.length; i++) if (L[i].k === 'revanche' && ++v === n) return i + 1; return 0; }; l.luMoi = n ? pos(l.sortis) : 0; l.luPair = n ? pos(l.entres) : 0; if (l.sortis[l.luMoi]?.k === 'engage') { hub.U.duel.attend = true; hub.rendre(); engager(); } }
function revanche() { const d = duel; if (!d) return retourHub('pvp'); if (d.moi) return; d.moi = true; d.lien.envoyer('revanche', 1); $('#fin .bs b').textContent = 'EN ATTENTE…'; if (d.lui) nouvelleManche(d); }
function nouvelleManche(d) { d.moi = d.lui = false; choisir(); }
const EMOTES = [['joie', '#ffcf1a'], ['rire', '#7dffb0'], ['colere', '#ff5a5a'], ['choc', '#8fd8ff']]; let dernierEmote = 0;
function montrerEmote(i, moiAussi) { const e = EMOTES[i]; if (!e || !['combat', 'fin'].includes(corps.dataset.ecran)) return; const d = document.createElement('div'); d.className = 'bulle' + (moiAussi ? ' moi' : ''); d.style.color = e[1]; d.innerHTML = icone(e[0]); corps.append(d); son('son_survol', .6, 1.3); setTimeout(() => d.remove(), 2200); }
$('#emotes').innerHTML = EMOTES.map((e, i) => `<button data-i="${i}" aria-label="Émote ${e[0]}" style="color:${e[1]}">${icone(e[0])}</button>`).join(''); $('#emotes').onclick = ev => { const i = ev.target.closest('button')?.dataset.i; if (i === undefined || performance.now() - dernierEmote < 1200) return; dernierEmote = performance.now(); montrerEmote(+i, true); duel?.lien.volant('emote', +i); };

// ---------- depart
for (const n of ['pointerdown', 'keydown']) addEventListener(n, reveiller, { passive: true });
S.boucle(dt => { if (S.vue === V) V.avancer(dt); F.avancer(dt); Film.avancer(dt); if (E && !enPause && (duel || !$('#fiche').open)) C.avancer(dt); H.avancer(); dessinerChrono(); });
const avant = (() => { try { return !['d', 'tuto', 'etage', 'page'].some(k => q.has(k)) || performance.getEntriesByType('navigation')[0]?.type === 'reload' ? JSON.parse(sessionStorage[CLEP] || 'null') : null; } catch { return null; } })();
progres(1); const reprise = relais && memoire.lire(); window.J = { D, P, C, S, G, V, F, H, hub, jeu, compte, synchro, combat, finir, get E() { return E; }, get M() { return M; }, get duel() { return duel; }, get cerveau() { return cerveau; } };
if (compte.connecte) await Promise.race([synchro.maintenant(), dormir(5000)]);
pret = true; if (!P.p.cree && !q.has('j')) hub.aller('pseudo'); else { if (!P.p.cree) P.commencer('Joueur ' + q.get('j')); if (reprise?.lien?.pair) { await hub.aller('pvp'); const d = ouvrirDuel(reprise.code, reprise.hote, reprise); d.equipe = d.m.secret ? JSON.parse(d.m.secret)[0] : null; await choisir(); if (avant?.hub.page === 'duel') { hub.U.duel.eq = avant.hub.U.duel.eq; hub.rendre(); } if (d.lien.aRejouer() && d.lien.sortis.at(-1)) reprendreManche(d); } else if (avant?.hub && avant.hub.page !== 'pseudo') await reprendrePlace(avant); else if (relais && q.has('d')) { await hub.aller('pvp'); jeu.rejoindre(R.nettoyer(q.get('d'))); } else if (q.has('tuto')) jeu.tuto(); else if (q.has('etage')) jeu.etage(+q.get('etage')); else { await hub.aller(q.get('page') || 'accueil'); accueillir(); } }

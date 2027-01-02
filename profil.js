// Le profil du joueur : gemmes, tickets, persos, niveaux, missions, Chateau (ProfilJoueurSubsystem.cpp + ContenuDefinitions.cpp du PC).
// Garde dans le navigateur, et sur le serveur si le joueur a un compte (compte.js). La sauvegarde existe en deux copies : si l'une est abimee, l'autre sert.
import { etage, flux } from './chateau.js'; import * as X from './expedition.js';
export const COUT = 150, NIVMAX = 50, DOUBMAX = 5, PITY = 80, NBEQ = 6, NBVED = 6 /* le joueur choisit ses six SSR de la banniere Selection */, LIMITE = 'Joker', FIN_LIMITE = new Date(2027, 0, 22), RUNS = 2; // LIMITE : ce perso ne s'obtient que dans sa banniere, jusqu'a FIN_LIMITE
const PITYS = { standard: 'pity', selection: 'pityVed', limite: 'pityLim' }, RANG = { R: 0, SR: 1, SSR: 2 }, RENDU = { R: 30, SR: 75, SSR: 150 }, JOUR = 864e5;
export const expPour = l => 100 + 25 * (l - 1);
export const bonusNiv = l => Math.max(0, l - 1), bonusPV = l => Math.floor(Math.max(0, l - 1) * 3 / 5), bonusDef = l => Math.floor(Math.max(0, l - 1) * 2 / 5);
export const tauxSSR = pity => pity + 1 >= PITY ? 100 : pity + 1 < 60 ? 3 : Math.min(100, 3 + (pity + 1 - 60 + 1) * 6);
export const puissance = (d, l, dup = 0) => Math.round((d.pv * (1 + bonusPV(l) / 100) * .25 + d.atk * (1 + bonusNiv(l) / 100) * 2.5 + d.def * (1 + bonusDef(l) / 100) * 2 + d.vit * .4 + d.pc * .5) * (1 + .04 * Math.min(DOUBMAX, Math.max(0, dup))));
// [id, texte, evenement, objectif, gemmes, tickets, calcul]
const J = [['J_Gagner2', 'Gagne 2 combats', 'gagne', 2], ['J_Jouer3', 'Joue 3 combats', 'joue', 3], ['J_Reactions5', 'Déclenche 5 réactions élémentaires', 'reaction', 5], ['J_Invoquer1', 'Invoque 1 fois', 'invocation', 1], ['J_Etage1', 'Gagne 1 étage du Château', 'etage', 1], ['J_SansPerte', 'Gagne un combat sans perdre de perso', 'sansPerte', 1]].map(m => [...m, 150, 0]); // « Lance 1 ultime » du PC est absente : aucun perso n'a d'ultime
const S = [['S_Gagner15', 'Gagne 15 combats', 'gagne', 15], ['S_Reactions40', 'Déclenche 40 réactions élémentaires', 'reaction', 40], ['S_Etages5', 'Gagne 5 étages du Château', 'etage', 5], ['S_Boss1', 'Bats un boss du Château', 'boss', 1], ['S_PvP3', 'Joue 3 matchs PvP', 'pvp', 3], ['S_Invoquer20', 'Invoque 20 fois', 'invocation', 20], ['S_Expedition1', 'Termine une expédition', 'expedition', 1]].map(m => [...m, 500, 1]);
const nbPersos = p => Object.keys(p.persos).length, nivMax = p => Math.max(0, ...Object.values(p.persos).map(x => x.niv)), haut = p => p.etageMax;
const A = [['A_Persos10', 'Obtiens 10 persos', '', 10, 300, 0, nbPersos], ['A_Persos25', 'Obtiens 18 persos', '', 18, 600, 1, nbPersos], ['A_Persos50', 'Obtiens 24 persos', '', 24, 1500, 3, nbPersos], ['A_NiveauMax', 'Monte un perso au niveau 20', '', 20, 500, 1, nivMax], ['A_Boss1', 'Bats ton premier boss (étage 5)', '', 5, 300, 1, haut], ['A_Etage10', 'Atteins l\'étage 10 du Château', '', 10, 500, 1, haut], ['A_Etage25', 'Atteins l\'étage 25 du Château', '', 25, 1000, 2, haut], ['A_Etage50', 'Bats le Roi du Château (étage 50)', '', 50, 2000, 5, haut],
  ['A_Victoires50', 'Gagne 50 combats', 'gagne', 50, 1000, 1], ['A_Reactions100', 'Déclenche 100 réactions élémentaires', 'reaction', 100, 500, 1], ['A_SansPerte10', 'Gagne 10 combats sans perdre de perso', 'sansPerte', 10, 500, 1], ['A_MonoElement', 'Gagne avec 4 persos du même élément', 'mono', 1, 300, 0], ['A_PvP1', 'Joue ton premier match PvP', 'pvp', 1, 300, 0], ['A_Expedition1', 'Termine ta première expédition', 'expedition', 1, 1000, 2], ['A_Expedition5', 'Termine 5 expéditions', 'expedition', 5, 1500, 3], ['A_Invoquer100', 'Invoque 100 fois', 'invocation', 100, 0, 3]];
const TABLE = { jour: J, semaine: S, succes: A };
const jourDe = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, lundi = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
const graine = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const NEUF = { v: 1, compte: '', quand: 0, pseudo: '', cree: false, gemmes: 0, tickets: 0, persos: {}, equipe: [], pity: 0, pityVed: 0, garantie: false, pityLim: 0, garLim: false, vedettes: [], equipes: [], slot: 0, offerte: false, historique: [], invocations: 0, compteurs: {}, qJour: [], dJour: '', bonusJour: false, qSem: [], dSem: '', succes: [], vicJour: 0, dVic: '', victoires: 0, defaites: 0, etageMax: 0, etoiles: [], choix: '', propositions: [], cadeau: '', tuto: false, pas: 0, exp: null, runs: 0, dRuns: '', runPct: 100, expGagnees: 0, meilleurActe: 0 };

export function creerProfil(D, stock = globalThis.localStorage, alea = Math.random, horloge = () => new Date()) {
  const lire = k => { try { const x = JSON.parse(stock.getItem(k)); return x && x.v && x.persos ? x : null; } catch { return null; } };
  const JOUABLES = D.ordre.filter(n => D.persos[n].jouable), PERMANENTS = JOUABLES.filter(n => n !== LIMITE), de = n => Math.floor(alea() * n), auj = () => jourDe(horloge());
  let p = { ...structuredClone(NEUF), ...(lire('profil') || lire('profil_copie') || {}) }; const suivre = [];
  const nettoyer = () => { for (const n in p.persos) if (!D.persos[n]?.jouable) delete p.persos[n]; p.equipe = p.equipe.filter(n => p.persos[n]); }; nettoyer();
  const ecrire = () => { try { const s = JSON.stringify(p); stock.setItem('profil', s); stock.setItem('profil_copie', s); } catch { /* navigation privee : la partie continue sans sauvegarde */ } };
  const P = {
    get p() { return p; }, D, JOUABLES, surChange: f => suivre.push(f),
    remplacer(x) { if (p.cree && !p.compte && x.cree) stock.setItem('profil_invite', JSON.stringify(p)); p = { ...structuredClone(NEUF), ...x }; nettoyer(); P.renouveler(); ecrire(); }, // la partie du compte prend la place ; une partie sans compte est gardee a part
    sauver() { p.quand = Math.max(p.quand + 1, +horloge()); ecrire(); for (const f of suivre) f(); },
    commencer(pseudo) { // premier lancement : 1500 gemmes, 8 persos R au hasard, le cadeau beta
      p.pseudo = pseudo; if (!p.cree) { const L = JOUABLES.filter(n => D.persos[n].rarete === 'R' && !p.persos[n]), X = JOUABLES.filter(n => D.persos[n].rarete !== 'R' && !p.persos[n]); while (nbPersos(p) < 8 && (L.length || X.length)) { const T = L.length ? L : X; p.persos[T.splice(de(T.length), 1)[0]] = { niv: 1, exp: 0, dup: 0 }; } p.equipe = Object.keys(p.persos).slice(0, 4); p.gemmes = 1500; p.tickets += 160; p.cree = true; } P.renouveler(); P.sauver();
    },
    // persos
    a: n => !!p.persos[n], niv: n => p.persos[n]?.niv || 0, dup: n => p.persos[n]?.dup || 0, exp: n => p.persos[n]?.exp || 0,
    puis: n => puissance(D.persos[n], Math.max(1, P.niv(n)), P.dup(n)), puisEquipe: (E = p.equipe) => E.reduce((s, n) => s + P.puis(n), 0),
    meilleure: () => Object.keys(p.persos).sort((a, b) => P.puis(b) - P.puis(a)).slice(0, 4),
    equipes: () => Array.from({ length: NBEQ }, (_, i) => i === p.slot ? p.equipe : (p.equipes[i] || []).filter(P.a)), // les equipes gardees ; celle du slot en cours est toujours p.equipe
    changerSlot(i) { if (i === p.slot || !(i >= 0 && i < NBEQ)) return; const T = P.equipes(); p.equipes = T; p.slot = i; p.equipe = [...T[i]]; P.sauver(); },
    equiper(E) { p.equipe = [...new Set(E)].filter(P.a).slice(0, 4); P.sauver(); },
    raison: () => p.equipe.length < 4 ? `Ton équipe a ${p.equipe.length}/4 persos : complète-la dans ÉQUIPE` : '',
    place: n => ({ c: n, niv: P.niv(n), pv: bonusPV(P.niv(n)), def: bonusDef(P.niv(n)), dup: P.dup(n) }), // un perso du joueur dans un combat solo
    nivMoyen: () => Math.floor(p.equipe.reduce((s, n) => s + bonusNiv(P.niv(n)), 0) / Math.max(1, p.equipe.length)), // bonus moyen, donne a l'IA
    donnerExp(L, x) { const M = []; for (const n of new Set(L)) { const q = p.persos[n]; if (!q || q.niv >= NIVMAX) continue; const a = q.niv; q.exp += x; while (q.niv < NIVMAX && q.exp >= expPour(q.niv)) q.exp -= expPour(q.niv++); if (q.niv >= NIVMAX) q.exp = 0; if (q.niv > a) M.push(`${D.persos[n].nom} niveau ${q.niv}`); } P.sauver(); return `+${x} EXP pour l'équipe` + (M.length ? '  ·  ' + M.join(', ') + ' !' : ''); },
    // invocations
    ssr: () => PERMANENTS.filter(n => D.persos[n].rarete === 'SSR'), vedettes: () => p.vedettes.filter(n => P.ssr().includes(n)), vedette: () => P.vedettes()[0] || 'Akatsuki', verrouillee: () => P.vedettes().length === NBVED,
    choisirVedettes(L) { const V = [...new Set(L)].filter(n => P.ssr().includes(n)); if (V.length === NBVED) { p.vedettes = V; P.sauver(); } }, pityDe: b => p[PITYS[b]], garantieDe: b => b === 'limite' ? p.garLim : b === 'selection' && p.garantie, limiteOuverte: () => horloge() < FIN_LIMITE,
    cout: nb => Math.max(0, nb - p.tickets) * COUT, manque: nb => p.gemmes < P.cout(nb) ? `Il te manque ${P.cout(nb) - p.gemmes} gemmes` : '',
    invoquer(nb, b) { if (P.manque(nb) || b === 'selection' && !P.verrouillee() || b === 'limite' && !P.limiteOuverte()) return []; p.gemmes -= P.cout(nb); p.tickets -= Math.min(nb, p.tickets); return tirer(nb, b); },
    offerte() { if (p.offerte) return []; p.offerte = true; return tirer(10, 'standard'); },
    // recompenses
    signaler(ev, n = 1) { P.renouveler(); if (n <= 0) return; p.compteurs[ev] = (p.compteurs[ev] || 0) + n; for (const [Q, T] of [[p.qJour, J], [p.qSem, S]]) for (const q of Q) { const d = T.find(x => x[0] === q.id); if (d && d[2] === ev) q.n = Math.min(d[3], q.n + n); } },
    renouveler() {
      const t = horloge(), j = auj(), s = jourDe(lundi(t)), piocher = (T, n, g) => { const L = T.map(x => x[0]), r = flux(graine(g)), o = []; while (o.length < n) o.push({ id: L.splice(r(L.length), 1)[0], n: 0, pris: false }); return o; };
      if (p.dJour !== j || !p.qJour.length) { p.qJour = piocher(J, 3, 'jour ' + j); p.dJour = j; p.bonusJour = false; } if (p.dSem !== s || !p.qSem.length) { p.qSem = piocher(S, 2, 'semaine ' + s); p.dSem = s; } if (p.dVic !== j) { p.vicJour = 0; p.dVic = j; } if (p.dRuns !== j) { p.runs = 0; p.dRuns = j; }
    },
    missions(c) {
      if (c === 'succes') return A.map(([id, texte, ev, max, gemmes, tickets, calcul]) => { const n = Math.min(max, calcul ? calcul(p) : p.compteurs[ev] || 0); return { id, texte, n, max, gemmes, tickets, fini: n >= max, pris: p.succes.includes(id) }; });
      const L = (c === 'jour' ? p.qJour : p.qSem).map(q => { const d = TABLE[c].find(x => x[0] === q.id); return d && { id: q.id, texte: d[1], n: q.n, max: d[3], gemmes: d[4], tickets: d[5], fini: q.n >= d[3], pris: q.pris }; }).filter(Boolean);
      if (c === 'jour') { const n = L.filter(q => q.fini).length; L.push({ id: 'bonus', texte: 'Termine les 3 quêtes du jour', n, max: 3, gemmes: 150, tickets: 0, fini: n >= 3, pris: p.bonusJour }); } return L;
    },
    reclamer(c, id) { const m = P.missions(c).find(x => x.id === id); if (!m || !m.fini || m.pris) return null; if (c === 'succes') p.succes.push(id); else if (id === 'bonus') p.bonusJour = true; else (c === 'jour' ? p.qJour : p.qSem).find(q => q.id === id).pris = true; p.gemmes += m.gemmes; p.tickets += m.tickets; P.sauver(); return m; },
    aReclamer: c => (c ? [c] : ['jour', 'semaine', 'succes']).reduce((n, k) => n + P.missions(k).filter(m => m.fini && !m.pris).length, 0),
    cadeauPret: () => p.cadeau !== auj(), cadeau() { if (!P.cadeauPret()) return 0; p.cadeau = auj(); p.gemmes += 300; P.sauver(); return 300; },
    finTuto() { if (p.tuto) return 0; p.tuto = true; p.gemmes += 500; P.sauver(); return 500; },
    restantes: () => p.dVic === auj() ? Math.max(0, 5 - p.vicJour) : 5,
    // fin d'un combat. mode : rapide, draft, pvp, chateau, expedition, tutoriel. r = { gagne, reactions, sansPerte, elements, taille }
    resultat(mode, r) { P.renouveler(); let g = 0; if (['rapide', 'draft', 'pvp'].includes(mode)) { if (!r.gagne) g = 75; else if (p.vicJour >= 5) g = 30; else { p.vicJour++; g = 300; } } p[r.gagne ? 'victoires' : 'defaites']++; p.gemmes += g; P.signaler('joue'); if (r.gagne) P.signaler('gagne'); if (mode === 'pvp') P.signaler('pvp'); P.signaler('reaction', r.reactions); if (r.gagne && r.sansPerte) P.signaler('sansPerte'); if (r.gagne && r.taille >= 4 && r.elements === 1) P.signaler('mono'); P.sauver(); return g; },
    // Chateau : etoiles = bits 1 gagner, 2 sans perte, 4 assez vite
    etoiles: n => p.etoiles[n - 1] || 0, ouvert: n => n >= 1 && n <= 50 && n <= p.etageMax + 1,
    finEtage(n, bits) {
      const r = { gemmes: 0, tickets: 0, premiere: false, choix: false }; if (!(bits & 1) || !P.ouvert(n)) return r; const E = etage(n, D), avant = P.etoiles(n), neuves = bits & ~avant; while (p.etoiles.length < n) p.etoiles.push(0); p.etoiles[n - 1] = avant | bits; r.premiere = !(avant & 1);
      if (r.premiere) { r.gemmes += E.gemmes; r.tickets = E.tickets; p.etageMax = Math.max(p.etageMax, n); if (E.choix) { const L = PERMANENTS.filter(x => D.persos[x].rarete === E.choix).reverse(); p.propositions = [...L.filter(x => !P.a(x)), ...L.filter(P.a)].slice(0, 3); p.choix = p.propositions.length ? E.choix : ''; r.choix = !!p.choix; } }
      r.gemmes += [1, 2, 4].filter(b => neuves & b).length * E.parEtoile; p.gemmes += r.gemmes; p.tickets += r.tickets; P.signaler('etage'); if (E.boss) P.signaler('boss'); P.sauver(); return r;
    },
    prendreChoix(n) { if (!p.choix || !p.propositions.includes(n)) return null; const r = donner(n); p.choix = ''; p.propositions = []; P.sauver(); return r; },
    runsPleines: () => p.dRuns === auj() ? Math.max(0, RUNS - p.runs) : RUNS,
    // Expedition : l'etat vit dans p.exp. Les gemmes sont versees au fur et a mesure (50 % apres 2 runs dans la journee)
    commencerExp() { P.renouveler(); p.runPct = p.runs < RUNS ? 100 : 50; p.runs++; p.exp = X.commencer(D, de(1 << 30) + 1); P.sauver(); },
    departExp(L) { const o = X.choisirDepart(p.exp, L); P.sauver(); return o; }, entrerExp(i) { const c = X.entrer(p.exp, i, D); p.exp.combat = c; /* recharger la page ne fait pas sauter le combat */ P.sauver(); return c; },
    finCombatExp(gagne, pv) { p.exp.combat = false; const x = p.exp, a = x.gemmes, boss = X.noeud(x)?.t === 'boss', g = X.finCombat(x, gagne, pv, D); let t = x.msg; if (gagne && boss) { p.tickets++; t += '  Boss vaincu : +1 ticket d\'invocation !'; } if (p.runPct < 100 && g > 0) t += `  (gemmes à ${p.runPct} % : plus de ${RUNS} runs aujourd'hui)`; crediter(a, false); return t; },
    prendreExp(i) { const x = p.exp, a = x.gemmes, f = x.etape === 'fin'; if (!X.prendre(x, i)) return false; crediter(a, f); return true; }, continuerExp() { const x = p.exp, a = x.gemmes, f = x.etape === 'fin'; X.continuer(x); crediter(a, f); }, quitterExp() { p.exp = null; P.sauver(); },
    gagner(g, t = 0) { p.gemmes += Math.max(0, g); p.tickets += Math.max(0, t); },
  };
  function crediter(avant, finie) { const x = p.exp; p.gemmes += Math.floor(Math.max(0, x.gemmes - avant) * p.runPct / 100); p.meilleurActe = Math.max(p.meilleurActe, x.acte + 1); if (!finie && x.etape === 'fin' && x.gagne) { if (!p.expGagnees) { p.gemmes += X.PREMIERE; x.msg += `  Première expédition réussie : +${X.PREMIERE} gemmes bonus !`; } p.expGagnees++; P.signaler('expedition'); } P.sauver(); }
  function donner(n) { const q = p.persos[n], r = { n, rarete: D.persos[n].rarete, neuf: !q, dup: 0, rendu: 0 }; if (!q) p.persos[n] = { niv: 1, exp: 0, dup: 0 }; else if (q.dup < DOUBMAX) r.dup = ++q.dup; else { r.dup = DOUBMAX; r.rendu = RENDU[r.rarete]; p.gemmes += r.rendu; } return r; }
  function tirer(nb, b) {
    const V = b === 'limite' ? [LIMITE] : b === 'selection' ? P.vedettes() : [], gar = b === 'limite' ? 'garLim' : 'garantie', k = PITYS[b], T = [0, 1, 2].map(i => PERMANENTS.filter(n => RANG[D.persos[n].rarete] === i)), R = []; let sr = false;
    for (let i = 0; i < nb; i++) {
      const s = tauxSSR(p[k]), jet = alea() * 100, force = nb >= 10 && i === nb - 1 && !sr; p[k]++; const g = jet < s ? 2 : force || jet < s + 17 ? 1 : 0; if (g === 2) p[k] = 0; sr ||= g > 0;
      let n = T[g][de(T[g].length)], ved = false; if (V.length && g === 2) { ved = p[gar] || alea() < .5; if (ved) n = V[de(V.length)]; else { const L = T[2].filter(x => !V.includes(x)); n = L[de(L.length)]; } p[gar] = !ved; }
      const r = { ...donner(n), vedette: ved }; R.push(r); p.historique.push({ n, niv: P.niv(n), dup: r.neuf ? 0 : r.dup }); }
    p.invocations += nb; p.historique = p.historique.slice(-50); P.signaler('invocation', nb); P.sauver(); return R;
  }
  P.renouveler(); return P;
}

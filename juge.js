// Le jugement de l'IA maitre : un petit reseau de neurones, entraine sur ses propres combats, qui dit qui est en train de gagner.
// Chaque perso passe dans le meme reseau, on additionne par equipe, puis on compare les deux equipes.
import { reaction } from './regles.js';
const EL = ['Eau', 'Feu', 'Foudre', 'Glace'], borne = (x, m) => x > m ? m : x < -m ? -m : x;
export const NB_GLOB = 9;
export const sorte = (p, s) => s === -1 ? 'simple' : s === -2 ? 'garde' : (p.sorts[s].eff || 'elem') + (p.sorts[s].aoe ? ' zone' : ''); // ce que l'instinct apprend, sorte de coup par sorte de coup
// Ce que le reseau voit d'un perso. Changer cette liste oblige a reentrainer.
export function traits(e, p) {
  const b = { silence: 0, bombe: 0, trempe: 0, malediction: 0, verrou: 0, marque: 0, rempart: 0, action: 0, argent: 0, provocation: 0 }; let haut = 0, mal = 0;
  for (const x of p.buffs) { if (x.t === 'stat') { if (x.mal) mal += x.tours; else haut += x.tours; } else if (x.t === 'bombe') b.bombe += x.deg / p.pvMax; else b[x.t] += x.tours; }
  let pret = 0, attente = 0, coups = 0, max = 0; for (const s of p.sorts) { const c = p.cd[s.id] || 0; if (c) attente += c; else if (p.pc >= s.cout && p.argent >= (s.prix || 0)) pret++; }
  for (const i in p.coups) { coups += p.coups[i]; if (p.coups[i] > max) max = p.coups[i]; }
  let fendu = 0; for (const i of e.fendues) if (i === p.id) fendu++;
  return [1, p.pv / p.pvMax, p.pv / 6000, p.pvMax / 6000, p.bouclier / p.pvMax, borne(p.init / 100, 2), p.id === e.actif ? 1 : 0, borne((100 - p.init) / Math.max(1, p.vit) * 8, 4), p.atk / 1000, p.def / 1000, p.vit / 1000, p.pc / 100, p.pc / Math.max(1, p.pcMax),
    p.niv / 50, p.mult, borne(p.recu, 3), +p.garde, +p.posture, +p.absorbe, +p.double, +p.reserve, p.clone / 15, p.aube ? 1 : 0, p.echo ? p.echo.n / 2000 : 0, p.charge ? 1 : 0, p.provoque ? p.provoque.tours : 0, +p.charme, p.abri >= 0 ? 1 : 0, p.traque ? p.traque.nb : 0, p.rejoue,
    b.silence, borne(b.bombe, 2), b.trempe, b.malediction, b.verrou, b.marque, b.rempart, haut / 3, mal / 3, pret / 4, attente / 6, p.rage / 3, p.argent / 500, +p.prochainX2, p.gainArgent - 1, borne(p.joues / 8, 3), +p.releve, +p.rebond, coups / 5, max / 5, p.coupsDonnes % 3 === 2 ? 1 : 0, p.veng / 5, p.passif.dup ? p.passif.dup / 5 : 0,
    fendu, e.brume[p.camp], e.sol === p.el ? 1 : 0, reaction(e.sol, p.el) ? 1 : 0, p.surchargePc / 100, p.pacte ? 1 : 0, p.lame ? 1 : 0, p.el === EL[0] ? 1 : 0, p.el === EL[1] ? 1 : 0, p.el === EL[2] ? 1 : 0, p.el === EL[3] ? 1 : 0];
}
export const global = (e, c) => [1, e.sol ? 0 : 1, e.sol === EL[0] ? 1 : 0, e.sol === EL[1] ? 1 : 0, e.sol === EL[2] ? 1 : 0, e.sol === EL[3] ? 1 : 0, Math.min(2, e.tour / 40), e.actif >= 0 ? (e.persos[e.actif].camp === c ? 1 : 0) : .5, e.dist ? e.dist.tours : 0];
// R = { noms, a: [nA, nT + nNoms, poids], ... } : poids en base64, voir charger()
export function charger(R) { const f = o => { const s = atob(o.b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return { n: o.n, m: o.m, w: new Float32Array(u.buffer) }; }; return Object.fromEntries(Object.entries(R).map(([k, o]) => [k, o.b ? f(o) : o])); }
// sortie += entrees x poids, quatre lignes a la fois : deux fois plus rapide qu'une par une
function ajouter(S, n, W, L, X, k) {
  let a = 0; for (; a + 3 < k; a += 4) { const o = L[a] * n, p = L[a + 1] * n, q = L[a + 2] * n, r = L[a + 3] * n, x = X[a], y = X[a + 1], z = X[a + 2], t = X[a + 3]; for (let j = 0; j < n; j++) S[j] += x * W[o + j] + y * W[p + j] + z * W[q + j] + t * W[r + j]; }
  for (; a < k; a++) { const o = L[a] * n, x = X[a]; for (let j = 0; j < n; j++) S[j] += x * W[o + j]; }
}
export function creerJuge(R) {
  const { noms, A, B, C, V, I, sortes } = charger(R), H = [], rang = Object.fromEntries(noms.map((n, i) => [n, i])), h1 = new Float32Array(A.n), T = [new Float32Array(B.n), new Float32Array(B.n)], h3 = new Float32Array(C.n), L = new Int32Array(256), X = new Float64Array(256); // A, B, C : une ligne par entree
  const tete = (e, c) => {
    h3.fill(0); const n = B.n, g = global(e, c); let k = 0; for (let i = 0; i < n; i++) { L[k] = i; X[k++] = T[c][i]; L[k] = n + i; X[k++] = T[1 - c][i]; }
    for (let i = 0; i < NB_GLOB; i++) if (g[i]) { L[k] = 2 * n + i; X[k++] = g[i]; } ajouter(h3, C.n, C.w, L, X, k);
    let s = 0; for (let j = 0; j < C.n; j++) if (h3[j] > 0) s += h3[j] * V.w[j]; return s; };
  const juge = e => {
    if (e.fin >= 0) return e.fin === 0 ? 1 : e.fin === 1 ? 0 : .5; T[0].fill(0); T[1].fill(0);
    for (const p of e.persos) { if (p.pv <= 0) continue; const t = traits(e, p), N = t.length; let k = 0; h1.fill(0);
      for (let i = 0; i < N; i++) if (t[i]) { L[k] = i; X[k++] = t[i]; }
      const r = rang[p.cle]; if (r !== undefined) { L[k] = N + r; X[k++] = 1; } ajouter(h1, A.n, A.w, L, X, k);
      const S = H[p.id] ||= new Float32Array(A.n); k = 0; for (let i = 0; i < A.n; i++) if ((S[i] = Math.max(0, h1[i])) > 0) { L[k] = i; X[k++] = h1[i]; } ajouter(T[p.camp], B.n, B.w, L, X, k); }
    for (const S of T) for (let j = 0; j < S.length; j++) if (S[j] < 0) S[j] *= .1;
    return 1 / (1 + Math.exp(tete(e, 1) - tete(e, 0)));
  };
  // L'instinct : quels coups meritent d'etre etudies, pour la position qui vient d'etre jugee. notes : avis rapide des regles.
  if (I) { const rs = Object.fromEntries(sortes.map((n, i) => [n, i])), n = A.n, m = B.n; juge.instinct = (e, coups, notes) => { const p = e.persos[e.actif], a = H[p.id], t = T[p.camp], u = T[1 - p.camp]; return coups.map((x, i) => { const k = rs[sorte(p, x.s)]; if (k === undefined) return 4 * notes[i]; const w = I.w, c = H[x.c], o = k * I.n; let v = w[o] + w[o + 1] * notes[i], q = o + 2; for (let j = 0; j < n; j++) v += w[q + j] * a[j] + w[q + n + j] * c[j]; q += 2 * n; for (let j = 0; j < m; j++) v += w[q + j] * t[j] + w[q + m + j] * u[j]; return v; }); }; }
  return juge;
}

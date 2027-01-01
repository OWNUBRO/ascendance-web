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
// Le meme calcul que ajouterJS, en WebAssembly : quatre nombres d'un coup. null si le navigateur ne sait pas faire.
function accelerer(octets) {
  try {
    const v = (...x) => [0xfd, ...x], lis = (i, d) => [0x20, i, 0x20, 5, 0x6a, ...v(0, 2, 0)], ligne = (x, p) => [0x20, x, ...lis(p), ...v(0xe6, 1), ...v(0xe4, 1)], plus = (i, n) => [0x20, i, 0x41, n, 0x6a, 0x21, i];
    // f(0 sortie, 1 octets par ligne, 2 adresses, 3 entrees, 4 nombre de lignes) ; 5 position, 6 a 9 lignes, 10 a 13 entrees
    const corps = [2, 5, 0x7f, 4, 0x7b, 0x03, 0x40, ...[0, 1, 2, 3].flatMap(i => [0x20, 2, 0x28, 2, 4 * i, 0x21, 6 + i, 0x20, 3, ...v(9, 2, 4 * i), 0x21, 10 + i]), 0x41, 0, 0x21, 5,
      0x03, 0x40, 0x20, 0, 0x20, 5, 0x6a, ...lis(0), ...[0, 1, 2, 3].flatMap(i => ligne(10 + i, 6 + i)), ...v(0x0b, 2, 0), ...plus(5, 16), 0x20, 5, 0x20, 1, 0x48, 0x0d, 0, 0x0b, ...plus(2, 16), ...plus(3, 16), 0x20, 4, 0x41, 4, 0x6b, 0x22, 4, 0x41, 0, 0x4a, 0x0d, 0, 0x0b, 0x0b];
    const taille = n => n < 128 ? [n] : [n & 127 | 128, n >> 7], bloc = (id, c) => [id, ...taille(c.length), ...c];
    const M = new WebAssembly.Module(new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...bloc(1, [1, 0x60, 5, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0]), ...bloc(2, [1, 1, 0x6d, 1, 0x6d, 2, 0, 1]), ...bloc(3, [1, 0]), ...bloc(7, [1, 1, 0x66, 0, 0]), ...bloc(10, [1, ...taille(corps.length), ...corps])]));
    const m = new WebAssembly.Memory({ initial: Math.ceil((octets + 4096) / 65536) + 1 }), f = new WebAssembly.Instance(M, { m: { m } }).exports.f; let bout = 2048;
    const place = (n, de) => { const T = new Float32Array(m.buffer, bout, n); bout += n * 4 + 15 & ~15; if (de) T.set(de); return T; }, P = new Int32Array(m.buffer, 0, 256), E = new Float32Array(m.buffer, 1024, 256);
    return { place, ajouter(S, n, W, L, X, k) { const w = W.byteOffset; for (let i = 0; i < k; i++) { P[i] = w + L[i] * n * 4; E[i] = X[i]; } while (k & 3) { P[k] = w; E[k++] = 0; } if (k) f(S.byteOffset, n * 4, 0, 1024, k); } };
  } catch { return null; }
}
// sortie += entrees x poids, quatre lignes a la fois : deux fois plus rapide qu'une par une
function ajouterJS(S, n, W, L, X, k) {
  let a = 0; for (; a + 3 < k; a += 4) { const o = L[a] * n, p = L[a + 1] * n, q = L[a + 2] * n, r = L[a + 3] * n, x = X[a], y = X[a + 1], z = X[a + 2], t = X[a + 3]; for (let j = 0; j < n; j++) S[j] += x * W[o + j] + y * W[p + j] + z * W[q + j] + t * W[r + j]; }
  for (; a < k; a++) { const o = L[a] * n, x = X[a]; for (let j = 0; j < n; j++) S[j] += x * W[o + j]; }
}
export function creerJuge(R, vite = true) {
  const { noms, A, B, C, V, I, sortes } = charger(R), H = [], rang = Object.fromEntries(noms.map((n, i) => [n, i])), fort = vite && [A, B, C].every(m => m.n % 4 === 0) ? accelerer(4 * (A.w.length + B.w.length + C.w.length + A.n + 2 * B.n + C.n)) : null, place = fort ? fort.place : n => new Float32Array(n), ajouter = fort ? fort.ajouter : ajouterJS;
  if (fort) for (const m of [A, B, C]) m.w = place(m.w.length, m.w);
  const h1 = place(A.n), T = [place(B.n), place(B.n)], h3 = place(C.n), L = new Int32Array(256), X = new Float64Array(256); // A, B, C : une ligne par entree
  const tete = (e, c) => {
    h3.fill(0); const n = B.n, g = global(e, c); let k = 0; for (let i = 0; i < n; i++) { L[k] = i; X[k++] = T[c][i]; L[k] = n + i; X[k++] = T[1 - c][i]; }
    for (let i = 0; i < NB_GLOB; i++) if (g[i]) { L[k] = 2 * n + i; X[k++] = g[i]; } ajouter(h3, C.n, C.w, L, X, k);
    let s = 0; for (let j = 0; j < C.n; j++) if (h3[j] > 0) s += h3[j] * V.w[j]; return s; };
  const juge = e => {
    if (e.fin >= 0) return e.fin === 0 ? 1 : e.fin === 1 ? 0 : .5; T[0].fill(0); T[1].fill(0);
    for (const p of e.persos) { if (p.pv <= 0) { (H[p.id] ||= new Float32Array(A.n)).fill(0); continue; } const t = traits(e, p), N = t.length; let k = 0; h1.fill(0);
      for (let i = 0; i < N; i++) if (t[i]) { L[k] = i; X[k++] = t[i]; }
      const r = rang[p.cle]; if (r !== undefined) { L[k] = N + r; X[k++] = 1; } ajouter(h1, A.n, A.w, L, X, k);
      const S = H[p.id] ||= new Float32Array(A.n); k = 0; for (let i = 0; i < A.n; i++) if ((S[i] = Math.max(0, h1[i])) > 0) { L[k] = i; X[k++] = h1[i]; } ajouter(T[p.camp], B.n, B.w, L, X, k); }
    for (const S of T) for (let j = 0; j < S.length; j++) if (S[j] < 0) S[j] *= .1;
    return 1 / (1 + Math.exp(tete(e, 1) - tete(e, 0)));
  };
  // L'instinct : quels coups meritent d'etre etudies, pour la position qui vient d'etre jugee. notes : avis rapide des regles.
  if (I) { const rs = Object.fromEntries(sortes.map((n, i) => [n, i])), n = A.n, m = B.n; juge.instinct = (e, coups, notes) => { let connus = 0, ecart = 0; const p = e.persos[e.actif], a = H[p.id], t = T[p.camp], u = T[1 - p.camp]; return coups.map((x, i) => { const k = rs[sorte(p, x.s)]; if (k === undefined) return null; const w = I.w, c = H[x.c], o = k * I.n; let v = w[o] + w[o + 1] * notes[i], q = o + 2; for (let j = 0; j < n; j++) v += w[q + j] * a[j] + w[q + n + j] * c[j]; q += 2 * n; for (let j = 0; j < m; j++) v += w[q + j] * t[j] + w[q + m + j] * u[j]; connus++; ecart += v - 4 * notes[i]; return v; }).map((v, i) => v ?? 4 * notes[i] + (connus ? ecart / connus : 0)); }; } // un sort qu'il n'a jamais appris : l'avis des regles, mis a la meme hauteur que les autres
  return juge;
}

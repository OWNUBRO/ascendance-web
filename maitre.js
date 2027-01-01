// L'IA de niveau maitre : recherche en arbre. Elle cherche son meilleur coup contre la meilleure reponse de l'adversaire.
// Elle ne triche pas : le hasard des essais est le sien, jamais celui du vrai combat.
import * as G from './regles.js';

const cle = x => (x.s + 2) * 32 + x.c, EXPLORE = 1.3, DOUX = .25, PRESSE = .99; // PRESSE : une victoire vaut un peu moins a chaque tour d'attente, sinon elle se met en garde sans fin au lieu de conclure
const noeud = () => ({ n: 0, v: 0, E: null });
// e : position ou un perso doit choisir. juge(f) rend la chance de victoire du camp 0, de 0 a 1.
export class Arbre {
  constructor(e, juge, { explore = EXPLORE, doux = DOUX, presse = PRESSE, etale = .1 } = {}) { Object.assign(this, { e, juge, explore, doux, presse, etale, racine: noeud(), essais: 0 }); }
  essayer() {
    const f = G.copier(this.e), route = []; f.rng = (Math.random() * 2 ** 32) | 0; let N = this.racine, v;
    for (;;) {
      if (f.fin >= 0) { v = f.fin === 0 ? 1 : f.fin === 1 ? 0 : .5; break; }
      const camp = f.persos[f.actif].camp, L = G.actions(f, f.persos[f.actif]);
      if (!N.E) { // position neuve : avis rapide sur chaque coup, puis jugement
        v = this.juge(f); const V = G.notes(f, L), I = this.juge.instinct ? this.juge.instinct(f, L, V) : V.map(x => x / this.doux), m = Math.max(...I), P = I.map(x => Math.exp(x - m)), t = P.reduce((a, b) => a + b, 0);
        N.E = new Map(L.map((x, i) => [cle(x), { x, p: .9 * P[i] / t + .1 / L.length, n: 0, w: 0, S: new Map() }])); N.n++; N.v += v; break;
      }
      const base = N.v / N.n, moi = camp ? 1 - base : base, r = this.explore * Math.sqrt(N.n); let b = null, m = -1e9, bas = moi, haut = moi;
      for (const a of N.E.values()) if (a.n) { const q = camp ? 1 - a.w / a.n : a.w / a.n; if (q < bas) bas = q; if (q > haut) haut = q; } // l'ecart entre les coups compte, meme quand la partie est presque jouee
      const large = this.etale ? Math.max(this.etale, haut - bas) : 1;
      for (const x of L) {
        let a = N.E.get(cle(x)); if (!a) N.E.set(cle(x), a = { x, p: .1 / L.length, n: 0, w: 0, S: new Map() });
        const q = a.n ? (camp ? 1 - a.w / a.n : a.w / a.n) : moi - .08 * large, u = q / large + r * a.p / (1 + a.n); if (u > m) { m = u; b = a; }
      }
      route.push(N, b); G.jouer(f, b.x); G.suivant(f);
      let s = b.S.get(f.actif); if (!s) b.S.set(f.actif, s = noeud()); N = s;
    }
    for (let i = route.length - 2; i >= 0; i -= 2) { v = .5 + (v - .5) * this.presse; route[i].n++; route[i].v += v; route[i + 1].n++; route[i + 1].w += v; }
    this.essais++;
  }
  // le coup x vient d'etre joue et le combat en est a e : on garde ce qui a deja ete etudie apres ce coup
  avancer(x, e) { const a = this.racine.E?.get(cle(x)); this.racine = a?.S.get(e.actif) || noeud(); this.e = e; this.essais = this.racine.n; return this; }
  penser(ms, max = Infinity) { const fin = performance.now() + ms; while (this.essais < max && performance.now() < fin) for (let i = 0; i < 8; i++) this.essayer(); return this; }
  // les coups de la racine, du plus etudie au moins etudie : [{ x, n, w }]
  // passe le tour 100, plus de garde : deux IA prudentes pouvaient s'attendre sans fin
  bilan() { const L = G.actions(this.e, this.e.persos[this.e.actif]), ok = new Set(L.filter(x => x.s !== -2 || this.e.tour <= 100 || L.length === 1).map(cle)); return this.racine.E ? [...this.racine.E.values()].filter(t => ok.has(cle(t.x))).map(({ x, n, w }) => ({ x, n, w })).sort((a, b) => b.n - a.n) : []; }
}
// Plusieurs ouvriers cherchent chacun de leur cote : on additionne leurs essais. Rend le coup le plus etudie.
export function voter(bilans) { const T = new Map(); for (const b of bilans.flat()) { const t = T.get(cle(b.x)); if (t) { t.n += b.n; t.w += b.w; } else T.set(cle(b.x), { ...b }); } return [...T.values()].sort((a, b) => b.n - a.n)[0]?.x || null; }
// Ce que vaut l'equipe A contre l'equipe B avant le premier coup : 0 = egalite, plus grand = mieux pour A. Chacune est jugee des deux cotes.
export const duel = (D, juge, A, B) => { let s = 0; for (const [x, y] of [[A, B], [B, A]]) { const e = G.creer(D, [x, y], 1); G.suivant(e); s += x === A ? juge(e) : 1 - juge(e); } const v = Math.min(.9999, Math.max(.0001, s / 2)); return Math.log(v / (1 - v)); };
// Choisit quatre persos contre une equipe connue : beaucoup d'equipes au hasard, puis on ameliore les meilleures un perso a la fois.
export function composer(D, juge, eux, niv, noms = D.ordre, alea = Math.random, tirages = 400, plusieurs = 0) {
  const vu = new Map(), note = L => { const k = [...L].sort().join(); if (!vu.has(k)) { let s = 0; for (let g = 0; g < 2; g++) { const e = G.creer(D, [eux, L.map(c => ({ c, niv }))], g); G.suivant(e); s += 1 - juge(e); } vu.set(k, s / 2); } return vu.get(k); };
  const tirer = () => { const T = [...noms], L = []; while (L.length < 4) L.push(T.splice(Math.floor(alea() * T.length), 1)[0]); return L; };
  const B = Array.from({ length: tirages }, tirer).sort((a, b) => note(b) - note(a)).slice(0, 4);
  const fins = B.map(L => { for (let mieux = true; mieux;) { mieux = false; for (let i = 0; i < 4; i++) for (const n of noms) { if (L.includes(n)) continue; const M = L.with(i, n); if (note(M) > note(L) + .002) { L = M; mieux = true; } } } return L; });
  return plusieurs ? [...new Set([...fins, ...[...vu].sort((x, y) => y[1] - x[1]).map(x => x[0].split(','))].map(L => [...L].sort().join()))].slice(0, plusieurs).map(x => x.split(',')) : fins[Math.floor(alea() * fins.length)]; // une des meilleures, pour ne pas toujours revoir la meme
}
// Un vrai combat rapide entre deux equipes, l'IA maitre des deux cotes. Rend 1 si A gagne.
export function essai(D, juge, A, B, force) { const inv = Math.random() < .5, e = G.creer(D, inv ? [B, A] : [A, B], (Math.random() * 2 ** 31) | 0); G.suivant(e); while (e.fin < 0 && e.tour < 200) { G.jouer(e, new Arbre(e, juge).penser(1e9, force).bilan()[0].x); G.suivant(e); } return e.fin < 0 || e.fin === 2 ? .5 : (e.fin === 0) !== inv ? 1 : 0; }
// L'avis du reseau seul se trompe justement sur les equipes qu'il prefere : on les essaie en combat, et on garde a chaque tour la meilleure moitie. jouer(L) : lance les combats, rend les resultats
export async function trier(candidats, jouer, tours = [2, 3, 6, 12]) {
  let R = candidats.map(L => ({ L, g: 0, n: 0 }));
  for (const t of tours) { const J = R.flatMap(r => Array(t).fill(r)), V = await jouer(J.map(r => r.L)); J.forEach((r, i) => { r.g += V[i]; r.n++; }); R.sort((a, b) => b.g / b.n - a.g / a.n); R = R.slice(0, Math.max(1, Math.ceil(R.length / 2))); }
  return R[0].L;
}

// L'IA maitre : node maitre.test.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as G from './regles.js'; import { Arbre, voter, composer, duel, essai, trier } from './maitre.js'; import { creerJuge, traits, charger, NB_GLOB } from './juge.js';
const lire = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), D = lire('./data.json'), R = lire('./juge.json'), juge = creerJuge(R), W = charger(R); let h = 7; const al = () => (h = (h * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const equipes = () => { const T = [...D.ordre], L = []; while (L.length < 8) L.push(T.splice(Math.floor(al() * T.length), 1)[0]); return [L.slice(0, 4), L.slice(4)]; }, debut = (eq, g) => { const e = G.creer(D, eq, g); G.suivant(e); return e; };
{ // le reseau correspond a ce que le jeu lui montre ; sinon il faut le reentrainer
  const e = debut(equipes(), 1); assert.equal(W.A.w.length, (traits(e, e.persos[0]).length + R.noms.length) * W.A.n); assert.equal(W.C.w.length, (2 * W.B.n + NB_GLOB) * W.C.n); const neufs = D.ordre.filter(n => !R.noms.includes(n)); if (neufs.length) console.log('persos que l\'IA maitre ne connait pas encore :', neufs.join(', ')); }
for (let k = 0; k < 30; k++) { // vu de l'autre camp, la chance de gagner est l'inverse ; la recherche ne touche jamais au vrai combat
  const e = debut(equipes(), k); for (let i = 0; i < k && e.fin < 0; i++) { G.jouer(e, G.choisirIA(e, 0)); G.suivant(e); } if (e.fin >= 0) continue;
  const v = juge(e), f = G.copier(e); for (const p of f.persos) p.camp = 1 - p.camp; f.brume.reverse(); assert.ok(v >= 0 && v <= 1 && Math.abs(v + juge(f) - 1) < 1e-5);
  const avant = JSON.stringify(e), A = new Arbre(e, juge).penser(1e9, 64); assert.equal(JSON.stringify(e), avant); for (const b of A.bilan()) assert.ok(G.valide(e, b.x));
  const x = voter([A.bilan(), A.bilan()]); assert.ok(G.valide(e, x)); G.jouer(e, x); G.suivant(e); if (e.fin < 0) { A.avancer(x, e).penser(1e9, A.essais + 32); assert.ok(A.bilan().length); for (const b of A.bilan()) assert.ok(G.valide(e, b.x)); } }
{ // un ennemi seul et presque mort : elle l'acheve, sans se mettre en garde
  for (let k = 0; k < 8; k++) { const e = debut(equipes(), k), c = e.persos[e.actif].camp, E = e.persos.filter(p => p.camp !== c); for (const p of E) p.pv = 0; E[0].pv = 40; E[0].garde = E[0].posture = false; for (const p of e.persos) p.provoque = null; if (E[0].passif.t === 'ancetres') continue; const x = new Arbre(e, juge).penser(1e9, 400).bilan()[0].x; assert.notEqual(x.s, -2, 'elle attend au lieu de finir'); } }
{ const L = composer(D, juge, ['Raiko', 'Ulrika', 'Ember', 'Eolia'], 50, D.ordre, al, 60); assert.equal(new Set(L).size, 4); for (const n of L) assert.ok(D.persos[n]); const A = ['Joker', 'Raiko', 'Eolia', 'Nereus'], B = ['Elizabeth', 'Isolde', 'Drago', 'Kagero']; assert.ok(Math.abs(duel(D, juge, A, B) + duel(D, juge, B, A)) < 1e-6); assert.ok(duel(D, juge, A, B) > 1); assert.equal(await trier([B, A], T => T.map(x => essai(D, juge, x, ['Momo', 'Garran', 'Neva', 'Solenne'], 20)), [4, 4]), A); }
{ // elle bat l'IA normale, memes equipes des deux cotes
  let w = 0, n = 0; for (let k = 0; k < 12; k++) { const eq = equipes(); for (const c of [0, 1]) { const e = debut(eq, k); while (e.fin < 0) { assert.ok(e.tour < 250, 'combat sans fin'); G.jouer(e, e.persos[e.actif].camp === c ? new Arbre(e, juge).penser(1e9, 300).bilan()[0].x : G.choisirIA(e, 60, 1e9)); G.suivant(e); } w += e.fin === c; n++; } }
  console.log(`maitre contre IA normale : ${w} / ${n}`); assert.ok(w > n / 2); }
{ // le calcul rapide, en WebAssembly, juge comme le calcul simple
  const lent = creerJuge(R, false); for (let k = 0; k < 40; k++) { const e = debut(equipes(), k); for (let i = 0; i < k && e.fin < 0; i++) { G.jouer(e, G.choisirIA(e, 0)); G.suivant(e); } assert.ok(Math.abs(juge(e) - lent(e)) < 1e-5); } }
{ // Achéron peut viser un mort : un cerveau tout neuf, apres un rechargement, ne l'a jamais vu en vie
  const e = debut([['Acheron', 'Jade', 'Wolf', 'Momo'], ['Garran', 'Neva', 'Lila', 'Drago']], 3); e.persos[2].pv = 0; e.actif = 0; assert.ok(G.actions(e, e.persos[0]).some(x => x.c === 2)); assert.ok(new Arbre(e, creerJuge(R)).penser(1e9, 64).bilan().length); }
console.log('maitre ok');

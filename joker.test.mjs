// node joker.test.mjs : l'argent et la boutique de Joker, contre les regles du PC (TurnManager_Boutique.cpp)
import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as G from './regles.js';
const D = JSON.parse(fs.readFileSync(new URL('./data.json', import.meta.url))), R = Math.round, S = n => D.persos.Joker.sorts.findIndex(s => s.id === n), type = (ev, t) => ev.filter(x => x.t === t);
const [EL, PE, DR, BH, BT] = ['ShopElementaire', 'ShopPercante', 'ShopDoubleOuRien', 'ShopBuffHasard', 'ShopBoostTotal'].map(S);
const duel = (or = 0, g = 7) => { const e = G.creer(D, [['Joker'], ['Momo', 'Garran']], g); e.actif = 0; e.persos[0].argent = or; return e; }, agir = (e, id, s, c) => { e.actif = id; return G.jouer(e, { s, c }); }, tour = (e, id) => { for (const p of e.persos) p.init = 0; e.persos[id].init = 1e4; return G.suivant(e); };
const tirer = (or, s, c, ok) => { for (let g = 1; g < 500; g++) { const e = duel(or, g), ev = agir(e, 0, s, c); if (ok(e, ev)) return [e, ev]; } assert.fail('jamais tire'); };
{ const e = duel(), j = e.persos[0]; assert.equal(j.argent, 0); assert.equal(G.actions(e, j).some(x => x.s >= 0 && x.s !== DR), false, 'sans argent, seul Double ou Rien est possible');
  agir(e, 0, -1, 1); assert.equal(j.argent, 200); agir(e, 1, -1, 0); assert.equal(j.argent, 150); j.argent = 20; agir(e, 1, -1, 0); assert.equal(j.argent, 0, 'jamais sous zero'); assert.equal(e.sol, null); }
{ const vus = new Set(), puis = new Set(); for (let g = 1; g < 200; g++) { const e = duel(100, g), ev = agir(e, 0, EL, 1); vus.add(e.sol); puis.add(ev[0].pui); assert.equal(e.persos[0].argent, 200, '-100 puis +200'); assert.equal(ev[0].el, e.sol); } assert.deepEqual([...vus].sort(), ['Eau', 'Feu', 'Foudre', 'Glace']); assert.deepEqual([...puis].sort((a, b) => a - b), [8, 9, 10, 11, 12, 13, 14]); }
{ const e = duel(100); e.sol = 'Feu'; const f = G.copier(e), r = G.apercu(f, { s: EL, c: 1 }); assert.ok(!r.reaction, 'element inconnu : aucune reaction promise'); }
{ const e = duel(200), m = e.persos[1], d = m.def; e.sol = 'Feu'; const ev = agir(e, 0, PE, 1); assert.equal(e.sol, 'Feu', 'la percante n a pas d element'); assert.equal(type(ev, 'reaction').length, 0); assert.equal(m.def, d - R(d * .1)); for (let i = 0; i < 3; i++) tour(e, 1); assert.equal(m.def, d, 'rendu apres 3 tours'); }
{ let g = 0; for (let k = 1; k <= 400; k++) { const e = duel(300, k), ev = agir(e, 0, DR, 0), p = type(ev, 'pari')[0]; assert.equal(e.persos[0].argent, p.gagne ? 600 : 0); g += p.gagne; } assert.ok(g > 160 && g < 240, g); }
const buff = q => tirer(500, BH, 0, (e, ev) => type(ev, 'achat')[0].quoi === q);
{ const [e] = buff('atk'), j = e.persos[0]; assert.equal(j.atk, 900); assert.equal(j.argent, 0); tour(e, 0); tour(e, 0); assert.equal(j.atk, 900); tour(e, 0); assert.equal(j.atk, 600); }
{ const [e] = buff('action'), j = e.persos[0]; for (let k = 0; k < 3; k++) { tour(e, 0); assert.equal(j.rejoue, 1); G.jouer(e, { s: -1, c: 1 }); G.suivant(e); assert.equal(e.actif, 0, 'il rejoue'); assert.equal(j.rejoue, 0); G.jouer(e, { s: -2, c: 0 }); } tour(e, 0); assert.equal(j.rejoue, 0, 'fini apres 3 tours'); }
{ const [e] = buff('x2'), a = G.estimer(e, e.persos[0], e.persos[1]); agir(e, 0, -1, 1); assert.equal(a, 2 * G.estimer(e, e.persos[0], e.persos[1])); }
{ const [e] = buff('argent'), j = e.persos[0]; agir(e, 0, -1, 1); assert.equal(j.argent, 400); for (let k = 0; k < 3; k++) tour(e, 0); assert.equal(j.gainArgent, 1); }
{ const e = duel(1800), j = e.persos[0]; agir(e, 0, BT, 0); assert.deepEqual([j.atk, j.def, j.vit, j.gainArgent, j.argent], [840, 560, 2100, 2, 900]); agir(e, 0, BT, 0); assert.deepEqual([j.atk, j.gainArgent], [1176, 3]); for (let k = 0; k < 5; k++) tour(e, 0); assert.equal(j.atk, 1176, 'permanent'); }
{ const e = G.creer(D, [['Joker', 'Joker', 'Joker', 'Joker'], ['Momo']], 3); assert.equal(e.persos[0].pvMax, D.persos.Joker.pv, 'pas d Harmonie sans elements'); }
console.log('joker ok');

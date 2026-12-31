// node carnet.test.mjs : le resume dit la meme chose que le combat.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as G from './regles.js'; import { creerCarnet, garder, lireCarnet } from './carnet.js'; import { flux, etage } from './chateau.js';
const D = JSON.parse(fs.readFileSync(new URL('./data.json', import.meta.url))), J = D.ordre.filter(n => D.persos[n].jouable), stock = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } }; let exemple = '';
for (let k = 0; k < 60; k++) {
  const h = flux(k + 1), tire = () => [...J].sort(() => h.f() - .5).slice(0, 4), et = k % 3 ? null : etage(5 * (1 + k / 3 % 10), D), eq = [tire(), et ? et.ennemis : tire()]; if (!k) eq[0][0] = 'Joker'; const moi = et ? 0 : k % 2, E = G.creer(D, eq, k + 1, et), C = creerCarnet(D, moi), deg = [0, 0]; let actions = 0;
  const noter = ev => { for (const e of ev) if (e.t === 'degats' && e.par >= 0 && E.persos[e.par].camp !== E.persos[e.id].camp) deg[E.persos[e.par].camp === moi ? 0 : 1] += e.n; C.noter(ev, E); };
  noter(G.suivant(E)); while (E.fin < 0 && E.tour < 300) { actions++; noter(G.jouer(E, G.choisirIA(E, 0, 1))); if (E.fin < 0) noter(G.suivant(E)); }
  const t = C.texte(E, eq), [a, b] = t.split('RÉACTIONS')[0].split('ENNEMIS'), somme = s => [...s.matchAll(/dégâts (\d+)/g)].reduce((n, m) => n + +m[1], 0), coups = [...t.matchAll(/(\d+) actions/g)].reduce((n, m) => n + +m[1], 0);
  assert.deepEqual([somme(a), somme(b)], deg); assert.equal(coups, actions); assert.ok(!/undefined|NaN|null/.test(t), t); assert.equal((a + b).split('K.O. tour ').length - 1, E.persos.filter(p => p.pv <= 0).length); assert.ok(!/K\.O\. tour 0/.test(t), t); const tours = [...t.matchAll(/^T(\d+) /gm)].map(m => +m[1]); assert.deepEqual(tours, [...tours].sort((x, y) => x - y)); if (!k) assert.ok(/Joker [+-]\d+ \$ \(\d+ \$\)/.test(t), t); garder(stock, { quand: k, texte: t }); exemple ||= t;
}
assert.deepEqual([lireCarnet(stock).length, lireCarnet(stock)[0].quand], [30, 30]); assert.deepEqual(lireCarnet({ getItem: () => '{casse' }), []); garder({ getItem: () => null, setItem() { throw Error('plein'); } }, {});
console.log(exemple.slice(0, 2600)); console.log('carnet ok, 30 combats =', Math.round(stock.m.combats.length / 1024), 'Ko');

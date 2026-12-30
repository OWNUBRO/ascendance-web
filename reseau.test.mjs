// node reseau.test.mjs : deux joueurs relies par un reseau qui perd, double et melange les messages, avec coupures et rechargements.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as G from './regles.js'; import { TEMPS, depenser, Lien, reprendre, signature, empreinte } from './reseau.js';
const D = JSON.parse(fs.readFileSync('data.json')), N = Object.keys(D.persos); let graine = 5; const h = () => (graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
async function partie(perte, coupures) {
  const gens = [null, null], mem = [null, null]; let coupes = 0, recharges = 0; const tous = new Set();
  const creer = i => { const l = new Lien({ canal: { envoyer: o => { const s = JSON.stringify(o); for (let k = 0; k < (h() < .1 ? 2 : 1); k++) if (h() >= perte) setTimeout(() => gens[1 - i]?.recevoir(JSON.parse(s)), h() * 4); } }, hote: i === 0, nom: 'J' + i, memoire: mem[i] && reprendre(mem[i]), garder: m => { mem[i] = JSON.parse(JSON.stringify(m)); } }); gens[i] = l; return l; };
  const jouer = async i => { for (;;) { const l = creer(i); try { return await combat(l, i); } catch (e) { if (e.message !== 'recharge') throw e; recharges++; } } };
  async function combat(l, i) {
    const eq = N.slice(i * 2, i * 2 + 4), sel = 'sel' + i, secret = JSON.stringify([eq, sel]);
    if (!l.deja('engage')) l.envoyer('engage', await empreinte(secret)); const eng = await l.prochain('engage'); if (!l.deja('montre')) l.envoyer('montre', secret); const autre = await l.prochain('montre'); assert.equal(await empreinte(autre), eng);
    const [e2, s2] = JSON.parse(autre), equipes = i ? [e2, eq] : [eq, e2], g = parseInt((await empreinte(i ? s2 + sel : sel + s2)).slice(0, 8), 16) | 0, e = G.creer(D, equipes, g); G.suivant(e);
    while (e.fin < 0) { const p = e.persos[e.actif]; let x; if (p.camp === i) { x = l.deja('coup'); if (!x) { x = { ...G.choisirIA(e, 0), v: signature(e) }; if (coupes < coupures && h() < .15) { coupes++; l.fermer(); throw new Error('recharge'); } l.envoyer('coup', x); } } else x = await l.prochain('coup'); assert.equal(x.v, signature(e), 'desaccord'); assert.ok(G.valide(e, x)); G.jouer(e, x); G.suivant(e); }
    return [e.fin, e.tour, signature(e)];
  }
  const b = setInterval(() => gens.forEach(l => l?.battre()), 6); const R = await Promise.race([Promise.all([jouer(0), jouer(1)]), new Promise((_, r) => setTimeout(() => r(new Error('bloque')), 15000))]); clearInterval(b); assert.deepEqual(R[0], R[1]); return [R[0][1], recharges];
}
{ // un troisieme joueur est refuse, un double abandon passe devant
  const L = [], C = i => ({ envoyer: o => L.forEach((l, j) => j !== i && l.recevoir(JSON.parse(JSON.stringify(o)))) }); L[0] = new Lien({ canal: C(0), hote: true, nom: 'A' }); L[1] = new Lien({ canal: C(1), hote: false, nom: 'B' }); L[1].battre(); assert.equal(L[0].etat, 'relie'); assert.equal(L[1].etat, 'relie'); L[2] = new Lien({ canal: C(2), hote: false, nom: 'C' }); L[2].battre(); assert.equal(L[2].etat, 'plein'); assert.equal(L[0].pair, L[1].id); L[1].envoyer('abandon'); await assert.rejects(L[0].prochain('coup'), /abandon/); }
{ const h = [TEMPS.total, TEMPS.total]; assert.equal(depenser(h, 0, 12000), false); assert.deepEqual(h, [288000, 300000]); depenser(h, 1, -5); depenser(h, 1, 9e9); depenser(h, 1, 'x'); assert.equal(h[1], 240000); for (let i = 0; i < 7; i++) assert.equal(depenser(h, 1, 30000), false); assert.equal(depenser(h, 1, 30000), true); }
const R = await Promise.all([partie(0, 0), partie(.3, 0), partie(.3, 3), partie(.5, 5), partie(.1, 5), partie(.4, 4)]); console.log('reseau ok : tours et rechargements', JSON.stringify(R)); process.exit(0);

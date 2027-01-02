// node fou.test.mjs [graine] : combats au hasard complet, toutes les verifications a chaque coup (etats bizarres que l'IA n'atteint jamais).
import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as G from './regles.js';
const D = JSON.parse(fs.readFileSync(new URL('./data.json', import.meta.url))), N = Object.keys(D.persos); for (let i = 0; i < 2; i++) N.push(...D.ordre.slice(-14)); /* les derniers arrives sortent plus souvent */ let h = +(process.argv[2] || 1); const al = n => { h = (h * 1103515245 + 12345) & 0x7fffffff; return (h >> 8) % n; };
const vus = new Set(), t0 = performance.now(); let nb = 0, coups = 0, max = 0;
while (performance.now() - t0 < 20000) {
  const eq = [0, 1].map(() => Array.from({ length: 1 + al(4) }, () => N[al(N.length)])), e = G.creer(D, eq, al(1e9)), base = e.persos.map(p => ['atk', 'def', 'vit', 'pvMax'].map(k => p[k] - (p.bonus.grace?.[k] || 0) - (k === 'vit' && e.dist?.d[p.id] || 0))); G.suivant(e); nb++;
  while (e.fin < 0) {
    const p = e.persos[e.actif]; assert.ok(p && p.pv > 0, 'un mort joue'); const L = G.actions(e, p); let x = L[al(L.length)]; if (al(2)) { const S = L.filter(y => y.s >= 1); if (S.length) x = S[al(S.length)]; }
    assert.ok(G.valide(e, x)); const avant = JSON.stringify(e), r = G.apercu(e, x), o = G.ordre(e, 8); assert.equal(JSON.stringify(e), avant, 'apercu ou ordre change le combat'); for (const k in r.degats) assert.ok(r.degats[k] >= 0); assert.ok(o.every(i => e.persos[i].pv > 0));
    const f = G.copier(e), ev = [...G.jouer(e, x), ...G.suivant(e)]; assert.equal(JSON.stringify(e.persos.map(q => q.atk)).includes('null'), false); G.jouer(f, x); G.suivant(f); assert.equal(JSON.stringify(f), JSON.stringify(e), 'la copie ne suit pas');
    for (const v of ev) { vus.add(v.t + (v.quoi ? ':' + v.quoi : '')); if (v.t === 'degats') assert.ok(v.n >= 0 && v.pv >= 0 && Number.isFinite(v.n), JSON.stringify(v)); }
    e.persos.forEach((q, i) => { for (const k of ['pv', 'atk', 'def', 'vit', 'pvMax', 'init', 'bouclier', 'pc', 'mult', 'recu']) assert.ok(Number.isFinite(q[k]), k); assert.ok(q.pv >= 0 && q.pv <= q.pvMax + 1e-6 && q.pc >= 0 && q.atk > 0 && q.vit > 0 && q.def >= 0, JSON.stringify(q)); assert.ok(q.atk < base[i][0] * 14 && q.vit < base[i][2] * 14, 'stat folle ' + q.nom); assert.ok(q.pv > 0 || q.pv === 0); });
    coups++; max = Math.max(max, e.tour); assert.ok(e.tour < 900, 'combat sans fin ' + JSON.stringify(eq));
  }
  // une fois tous les effets de duree retires, les stats reviennent a la valeur de depart (hors croissances permanentes)
  e.persos.forEach((q, i) => { if (['croissance', 'sceau', 'coriace', 'debutFort', 'rancoeur', 'peage'].includes(q.passif.t) || q.boost || q.meute || e.persos.some(m => m.legue && m.camp === q.camp) || e.persos.some(m => m.meneur && m.camp === q.camp) || e.persos.some(m => m.meute && m.meute.eq[q.id])) return; let [a, , v] = [q.atk, q.def, q.vit]; for (const b of q.buffs) if (b.stat === 'atk') a -= b.n; else if (b.stat === 'vit') v -= b.n; if (q.combo) { a -= q.combo.atk; v -= q.combo.vit; } for (const k of Object.values(q.bonus)) if (k) { a -= k.atk; v -= k.vit; } if (q.pacte) a -= q.pacte.atk; if (e.dist?.d[q.id]) v -= e.dist.d[q.id]; assert.equal(a, base[i][0], 'attaque derivee ' + q.nom); assert.equal(v, base[i][2], 'vitesse derivee ' + q.nom); });
}
console.log('ok', nb, 'combats', coups, 'coups, le plus long', max, 'tours ;', [...vus].sort().join(' '));

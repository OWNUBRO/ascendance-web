/* tout ce que regles.js raconte doit etre montre : un evenement sans affichage passe inapercu en combat */
import { readFileSync } from 'fs';
import assert from 'assert';
import { I, icPassif } from './icones.js';
const lis = f => readFileSync(new URL(f, import.meta.url), 'utf8'), R = lis('regles.js'), C = lis('combat.js') + lis('jeu.js'), D = JSON.parse(lis('data.json')), HUD = lis('hud.js');
const types = [...new Set([...R.matchAll(/ev\.push\(\{ t: '(\w+)'/g)].map(m => m[1]))], MUETS = new Set(['fin', 'maudit', 'marais', 'sentence']);
const manque = types.filter(t => !MUETS.has(t) && !new RegExp(`e\\.t === '${t}'|[{ ]${t}: \\[|[{ ]${t}: 'son|'${t}'`).test(C));
assert.deepEqual(manque, [], 'evenements sans affichage : ' + manque);
const DESSIN = eval('({' + HUD.match(/const DESSIN = \{([^}]*)\}/)[1] + '})');
for (const [n, p] of Object.entries(D.persos)) for (const s of p.sorts) { const q = DESSIN[s.eff] || s.eff; if (q && s.clip !== 'elem' && !s.hasard) assert(I[q], `${n} : pas d'icone pour ${q}`); }
for (const p of Object.values(D.persos)) if (p.neuf && p.passif.t) assert(I[icPassif(p.passif)], `pas d'icone de passif ${p.passif.t}`);
console.log('ecran ok', types.length, 'evenements');

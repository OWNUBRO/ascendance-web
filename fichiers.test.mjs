// index.html doit verifier tous les fichiers du jeu avant de demarrer : en oublier un peut bloquer la page apres une publication.
import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
const ici = new URL('.', import.meta.url), liste = readFileSync(new URL('index.html', ici), 'utf8').match(/const F = '([^']+)'/)[1].split(' ');
assert.deepEqual(liste, readdirSync(ici).filter(f => f.endsWith('.js') && f !== 'banc.js').map(f => f.slice(0, -3)).sort());
/* les styles portent le numero de version affiche au menu : sinon le navigateur garde les anciens 10 minutes */
const v = readFileSync(new URL('hub.js', ici), 'utf8').match(/BÊTA WEB ([\d.]+)/)[1], page = readFileSync(new URL('index.html', ici), 'utf8'); for (const f of ['style.css', 'combat.css']) assert.ok(page.includes(`href="${f}?v=${v}"`), `${f} doit porter ?v=${v}`);
console.log('fichiers ok', liste.length);

// index.html doit verifier tous les fichiers du jeu avant de demarrer : en oublier un peut bloquer la page apres une publication.
import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
const ici = new URL('.', import.meta.url), liste = readFileSync(new URL('index.html', ici), 'utf8').match(/const F = '([^']+)'/)[1].split(' ');
assert.deepEqual(liste, readdirSync(ici).filter(f => f.endsWith('.js') && f !== 'banc.js').map(f => f.slice(0, -3)).sort());
console.log('fichiers ok', liste.length);

// node compte.test.mjs : comptes, sauvegarde en ligne, deux appareils, coupures.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { creerProfil } from './profil.js'; import { creerCompte, creerSynchro, pseudoFaux } from './compte.js'; import { fauxServeur } from './faux_serveur.mjs';
const D = JSON.parse(fs.readFileSync(new URL('./data.json', import.meta.url))), S = fauxServeur(), relais = { url: 'http://x', cle: 'k' };
const appareil = (m = {}) => { const s = { m, getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }, P = creerProfil(D, s), K = creerCompte(relais, s, S.appel); return { m, P, K, Y: creerSynchro(P, K) }; };
assert.ok(pseudoFaux('a') && pseudoFaux('é_é') && pseudoFaux('x'.repeat(17)) && !pseudoFaux('Dal_1'));
const a = appareil(); a.P.commencer('Invite'); a.P.gagner(777); a.P.sauver(); const g = a.P.p.gemmes; // une partie sans compte passe dans le nouveau compte
assert.ok((await a.K.inscrire('Dal', 'secret1')).ok); assert.ok((await a.Y.entrer('Dal')).ok); await a.Y.maintenant(); assert.equal(a.P.p.gemmes, g); assert.equal(S.T.profils_web[a.K.id].sauvegarde.gemmes, g);
assert.ok(!Object.values(a.m).some(v => v.includes('secret1')), 'le mot de passe n’est jamais garde'); assert.equal((await a.K.inscrire('dal', 'autre12')).erreur, 'Ce pseudo est déjà pris.');
const b = appareil(); b.P.commencer('Autre'); assert.equal((await b.K.connecter('Dal', 'faux')).erreur, 'Pseudo ou mot de passe incorrect.'); assert.ok(!b.K.connecte);
assert.ok((await b.K.connecter('dal', 'secret1')).ok); await b.Y.entrer('dal'); assert.equal(b.P.p.gemmes, g); assert.ok(b.m.profil_invite, 'la partie sans compte est gardee a part');
b.P.gagner(100); b.P.sauver(); await b.Y.maintenant(); const r = await a.Y.maintenant(); assert.ok(r.change); assert.equal(a.P.p.gemmes, g + 100, 'le telephone a joue : le PC reprend sa partie');
S.panne = true; a.P.gagner(5); a.P.sauver(); assert.ok(!(await a.Y.maintenant()).ok); assert.ok(!(await a.Y.sortir()).ok); assert.ok(a.K.connecte && a.P.p.cree, 'coupure : on ne perd rien'); S.panne = false;
S.expirer(); const a2 = appareil(a.m); assert.ok((await a2.Y.maintenant()).ok); assert.equal(S.T.profils_web[a2.K.id].sauvegarde.gemmes, g + 105, 'page rechargee, jeton expire');
assert.ok((await a2.Y.sortir()).ok); assert.ok(!a2.K.connecte && !a2.P.p.cree); await a2.K.inscrire('Neuf', 'secret2'); assert.ok((await a2.Y.entrer('Neuf')).neuf); assert.notEqual(a2.P.p.gemmes, g + 105); await a2.Y.maintenant(); assert.equal(Object.keys(S.T.profils_web).length, 2);
S.table = false; const c = appareil(); await c.K.inscrire('Tot', 'secret3'); assert.ok((await c.Y.entrer('Tot')).absente); assert.ok(!(await c.Y.sortir()).ok); c.P.gagner(9); c.P.sauver(); S.table = true; assert.ok((await c.Y.maintenant()).ok); assert.equal(S.T.profils_web[c.K.id].sauvegarde.gemmes, c.P.p.gemmes, 'table creee apres coup');
assert.ok((await c.K.classer('Tot', 5, [])).ok); assert.equal((await c.K.classement()).c.length, 1); console.log('compte ok'); process.exit(0);

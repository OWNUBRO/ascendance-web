/* Les effets vus par le jeu : le sol et les symboles de effets.js, et pour tout le reste les dessins d'Unreal (moteur_fx.js). */
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Effets } from './effets.js';
import { pieces } from './joker_fx.js';
import { MoteurFx, ue } from './moteur_fx.js';
import { V, EMat, EVol, fois, plus } from './outils_fx.js';
const MAT = { Coup: 'Blanc', Vapeur: 'Blanc', Aurore: 'Jade', Soin: 'Jade', Garde: 'Glace', Fumee: 'Cendre', Rage: 'Rouge' }, em = p => EMat[MAT[p] || p] ?? EMat.Blanc;
/* reaction -> l'effet qui frappe chacun (VerbesSol) */
export const SUITE_REAC = { EXPLOSION: 'Feu', 'ÉLECTROCUTION': 'Foudre', GEL: 'Glace', 'CHOC THERMIQUE': 'Terre', VAPEUR: 'Vent', AURORE: 'Eau' };
/* passif des regles -> dessin du PC */
export const PASSIF_PC = { joie: 'JOIE', pleure: 'PLEURE', endurance: 'MUR', souffle: 'SOUFFLE', ancetres: 'ANCETRES', rancoeur: 'DEUIL', rebond: 'GELEE', serment: 'LIEN', faible: 'BAISSE', face: 'BAISSE' };
export class EffetsJeu extends Effets {
  constructor(scene, simple) { super(scene); this.m = new MoteurFx(scene, simple); this.m.secouer = f => this.secousse = Math.max(this.secousse, Math.min(.6, f * 3)); this.m.touche = (X, c, f) => { if (X.u) X.u.uFlash.value = Math.max(X.u.uFlash.value, Math.min(.4, .2 + f)); }; }
  avancer(dt) { super.avancer(dt); this.m.avancer(dt); }
  formes(X) { const L = this.m.formes(); if (X) { const c = clone(X.modele), m = this.m.matiereDouble(EMat.Glace); c.traverse(o => { if (o.isSkinnedMesh) o.material = m; }); L.push(c); } return L; }
  dessin(forme, pos, taille, duree, pal, { sol = false, delai = 0, etire = 1 } = {}) {
    if (delai) return void this.ajouter(new T.Object3D(), delai, null, () => this.dessin(forme, pos, taille, duree, pal, { sol, etire })); const co = em(pal), p = ue(pos), F = duree * 30;
    this.m.libre_(pos, co, e => { if (forme === 'anneau' && sol) e.Onde(V(p.X, p.Y, 0), taille, co, F); else if (forme === 'colonne') { e.Halo(p, F, taille * 1.1, 1.2, co); e.Onde(V(p.X, p.Y, 0), taille * 1.2, co); for (let i = 0; i < 5; i++) e.A(i * 2, () => e.Braises(plus(p, V(0, 0, -80)), 6, .7, co, 4, 26, -5, taille * .35, 1.2)); } else if (forme === 'nuage' || forme === 'boule') e.Bouffee(p, taille * .75, co, F); else if (taille < .5) e.Braises(p, 4, .8, co, 1.5, 22, -1); else if (forme === 'etoile') e.Eclair(p, taille * .6, co); else e.Halo(p, F, taille, 1, co); });
  }
  eclats(pos, pal, n = 14, force = 4.5) { const co = em(pal); this.m.libre_(pos, co, e => e.Braises(ue(pos), n, force / 2.4, co)); }
  eclair(a, b, duree = .35, large = .09, pal = 'Foudre') { const co = em(pal), f = x => ue(typeof x === 'function' ? x() : x); this.m.libre_(a.isVector3 ? a : a(), co, e => { e.Foudre(f(a), f(b), duree * 30, large * 3, co); e.Eclair(f(b), .4, co); }); }
  voyage(a, b, el, duree) { const co = em(el); this.m.libre_(b, co, e => { e.Boule([ue(a), ue(b)], Math.max(3, duree * 30), .14, co, .5); e.A(duree * 30, () => { e.Eclair(ue(b), .45, co); e.Braises(ue(b), 12, 1.4, co); }); }); }
  impact(pos, el, fort = 1) { const co = em(el || 'Coup'), p = ue(pos); this.secousse = Math.max(this.secousse, .1 + .1 * fort); this.m.libre_(pos, co, e => { e.Eclair(p, .55 + .2 * fort, co); if (el) e.Bouffee(p, .45 + .2 * fort, co, 14); e.Onde(V(p.X, p.Y, 0), .9 + .4 * fort, co); e.Braises(p, 14, 1.8, co); }); }
  /* sur un perso */
  soigne(X) { this.m.geste(X, 'Jade', (e, M) => { e.Aura(0, M.Jade); e.Gerbe('coeur', M.Rouge, EVol.Face, 4, .2, e.H(0), .9, 26, M.Blanc); }); }
  argent(X, nb) { this.m.geste(X, 'Or', e => pieces(e, nb)); }
  garde(X) { this.m.geste(X, 'Glace', (e, M) => { e.Bulle(plus(e.Ci(0), V(0, 0, 95)), 1.15, 26, M.Glace, false); e.Eclair(e.H(0), .5, M.Glace); e.Onde(e.Ci(0), 1.3, M.Glace); }); }
  fusion() { }
}

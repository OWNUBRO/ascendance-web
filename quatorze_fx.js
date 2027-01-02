/* Anton, Colombe, Calixte, Thalia, Celsia, Nivia, Alienor, Cassandre, Lian, Sigrid, Nadja, Ondine, Bjorn, Jett : armes, auras et effets. Ecrit a la main pour le web, comme quatre_fx.js. */
import { LAMES, ATELIER, AURAS } from './partitions.js';
import { EMat, EVol, V, Arc, Al, Haut, fois, plus, Pal } from './outils_fx.js';
const { Or, Blanc, Eau, Feu, Foudre, Glace, Jade, Rouge, Rose, Ombre, Cendre, Acier } = EMat, { Face, Debout, Roue, Tournoie, Fleche } = EVol;
const arme = (bas, haut, os = 'Arme_R_0') => [os, [0, bas, 0], [0, haut, 0]];
Object.assign(LAMES, { anton: [arme(-84, -136)], colombe: [], calixte: [arme(-52, -63)], thalia: [arme(-78, -110)], celsia: [], nivia: [], alienor: [arme(-88, -108)], cassandre: [], lian: [], sigrid: [arme(-78, -126)], nadja: [arme(-8, -44), arme(-8, -36, 'Arme_L_0')], ondine: [arme(-64, -94)], bjorn: [], jett: [arme(-62, -106)] });
Object.assign(AURAS, { anton: { G: 9, C1: 'Foudre', C2: 'Or' }, colombe: { G: 12, C1: 'Glace', C2: 'Rose' }, calixte: { G: 10, C1: 'Feu', C2: 'Or' }, thalia: { G: 10, C1: 'Eau', C2: 'Blanc' }, celsia: { G: 10, C1: 'Feu', C2: 'Jade' }, nivia: { G: 12, C1: 'Glace', C2: 'Rose' }, alienor: { G: 26, C1: 'Or', C2: 'Feu' }, cassandre: { G: 24, C1: 'Glace', C2: 'Or' }, lian: { G: 10, C1: 'Eau', C2: 'Jade' }, sigrid: { G: 12, C1: 'Glace', C2: 'Acier' }, nadja: { G: 1, C1: 'Foudre', C2: 'Or' }, ondine: { G: 26, C1: 'Eau', C2: 'Rose' }, bjorn: { G: 12, C1: 'Glace', C2: 'Blanc' }, jett: { G: 9, C1: 'Foudre', C2: 'Rouge' } });
/* image de l'impact et contact : les memes que dans l'animation (anim_impacts.json) */
const A = (nom, E, Arme, Coups) => ATELIER[nom] = { E, Arme, Coups };
/*COUPS*/
A('sigrid', 'Glace', 'Lourde', { normale: [18, true], elem: [26, true], aoe: [36, false], muraille: [20, false], eclats: [21, false] });
A('bjorn', 'Glace', 'Griffes', { normale: [16, true], elem: [18, true], aoe: [29, false], hiberner: [34, false], taniere: [17, false] });
A('calixte', 'Feu', 'Arc', { normale: [16, false], elem: [26, false], aoe: [25, false], tourner: [36, false], vider: [40, false] });
A('colombe', 'Glace', 'Magie', { normale: [16, true], elem: [24, false], aoe: [33, false], ficelles: [21, false], filrouge: [18, false] });
A('celsia', 'Feu', 'Magie', { normale: [15, true], elem: [21, false], aoe: [29, false], lancer: [28, false], boire: [45, false] });
A('thalia', 'Eau', 'Lourde', { normale: [14, true], elem: [23, true], aoe: [32, true], maree: [25, false], raz: [31, false] });
A('nadja', 'Foudre', 'Double', { normale: [14, true], elem: [20, true], aoe: [29, false], troc: [28, false], racket: [16, true] });
A('ondine', 'Eau', 'Magie', { normale: [19, false], elem: [25, false], aoe: [37, false], bulle: [36, false], tourbillon: [33, false] });
A('jett', 'Foudre', 'Lourde', { normale: [15, true], elem: [18, false], aoe: [20, false], bis: [30, false], solo: [47, false] });
A('anton', 'Foudre', 'Lourde', { normale: [17, true], elem: [19, true], aoe: [26, false], tournee: [18, false], passer: [27, false] });
A('nivia', 'Glace', 'Magie', { normale: [16, true], elem: [24, false], aoe: [30, false], cueillir: [26, false], redoux: [30, false] });
A('lian', 'Eau', 'Poings', { normale: [13, true], elem: [23, false], aoe: [33, false], paume: [16, true], balayage: [16, true] });
A('alienor', 'Feu', 'Lame', { normale: [16, true], elem: [21, false], aoe: [28, false], couronner: [34, false], volontes: [32, false] });
A('cassandre', 'Glace', 'Magie', { normale: [16, false], elem: [25, false], aoe: [33, false], prophetie: [36, false], malheur: [32, false] });
/*FIN*/
const haut = (p, z) => plus(p, V(0, 0, z)), chacun = (e, I, pas, f) => { for (let k = 0; k < e.N; k++) e.A(I + pas * k, () => f(k)); };
const tape = (e, k, r, m) => { e.Dechaine(k, r, m); e.Impact(e.H(k), r, m); e.Secoue(k, .22); e.Camera(.05); };
/* jette un objet du perso vers la cible, en cloche */
const jette = (e, objet, m, acc, taille, t, dur, k = 0, h = .5, pose = Tournoie) => e.A(t, () => e.Vol(objet, m, pose, taille, dur, 0, Arc(e.P(.15, .5, 1.3), e.H(k), fois(Haut, h)), acc));
/* la signature de chacun, en plus du dessin de son arme */
const TOUCHES = {
  anton: { normale: (e, I) => e.A(I, () => { e.Gerbe('jeton', Or, Tournoie, 4, .16, e.H(0), 1, 26); e.Braises(e.H(0), 16, 1.5, Or); }),
    elem: (e, I) => { e.A(I, () => { const h = e.H(0); e.Foudre(haut(h, 430), h, 10, .55, Foudre); e.Gerbe('goutte', Or, Face, 9, .16, h, 1.2, 28, Blanc); e.Onde(e.Ci(0), 1.8, Foudre); e.Camera(.05); }); },
    aoe: (e, I) => { e.A(I, () => { e.Onde(e.P(0, 0, 0), 4.2, Foudre, 22); e.Camera(.08); }); chacun(e, I + 2, 2, k => { const h = e.H(k); e.Foudre(haut(h, 430), h, 9, .5, Foudre); e.Gerbe('goutte', Or, Face, 5, .14, h, 1, 24, Blanc); }); } },
  colombe: { normale: (e, I) => e.A(I, () => e.Gerbe('plume', Blanc, Tournoie, 5, .18, e.H(0), 1, 30, Glace)),
    elem: (e, I) => { e.A(I - 8, () => e.Fonce('cristal', Glace, Fleche, .5, e.P(0, .5, 1.2), e.H(0), 8, Blanc)); e.A(I, () => { e.Gerbe('flocon', Glace, Face, 9, .2, e.H(0), 1.2, 30, Blanc); e.Bouquet(e.Ci(0), 5, .5, 28); }); },
    aoe: (e, I) => { e.A(8, () => e.Ronde('plume', Blanc, Tournoie, 10, .2, e.P(0, 0, 1.3), 1.2, I - 6, 1.6, .6, Glace)); chacun(e, I, 2, k => { fils(e, k, 16, Glace); e.Gerbe('flocon', Glace, Face, 5, .18, e.H(k), 1, 26, Blanc); }); } },
  calixte: { normale: (e, I) => balle(e, I, 0, Or),
    elem: (e, I) => { balle(e, I, 0, Feu, 1.3); e.A(I, () => { e.Bouffee(e.H(0), .9, Feu); e.Vol('flamme', Feu, Face, .7, 8, 8, () => haut(e.Ci(0), 60), Or); }); },
    aoe: (e, I) => { for (let k = 0; k < 3; k++) e.A(I - 6 + k * 3, () => e.Eclair(e.P(.1, .7, 1.35), .5, Or)); chacun(e, I, 2, k => { balleVole(e, k, Feu, 1); e.Bouffee(e.H(k), .6, Feu); }); } },
  thalia: { normale: (e, I) => e.A(I, () => e.Gerbe('goutte', Eau, Face, 10, .15, e.H(0), 1.1, 26, Blanc)),
    elem: (e, I) => { e.A(I - 9, () => e.Vague(1.3, 1.3, 12)); e.A(I, () => { tape(e, 0, .8, Eau); e.Gerbe('goutte', Eau, Face, 9, .18, e.H(0), 1.3, 30, Blanc); }); },
    aoe: (e, I) => { e.A(I - 12, () => e.Vague(5.2, 1.7, 15)); chacun(e, I, 2, k => e.Gerbe('goutte', Eau, Face, 7, .17, e.H(k), 1.2, 28, Blanc)); } },
  celsia: { normale: (e, I) => e.A(I, () => { e.Braises(e.H(0), 18, 1.5, Jade); e.Gerbe('goutte', Jade, Face, 4, .14, e.H(0), .9, 24, Feu); }),
    elem: (e, I) => { jette(e, 'bombe', Jade, Feu, .34, I - 14, 14); e.A(I, () => { e.Bouffee(e.H(0), 1, Feu); e.Gerbe('goutte', Feu, Face, 9, .16, e.H(0), 1.3, 28, Or); e.Camera(.05); }); },
    aoe: (e, I) => { for (let k = 0; k < e.N; k++) jette(e, 'bombe', [Jade, Feu, Rose, Or][k % 4], Blanc, .3, I - 16 + 2 * k, 16, k, .8); chacun(e, I, 2, k => { e.Bouffee(e.H(k), .85, Feu); e.Gerbe('goutte', [Jade, Feu, Rose, Or][k % 4], Face, 6, .15, e.H(k), 1.2, 26, Blanc); }); } },
  nivia: { normale: (e, I) => e.A(I, () => e.Gerbe('petale', Glace, Tournoie, 7, .15, e.H(0), 1, 30, Blanc)),
    elem: (e, I) => e.A(I, () => { const c = e.Ci(0); e.Surgit('lotus', Glace, .95, c, 22, Blanc); e.Bouquet(c, 6, .5, 28); e.Gerbe('petale', Glace, Tournoie, 10, .16, e.H(0), 1.3, 34, Rose); e.Eclair(e.H(0), .7, Glace); }),
    aoe: (e, I) => { e.A(6, () => e.Ronde('petale', Glace, Tournoie, 12, .18, e.P(0, 0, 1.2), 1.3, I - 6, 1.5, .6, Rose)); e.A(I - 8, () => e.Pluie('petale', Glace, Tournoie, 18, .2, e.Centre(), 2.1, 28, Rose)); chacun(e, I, 2, k => e.Bouffee(e.H(k), .6, Glace)); } },
  alienor: { normale: (e, I) => e.A(I, () => { e.Braises(e.H(0), 22, 1.6, Or); e.Eclair(e.H(0), .5, Or); }),
    elem: (e, I) => { e.A(I - 14, () => e.Sceau(e.Ci(0), 1.2, 30, Or)); e.A(I, () => { const c = e.Ci(0); e.Surgit('flamme', Feu, 1.3, c, 14, Or); tape(e, 0, .9, Feu); e.Vol('couronne', Or, Debout, .55, 6, 14, () => haut(c, 235), Feu); }); },
    aoe: (e, I) => { e.A(6, () => e.Vol('couronne', Or, Debout, .8, 8, I - 8, () => e.P(0, .1, 2.6), Feu)); chacun(e, I, 2, k => { e.Surgit('flamme', Feu, 1.15, e.Ci(k), 12, Or); e.Bouffee(e.H(k), .8, Feu); }); e.A(I, () => e.Camera(.07)); } },
  cassandre: { normale: (e, I) => { e.A(I - 7, () => e.Fonce('carte', Or, Tournoie, .3, e.P(.1, .4, 1.3), e.H(0), 7, Glace)); e.A(I, () => e.Gerbe('carte', Or, Tournoie, 4, .16, e.H(0), 1, 28, Glace)); },
    elem: (e, I) => { e.A(I - 12, () => { const h = e.H(0); e.Vol('cristal', Glace, Fleche, .6, 12, 0, Arc(haut(h, 360), h, V(0, 0, 0)), Or); }); e.A(I, () => { e.Gerbe('flocon', Glace, Face, 9, .2, e.H(0), 1.2, 30, Or); e.Eclair(e.H(0), .9, Glace); e.Onde(e.Ci(0), 1.5, Glace); }); },
    aoe: (e, I) => { e.A(6, () => e.Ronde('carte', Or, Debout, 8, .32, e.P(0, 0, 1.3), 1.25, I, 1.1, .8, Glace)); e.A(I - 10, () => e.Pluie('cristal', Glace, Fleche, 14, .32, e.Centre(), 2, 22, Or)); chacun(e, I, 2, k => e.Bouffee(e.H(k), .65, Glace)); } },
  lian: { normale: (e, I) => e.A(I, () => { poing(e, 0, .9); e.Gerbe('goutte', Eau, Face, 7, .14, e.H(0), 1, 24, Blanc); }),
    elem: (e, I) => { e.A(6, () => e.Ronde('goutte', Eau, Face, 8, .2, e.P(0, 0, 1.1), .8, I - 6, 1.8, .6, Blanc)); e.A(I, () => { const c = e.Ci(0); e.Surgit('volute', Eau, 1.2, c, 12, Blanc); tape(e, 0, .9, Eau); }); },
    aoe: (e, I) => { e.A(I - 4, () => { e.Onde(e.P(0, 0, 0), 4.4, Eau, 22); e.Camera(.05); }); chacun(e, I, 2, k => { e.Gerbe('goutte', Eau, Face, 8, .16, e.H(k), 1.1, 28, Blanc); e.Bouffee(e.H(k), .6, Eau); }); } },
  sigrid: { normale: (e, I) => e.A(I, () => { e.Gerbe('flocon', Glace, Face, 6, .17, e.H(0), 1, 26, Blanc); e.Camera(.04); }),
    elem: (e, I) => { e.A(I - 14, () => { const h = e.H(0); e.Vol('enclume', Glace, Debout, 1.1, 14, 8, u => haut(h, 300 * (1 - u * u) + 30), Acier); }); e.A(I, () => { tape(e, 0, 1.1, Glace); e.Bouquet(e.Ci(0), 8, .7, 32); e.Camera(.08); }); },
    aoe: (e, I) => { e.A(I - 10, () => e.Pluie('rocher', Glace, Tournoie, 16, .4, e.Centre(), 2.1, 24, Blanc)); chacun(e, I, 2, k => { e.Bouquet(e.Ci(k), 5, .6, 30); e.Poussiere(e.Ci(k), 1.2, Blanc, .8, 32); }); e.A(I, () => e.Camera(.09)); } },
  nadja: { normale: (e, I) => e.A(I, () => { e.Entaille(e.H(0), .8, .6, Foudre); e.Gerbe('jeton', Or, Tournoie, 4, .14, e.H(0), 1, 26, Foudre); }),
    elem: (e, I) => e.A(I, () => { const h = e.H(0); for (const a of [-.9, 0, .9]) e.Foudre(plus(h, V(Math.sin(a) * 120, Math.cos(a) * 60, 90)), h, 8, .35, Foudre); tape(e, 0, .8, Foudre); e.Gerbe('cle', Or, Tournoie, 4, .17, h, 1.1, 28, Foudre); }),
    aoe: (e, I) => { e.A(I - 10, () => e.Pluie('jeton', Or, Tournoie, 20, .2, e.Centre(), 2, 26, Foudre)); chacun(e, I, 2, k => { const h = e.H(k); e.Foudre(haut(h, 400), h, 8, .45, Foudre); }); } },
  ondine: { normale: (e, I) => e.A(I, () => { perles(e, e.H(0), 5, .2); e.Gerbe('goutte', Eau, Face, 6, .14, e.H(0), 1, 24, Blanc); }),
    elem: (e, I) => { e.A(I - 14, () => e.Bulle(e.H(0), .55, 15, Rose, false)); e.A(I, () => { tape(e, 0, .9, Eau); perles(e, e.H(0), 8, .24); }); },
    aoe: (e, I) => { for (const t of [8, 15, 22]) e.A(t, () => e.Onde(e.P(0, 0, 0), 2 + t * .1, Eau, 20)); chacun(e, I - 3, 2, k => { e.Surgit('tentacule', Eau, .8, e.Ci(k), 14, Rose); e.Bouffee(e.H(k), .6, Eau); perles(e, e.H(k), 4, .2); }); } },
  bjorn: { normale: (e, I) => e.A(I, () => { griffes(e, 0, .62); e.Camera(.05); }),
    elem: (e, I) => { e.A(I - 5, () => e.Vol('loup', Glace, Face, 1.1, 5, 7, () => e.H(0, 1.1), Blanc, true)); e.A(I, () => { griffes(e, 0, .85); tape(e, 0, 1.05, Glace); }); },
    aoe: (e, I) => { e.A(I - 8, () => { e.Onde(e.P(0, 0, 0), 4.6, Glace, 24); e.Poussiere(e.P(0, 1, 0), 2, Blanc, .9, 40); e.Pluie('flocon', Glace, Face, 20, .22, e.Centre(), 2.2, 30, Blanc); e.Camera(.08); }); chacun(e, I, 2, k => e.Bouffee(e.H(k), .7, Glace)); } },
  jett: { normale: (e, I) => e.A(I, () => { e.Onde(e.H(0), .8, Foudre, 10); e.Gerbe('eclair', Foudre, Face, 5, .16, e.H(0), 1, 22, Rouge); }),
    elem: (e, I) => { sonne(e, I - 10, 3, Foudre); e.A(I, () => { const h = e.H(0); e.Foudre(e.P(.1, .4, 1.1), h, 10, .6, Foudre); e.Foudre(haut(h, 430), h, 9, .5, Rouge); tape(e, 0, .9, Foudre); }); },
    aoe: (e, I) => { sonne(e, I - 12, 5, Foudre, 1.6); chacun(e, I, 2, k => { const h = e.H(k); e.Foudre(e.P(0, .5, 1.2), h, 8, .4, Foudre); e.Bouffee(h, .6, Foudre); }); e.A(I, () => e.Camera(.09)); } },
};
/* petites choses communes */
function fils(e, k, dur, m) { const h = e.H(k, 1.1); for (const [x, y] of [[-30, 0], [30, 0], [-14, 20], [14, 20]]) e.Foudre(plus(haut(h, 330), V(x, y, 0)), plus(h, V(x * .8, y * .6, -20)), dur, .07, m); e.Vol('mannequin', m, Debout, .3, 6, dur, () => haut(h, 190), Blanc, true); }
function balleVole(e, k, m, t = 1) { const a = e.P(.12, .75, 1.35), b = e.H(k); e.Eclair(a, .45 * t, Or); e.Poussiere(a, .5, Cendre, .6, 22); e.Foudre(a, b, 4, .16 * t, m); e.Impact(b, .6 * t, m); e.Braises(b, 14, 1.6 * t, m, .8, 22); e.Secoue(k, .2); }
function balle(e, I, k, m, t = 1) { e.A(I, () => { balleVole(e, k, m, t); e.Camera(.05 * t); }); e.A(I + 2, () => e.Vol('jeton', Or, Tournoie, .1, 18, 0, Arc(e.P(.15, .3, 1.35), e.P(.8, .1, 0), fois(Haut, .5)), Blanc)); }
function poing(e, k, t, m = Eau) { const p = e.H(k); e.Vol('poing', m, Face, t * .7, 4, 6, u => plus(p, fois(e.Av, -40 * (1 - u))), Blanc, true); e.Impact(p, t, m); e.Onde(p, t * .9, m, 10); }
function perles(e, p, n, t) { e.Gerbe('goutte', Rose, Face, n >> 1, t * .7, p, 1, 26, Blanc); for (let k = 0; k < n; k++) { const a = Al(0, 6.28), r = Al(20, 60); e.Bulle(plus(p, V(Math.cos(a) * r, Math.sin(a) * r, Al(-40, 50))), t * Al(.5, 1), Al(16, 26), k % 2 ? Eau : Rose, false); } }
function griffes(e, k, t) { const p = e.H(k); for (const d of [-20, 0, 20]) e.Entaille(plus(p, fois(e.Dr, d)), .75, t, Glace); e.Gerbe('griffe', Glace, Tournoie, 3, .16, p, 1, 24, Blanc); e.Secoue(k, .2); }
function sonne(e, t, n, m, r = .8) { for (let k = 0; k < n; k++) e.A(t + 3 * k, () => { const p = e.P(0, .5 + .45 * k, 1.1); e.Onde(e.P(0, 0, 0), r, m, 14); /* au-dela de .8 la vague leve une poussiere qui cache le visage */ e.Halo(p, 8, .5 + .12 * k, 1, k % 2 ? Rouge : m); }); }
const petiteFiole = (e, k, I, m) => jette(e, 'bombe', m, Blanc, .3, I - 12, 12, k, .6);
/* les sorts propres : dessines par leur effet, pour qu'un autre perso qui les apprend en Expedition ait le meme dessin */
const SORTS = {
  tournee: (e, I) => { const s = e.P(0, 0, 0); e.A(8, () => e.Sceau(s, 1.4, I + 10, Or)); e.A(I, () => { e.Vol('jeton', Or, Debout, .8, 8, 20, () => e.P(0, .1, 2.7), Foudre); e.Onde(s, 3.4, Or, 20); e.Gerbe('goutte', Or, Face, 14, .18, e.P(0, .2, 1.5), 1.6, 34, Blanc); e.Eclair(e.P(0, .3, 1.5), .8, Or); e.Camera(.04); }); },
  passer: (e, I) => { e.A(I - 9, () => e.Vol('carte', Cendre, Tournoie, .6, 9, 0, Arc(e.P(0, .5, 1.3), e.H(0), fois(Haut, .15)), Or)); e.A(I, () => { tape(e, 0, .9, Or); e.Gerbe('jeton', Or, Tournoie, 9, .18, e.H(0), 1.2, 30); e.Gerbe('rocher', Cendre, Tournoie, 6, .15, e.H(0), 1, 24); }); },
  ficelles: (e, I) => { e.A(6, () => e.Ronde('plume', Blanc, Tournoie, 6, .18, e.P(0, 0, 1.3), .9, I - 4, 1.4, .5, Glace)); e.A(I - 6, () => { fils(e, 0, 22, Glace); e.Sceau(e.Ci(0), 1.1, 26, Glace); }); },
  filRouge: (e, I) => { e.A(I - 1, () => e.Foudre(e.P(.1, .4, 1.4), e.H(0), 12, .12, Rouge)); e.A(I, () => { tape(e, 0, .7, Glace); e.Liens(0, Rouge, 30); e.Gerbe('petale', Rouge, Tournoie, 7, .15, e.H(0), 1, 28, Rose); }); },
  tourner: (e, I) => { e.A(4, () => e.Vol('rouage', Or, Roue, .55, 6, I + 4, () => e.P(0, .35, 1.9), Feu)); e.A(I, () => { const p = e.P(0, .35, 1.9); e.Eclair(p, .7, Or); e.Braises(p, 24, 1.8, Or, .9, 28); e.Onde(e.P(0, 0, 0), 1.5, Feu); }); },
  vider: (e, I) => { for (let k = 0; k < 6; k++) e.A(I + k * 3, () => { balleVole(e, 0, k === 5 ? Rouge : k % 2 ? Or : Feu, k === 5 ? 1.5 : .85); e.Camera(k === 5 ? .09 : .03); }); e.A(I + 16, () => { e.Bouffee(e.H(0), 1, Feu); e.Gerbe('jeton', Or, Tournoie, 6, .11, e.P(.2, .2, 1.1), .8, 30, Blanc); }); },
  maree: (e, I) => { e.A(I - 10, () => e.Ronde('goutte', Eau, Face, 12, .2, e.Ci(0), 1.1, 16, -1.5, .5, Blanc)); e.A(I, () => { const c = e.Ci(0); e.Sceau(c, 1.3, 30, Eau); e.Onde(c, 2, Eau, 20); e.Envol('goutte', Eau, Face, 12, .18, e.H(0), e.P(0, .1, .3), 20, .5, Blanc); e.Secoue(0, .2); }); },
  raz: (e, I) => { e.A(6, () => e.Onde(e.P(0, 0, 0), 2, Eau, 20)); e.A(I - 14, () => e.Vague(2.6, 2.4, 16)); e.A(I, () => { tape(e, 0, 1.5, Eau); e.Gerbe('goutte', Eau, Face, 16, .22, e.H(0), 1.8, 36, Blanc); e.Poussiere(e.Ci(0), 1.8, Blanc, .9, 40); e.Camera(.1); }); },
  lancer: (e, I) => { petiteFiole(e, 0, I - 3, Jade); petiteFiole(e, 0, I, Feu); petiteFiole(e, 0, I + 3, Rose); e.A(I, () => { e.Bouffee(e.H(0), .9, Feu); e.Gerbe('goutte', Jade, Face, 8, .17, e.H(0), 1.3, 28, Blanc); e.Secoue(0, .2); e.Camera(.05); }); e.A(I + 3, () => e.Gerbe('cristal', Blanc, Tournoie, 6, .11, e.H(0), 1, 24, Jade)); },
  boire: (e, I) => e.A(I, () => { const c = e.Ci(0); e.Vol('goutte', Jade, Face, .7, 7, 14, () => haut(c, 215), Blanc); e.Aura(0, Jade); e.Envol('coeur', Rouge, Face, 6, .18, haut(c, 20), haut(c, 190), 26, .6, Blanc); }),
  cueillir: (e, I) => e.A(I, () => { const c = e.Ci(0); e.Vol('rose', Glace, Debout, .75, 7, 14, () => haut(c, 210), Rose); e.Gerbe('petale', Rose, Tournoie, 12, .17, haut(c, 120), 1.2, 36, Glace); e.Aura(0, Jade); }),
  redoux: (e, I) => { const s = e.P(0, 0, 0); e.A(6, () => e.Vol('soleil', Or, Face, .9, 8, I + 8, () => e.P(0, .1, 2.9), Rose)); e.A(I, () => { e.Onde(s, 4.2, Jade, 24); for (let k = 0; k < 7; k++) { const a = k * .9; e.Surgit('lotus', k % 2 ? Glace : Rose, .5, plus(s, V(Math.cos(a) * 130, Math.sin(a) * 130, 0)), 24, Blanc); } e.Pluie('petale', Rose, Tournoie, 16, .17, s, 2, 34, Glace); }); },
  couronner: (e, I) => { e.A(I - 10, () => { const c = e.Ci(0); e.Vol('couronne', Or, Debout, .8, 10, 22, u => haut(c, 330 - 110 * u), Feu); }); e.A(I, () => { const c = e.Ci(0); e.Eclair(haut(c, 210), .8, Or); e.Sceau(c, 1.3, 32, Or); e.Braises(haut(c, 200), 26, 1.8, Or, .6, 34); e.Bulle(haut(c, 95), 1.15, 28, Or, false); }); },
  volontes: (e, I) => { e.A(8, () => e.Vol('carte', Or, Debout, .7, 8, I - 14, () => e.P(0, .5, 1.9), Feu)); e.A(I - 5, () => e.Foudre(e.P(0, .5, 1.7), e.H(0), 9, .4, Feu)); e.A(I, () => { tape(e, 0, 1, Feu); e.Surgit('flamme', Feu, 1.2, e.Ci(0), 12, Or); e.Vol('couronne', Or, Debout, .5, 5, 12, () => haut(e.Ci(0), 230), Rouge); }); },
  prophetie: (e, I) => { e.A(I - 12, () => e.Ronde('carte', Or, Debout, 5, .3, e.Ci(0), .95, 26, 1, .9, Glace)); e.A(I, () => { const c = e.Ci(0); e.Vol('astrolabe', Or, Face, .9, 8, 18, () => haut(c, 225), Glace); e.Sceau(c, 1.25, 32, Or); e.Eclair(haut(c, 110), .7, Glace); }); },
  malheur: (e, I) => { e.A(I - 8, () => e.Fonce('carte', Ombre, Tournoie, .45, e.P(0, .5, 1.4), e.H(0), 8, Rouge)); e.A(I, () => { const c = e.Ci(0); tape(e, 0, .7, Glace); e.Vol('corbeau', Ombre, Face, .8, 8, 16, u => haut(c, 190 + 30 * u), Rouge, true); e.Sceau(c, 1.2, 30, Ombre); e.Gerbe('plume', Ombre, Tournoie, 8, .18, e.H(0), 1.1, 34, Rouge); }); },
  paume: (e, I) => { e.A(I - 14, () => e.Ronde('goutte', Eau, Face, 10, .18, e.P(0, .2, 1.1), .55, 13, 2, .3, Blanc)); e.A(I, () => { poing(e, 0, 1.3); tape(e, 0, 1.1, Eau); e.Gerbe('volute', Eau, Face, 6, .24, e.H(0), 1.4, 28, Blanc); e.Camera(.07); }); },
  balayage: (e, I) => { e.A(I - 3, () => { const p = haut(e.Ci(0), 30); e.Entaille(p, 1.57, 1, Eau); e.Poussiere(e.Ci(0), 1, Blanc, .7, 28); }); e.A(I, () => { tape(e, 0, .7, Eau); e.Onde(e.Ci(0), 1.9, Eau, 16); e.Gerbe('goutte', Eau, Face, 8, .15, haut(e.Ci(0), 30), 1.2, 26, Blanc); }); },
  muraille: (e, I) => { const s = e.P(0, .9, 0); e.A(I - 3, () => { for (let k = -2; k <= 2; k++) e.Surgit('mur', Glace, 1, plus(s, fois(e.Dr, k * 95)), 26, Blanc); }); e.A(I, () => { e.Onde(e.P(0, 0, 0), 3.4, Glace, 20); e.Poussiere(s, 2, Blanc, .8, 36); e.Gerbe('flocon', Glace, Face, 12, .18, haut(s, 110), 1.8, 34, Blanc); e.Camera(.08); }); },
  eclats: (e, I) => { e.A(4, () => e.Ronde('cristal', Glace, Fleche, 12, .32, e.P(0, 0, 1.2), 1.1, I - 10, 1.3, .6, Blanc)); for (let k = 0; k < 8; k++) e.A(I - 7 + k, () => e.Fonce('cristal', Glace, Fleche, .42, plus(e.P(Al(-.9, .9), .2, Al(1, 2.3)), V(0, 0, 0)), e.H(0, Al(.7, 1.3)), 7, Blanc)); e.A(I, () => { tape(e, 0, 1.3, Glace); e.Bouquet(e.Ci(0), 9, .8, 32); e.Camera(.08); }); },
  troc: (e, I) => { e.A(I - 9, () => { e.Vol('jeton', Or, Tournoie, .34, 9, 0, Arc(e.P(0, .5, 1.3), e.H(0), fois(Haut, .7)), Foudre); e.Vol('bouclier_fendu', Foudre, Tournoie, .45, 14, 0, Arc(e.H(0), e.P(0, .4, 1.3), fois(Haut, 1)), Or); }); e.A(I, () => { tape(e, 0, .8, Foudre); e.Gerbe('jeton', Or, Tournoie, 7, .15, e.H(0), 1.1, 28); }); },
  racket: (e, I) => { e.A(I, () => { e.Entaille(e.H(0), -.7, .8, Foudre); tape(e, 0, .8, Foudre); e.Envol('epee', Or, Fleche, 3, .3, e.H(0), e.P(0, .1, 1.2), 16, .4, Foudre); e.Envol('jeton', Or, Tournoie, 7, .15, e.H(0), e.P(0, .1, 1), 18, .5, Blanc); }); },
  bulle: (e, I) => { e.A(I - 12, () => { const a = e.P(0, .5, 1.3), b = haut(e.Ci(0), 95); for (let k = 0; k < 5; k++) e.Bulle(plus(a, fois(plus(b, fois(a, -1)), k / 5)), .14 + .05 * k, 13, k % 2 ? Rose : Eau, false); }); e.A(I, () => { const c = haut(e.Ci(0), 95); e.Bulle(c, 1.35, 28, Eau, false); e.Onde(e.Ci(0), 1.9, Eau, 20); perles(e, c, 8, .2); }); },
  tourbillon: (e, I) => { e.A(I - 10, () => { const c = e.Ci(0); e.Tornade(c, 2.1, .9, 30, Eau); e.Ronde('goutte', Eau, Face, 14, .2, c, .95, 28, 3, 1.7, Blanc); }); e.A(I, () => { tape(e, 0, .9, Eau); e.Onde(e.Ci(0), 2, Eau, 20); }); },
  hiberner: (e, I) => { const s = e.P(0, 0, 0); e.A(8, () => e.Pluie('flocon', Glace, Face, 18, .2, s, 1.1, 34, Blanc)); e.A(I, () => { e.Vol('lune', Or, Face, .9, 10, 26, () => e.P(.2, .1, 2.7), Blanc); e.Bouquet(s, 8, .55, 40); e.Poussiere(s, 1.5, Blanc, .9, 44); e.Sceau(s, 1.4, 36, Glace); }); },
  taniere: (e, I) => { const s = e.P(0, 0, 0); e.A(I, () => { for (const [x, t] of [[-130, .8], [-65, 1.15], [0, 1.35], [65, 1.15], [130, .8]]) e.Surgit('rocher', Glace, t * .8, plus(s, plus(fois(e.Dr, x), fois(e.Av, -70))), 28, Blanc); e.Onde(s, 3.4, Glace, 22); e.Poussiere(s, 2, Blanc, .8, 40); e.Vol('loup', Glace, Face, 1, 8, 16, () => e.P(0, -.2, 2.6), Blanc, true); e.Camera(.07); }); },
  bis: (e, I) => { sonne(e, I - 6, 3, Foudre); e.A(I, () => { const c = e.Ci(0); e.Aura(0, Foudre); e.Onde(c, 1.8, Or, 18); e.Ronde('eclair', Foudre, Face, 8, .2, c, .9, 26, 1.6, 1, Rouge); e.Vol('tambour', Rouge, Debout, .55, 6, 14, () => haut(c, 225), Or); }); },
  solo: (e, I) => { sonne(e, 8, 4, Rouge); e.A(I, () => { const h = e.H(0); for (const x of [-60, 0, 60]) e.Foudre(plus(e.P(0, .5, 1.2), fois(e.Dr, x * .4)), plus(h, fois(e.Dr, x * .3)), 10, .4, x ? Foudre : Rouge); tape(e, 0, 1, Foudre); e.Gerbe('eclair', Foudre, Face, 9, .2, h, 1.3, 26, Rouge); e.Camera(.07); }); },
};
/* rend vrai si le dessin est fait ici */
export function partitionQuatorze(e, clip, eff, I) {
  if (SORTS[eff]) { SORTS[eff](e, I); return true; }
  const t = TOUCHES[e.Nom]; if (!t) return false; const c = ATELIER[e.Nom].Coups[clip]; e.EcrireAtelier(clip, c?.[0] ?? 12, !!c?.[1], ATELIER[e.Nom].Arme); t[clip]?.(e, c[0]); return true;
}
/* les petits gestes de combat.js : un passif, une fin d'effet, un coup repete */
export const GESTES = {
  paie: e => { e.Gerbe('jeton', Or, Tournoie, 9, .18, e.H(0), 1.1, 30); e.Gerbe('rocher', Cendre, Tournoie, 5, .13, e.H(0), 1, 24); e.Impact(e.H(0), .6, Or); },
  bis: (e, M, m) => { e.Dechaine(0, .9, m); e.Impact(e.H(0), .8, m); e.Gerbe('eclair', Foudre, Face, 5, .17, e.H(0), 1, 22, Rouge); },
  pantin: e => fils(e, 0, 14, Glace),
  eclate: e => { const c = haut(e.Ci(0), 95); e.Eclair(c, .9, Eau); e.Gerbe('goutte', Eau, Face, 14, .18, c, 1.5, 32, Blanc); perles(e, c, 6, .18); e.Onde(e.Ci(0), 2, Eau, 18); },
  bulleCoup: e => { const c = haut(e.Ci(0), 95); e.Onde(c, 1.1, Eau, 10); e.Gerbe('goutte', Eau, Face, 6, .14, c, 1.2, 24, Blanc); e.Bulle(c, 1.4, 10, Blanc, false); },
  fleur: e => { const c = e.Ci(0); e.Vol('lotus', Glace, Debout, .6, 7, 14, () => haut(c, 215), Rose); e.Gerbe('petale', Rose, Tournoie, 7, .15, haut(c, 190), .9, 30, Glace); },
  fane: e => e.Gerbe('petale', Cendre, Tournoie, 7, .15, haut(e.Ci(0), 150), .9, 34, Glace),
  couronne: e => { const c = e.Ci(0); e.Vol('couronne', Or, Debout, .8, 8, 24, () => haut(c, 230), Feu); e.Aura(0, Or); e.Braises(haut(c, 200), 24, 1.8, Or, .7, 34); },
  annonce: e => { const c = e.Ci(0); e.Vol('astrolabe', Or, Face, .9, 7, 18, () => haut(c, 225), Glace); e.Gerbe('carte', Or, Tournoie, 6, .18, haut(c, 160), 1.1, 32, Glace); e.Onde(c, 1.8, Or); },
  etoiles: e => { const c = e.Ci(0); e.Ronde('eclair', Or, Face, 4, .3, haut(c, 100), .9, 26, 1.5, .4, Eau); e.Aura(0, Eau); e.Eclair(haut(c, 110), .9, Or); },
  etoile: e => { const p = haut(e.Ci(0), 200); e.Eclair(p, .45, Eau); e.Braises(p, 10, 1, Eau, .5, 20); },
  reveil: e => { const c = e.Ci(0); e.Onde(c, 2.4, Glace, 18); e.Vol('loup', Glace, Face, 1.2, 5, 12, () => haut(c, 170), Blanc, true); e.Bouquet(c, 6, .6, 24); e.Camera(.08); },
  fiole: (e, M, m) => { const c = e.Ci(0); e.Vol('goutte', m, Face, .45, 6, 12, () => haut(c, 220), Blanc); e.Halo(haut(c, 220), 18, .5, 1, m); },
  ambiance: e => { const c = e.Ci(0); e.Onde(c, 1.4, Foudre, 14); e.Gerbe('eclair', Foudre, Face, 5, .15, haut(c, 150), 1, 22, Rouge); },
};
export const REAC_MAT = { EXPLOSION: 'Feu', 'ÉLECTROCUTION': 'Foudre', GEL: 'Glace', 'CHOC THERMIQUE': 'Rouge', VAPEUR: 'Blanc', AURORE: 'Jade' };
/* ce qui reste visible tant que l'effet dure. Q : voir etats() de combat.js */
export function poserQuatorze(e, Q) {
  if (!Q) return; const O = f => () => plus(e.O, f()), tient = (objet, m, pose, t, f, acc) => e.Vol(objet, m, pose, t, 1e9, 0, O(f), acc);
  const ronde = (objet, m, n, t, r, z, acc, v = .03) => { for (let i = 0; i < n; i++) tient(objet, m, Face, t, () => { const a = e.F * v + 6.2832 * i / n; return V(Math.cos(a) * r, Math.sin(a) * r, z + 5 * Math.sin(e.F * .09 + i)); }, acc); };
  if (Q.bulle) { const K = e.Carte('M_FX_Bulle', Eau, e.O, 1e9, 1.4, 1.45, 2, 'SM_Bulle'), P = Pal(Eau).P; K.Suivi = O(() => V(0, 0, 95)); K.Age0 = .35; K.Env = [[0, 1], [1, 1]]; K.Tourne = .01; K.bMarque = true; [0, .35, .7, 1.1].forEach((a, i) => K.M?.SetVectorParameterValue('C' + i, [...P[i + 1].slice(0, 3), a])); }
  if (Q.dort) tient('lune', Or, Face, .42, () => V(0, 0, 232 + 6 * Math.sin(e.F * .05)), Blanc);
  if (Q.couronne) tient('couronne', Or, Debout, .42, () => V(0, 0, 226 + 4 * Math.sin(e.F * .07)), Feu);
  if (Q.pantin) for (const x of [-22, 22]) tient('fleche', Glace, Debout, .2, () => V(x, 0, 232 + 5 * Math.sin(e.F * .08 + x)), Rose);
  if (Q.augure) ronde('carte', Or, 2, .22, 62, 130, Glace);
  if (Q.malheur) ronde('carte', Ombre, 2, .24, 62, 150, Rouge, -.035);
  if (Q.fleur) ronde(Q.fleur === 3 ? 'lotus' : 'petale', Q.fleur === 3 ? Rose : Glace, Q.fleur, .18, 52, 40, Blanc, .018);
  if (Q.kata) ronde('soleil', Q.kata > 3 ? Or : Eau, Q.kata, .2, 66, 165, Blanc, Q.kata > 3 ? .07 : .03);
  if (Q.ambi) ronde('eclair', Foudre, Q.ambi, .17, 68, 60, Rouge, .05);
  if (Q.ardoise) ronde('jeton', Or, Q.ardoise, .2, 64, 35, Cendre, .025);
  Q.fioles?.forEach((n, i) => tient('goutte', EMat[REAC_MAT[n]] ?? Jade, Face, .24, () => { const a = e.F * .03 + Math.PI * i; return V(Math.cos(a) * 60, Math.sin(a) * 60, 120); }, Blanc));
}

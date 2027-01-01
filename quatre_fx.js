/* Zahir, Ottilie, Acheron et Nyx : leurs armes et les effets de leurs sorts. Ecrit a la main pour le web, comme joker_fx.js. */
import { LAMES, ATELIER, AURAS } from './partitions.js';
import { EMat, EVol, V, Arc, Al, Haut, fois, plus } from './outils_fx.js';
const { Or, Blanc, Eau, Feu, Foudre, Glace, Jade } = EMat, { Face, Debout, Roue, Tournoie } = EVol;
LAMES.zahir = [['Arme_R_0', [0, -17.3, 0], [0, -108, 0]]];
LAMES.ottilie = [['Arme_R_0', [0, -16, 0], [0, -102, 0]], ['Arme_L_0', [0, -10, 0], [0, -64, 0]]];
LAMES.acheron = [['Arme_R_0', [0, -58, 0], [0, -106, 0]]];
LAMES.nyx = [['Arme_R_0', [0, -18, 0], [0, -41, 0]], ['Arme_R_0', [0, 18, 0], [0, 41, 0]]];
Object.assign(AURAS, { zahir: { G: 10, C1: 'Or', C2: 'Feu' }, ottilie: { G: 9, C1: 'Foudre', C2: 'Or' }, acheron: { G: 18, C1: 'Jade', C2: 'Eau' }, nyx: { G: 2, C1: 'Or', C2: 'Glace' } });
/* image de l'impact et contact : les memes que dans l'animation (anim_impacts.json) */
ATELIER.zahir = { E: 'Feu', Arme: 'Lame', Coups: { normale: [20, true], elem: [32, false], aoe: [30, false], distorsion: [34, false], vole: [22, false] } };
ATELIER.ottilie = { E: 'Foudre', Arme: 'Double', Coups: { normale: [14, true], elem: [29, false], aoe: [32, false], retour: [38, false], fige: [17, false] } };
ATELIER.acheron = { E: 'Eau', Arme: 'Lourde', Coups: { normale: [22, true], elem: [33, false], aoe: [36, false], traversee: [42, false], barque: [28, false] } };
ATELIER.nyx = { E: 'Feu', Arme: 'Double', Coups: { normale: [22, true], elem: [23, false], aoe: [32, false], crepuscule: [14, true], couronne: [29, false] } };
export const SECOND = 11; /* Crepuscule : images entre ses deux coups */
const haut = (p, z) => plus(p, V(0, 0, z)), chacun = (e, I, pas, f) => { for (let k = 0; k < e.N; k++) e.A(I + pas * k, () => f(k)); };
/* la signature de chacun, en plus du dessin de son arme */
const TOUCHES = {
  zahir: { normale: (e, I) => e.A(I, () => { e.Braises(e.H(0), 22, 1.6, Or, .9, 30); e.Gerbe('sablier', Or, Tournoie, 3, .17, e.H(0), .9, 28, Feu); }),
    elem: (e, I) => { const z = e.P(0, .2, 3.0); e.A(6, () => e.Vol('soleil', Or, Face, 1.05, 8, Math.max(1, I - 20), u => haut(z, 60 * (u - 1)), Feu)); e.A(I - 6, () => e.Vol('soleil', Or, Face, 1.05, 6, 0, Arc(z, e.H(0), fois(Haut, .3)), Feu)); e.A(I, () => e.Eclair(e.H(0), .8, Or)); },
    aoe: (e, I) => e.A(I - 4, () => { e.Pluie('sablier', Or, Tournoie, 12, .22, e.Centre(), 1.8, 26, Feu); e.Braises(haut(e.Centre(), 60), 40, 2.6, Or, 1, 40, .4, 1.2); }) },
  ottilie: { normale: (e, I) => e.A(I, () => e.Gerbe('rouage', Or, Tournoie, 5, .15, e.H(0), 1, 26, Foudre)),
    elem: (e, I) => { e.A(I - 20, () => { e.Sceau(e.Ci(0), 1.3, 34, Foudre); e.Ronde('eclair', Foudre, Face, 12, .17, haut(e.Ci(0), 215), .75, 22, .5, 0, Blanc); }); for (const k of [0, 3, 6]) e.A(I + k, () => { const h = e.H(0); e.Foudre(haut(h, 430), h, 8, .5, Foudre); }); e.A(I, () => e.Gerbe('rouage', Or, Tournoie, 7, .17, e.H(0), 1.2, 30, Foudre)); },
    aoe: (e, I) => { e.A(4, () => e.Ronde('rouage', Or, Roue, 6, .34, e.P(0, 0, 1.3), 1.25, I, 1.6, .5, Foudre)); chacun(e, I + 4, 3, k => { const h = e.H(k); e.Foudre(haut(h, 420), h, 9, .5, Foudre); }); } },
  acheron: { normale: (e, I) => e.A(I, () => e.Gerbe('goutte', Eau, Face, 9, .15, e.H(0), 1.1, 26, Blanc)),
    elem: (e, I) => { e.A(I - 10, () => e.Vague(1.2, 1.1, 12)); e.A(I + 1, () => { for (const [x, y] of [[-32, 10], [30, 16], [4, -26]]) e.Surgit('tentacule', Jade, .75, plus(e.Ci(0), V(x, y, 0)), 16, Blanc, true); }); },
    aoe: (e, I) => { e.A(8, () => e.Ronde('crane', Jade, Face, 6, .30, e.P(0, 0, 1.3), 1.2, I - 8, 1, .8, Blanc)); chacun(e, I - 4, 2, k => e.Fonce('crane', Jade, Face, .42, e.P(0, .2, 2.4), e.H(k), 10, Blanc, true)); } },
  nyx: { normale: (e, I) => { e.A(12, () => { e.Entaille(e.H(0), .6, .62, Feu); e.Eclair(e.H(0), .3, Or); e.Secoue(0, .1); }); e.A(I, () => e.Entaille(e.H(0), -.6, .6, Glace)); },
    elem: (e, I) => e.A(I, () => { e.Vol('soleil', Or, Roue, .62, 4, 9, u => plus(e.H(0), fois(e.Dr, -34 * u)), Feu); e.Vol('lune', Glace, Roue, .62, 4, 9, u => plus(e.H(0), fois(e.Dr, 34 * u)), Blanc); }),
    aoe: (e, I) => { const jour = e.E === Feu; e.A(I - 12, () => e.Pluie(jour ? 'soleil' : 'lune', jour ? Or : Glace, Tournoie, 16, .26, e.Centre(), 2, 24, jour ? Feu : Blanc)); } },
};
/* les sorts propres : dessines par leur effet, pour qu'un autre perso qui les apprend en Expedition ait le meme dessin */
const SORTS = {
  distorsion: (e, I) => { const p = e.P(0, .1, 2.75), sol = e.P(0, 0, 0); e.A(6, () => { e.Vol('sablier', Or, Debout, .85, 8, I - 12, () => p, Feu); e.Sceau(sol, 1.3, I, Or); });
    e.A(I, () => { e.Vol('sablier', Or, Roue, 1.15, 10, 22, () => p, Feu); e.Eclair(p, .9, Or); e.Onde(sol, 3.4, Or, 20); e.Sceau(sol, 2.6, 30, Or); e.Braises(p, 30, 2.4, Or, 1, 34); e.Camera(.05); }); e.A(I + 6, () => e.Onde(sol, 4.4, Or, 22)); },
  vole: (e, I) => { e.A(I, () => { e.Eclair(e.H(0), .5, Or); e.Secoue(0, .15); e.Halo(e.H(0), 14, .8, 1, Feu); }); for (let k = 0; k < 6; k++) e.A(I + 1 + k * 1.5, () => e.Vol('sablier', Or, Tournoie, .17, 13, 0, Arc(plus(e.H(0), V(Al(-20, 20), Al(-20, 20), Al(-30, 40))), e.P(-.15, .35, 1.25), fois(Haut, Al(.3, .9))), Feu)); e.A(I + 14, () => { const p = e.P(-.15, .35, 1.25); e.Eclair(p, .5, Or); e.Braises(p, 14, 1.2, Or); }); },
  retour: (e, I) => { const c = e.Ci(0); e.A(6, () => { e.Sceau(c, 1.25, I + 12, Foudre); e.Ronde('rouage', Or, Roue, 5, .34, haut(c, 95), .95, I - 2, -2.2, .7, Foudre); }); e.A(I - 10, () => e.Ronde('eclair', Foudre, Face, 12, .15, haut(c, 110), .8, 14, -1, 0, Blanc)); e.A(I, () => { e.Eclair(haut(c, 100), .8, Foudre); e.Onde(c, 1.8, Foudre); e.Aura(0, Foudre); }); },
  fige: (e, I) => { const c = e.Ci(0); e.A(I - 8, () => e.Ronde('eclair', Foudre, Face, 12, .17, haut(c, 105), .95, 24, .25, 0, Blanc)); e.A(I, () => { e.Bulle(haut(c, 95), 1.2, 30, Or, false); e.Sceau(c, 1.3, 32, Or); e.Vol('rouage', Or, Face, .9, 4, 26, () => haut(c, 235), Foudre); e.Eclair(haut(c, 100), .8, Foudre); e.Onde(c, 1.6, Or); e.Camera(.05); }); },
  traversee: (e, I) => { const ici = e.P(0, 0, 0), c = e.Ci(0); e.A(4, () => { e.Sceau(ici, 1.4, I + 8, Jade); e.Ronde('crane', Jade, Face, 7, .27, haut(ici, 90), 1.1, I, 1.4, 1, Blanc); }); e.A(I - 14, () => e.Halo(haut(ici, 90), 24, 1.2, 1.2, Jade));
    e.A(I - 4, () => e.Vol('jeton', Or, Tournoie, .4, 12, 0, Arc(e.P(0, .3, 1.3), haut(c, 110), fois(Haut, 1.1)))); e.A(I + 8, () => { e.Eclair(haut(c, 110), 1, Jade); e.Onde(c, 2.2, Eau); e.Sceau(c, 1.3, 34, Jade); for (const [x, y] of [[-46, 0], [46, 8], [0, 44]]) e.Surgit('tentacule', Jade, .7, plus(c, V(x, y, 0)), 14, Blanc, true); }); },
  barque: (e, I) => { const c = e.Ci(0); e.A(I - 8, () => { e.Onde(c, 1.7, Eau, 18); e.Poussiere(c, 1.5, Blanc, .9, 40); }); e.A(I, () => { e.Bulle(c, 1.15, 34, Eau, true); e.Ronde('volute', Blanc, Face, 6, .36, haut(c, 60), 1, 34, .6, .4, Eau); e.Gerbe('goutte', Eau, Face, 8, .14, haut(c, 40), 1.1, 26, Blanc); }); },
  crepuscule: (e, I, el) => { const un = el === 'Glace' ? Glace : Feu, deux = un === Feu ? Glace : Feu, coup = (k, m, an) => e.A(k, () => { e.E = m; e.Entaille(e.H(0), an, .95, m); e.Bouffee(e.H(0), .55, m); e.Eclair(e.H(0), .6, m); e.Vol(m === Feu ? 'soleil' : 'lune', m === Feu ? Or : Glace, Face, .7, 5, 8, () => haut(e.H(0), 70), m === Feu ? Feu : Blanc); e.Secoue(0, .2); e.Camera(.05); }); e.Trainees(4, I + 2, un, 9); e.Trainees(I + 2, I + SECOND + 3, deux, 9); coup(I, un, .7); if (!el) coup(I + SECOND, deux, -.7); /* en combat, le second coup suit sa propre reaction : combat.js l'appelle avec second() */ },
  couronne: (e, I) => { const jour = e.E !== Glace, p = e.P(0, .95, 1.25), m = jour ? Feu : Glace; e.A(I - 12, () => e.Halo(p, 16, 1, 1.3, jour ? Or : Glace)); e.A(I - 3, () => e.Vol(jour ? 'soleil' : 'lune', jour ? Or : Glace, Roue, .9, 4, 0, Arc(p, e.H(0), fois(Haut, .1)), jour ? Feu : Blanc));
    e.A(I, () => { e.Foudre(p, e.H(0), 9, .5, jour ? Or : Glace); e.Dechaine(0, 1.15, m); e.Impact(e.H(0), 1.1, m); e.Secoue(0, .22); e.Camera(.06); }); if (!jour) e.A(I + 6, () => e.Envol('coeur', EMat.Rouge, Face, 6, .18, e.H(0), e.P(0, .1, 1.2), 14, .5)); },
};
/* rend vrai si le dessin est fait ici */
export function partitionQuatre(e, clip, eff, I, el) {
  if (SORTS[eff]) { SORTS[eff](e, I, el); return true; }
  const t = TOUCHES[e.Nom]; if (!t) return false; const c = ATELIER[e.Nom].Coups[clip]; e.EcrireAtelier(clip, c?.[0] ?? 12, !!c?.[1], ATELIER[e.Nom].Arme); t[clip]?.(e, c[0]); return true;
}
export const second = (e, el) => { const m = EMat[el], p = e.H(0); e.E = m; e.Entaille(p, -.7, .95, m); e.Bouffee(p, .55, m); e.Eclair(p, .6, m); e.Vol(el === 'Feu' ? 'soleil' : 'lune', el === 'Feu' ? Or : Glace, Face, .7, 5, 8, () => haut(p, 70), el === 'Feu' ? Feu : Blanc); e.Secoue(0, .2); };
/* passifs */
export const piecesMort = e => { e.Gerbe('jeton', Or, Tournoie, 7, .19, haut(e.H(0), 40), 1, 32); e.Vol('crane', Jade, Face, .5, 14, 10, u => haut(e.H(0), 60 + 70 * u), Blanc, true); e.Sceau(e.Ci(0), 1.1, 24, Jade); };
export const astre = (e, el) => { const jour = el === 'Feu'; e.Vol(jour ? 'soleil' : 'lune', jour ? Or : Glace, Face, .8, 10, 20, u => haut(e.H(0), 110 + 30 * u), jour ? Feu : Blanc); e.Eclair(haut(e.H(0), 130), .6, jour ? Feu : Glace); e.Onde(e.Ci(0), 1.3, jour ? Feu : Glace); };

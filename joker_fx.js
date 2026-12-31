/* Joker, le seul perso ecrit pour le web : sa canne-epee et ses effets de pieces. Ecrit a la main, contrairement a partitions.js. */
import { LAMES, ATELIER } from './partitions.js';
import { EMat, EVol, V, Arc, Haut, fois, plus } from './outils_fx.js';
LAMES.joker = [['Arme_R_0', [0, -15.3, 0], [0, -95.8, 0]]];
ATELIER.joker = { E: 'Or', Arme: 'Lame', Coups: { normale: [18, true], elem: [25, false], perce: [17, true], double: [52, false], pioche: [30, false], tapis: [17, false] } };
const ROUE = [['Feu', 'flamme'], ['Eau', 'goutte'], ['Foudre', 'eclair'], ['Glace', 'flocon']], { Or, Blanc, Acier } = EMat;
export function partitionJoker(e, clip) {
  const I = ATELIER.joker.Coups[clip]?.[0]; if (!I) return; const pieces = (nb, pos, r = 1) => e.Gerbe('jeton', Or, EVol.Tournoie, nb, .17, pos, r, 30);
  if (clip === 'normale') { e.EcrireAtelier('normale', I, true, 'Lame'); e.A(I + 1, () => pieces(9, e.H(0))); }
  else if (clip === 'elem') { /* la roue des quatre elements tourne au-dessus de lui, celui qui sort part sur la cible */
    const tete = e.P(0, .1, 2.5), tire = ROUE.findIndex(r => EMat[r[0]] === e.E); e.EcrireAtelier('elem', I, false, 'Lame');
    ROUE.forEach(([el, objet], k) => e.A(2, () => e.Vol(objet, EMat[el], EVol.Face, .36, I - 8, 0, u => { const a = Math.PI * (.5 * (k - tire) + 4 * (1 - (1 - u) ** 2)) + Math.PI / 2; return plus(tete, plus(fois(e.Dr, Math.cos(a) * 58), V(0, 0, Math.sin(a) * 40))); })));
    if (tire >= 0) e.A(I - 6, () => { e.Eclair(plus(tete, V(0, 0, 40)), .5, e.E); e.Vol(ROUE[tire][1], e.E, EVol.Face, .7, 6, 0, Arc(plus(tete, V(0, 0, 40)), e.H(0), fois(Haut, .5))); });
    e.A(I, () => pieces(8, e.H(0), 1.1)); }
  else if (clip === 'perce') { e.EcrireAtelier('normale', I, true, 'Lame'); e.A(I, () => { e.Lance(e.Pointe(), e.H(0), 4, .5, 0, Acier); e.Vol('bouclier_fendu', Acier, EVol.Face, .6, 8, 14, u => plus(e.H(0), V(0, 0, 60 + 40 * u))); }); e.A(I + 5, () => e.Envol('jeton', Or, EVol.Tournoie, 10, .16, e.H(0), e.P(0, .3, 1.2), 14, .5)); }
  else if (clip === 'double') { /* la piece monte, tourne et retombe : le resultat s'affiche juste apres */
    const main = e.P(.3, .45, 1.25); e.A(12, () => { e.Eclair(main, .3, Or); e.Vol('jeton', Or, EVol.Tournoie, .55, I - 14, 2, u => plus(main, V(0, 0, 640 * u * (1 - u)))); }); e.A(I - 2, () => { e.Eclair(main, .5, Or); e.Onde(e.P(0, 0, 0), 1.2, Or); }); }
  else if (clip === 'pioche') { e.A(4, () => e.Ronde('carte', Blanc, EVol.Face, 6, .34, e.P(0, 0, 1.2), 1.0, I, 1.2, .9, Or)); e.A(I, () => { const p = e.P(-.15, .25, 2.2); e.Eclair(p, .6, Or); e.Vol('carte', Blanc, EVol.Face, .8, 5, 24, () => p, Or); e.Sceau(e.P(0, 0, 0), 1.1, 24, Or); pieces(8, e.P(0, 0, 1.2), 1.2); }); }
  else { e.A(I - 4, () => e.Sceau(e.P(0, 0, 0), 1.6, 40, Or)); e.A(I, () => { e.Eclair(e.P(0, .1, 1.3), .8, Or); e.Onde(e.P(0, 0, 0), 2, Or); e.Aura(0, Or); e.Pluie('jeton', Or, EVol.Tournoie, 36, .2, e.P(0, 0, 0), 1.8, 36); e.Camera(.06); }); }
}
export const pieces = (e, nb, r = 1.2) => e.Gerbe('jeton', Or, EVol.Tournoie, nb, .19, e.H(0), r, 34);

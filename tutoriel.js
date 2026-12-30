// Le tutoriel du PC (TutoCombat) : neuf tours ecrits, puis le joueur finit le combat.
export const EQ_TUTO = [['Scarlet', 'Shinji', 'Akatsuki', 'Elizabeth'], ['Marlo', 'Neva']], ETAGE_TUTO = { multPV: .7, multAtk: .35, ennemis: EQ_TUTO[1], ia: 0 };
// qui, action (-1 attaque, 0 premier sort), sur qui, element au sol avant, phrase
export const ETAPES = [
  ['Scarlet', -1, 'Marlo', null, 'Clique ATTAQUE, puis deux fois sur l’ennemi.'], ['Scarlet', 0, 'Marlo', null, 'Lance ton SORT de feu. Regarde le sol.'], ['Shinji', 0, 'Marlo', 'Feu', 'La foudre sur le feu : ça explose !'],
  ['Marlo', 0, 'Scarlet', 'Foudre', 'Attention : l’ennemi se sert de TA foudre.'], ['Akatsuki', 0, 'Marlo', 'Eau', 'La glace sur l’eau : l’ennemi gèle et jouera plus tard.'],
  ['Scarlet', 0, 'Neva', 'Glace', 'Le feu sur la glace : le prochain coup fera DOUBLE.'], ['Elizabeth', 0, 'Neva', 'Feu', 'L’eau sur le feu : la vapeur cache ton équipe.'], ['Marlo', -1, 'Scarlet', 'Eau', 'L’ennemi frappe dans la vapeur : moitié moins de dégâts.'], ['Elizabeth', 0, 'Marlo', 'Eau', 'Même élément que le sol : il se vide. Plus rien ne réagit !']];
export const SUITE_TUTO = 'À toi de jouer : gagne le combat !';
// avant chaque etape : la bonne personne joue, le sol est le bon, et personne ne peut mourir
export function preparerEtape(E, i) { const [qui, , , sol] = ETAPES[i], p = E.persos.find(x => x.cle === qui); for (const x of E.persos) { x.provoque = null; x.init = Math.min(x.init, 60); } p.init = 200; p.pc = Math.max(p.pc, 20); const change = E.sol !== sol; E.sol = sol; E.tuto = true; return change; }
export const coupEcrit = (E, i) => { const t = ETAPES[i]; return t && { s: t[1], c: E.persos.find(p => p.cle === t[2]).id, qui: E.persos.find(p => p.cle === t[0]).id }; };

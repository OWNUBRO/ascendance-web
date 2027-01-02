// Le Chateau du PC : 50 etages, un boss tous les 5 (ChateauDonnees.cpp). Memes ennemis, memes nombres, memes textes.
// FORCE est mesuree sur PC : changer les stats, les passifs ou les reactions demande de la remesurer.
export const NB = 50, ECART = 5;
const FORCE = [1.25, 1.25, 1.34, 1.57, 1.33, 1.15, 1.19, 1.17, 1.63, 1.61, 1.44, 1.32, 1.30, 1.41, 1.34, 1.46, 1.39, 1.45, 1.20, 2.01, 1.39, .99, 1.28, 1.35, 1.30, 1.75, 1.67, 1.34, 1.31, 1.99, 1.36, 1.46, 1.61, 1.91, 1.40, 1.40, 1.21, 1.11, 1.38, 1.94, 1.52, 1.30, 1.61, 1.57, 1.84, 1.67, 1.55, 1.74, 1.45, 2.42];
const COURBE = [[1, 1], [4, 5], [5, 8], [10, 15], [20, 28], [30, 40], [40, 50]];
const NOMBOSS = ['prisme', 'horloger', 'sorciere', 'colosse', 'jumeaux', 'marionnettiste', 'vampire', 'reine', 'miroir', 'roi'], MODIF = ['', 'vitesse', 'attaque', 'defense', 'bouclier', 'regeneration', 'meme'];
export const niveauConseille = n => { for (let i = 1; i < COURBE.length; i++) { const [a, x] = COURBE[i - 1], [b, y] = COURBE[i]; if (n <= b) return Math.round(x + (y - x) * (n - a) / (b - a)); } return 50; };
export const doublonsConseilles = n => n <= 40 ? 0 : n >= NB ? 5 : 2 + Math.floor((n - 41) / 3);
export const flux = graine => { let g = graine >>> 0; const F = new Float32Array(1), I = new Uint32Array(F.buffer); const f = () => { g = (Math.imul(g, 196314165) + 907633515) >>> 0; I[0] = 0x3F800000 | (g >>> 9); return F[0] - 1; }, de = n => Math.trunc(f() * n); de.f = f; return de; }; // FRandomStream d'Unreal : le meme tirage
const lus = {}, WEB = ['Joker', 'Zahir', 'Ottilie', 'Acheron', 'Nyx', 'Anton', 'Colombe', 'Calixte', 'Thalia', 'Celsia', 'Nivia', 'Alienor', 'Cassandre', 'Lian', 'Sigrid', 'Nadja', 'Ondine', 'Bjorn', 'Jett'];
export function etage(N, D) {
  if (lus[N]) return lus[N];
  const de = flux(N * 7919 + 17), boss = N % ECART === 0 ? NOMBOSS[N / ECART - 1] : '', force = FORCE[N - 1], niveau = niveauConseille(N), rar = n => D.persos[n].rarete;
  const E = { n: N, boss, niveau, doublons: doublonsConseilles(N), bonus: niveau - 1, multPV: (1 + .006 * (niveau - 1)) * force, multAtk: 1 + .5 * (force - 1), tours: boss ? 45 : 30, gemmes: boss ? 300 + 20 * N : 50 + 5 * N, tickets: boss ? 1 : 0, parEtoile: 30 + 2 * N, choix: N % 10 ? '' : N === NB ? 'SSR' : 'SR', mod: '', ennemis: [],
    ia: N <= 5 ? 0 : N <= 15 ? 60 : N <= 30 ? 200 : 400, decor: N % 5 ? ['ruines', 'jardin', 'givre', 'abysses', 'braise'][Math.floor((N - 1) / 10) % 5] : 'trone' };
  /* Joker et les quatre persos du web ne sont pas tires : les etages restent ceux du PC */
  const ordre = D.ordre.filter(n => !WEB.includes(n)); let pool = ordre.filter(n => (N > 25 || (N > 10 ? rar(n) !== 'SSR' : rar(n) === 'R'))); const PB = ordre.filter(n => rar(n) !== 'R'), piocher = L => { const n = L.splice(de(L.length), 1)[0]; pool = pool.filter(x => x !== n); E.ennemis.push(n); };
  if (boss) { piocher(PB); if (boss === 'jumeaux') piocher(PB); for (let k = boss === 'jumeaux' ? 1 : 2; k--;) piocher(pool); }
  else {
    if (N > 10) { E.mod = MODIF[1 + de(6)]; if (E.mod === 'meme') { const L = ['Eau', 'Feu', 'Foudre', 'Glace'].map(el => pool.filter(n => D.persos[n].el === el)).filter(x => x.length >= 4); if (L.length) pool = L[de(L.length)]; else E.mod = 'attaque'; } }
    for (let k = 0; k < 4; k++) piocher(pool);
  }
  return lus[N] = E;
}
export const MODS = { vitesse: ['augmenteVitesse', 'Ennemis +25 % Vitesse'], attaque: ['augmenteAttaque', 'Ennemis +20 % Attaque'], defense: ['garde', 'Ennemis +30 % Défense'], bouclier: ['bouclier', 'Les ennemis commencent avec un bouclier de 20 % de leurs PV'], regeneration: ['AURORE', 'Les ennemis régénèrent 4 % de leurs PV à chaque tour'], meme: ['meme', 'Ennemis tous du même élément'] };
// [nom, ce qu'il met en valeur, ce qu'il fait, comment le battre]
export const BOSS = {
  prisme: ['LE PRISME', 'Réactions élémentaires', 'Carapace : subit -75 % de dégâts, sauf sur les coups qui déclenchent une réaction. Remet son élément au sol tous les 2 tours.', 'Regarde l\'élément au sol, puis lance un sort d\'un autre élément.'],
  horloger: ['L\'HORLOGER', 'Initiative et vitesse', 'Sentence : compte à rebours de 4 tours, puis un coup de zone à 30 % des PV max. Un Gel le recule de 2, un Ralentissement de 1. Un sort du même élément que le sol l\'avance de 1.', 'Ralentis-le, gèle son initiative, ou tue-le avant la fin du compte.'],
  sorciere: ['LA SORCIÈRE DES MARAIS', 'Debuffs', 'Chaque tour, pose un debuff sur toute ton équipe, et 2 si personne n\'a posé un autre élément au sol. +4 % de dégâts par debuff.', 'Pose un autre élément au sol avant chacun de ses tours : le vider ne suffit pas. Purifie ton équipe.'],
  colosse: ['LE COLOSSE', 'Burst', 'Charge sismique sur 2 tours. Inflige-lui 35 % de ses PV max pendant la charge pour le faire s\'effondrer, sinon il frappe très fort. Il casse le sol en commençant, et un coup qui réagit compte double.', 'Garde tes plus gros coups pour la fenêtre de charge.'],
  jumeaux: ['LES JUMEAUX', 'Priorité de cible et zone', 'Un de feu, un de glace : tant que son élément est au sol, un jumeau subit -70 % de dégâts. Si l\'un meurt, l\'autre le relève à 50 % de ses PV deux tours plus tard.', 'Mets de l\'eau ou de la foudre au sol, abaisse les deux en même temps et achève-les ensemble.'],
  marionnettiste: ['LE MARIONNETTISTE', 'Lien et protection', 'Chaque tour, il attache 2 de tes persos : la moitié des dégâts subis par l\'un est copiée sur l\'autre. Une réaction coupe le fil.', 'Garde un sort qui réagit pour couper le fil juste après l\'avoir vu apparaître.'],
  vampire: ['LE VAMPIRE DE MANA', 'Économie de PC', 'Draine 25 PC à chacun de tes persos par tour. Il a soif d\'un élément : s\'il est au sol à son tour, il le boit et se soigne de 10 %.', 'Regarde l\'élément au-dessus de lui et laisse-en un autre au sol.'],
  reine: ['LA REINE DES ESSAIMS', 'Zone et invocations', 'Invoque 2 larves tous les 2 tours. Chaque larve vivante lui donne -15 % de dégâts subis et porte l\'élément du sol.', 'Une réaction de l\'élément opposé détruit les larves : Feu contre Eau, Foudre contre Glace.'],
  miroir: ['LE MIROIR', 'Variété d\'équipe', 'Il renvoie ta dernière réaction, et la refaire lui fait -70 %. -8 % de dégâts par coup déjà reçu du même attaquant, jusqu\'à -60 %.', 'Change d\'attaquant et de réaction à chaque fois.'],
  roi: ['LE ROI DU CHÂTEAU', 'Tout', 'Trois phases : la Carapace du Prisme jusqu\'à 66 % de PV, la Sentence de l\'Horloger jusqu\'à 33 %, puis il invoque des larves et s\'enrage. Il change le sol à chaque phase.', 'Tout ce que le Château t\'a appris.'],
};

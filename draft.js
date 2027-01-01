// La draft du PC (DraftManager.cpp) : bannir, proteger, puis composer chacun son tour. Aucun affichage ici.
// L'IA essaie chaque choix, joue la suite de la draft au mieux des deux cotes, et garde le meilleur (modele de draft_ia.json, refait avec l'IA maitre le 2027-01-01).
export const MIN = 8;
export function creerDraft(D, IA, moi, elle, noms = ['JOUEUR 1', 'IA'], alea = Math.random, avis = null) { // avis(A, B) : IA maitre, ce que vaut l'equipe A contre l'equipe B
  const T = D.ordre.filter(n => D.persos[n].jouable), C = [moi, elle], n = Math.min(moi.length, elle.length), nb = Math.min(3, Math.max(1, n - 6)), seq = [], X = { seq, i: 0, bans: [[], []], prot: [[], []], eq: [[], []], noms, nbBans: nb, nbProt: nb - 1 }; // bans[c] : les bans SUBIS par le cote c
  for (let k = 0; k < nb; k++) { seq.push(['ban', 0], ['ban', 1]); if (k < nb - 1) seq.push(['prot', 0], ['prot', 1]); } for (let k = 0; k < 4; k++) seq.push(['pick', 0], ['pick', 1]);
  const val = {}; { const s = n => { const p = D.persos[n]; return p.pv * .3 + p.pc * .2 + p.atk * 1.6 + p.def * 1.3 + p.vit * 1.1 + 35; }, L = T.map(s), m = L.reduce((a, b) => a + b, 0) / L.length, e = Math.max(1, Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / L.length)); for (const x of T) val[x] = IA.I[x] ?? .3 * (s(x) - m) / e; }
  const paire = (a, b) => IA.S[a + '|' + b] ?? IA.S[b + '|' + a] ?? 0, contre = (a, b) => IA.C[a + '|' + b] ?? -(IA.C[b + '|' + a] ?? 0);
  const force = (A, B) => { let s = 0; for (const a of A) s += val[a]; for (const b of B) s -= val[b]; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) s += paire(A[i], A[j]); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) s -= paire(B[i], B[j]); for (const a of A) for (const b of B) if (a !== b) s += contre(a, b); return s; };
  const legaux = (S, [q, c]) => q === 'ban' ? C[1 - c].filter(x => !S.bans[1 - c].includes(x) && !S.prot[1 - c].includes(x)) : q === 'prot' ? C[c].filter(x => !S.bans[c].includes(x) && !S.prot[c].includes(x)) : C[c].filter(x => !S.bans[c].includes(x) && !S.eq[c].includes(x));
  const poser = (S, [q, c], x) => (q === 'ban' ? S.bans[1 - c] : q === 'prot' ? S.prot[c] : S.eq[c]).push(x), copie = S => ({ bans: S.bans.map(a => [...a]), prot: S.prot.map(a => [...a]), eq: S.eq.map(a => [...a]) });
  const suite = (S, i) => { for (; i < seq.length; i++) { const E = seq[i], c = E[1]; let b = null, m = -1e9; for (const x of legaux(S, E)) { const v = E[0] === 'pick' ? force([...S.eq[c], x], S.eq[1 - c]) : val[x]; if (v > m) { m = v; b = x; } } if (b) poser(S, E, b); } };
  return Object.assign(X, {
    etape: () => seq[X.i], fini: () => X.i >= seq.length, possede: (c, x) => C[c].includes(x),
    raison(x) { if (X.fini()) return ''; const [q, c] = seq[X.i]; if (!C[q === 'ban' ? 1 - c : c].includes(x)) return q === 'ban' ? 'PAS CHEZ L\'ADVERSAIRE' : 'NON POSSÉDÉ'; const v = q === 'ban' ? 1 - c : c; if (X.bans[v].includes(x)) return q === 'ban' ? 'DÉJÀ BANNI' : 'BANNI'; if (q !== 'pick' && X.prot[v].includes(x)) return q === 'ban' ? 'PROTÉGÉ' : 'DÉJÀ PROTÉGÉ'; return q === 'pick' && X.eq[c].includes(x) ? 'DÉJÀ PRIS' : ''; },
    phrase() { if (X.fini()) return 'Draft terminée'; const [q, c] = seq[X.i], j = noms[c]; return q === 'ban' ? `${j}  -  BANNISSEZ un personnage à l'adversaire` : q === 'prot' ? `${j}  -  PROTÉGEZ un de vos personnages (anti-ban)` : `${j}  -  COMPOSEZ votre équipe  (${X.eq[c].length + 1}/4)`; },
    choisir(x) { if (X.fini() || X.raison(x)) return false; poser(X, seq[X.i], x); X.i++; return true; },
    ia() { const E = seq[X.i], c = E[1], N = legaux(X, E).map(x => { const S = copie(X); poser(S, E, x); suite(S, X.i + 1); return [(avis || force)(S.eq[c], S.eq[1 - c]), x]; }).sort((a, b) => b[0] - a[0]); let k = 1; while (k < N.length && N[0][0] - N[k][0] < .05) k++; return N[Math.floor(alea() * k)][1]; },
  });
}

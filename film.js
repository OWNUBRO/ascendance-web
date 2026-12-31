// Le film d'invocation (CineInvocation.cpp) : lame de lumiere, eclair blanc fendu, ombre, puis le perso.
import { $, esc, nb, lame, carte, COULRA, ROLES, COULE } from './ui.js';
import { charger } from './persos3d.js';
import { son, voix, musique } from './son.js';
const RANG = { R: 0, SR: 1, SSR: 2 }, dormir = ms => new Promise(r => setTimeout(r, ms));
export function creerFilm({ D, V, F, S }) {
  const z = $('#film'); let appui = null, saute = false, saut = null, sauter = null, lance = -1; const armer = () => { saute = false; saut = new Promise(r => { sauter = () => { saute = true; r(null); }; }); }, ou = x => Promise.race([x, saut]); /* PASSER coupe aussi une attente de chargement */ const d = n => D.persos[n], rar = r => d(r.n).rarete;
  z.addEventListener('click', e => { if (e.target.closest('.passer')) { sauter?.(); son('son_retour', .5); } const f = appui; appui = null; f?.(); });
  addEventListener('keydown', e => { if (document.body.dataset.ecran !== 'film' || z.classList.contains('bilan')) return; if (e.key === 'Escape') sauter?.(); if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); const f = appui; appui = null; f?.(); } });
  const attendre = ms => new Promise(r => { appui = r; if (ms) setTimeout(() => { if (appui === r) appui = null; r(); }, ms); });
  const etat = r => r.vedette ? 'TA VEDETTE EST LÀ !' : r.neuf ? 'NOUVEAU' : r.rendu ? `PASSIF AU MAXIMUM  ·  +${r.rendu} GEMMES` : `DOUBLON ${r.dup}/5  ·  PASSIF +${r.dup * 10} %`;
  async function reveler(r, i, nbT) {
    const p = d(r.n), q = p.rarete, c = COULRA[q]; V.mode = ''; const X = await ou(V.un(r.n, { ou: .3, mot: p.nom.toUpperCase(), el: q, geste: '', silhouette: true }).catch(() => null)); if (saute) return; if (!X) V.vider(); /* modele introuvable : le nom s'affiche quand meme */ S.vue = V; const num = nbT > 1 ? `<div class="num">${i + 1} / ${nbT}</div>` : '', pass = `<div class="passer">${lame('', 'PASSER', { h: 5, t: 2, cls: 'n' })}</div>`;
    z.innerHTML = `<div class="coupe"><i></i><i></i></div><div class="haute"></div><div class="basse"></div>${num}${pass}`; if (X?.clips.aoe) X.jouer('aoe', { fondu: 0 }); son(q === 'SSR' ? 'son_cartessr' : q === 'SR' ? 'son_cartesr' : 'son_carte', .8); await attendre(q === 'R' ? 520 : 900);
    if (!saute && X) { X.u.uTeinte.value.setScalar(1); X.u.uFlash.value = 1; V.fx.secousse = q === 'SSR' ? .5 : .2; V.fx.eclats(X.racine.position.clone().setY(1), p.el, q === 'SSR' ? 30 : 14); son('son_impact', .5); }
    if (X) X.u.uTeinte.value.setScalar(1); const conf = q === 'SSR' || r.vedette ? 46 : r.neuf ? 18 : 0;
    z.innerHTML = `<div class="haute"></div><div class="basse"></div>${num}${pass}${Array.from({ length: conf }, (_, k) => `<i class="cf" style="left:${Math.random() * 100}%;--x:${(Math.random() - .5) * 20}vw;background:${['#ffcf1a', '#ece5d6', '#2f8fe0', '#ff4a2e', '#b26bff'][k % 5]};animation-delay:${Math.random() * .7}s"></i>`).join('')}<div class="nomf" style="--cr:${c}"><u>${q}</u><em style="color:${COULE[p.el]}">${ROLES[p.role][1].toUpperCase()}  ·  ${p.el.toUpperCase()}</em><h2>${esc(p.nom)}</h2><b>${etat(r)}</b><p>« ${esc(p.mots?.[0] || '')} »</p></div><div class="suite">${matchMedia('(pointer:coarse)').matches ? 'TOUCHE' : 'CLIQUE'} POUR CONTINUER</div>`;
    voix(r.n, 'invoc', true); await dormir(250); if (!saute) await attendre(0);
  }
  function bilan(R, encore) {
    S.vue = F.page; F.humeur([1, .624, .01]); z.className = 'bilan'; const n = f => R.filter(f).length, rendu = R.reduce((s, r) => s + (r.rendu || 0), 0), t = [[n(r => r.neuf), 'NOUVEAU', 'X'], [n(r => rar(r) === 'SSR'), 'SSR', ''], [n(r => rar(r) === 'SR'), 'SR', '']].filter(x => x[0]).map(([k, s, p]) => `${k} ${s}${p && k > 1 ? p : ''}`), titre = [...t, rendu ? `+${nb(rendu)} GEMMES` : ''].filter(Boolean).join('  /  ') || 'PASSIFS RENFORCÉS', e = encore();
    const L = [...R].sort((a, b) => RANG[rar(b)] - RANG[rar(a)] || b.neuf - a.neuf); z.innerHTML = `<div class="bl"><h2>${titre}</h2><div class="dix">${L.map((r, k) => carte(D, r.n, { coin: r.vedette ? 'VEDETTE' : r.neuf ? 'NOUVEAU' : r.rendu ? `+${r.rendu} GEMMES` : `DOUBLON ${r.dup}/5`, cc: r.neuf ? '#ffcf1a' : '#c4bcad' }).replace('style="', `style="--k:${k};`)).join('')}</div><div class="lg">${lame('', '‹&nbsp; RETOUR', { h: 6.4, t: 2.4, cls: 'n fr' })}${lame('', 'ENCORE', { sous: e.t, h: 8, t: 3, cls: 'or fe', off: !!e.r, aide: e.r })}</div></div>`;
    return new Promise(r => { $('.fr', z).onclick = () => { son('son_retour', .6); r(false); }; $('.fe', z).onclick = () => { if (e.r) return son('son_erreur', .5); son('son_confirmation', .6); r(true); }; });
  }
  async function film(R, encore) {
    armer(); z.className = ''; z.innerHTML = `<div class="haute"></div><div class="basse"></div><div class="passer">${lame('', 'PASSER', { h: 5, t: 2, cls: 'n' })}</div>`; document.body.dataset.ecran = 'film'; musique('mus_invocation'); const prets = Promise.all([...new Set(R.map(r => r.n))].map(n => charger(n).catch(() => null)));
    F.u.uRang.value = Math.max(...R.map(r => RANG[rar(r)])); F.u.uT.value = 0; lance = 0; S.vue = F.film; son('son_invocationlance', .8); await attendre(2020); lance = -1; F.u.uT.value = 2.02; const att = setTimeout(() => z.insertAdjacentHTML('beforeend', '<div class="suite" role="status">CHARGEMENT…</div>'), 400); await ou(prets); clearTimeout(att);
    for (let i = 0; i < R.length && !saute; i++) await reveler(R[i], i, R.length); if (saute && R.length === 1) { armer(); await reveler(R[0], 0, 1); }
    return R.length > 1 ? bilan(R, encore) : false;
  }
  return { film, avancer(dt) { if (lance >= 0) { lance += dt; F.u.uT.value = Math.min(2.02, lance); } } };
}

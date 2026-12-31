// Compte commun avec le jeu PC : meme pseudo, meme mot de passe. La sauvegarde web a sa propre table (profils_web) : elle ne touche jamais a celle du PC.
const DOMAINE = 'joueurs.ascendance.app', JSON_ = { 'Content-Type': 'application/json' };
export function pseudoFaux(s) { return s.length < 2 ? 'Ton pseudo doit faire au moins 2 caractères.' : s.length > 16 ? 'Ton pseudo doit faire 16 caractères maximum.' : /^[A-Za-z0-9_-]+$/.test(s) ? '' : 'Pseudo : lettres sans accent, chiffres, _ et - seulement.'; }
function erreurDe(code, c) {
  const e = c?.error_code || '', m = c?.msg || c?.error_description || c?.message || '';
  if (!code) return 'Serveur injoignable. Vérifie ta connexion internet puis réessaie.';
  if (e === 'user_already_exists' || /already registered/.test(m)) return 'Ce pseudo est déjà pris.'; if (e === 'invalid_credentials' || /Invalid login/.test(m)) return 'Pseudo ou mot de passe incorrect.';
  if (e === 'weak_password' || /Password should/.test(m)) return 'Mot de passe trop faible : 6 caractères minimum.'; if (code === 429) return 'Trop d’essais, attends une minute.'; return code >= 500 ? 'Le serveur a un souci. Réessaie dans un instant.' : `Erreur serveur ${code}`;
}
export function creerCompte(relais, stock, appel = (...a) => fetch(...a)) {
  let s = null, jeton = '', enRoute = null; try { s = JSON.parse(stock.getItem('session') || 'null'); } catch { /* session abimee : on se reconnecte */ }
  const garder = () => stock.setItem('session', JSON.stringify(s));
  async function brut(verbe, chemin, corps, tetes = {}) {
    try { const r = await appel(relais.url + chemin, { method: verbe, headers: { apikey: relais.cle, ...JSON_, ...tetes }, body: corps && JSON.stringify(corps), signal: AbortSignal.timeout(12000) }); const t = await r.text(); let c = null; try { c = JSON.parse(t); } catch { /* reponse vide */ } return { ok: r.ok, code: r.status, c }; } catch { return { ok: false, code: 0 }; }
  }
  async function ouvrir(chemin, corps) { const r = await brut('POST', chemin, corps); if (!r.ok || !r.c?.access_token) return { ok: false, code: r.code, erreur: erreurDe(r.code, r.c) }; jeton = r.c.access_token; s = { r: r.c.refresh_token, id: r.c.user.id, base: s?.id === r.c.user.id ? s.base : 0, envoi: s?.id === r.c.user.id ? s.envoi : 0 }; garder(); return { ok: true }; }
  const rafraichir = () => enRoute ||= ouvrir('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.r }).then(r => { if (!r.ok && r.code >= 400 && r.code < 429) K.oublier(); return r; }).finally(() => { enRoute = null; });
  async function avec(verbe, chemin, corps, tetes) { if (!s) return { ok: false, code: 401 }; if (!jeton) { const q = await rafraichir(); if (!q.ok) return q; } const f = () => brut(verbe, chemin, corps, { ...tetes, Authorization: 'Bearer ' + jeton }); let r = await f(); if (r.code === 401) { const q = await rafraichir(); if (!q.ok) return q; r = await f(); } return r.ok ? r : { ...r, erreur: erreurDe(r.code, r.c) }; }
  const fusion = { Prefer: 'resolution=merge-duplicates,return=minimal' }, id = p => p.trim().toLowerCase() + '@' + DOMAINE;
  const K = {
    get actif() { return !!relais?.url; }, get connecte() { return !!s; }, get id() { return s?.id; }, get base() { return s?.base || 0; }, set base(v) { if (s) { s.base = v; garder(); } }, get envoi() { return s?.envoi || 0; }, set envoi(v) { if (s) { s.envoi = v; garder(); } },
    inscrire: (p, mdp) => ouvrir('/auth/v1/signup', { email: id(p), password: mdp }), connecter: (p, mdp) => ouvrir('/auth/v1/token?grant_type=password', { email: id(p), password: mdp }), oublier() { s = null; jeton = ''; stock.setItem('session', 'null'); },
    async lire() { const r = await avec('GET', `/rest/v1/profils_web?id=eq.${s?.id}&select=pseudo,sauvegarde,quand`); return r.ok ? { ok: true, ligne: r.c[0] } : { ...r, absente: r.code === 404 }; },
    ecrire: p => avec('POST', '/rest/v1/profils_web', { id: s?.id, pseudo: p.pseudo, sauvegarde: p, quand: p.quand }, fusion),
    classement: () => avec('GET', '/rest/v1/ladder?select=id,pseudo,puissance,equipe&order=puissance.desc&limit=100'),
    classer: (pseudo, puissance, equipe) => avec('POST', '/rest/v1/ladder', { id: s?.id, pseudo, puissance, equipe, maj: new Date().toISOString() }, fusion),
  }; return K;
}
// Garde le navigateur et le serveur d'accord. Si un autre appareil a joue entre-temps, c'est sa partie qui reste.
export function creerSynchro(P, K, { occupe = () => false, change = () => {} } = {}) {
  let minuteur = 0, file = Promise.resolve();
  async function accorder() {
    if (!K.connecte || P.p.compte !== K.id || occupe()) return { ok: false }; const r = await K.lire(); if (!r.ok) { plusTard(20000); return r; } if (occupe()) return { ok: false };
    const q = +r.ligne?.quand || 0; if (r.ligne && q === K.envoi) K.base = q; /* notre propre envoi, dont la reponse s'est perdue : ce n'est pas un autre appareil */ if (r.ligne && q !== K.base) { P.remplacer(r.ligne.sauvegarde); K.base = q; change(); return { ok: true, change: true }; }
    const n = P.p.quand; if (n !== q || !r.ligne) { K.envoi = n; const w = await K.ecrire(structuredClone(P.p)); if (!w.ok) { plusTard(20000); return w; } K.base = n; if (P.p.quand !== n) plusTard(3000); } return { ok: true };
  }
  const maintenant = () => file = file.then(accorder, accorder), plusTard = ms => { clearTimeout(minuteur); minuteur = setTimeout(maintenant, ms); minuteur?.unref?.(); };
  P.surChange(() => { if (K.connecte && P.p.quand !== K.base) plusTard(3000); });
  return { maintenant,
    // apres SE CONNECTER ou CREER MON COMPTE : la partie du compte, sinon celle de ce navigateur si elle n'est a personne, sinon une neuve
    async entrer(pseudo) { const r = await K.lire(); if (!r.ok && !r.absente) { K.oublier(); return r; } let neuf = false;
      if (r.ligne) { P.remplacer(r.ligne.sauvegarde); K.base = +r.ligne.quand; } else { if (!P.p.cree || P.p.compte && P.p.compte !== K.id) { P.remplacer({}); P.commencer(pseudo); neuf = true; } P.p.compte = K.id; P.p.pseudo = pseudo; P.sauver(); maintenant(); } return { ok: true, neuf, absente: r.absente }; },
    async sortir() { const r = await maintenant(); if (!r.ok) return r; K.oublier(); P.remplacer({}); return r; } };
}

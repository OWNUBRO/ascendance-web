// Faux serveur de comptes pour les essais : memes routes et memes droits que Supabase (schema.sql et web.sql). Rien ne part sur le vrai.
export function fauxServeur() {
  const C = {}, J = {}, R = {}, T = { profils_web: {}, ladder: {} }; let n = 0; const S = { T, table: true, panne: false, expirer() { for (const k in J) delete J[k]; } };
  const session = id => { const a = 'a' + ++n, r = 'r' + n; J[a] = id; R[r] = id; return { access_token: a, refresh_token: r, user: { id } }; };
  S.repondre = (verbe, url, tetes, b) => { const u = new URL(url, 'http://x'), g = u.searchParams.get('grant_type'), t = u.pathname.split('/').pop(); if (!tetes.apikey) return [401, {}];
    if (t === 'signup') { if (C[b.email]) return [422, { error_code: 'user_already_exists' }]; C[b.email] = { id: 'u' + ++n, m: b.password }; return [200, session(C[b.email].id)]; }
    if (g === 'password') { const c = C[b.email]; return c && c.m === b.password ? [200, session(c.id)] : [400, { error_code: 'invalid_credentials' }]; }
    if (g === 'refresh_token') { const id = R[b.refresh_token]; delete R[b.refresh_token]; return id ? [200, session(id)] : [400, {}]; }
    const id = J[(tetes.Authorization || tetes.authorization || '').slice(7)]; if (!id) return [401, {}]; if (!T[t] || t === 'profils_web' && !S.table) return [404, { code: 'PGRST205' }];
    if (verbe === 'GET') return [200, Object.values(T[t]).filter(l => t === 'ladder' || l.id === id && 'eq.' + id === u.searchParams.get('id'))]; if (b.id !== id) return [403, { code: '42501' }]; T[t][id] = structuredClone(b); return [201, null]; };
  S.appel = async (url, o) => { if (S.panne) throw new Error('coupure'); const [code, c] = S.repondre(o.method, url, o.headers, o.body && JSON.parse(o.body)); return { ok: code < 300, status: code, text: async () => c ? JSON.stringify(c) : '' }; }; return S;
}

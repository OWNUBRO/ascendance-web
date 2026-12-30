// PvP par code. Seules les decisions voyagent ; chaque cote calcule le meme combat (regles.js).
// Rien ne se perd : chaque message fiable est numerote, garde, et renvoye tant que l'autre ne l'a pas recu.
// Temps en PvP, en millisecondes : par action (a zero : attaque simple) et au total par joueur (a zero : defaite).
export const TEMPS = { action: 30000, total: 300000 };
// Le temps depense voyage avec chaque coup : les deux cotes comptent pareil. Rend vrai si ce joueur n'a plus de temps.
export function depenser(horloges, camp, ms) { horloges[camp] -= Number.isFinite(ms) ? Math.min(TEMPS.action, Math.max(0, Math.round(ms))) : TEMPS.action; return horloges[camp] <= 0; }
export const VERSION = 1, ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const nouveauCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => ALPHABET[x % ALPHABET.length]).join('');
export const nettoyer = s => s.toUpperCase().split('').filter(c => ALPHABET.includes(c)).slice(0, 5).join('');
export const empreinte = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
export const signature = e => { let h = 7; for (const c of JSON.stringify([e.rng, e.sol, e.tour, e.brume, e.persos.map(p => [p.pv, p.pc, p.init, p.bouclier])])) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

export class Lien {
  // canal = { envoyer(objet) } ; appeler recevoir(objet) a chaque message. memoire = etat garde pour reprendre apres une coupure.
  constructor({ canal, hote, nom, memoire, garder = () => {}, version = VERSION }) {
    Object.assign(this, { canal, hote, garder, version, id: Math.random().toString(36).slice(2, 10), pair: null, nom, nomPair: '', sortis: [], entres: [], retard: {}, luMoi: 0, luPair: 0, vu: 0, etat: 'attente' }, memoire);
    this.attentes = []; this.quand = () => {}; this.emote = () => {}; if (this.pair) this.etat = 'relie';
  }
  #sauver() { this.garder({ id: this.id, pair: this.pair, nomPair: this.nomPair, sortis: this.sortis, entres: this.entres }); }
  // battement regulier : dit ce que j'ai recu, l'autre renvoie ce qui manque
  battre() { this.canal.envoyer({ de: this.id, pour: this.pair, k: 'sync', hote: this.hote, nom: this.nom, v: this.version, recu: this.entres.length }); }
  envoyer(k, d) { this.sortis.push({ k, d }); this.luMoi = this.sortis.length; this.#sauver(); this.#poster(this.sortis.length - 1); }
  volant(k, d) { if (this.pair) this.canal.envoyer({ de: this.id, pour: this.pair, k, d }); }
  #poster(i) { if (this.pair) this.canal.envoyer({ de: this.id, pour: this.pair, k: 'msg', n: i, m: this.sortis[i] }); }
  recevoir(o) {
    if (!o || typeof o !== 'object' || o.de === this.id || typeof o.de !== 'string') return;
    if (o.k === 'plein') { if (o.pour === this.id && !this.pair) this.#passer('plein'); return; }
    if (!this.pair) {
      if (o.k !== 'sync' || !!o.hote === this.hote) return; if (o.v !== this.version) return this.#passer('version');
      if (!this.hote && o.pour && o.pour !== this.id) return; // la place est deja prise
      if (this.hote || o.pour === this.id) { this.pair = o.de; this.#sauver(); this.#passer('relie'); this.battre(); } else return this.battre();
    }
    if (o.de !== this.pair) { if (this.hote && o.k === 'sync' && !o.hote) this.canal.envoyer({ de: this.id, pour: o.de, k: 'plein' }); return; }
    if (o.pour !== null && o.pour !== undefined && o.pour !== this.id) return;
    this.vu = Date.now(); if (typeof o.nom === 'string') this.nomPair = o.nom.slice(0, 14);
    if (o.k === 'sync') { const r = Math.max(0, o.recu | 0); for (let i = r; i < Math.min(this.sortis.length, r + 30); i++) this.#poster(i); if (o.pour !== this.id) this.battre(); }
    else if (o.k === 'emote') this.emote(o.d | 0);
    else if (o.k === 'msg' && Number.isInteger(o.n) && o.n >= this.entres.length && o.n < this.entres.length + 50 && o.m) {
      this.retard[o.n] = o.m; while (this.retard[this.entres.length]) { const m = this.retard[this.entres.length]; delete this.retard[this.entres.length]; this.entres.push(m); }
      this.#sauver(); this.#reveiller();
    }
  }
  #passer(e) { this.etat = e; this.quand(e); }
  #reveiller() { const A = this.attentes; this.attentes = []; A.forEach(f => f()); }
  // mon prochain message deja envoye avant une coupure, ou null s'il faut me demander
  deja(k) { const m = this.sortis[this.luMoi]; if (m && m.k === k) { this.luMoi++; return m.d; } return null; }
  // prochain message de l'autre ; un abandon passe devant tout
  async prochain(k) { for (;;) { const m = this.entres[this.luPair]; if (m) { if (m.k === 'abandon') throw new Error('abandon'); this.luPair++; if (m.k !== k) throw new Error('desordre'); return m.d; } if (this.ferme) throw new Error('ferme'); await new Promise(r => this.attentes.push(r)); } }
  aRejouer() { return this.sortis.length - this.luMoi + this.entres.length - this.luPair; }
  fermer() { this.ferme = true; this.#reveiller(); }
}
export const reprendre = m => ({ ...m, luMoi: 0, luPair: 0 });

// ---------- transports
export function canalLocal(code, recu) { const b = new BroadcastChannel('ascendance-' + code); b.onmessage = m => recu(m.data); return { envoyer: o => b.postMessage(o), fermer: () => b.close(), ouvert: () => true }; }
export function canalRelais({ url, cle }, code, recu) { // Supabase Realtime, reconnexion automatique
  const sujet = 'realtime:web-' + code; let ws = null, pret = false, ref = 0, fini = false, essai = 0, file = [];
  const dire = (topic, event, payload) => ws?.readyState === 1 && ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref) }));
  const ouvrir = () => { if (fini) return; ws = new WebSocket(`${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${cle}&vsn=1.0.0`);
    ws.onopen = () => dire(sujet, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } });
    ws.onmessage = m => { let j; try { j = JSON.parse(m.data); } catch { return; } if (j.topic !== sujet) return; if (j.event === 'phx_reply' && j.payload?.status === 'ok' && !pret) { pret = true; essai = 0; file.splice(0).forEach(emettre); } else if (j.event === 'phx_error' || j.event === 'phx_close') ws.close(); else if (j.event === 'broadcast') recu(j.payload?.payload); };
    ws.onclose = () => { pret = false; if (!fini) setTimeout(ouvrir, Math.min(8000, 600 * 2 ** essai++)); }; };
  const emettre = o => dire(sujet, 'broadcast', { type: 'broadcast', event: 'm', payload: o }), coeur = setInterval(() => dire('phoenix', 'heartbeat', {}), 25000); ouvrir();
  return { envoyer: o => pret ? emettre(o) : file.length < 40 && o.k !== 'sync' && file.push(o), fermer: () => { fini = true; clearInterval(coeur); ws?.close(); }, ouvert: () => pret };
}

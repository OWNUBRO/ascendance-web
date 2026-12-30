// Sons courts en memoire, musique en continu. Rien ne part avant le premier appui (regle des navigateurs).
let ctx = null, sortie = null, mus = null, voulue = '', boucleV = true; const cache = {}, lireV = () => { try { return JSON.parse(localStorage.son || '{}'); } catch { return {}; } };
const V = { tout: 1, musique: .75, effets: 1, voix: 1, st: 1, ...lireV() };
export const volumes = () => ({ ...V }), estMuet = () => V.tout === 0;
export function regler(k, x) { if (!(k in V)) return; V[k] = x; localStorage.son = JSON.stringify(V); if (sortie) sortie.gain.value = V.tout; if (mus) { mus.a.volume = volMus(); mus.a.volume ? mus.a.play().catch(() => {}) : mus.a.pause(); } }
const volMus = () => .42 * V.tout * V.musique;
export function reveiller() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); sortie = ctx.createGain(); sortie.gain.value = V.tout; sortie.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume(); if (voulue) musique(voulue, boucleV);
}
const lire = n => cache[n] ??= fetch(`sons/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(n)).then(b => ctx.decodeAudioData(b)).catch(() => null);
export const prechauffer = L => { if (ctx) L.forEach(lire); };
export async function son(n, vol = .7, vitesse = 1, cat = 'effets') { if (!ctx || !vol || !V.tout || !V[cat]) return; const b = await lire(n); if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = vol * V[cat]; s.connect(g).connect(sortie); s.start(); return s; }
// une voix a la fois : la nouvelle coupe l'ancienne. ecouter : les sous-titres
let derniere = 0, enCours = null, oreille = null; export const ecouter = f => { oreille = f; };
export async function voix(cle, quoi, force = false) { const t = performance.now(); if (!force && t - derniere < 700) return; derniere = t; oreille?.(cle, quoi); const s = await son(`${cle.toLowerCase()}_${quoi}`, .95, 1, 'voix'); if (!s) return; try { enCours?.stop(); } catch { /* deja finie */ } enCours = s; }
export function musique(n, boucle = true) {
  voulue = n; boucleV = boucle; if (!ctx) return; if (mus?.nom === n) { if (volMus() && !document.hidden && mus.a.paused && (boucle || !mus.a.ended)) mus.a.play().catch(() => {}); return; }
  const vieux = mus; if (vieux) { let v = vieux.a.volume; const i = setInterval(() => { v -= .04; if (v <= 0) { clearInterval(i); vieux.a.pause(); } else vieux.a.volume = v; }, 40); }
  const a = new Audio(`sons/${n}.mp3`); a.loop = boucle; a.volume = volMus(); mus = { nom: n, a }; if (volMus()) a.play().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!mus) return; document.hidden ? mus.a.pause() : volMus() && !(mus.a.ended) && mus.a.play().catch(() => {}); });

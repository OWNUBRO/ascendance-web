// L'IA maitre cote jeu : plusieurs ouvriers, qui reflechissent aussi pendant les animations et le tour du joueur.
import { voter, composer, duel, trier } from './maitre.js';
import { creerJuge } from './juge.js';
// l'equipe de l'IA maitre, choisie contre celle du joueur
let juge = null; const chargerJuge = () => juge ||= fetch('juge.json').then(r => r.json()).then(R => Object.assign(creerJuge(R), { fortes: R.fortes || [] })).catch(e => { juge = null; throw e; });
// le reseau propose des equipes, les ouvriers les essaient en combat, la meilleure est gardee
export const equipeContre = async (D, eux, niv, cerveau, petit) => { const j = await chargerJuge(), avec = L => L.map(c => ({ c, niv })), C = [...composer(D, j, eux, niv, D.ordre, Math.random, 400, petit ? 6 : 12), ...j.fortes.slice(0, petit ? 4 : 8)]; return trier(C, L => cerveau.essayer(D, L.map(avec), eux), petit ? [1, 2, 3] : [2, 3, 6, 12]); };
export const avisDraft = async D => { const j = await chargerJuge(); return (A, B) => duel(D, j, A, B); };
export function creerCerveau(petit) {
  const nb = petit ? 2 : Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 3)), max = petit ? 15000 : 40000, O = [], A = new Map(); let id = 0, panne = false, depuis = 0;
  for (let i = 0; i < nb; i++) { const o = new Worker('ia_maitre.js', { type: 'module' }); o.onmessage = m => { if (m.data.rate) panne = true; A.get(m.data.id)?.(m.data); }; o.onerror = () => { panne = true; for (const f of A.values()) f({ rate: true }); }; O.push(o); }
  return {
    voir(etat, x = null) { depuis = performance.now(); for (const o of O) o.postMessage({ etat, x, max }); }, // x : le coup qui a mene la
    async choisir(ms) { // null si l'IA maitre ne peut pas repondre : le jeu prend alors l'IA normale
      await new Promise(r => setTimeout(r, Math.max(300, ms - (performance.now() - depuis)))); if (panne) return null;
      const L = await Promise.all(O.map(o => new Promise(r => { const k = ++id, fin = v => { A.delete(k); clearTimeout(t); r(v); }, t = setTimeout(() => fin({ rate: true }), 4000); A.set(k, fin); o.postMessage({ id: k }); })));
      this.essais = L.reduce((s, l) => s + (l.essais || 0), 0); return voter(L.map(l => l.bilan || []));
    },
    async essayer(D, L, eux) { // L : equipes a essayer contre eux. Rend 1 par victoire, dans le meme ordre
      const V = Array(L.length); await Promise.all(O.map((o, i) => new Promise((r, non) => { const k = ++id, t = setTimeout(() => { A.delete(k); non(new Error('essais trop longs')); }, 20000); A.set(k, m => { A.delete(k); clearTimeout(t); if (!m.notes) return non(new Error('essais impossibles')); m.notes.forEach((v, q) => { V[i + q * O.length] = v; }); r(); }); o.postMessage({ id: k, D, eux, essais: L.filter((_, q) => q % O.length === i) }); }))); return V;
    },
    dormir() { for (const o of O) o.postMessage({}); },
  };
}

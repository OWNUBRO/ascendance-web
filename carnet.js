// Le carnet : un resume en texte des derniers combats, garde dans le navigateur (cle « combats »), pour discuter de l'equilibrage. Rien ne part sur le serveur.
import { nomSort } from './expedition.js';
const MAX = 30, MOTS = { abrite: 'dégâts pris par', clone: 'clone de', zap: 'TREMPÉ sur', soinBloque: 'soin ou bouclier bloqué sur', aubeSauve: 'DERNIÈRE AUBE sur', traqueFrappe: 'TRAQUE de', renfort: 'frappe de', courant: 'COURANT CONTRAIRE pour', balance: 'ÉQUILIBRE de', vole: 'VOL DE TEMPS pour', fige: 'ARRÊT DU TEMPS sur', figeFin: 'le temps repart pour', barque: 'BARQUE pour', retour: 'RETOUR EN ARRIÈRE sur', traversee: 'DERNIÈRE TRAVERSÉE, revient :', crepuscule: 'second coup de', ardoisePasse: 'ARDOISE passée à', ardoisePaye: 'ardoise payée par', filRouge: 'FIL ROUGE de', filCasse: 'fil rouge coupé, marionnettiste', deborde: 'DÉBORDEMENT sur', recule: 'jauge reculée de', troc: 'TROC pour', racket: 'RACKET pour', malheur: 'MALHEUR annoncé à', accompli: 'ANNONCE réalisée de', prophetie: 'PROPHÉTIE sur', cueillie: 'fleur cueillie de', fioleLance: 'fiole lancée par', fioleBue: 'fiole bue par', sacre: 'HÉRITIER', testament: 'TESTAMENT reçu par', bulle: 'BULLE sur', bulleCoup: 'bulle frappée de', bulleFin: 'bulle éclatée de', dort: 'dort', reveil: 'RÉVEIL de', taniere: 'TANIÈRE de', bis: 'BIS joué par' };
export const lireCarnet = stock => { try { const L = JSON.parse(stock.getItem('combats')); return Array.isArray(L) ? L : []; } catch { return []; } };
export function creerCarnet(D, moi) {
  const B = [], lignes = [], reac = {}, de = i => B[i] ||= { deg: 0, subi: 0, soin: 0, tours: 0, passif: 0, ko: 0 }; let tour = 0;
  const nom = (E, i) => E.persos[i].nom + (E.persos[i].camp === moi ? '' : ' (E)');
  return {
    noter(ev, E) { // ev : ce que rendent jouer() et suivant()
      let l = null; const L = [], ouvrir = (qui, action = false) => L.push(l = { tour, qui, action, argent: [], reac: [], d: new Map(), s: new Map() });
      for (const e of ev) {
        if (e.t === 'tour') { tour = e.tour; ouvrir(`${nom(E, e.id)}, début de tour`); }
        else if (e.t === 'action') { const p = E.persos[e.id], s = e.sort >= 0 ? p.sorts[e.sort] : null; if (!e.liberee && !e.charme) de(e.id).tours++; ouvrir(`${nom(E, e.id)}${e.charme ? ' (charmé)' : ''} : ${e.sort === -2 ? 'Garde' : s ? nomSort(D, p.cle, s) : 'Attaque'}${e.sort === -2 || s?.aoe ? '' : ` > ${nom(E, e.c)}`}`, true); }
        else if (e.t === 'reaction') { if (!l) ouvrir(''); l.reac.push(e.nom); const k = E.persos[e.par].camp === moi ? 0 : 1; (reac[e.nom] ||= [0, 0])[k]++; }
        else if (e.t === 'scelle') { if (!l) ouvrir(''); l.reac.push(`${e.nom} bloqué par ${nom(E, e.id)}`); }
        else if (MOTS[e.t]) { if (!l) ouvrir(''); l.reac.push(`${MOTS[e.t]} ${nom(E, e.id)}`); }
        else if (e.t === 'riposte') { if (!l) ouvrir(''); l.reac.push(`CONTRE de ${nom(E, e.id)}`); }
        else if (e.t === 'argent' || e.t === 'pari') { if (!l) ouvrir(''); l.argent.push(e.t === 'pari' ? `${e.gagne ? 'gagné' : 'perdu'}, mise ${e.mise} $, reste ${e.total} $` : `${nom(E, e.id)} ${e.n > 0 ? '+' : ''}${e.n} $ (${e.total} $)`); }
        else if (e.t === 'passif') de(e.id).passif++;
        else if (e.t === 'soin') { if (!l) ouvrir(''); de(e.id).soin += e.n; l.s.set(e.id, (l.s.get(e.id) || 0) + e.n); }
        else if (e.t === 'degats') {
          if (!l) ouvrir(''); const x = l.d.get(e.id) || [0, 0, false]; x[0] += e.n; x[1] += e.absorbe; x[2] ||= e.mort; l.d.set(e.id, x); const c = de(e.id); c.subi += e.n; if (e.mort) c.ko ||= tour;
          if (e.par >= 0 && E.persos[e.par].camp !== E.persos[e.id].camp) de(e.par).deg += e.n;
        }
      }
      for (const x of L) if (x.action || x.d.size || x.s.size) lignes.push([`T${x.tour} ${x.qui}`, x.reac.join(', '), [...x.d].map(([i, [n, a, m]]) => `${nom(E, i)} -${n}${a ? ` (bouclier -${a})` : ''}${m ? ' K.O.' : ''}`).join(', '), [...x.s].map(([i, n]) => `${nom(E, i)} +${n}`).join(', '), x.argent.join(', ')].filter(Boolean).join(' | '));
    },
    texte(E, eq) { // eq : les deux equipes de depart, pour les doublons
      const rang = [0, 0], T = [[], []];
      E.persos.forEach((p, i) => { const b = de(i), x = eq[p.camp]?.[rang[p.camp]++]; T[p.camp === moi ? 0 : 1].push(`  ${nom(E, i)} ${p.el || 'sans élément'} niv ${p.niv}${x?.dup ? ` doublons ${x.dup}` : ''} : dégâts ${b.deg}, subis ${b.subi}, soins reçus ${b.soin}, ${b.tours} actions, passif x${b.passif}, ${p.pv > 0 ? `PV ${p.pv}/${p.pvMax}` : `K.O. tour ${b.ko}`}`); });
      const R = Object.entries(reac).map(([n, [a, b]]) => `${n} ${a}/${b}`).join(', ');
      return ['MON ÉQUIPE', ...T[0], 'ENNEMIS', ...T[1], `RÉACTIONS moi/ennemi : ${R || 'aucune'}`, 'DÉROULÉ', ...lignes].join('\n');
    },
  };
}
export function garder(stock, combat) { try { stock.setItem('combats', JSON.stringify([...lireCarnet(stock), combat].slice(-MAX))); } catch { /* plus de place : le combat n'est pas note, la partie continue */ } }

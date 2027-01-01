// Un ouvrier de l'IA maitre : il reflechit sans arret a la position recue, meme pendant le tour du joueur.
import { Arbre, essai } from './maitre.js';
import { creerJuge } from './juge.js';
const juge = fetch('juge.json').then(r => { if (!r.ok) throw new Error('juge.json ' + r.status); return r.json(); }).then(creerJuge), C = new MessageChannel(); let A = null, max = 0, marche = false;
const tourner = () => { if (A && A.essais < max) { A.penser(20, max); C.port2.postMessage(0); } else marche = false; }; C.port1.onmessage = tourner;
onmessage = async m => {
  const d = m.data; let j; try { j = await juge; } catch { return postMessage({ id: d.id, rate: true }); }
  if (d.etat) { max = d.max; A = A && d.x ? A.avancer(d.x, d.etat) : new Arbre(d.etat, j); if (!marche) { marche = true; C.port2.postMessage(0); } }
  else if (d.essais) postMessage({ id: d.id, notes: d.essais.map(L => essai(d.D, j, L, d.eux, 30)) });
  else if (d.id) postMessage({ id: d.id, bilan: A ? A.bilan() : [], essais: A ? A.essais : 0 });
  else A = null;
};

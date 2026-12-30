// L'ordinateur reflechit a part pour ne jamais figer l'image.
import { choisirIA } from './regles.js';
onmessage = m => postMessage(choisirIA(m.data.etat, m.data.force, 450));

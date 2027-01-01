// Petites briques communes a tous les ecrans, dans le style « Coupure » du jeu PC.
import { son } from './son.js';
export const $ = (s, o = document) => o.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const nb = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' '), pl = (n, s = 's') => n > 1 ? s : '';
export const COULE = { Feu: '#f2884c', Eau: '#6fb4f2', Foudre: '#ffe45c', Glace: '#b4ecfa', '': '#ffd24a' }, COULRA = { SSR: '#ffcf1a', SR: '#b26bff', R: '#5da9e9' };
export const ROLES = { attaquant: ['ATQ', 'Attaquant', '#ff8d74'], tank: ['TANK', 'Tank', '#8fc3f0'], soutien: ['SOUT', 'Soutien', '#8ff0b0'], controle: ['CTRL', 'Contrôle', '#d3b4ff'] };
export const portrait = c => `portraits/${c.toLowerCase()}.webp`;
const bout = (a, v) => a ? ` data-a="${a}"${v !== undefined ? ` data-v="${esc(v)}"` : ''}` : '';
// lame : le bouton penche. o = { v, sous, cls, off, h, t (taille du texte en rem), aide }
export const lame = (a, texte, o = {}) => `<button class="lame ${o.cls || ''}"${bout(a, o.v)}${o.off ? ' aria-disabled="true"' : ''}${o.aide ? ` title="${esc(o.aide)}"` : ''}${o.nom ? ` aria-label="${esc(o.nom)}"` : ''} style="${o.h ? `--h:${o.h};` : ''}${o.t ? `--t:${o.t}` : ''}"><b>${texte}</b>${o.sous ? `<small>${o.sous}</small>` : ''}</button>`;
/* IA maitre : cachee pour l'instant. Elle s'ouvre une fois par navigateur avec le lien #maitre=CODE ; seule l'empreinte du code est ici. */
const cleIA = location.hash.match(/^#maitre=(\w+)$/)?.[1] || localStorage.maitre || ''; if (location.hash.startsWith('#maitre=')) history.replaceState(history.state, '', location.pathname + location.search);
const bonneCle = !!cleIA && [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cleIA)))].map(x => x.toString(16).padStart(2, '0')).join('') === '1d2765174bb8f9476a938369c7cd45ae200809f84682c54fde87fe26f2c3f328'; if (bonneCle) localStorage.maitre = cleIA;
export const PRIVE = bonneCle || ['localhost', '127.0.0.1'].includes(location.hostname), maitre = P => PRIVE && !!P.p.maitre;
export const puce = (a, texte, o = {}) => `<button class="puce ${o.cls || ''}"${bout(a, o.v)}${o.on ? ' aria-pressed="true"' : ''}${o.c ? ` style="color:${o.c}"` : ''}>${texte}</button>`;
// tuile : portrait a droite, texte a gauche. haute : grand portrait plein cadre
export const tuile = (a, o) => `<${a ? 'button' : 'div'} class="tuile ${o.cls || ''}"${bout(a, o.v)} style="--im:url(${portrait(o.img)});${o.pos ? `--pos:${o.pos};` : ''}"><i class="im"></i><span>${o.etiq ? `<em${o.ce ? ` style="color:${o.ce}"` : ''}>${o.etiq}</em>` : ''}<b>${o.titre}</b>${o.sous ? `<small>${o.sous}</small>` : ''}</span></${a ? 'button' : 'div'}>`;
export const barre = (k, c = '#ffcf1a') => `<i class="barre"><i style="width:${Math.max(0, Math.min(1, k)) * 100}%;background:${c}"></i></i>`;
export const seg = (n, max) => `<i class="seg">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</i>`;
export const carte = (D, n, o = {}) => { const d = D.persos[n], r = ROLES[d.role]; return `<${o.a ? 'button' : 'div'} class="carte ${o.cls || ''}"${bout(o.a, n)} data-perso="${n}" style="--ce:${COULE[o.el || d.el]};background-image:url(${portrait(n)})" aria-label="${esc(d.nom)}"${o.on ? ' aria-pressed="true"' : ''}><u><s style="background:${COULRA[d.rarete]}">${d.rarete}</s><s style="color:${r[2]}">${r[0]}</s></u>${o.bande ? `<q style="background:${o.cb || '#000c'}">${o.bande}</q>` : ''}<span>${o.coin ? `<em${o.cc ? ` style="color:${o.cc}"` : ''}>${o.coin}</em>` : ''}<b>${esc(d.nom)}</b></span></${o.a ? 'button' : 'div'}>`; };
/* filtres du choix d'equipe : F = { el, role, tri }, vide = rien. Retoucher un filtre l'enleve */
const TRIS = { atk: 'ATTAQUE', def: 'DÉFENSE', vit: 'VITESSE' };
export const filtrer = (D, L, F) => { const R = L.filter(n => (!F.el || D.persos[n].el === F.el) && (!F.role || D.persos[n].role === F.role)); return F.tri ? R.sort((a, b) => D.persos[b][F.tri] - D.persos[a][F.tri]) : R; };
export const changerFiltre = (F, v) => { const [k, x] = v.split(':'); if (k === 'tout') F.el = F.role = F.tri = ''; else F[k] = F[k] === x ? '' : x; };
export const valeurTri = (D, n, F) => F.tri ? `${TRIS[F.tri]} ${nb(D.persos[n][F.tri])}` : '';
export const filtres = (a, F) => { const p = (k, x, t, c) => puce(a, t, { v: `${k}:${x}`, on: F[k] === x, c }); return `<div class="filtres"><span>${puce(a, 'TOUS', { v: 'tout:', on: !F.el && !F.role && !F.tri })}${['Eau', 'Feu', 'Foudre', 'Glace'].map(e => p('el', e, e.toUpperCase(), COULE[e])).join('')}</span><span>${Object.entries(ROLES).map(([k, r]) => p('role', k, r[1].toUpperCase(), r[2])).join('')}</span><span><small>TRI</small>${Object.entries(TRIS).map(([k, t]) => p('tri', k, t)).join('')}</span></div>`; };
export const deRole = d => `${ROLES[d.role][1].toUpperCase()}  ·  ${(d.el || 'sans élément').toUpperCase()}`;
// titre en lettres decoupees : la premiere sur un bloc jaune, une ou deux autres sur du papier
export function decoupe(texte) {
  let g = 7; for (const c of texte) g = (g * 31 + c.charCodeAt(0)) >>> 0; const r = () => (g = (Math.imul(g, 1103515245) + 12345) >>> 0) / 4294967296, L = [...texte], lettres = L.map((c, i) => i).filter(i => i && L[i] !== ' '), pap = new Set([lettres[Math.floor(r() * lettres.length)]]); if (L.length > 7) pap.add(lettres[Math.floor(r() * lettres.length)]);
  return `<h1 class="decoupe" aria-label="${esc(texte)}">` + L.map((c, i) => c === ' ' ? '<i class="vide"></i>' : `<i aria-hidden="true" class="${i ? pap.has(i) ? 'pap' : '' : 'jau'}" style="--r:${((r() - .5) * 9).toFixed(1)}deg;--y:${((r() - .5) * .28).toFixed(2)}rem;--s:${(i ? .92 + r() * .16 : 1.16).toFixed(2)}">${c}</i>`).join('') + '</h1>';
}
let zone = null, file = [], enCours = false;
export function notifier(texte, c = '#ffcf1a') { zone ||= $('#notifs'); if (file.some(f => f[0] === texte)) return; file.push([texte, c]); if (!enCours) suivante(); }
async function suivante() { const f = file[0]; if (!f) return void (enCours = false); enCours = true; const d = document.createElement('div'); d.className = 'notif'; d.style.setProperty('--c', f[1]); d.innerHTML = `<span>${esc(f[0])}</span>`; d.setAttribute('role', 'status'); zone.append(d); son('son_notif', 0); await new Promise(r => setTimeout(r, 2700)); d.classList.add('sort'); await new Promise(r => setTimeout(r, 300)); d.remove(); file.shift(); suivante(); }
// une fenetre par-dessus tout : renvoie la valeur du bouton choisi, ou null
export function dialogue(html, boutons = [['ok', 'OK', 'or']]) { return new Promise(r => { const f = $('#fiche'); f.className = 'boite'; f.innerHTML = html + `<div class="bts">${boutons.map(([v, t, c]) => lame('', t, { cls: (c || '') + ' b_' + v, h: 5.4, t: 2.4 })).join('')}</div>`; let v = null; for (const [k] of boutons) f.querySelector('.b_' + k).onclick = () => { v = k; f.close(); }; f.onclick = null; f.addEventListener('close', () => r(v), { once: true }); f.showModal(); }); }
// un sort dans une fiche, partout pareil
export const kitSort = (s, nom, c, cout = s.cout) => { const el = s.id.startsWith('AttaqueElementaire'), t = [s.pmin ? `PUISSANCE ${s.pmin} À ${s.pmax}` : s.pui > 0 && s.type !== 'buff' && s.eff !== 'jumeau' ? `PUISSANCE ${s.pui}` : '', s.cd ? `RECHARGE ${s.cd}` : '', s.aoe ? 'ZONE' : ''].filter(Boolean).join('  ·  '); return `<div class="kit" style="--c:${el ? c : '#8a8478'}"><b>${esc(nom)}<em>${s.prix !== undefined ? s.prix ? s.prix + ' $' : 'GRATUIT' : cout + ' PC'}</em></b><p>${esc(s.desc)}</p>${t ? `<small${el ? ` style="color:${c}"` : ''}>${t}</small>` : ''}</div>`; };
// la fiche d'un perso, avec une rangee de portraits pour passer aux autres. L = [[valeur, cle, nom, couleur]], contenu(valeur) = html
export function fiches(L, v, contenu) {
  const f = $('#fiche'), t = performance.now(); f.className = 'boite fp'; f.innerHTML = (L.length > 1 ? `<div class="qui">${L.map(([, cle, nom, c]) => `<button aria-label="${esc(nom)}" style="--ce:${c};background-image:url(${portrait(cle)})"></button>`).join('')}</div>` : '') + '<div class="corpsf"></div>'; const B = [...f.querySelectorAll('.qui button')];
  const montrer = i => { B.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); f.querySelector('.corpsf').innerHTML = contenu(L[i][0]); f.scrollTop = 0; B[i]?.scrollIntoView({ block: 'nearest', inline: 'center' }); };
  f.onclick = e => { const i = B.indexOf(e.target.closest('button')); if (i >= 0) { son('son_onglet', .5); montrer(i); } else if (!e.target.closest('.qui') && performance.now() - t > 350) f.close(); }; if (!f.open) f.showModal(); montrer(L.findIndex(x => x[0] === v));
}
export const taille = () => { const p = innerHeight < 560; document.documentElement.classList.toggle('petit', p); document.documentElement.style.fontSize = Math.max(5, p ? Math.min(innerHeight / 46, innerWidth / 88) : Math.min(innerHeight / 72, innerWidth / 128)) + 'px'; };
addEventListener('resize', taille); taille();

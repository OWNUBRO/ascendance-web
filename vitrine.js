// La scene 3D des menus (VitrinePerso.cpp) : un mur, des lames, un mot geant et les persos poses devant.
import * as T from 'three';
import { Perso3D } from './persos3d.js';
import { EffetsJeu } from './effets_jeu.js';
import { MoteurFx } from './moteur_fx.js';
/* demonstration : le coup part vers la droite de l'ecran, un peu vers la camera, apres le recul de la camera */
const AXE = new T.Vector3(.94, 0, .34).normalize(), ELAN = .32;
const MUR = { Feu: '#f0641e', Eau: '#2f8fe0', Foudre: '#f2cc14', Glace: '#6fc4e4', SSR: '#ffab10', SR: '#8a3df0', R: '#2f7fe0' }, JAUNE = '#f5c516', ENCRE = '#0d0c0b';
// places de l'equipe en metres : x a droite, z vers la camera
const PLACES = [[-.45, 1.10, -.21], [.70, 0, -.38], [-1.75, -.20, .24], [.10, -1.30, -.07]];
const lumiere = (couleur, fort, sol) => new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(couleur) }, f: { value: fort } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
  fragmentShader: `uniform vec3 c; uniform float f; varying vec3 w; void main(){ float l = ${sol ? '.16+.30*exp(-dot(w.xz-vec2(.1,.4),w.xz-vec2(.1,.4))*.10)' : '.22+.92*exp(-dot(w.xy-vec2(.2,1.9),(w.xy-vec2(.2,1.9))*vec2(.055,.16)))'}; gl_FragColor = vec4(c*l*f,1.);
  #include <colorspace_fragment>
  }` });
export class Vitrine {
  constructor(D, simple) {
    this.D = D; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(30, 1, .1, 60); this.L = []; this.jeton = 0; this.t = 0; this.souris = [0, 0]; this.regard = [0, 0]; this.mode = ''; this.salut = 5; this.angle = 0; this.attentes = [];
    this.fx = new EffetsJeu({ scene: this.scene, camera: this.camera }, simple); this.g = new T.Group(); this.scene.add(this.g);
    const plan = (l, h, m, x, y, z, a = 0) => { const o = new T.Mesh(new T.PlaneGeometry(l, h), m); o.position.set(x, y, z); o.rotation.z = a; this.scene.add(o); return o; };
    this.mur = lumiere(JAUNE, .8); this.sol = lumiere(JAUNE, .55, true); plan(40, 16, this.mur, 0, 5, -6.2); const s = plan(40, 14, this.sol, 0, 0, .8); s.rotation.x = -Math.PI / 2;
    const A = 24 * Math.PI / 180; this.lameL = lumiere(JAUNE, 1); plan(2.6, 14, this.lameL, -.6 + .9, 2.4, -6.12, A); plan(.28, 14, this.lameL, 2.6, 2.4, -6.1, A); plan(1.05, 14, lumiere(ENCRE, .8), -1.95, 2.4, -6.08, A);
    const o = document.createElement('canvas'); o.width = o.height = 64; const k = o.getContext('2d'), d = k.createRadialGradient(32, 32, 2, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,.75)'); d.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = d; k.fillRect(0, 0, 64, 64); this.ombre = new T.MeshBasicMaterial({ map: new T.CanvasTexture(o), transparent: true, depthWrite: false });
    this.toile = document.createElement('canvas'); this.toile.width = 1536; this.toile.height = 320; this.tex = new T.CanvasTexture(this.toile); this.tex.colorSpace = T.SRGBColorSpace; this.mot = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false })); this.scene.add(this.mot);
    this.cam = { x: .55, y: 1.28, z: 5.2, bx: .55, by: 1.18 }; this.voulu = { ...this.cam }; this.pailles = []; this.demo = null; this.large = 0; this.nb = this.nombre = 1;
  }
  ecrire(texte, x, y, large) { // un mot geant derriere les persos
    this.mot.visible = !!texte; if (!texte) return; const k = this.toile.getContext('2d'); k.clearRect(0, 0, 1536, 320); k.font = '300px Anton'; const l = k.measureText(texte).width, e = Math.min(1, 1500 / l); k.save(); k.scale(e, 1); k.fillStyle = '#c4c3c1'; k.textBaseline = 'alphabetic'; k.fillText(texte, 8, 292); k.restore(); this.tex.needsUpdate = true;
    const lm = Math.min(large, l / 300 * 1.12); this.mot.scale.set(lm * 1536 / (l * e), 1.16, 1); this.mot.position.set(x - lm / 2 + this.mot.scale.x / 2, y, -3.3); this.motY = y; }
  couleur(el) { this.mur.uniforms.c.value.set(MUR[el] || JAUNE); this.sol.uniforms.c.value.set(MUR[el] || JAUNE).lerp(new T.Color(ENCRE), .45); this.lameL.uniforms.c.value.set(JAUNE); this.lameL.uniforms.f.value = el === 'Foudre' || el === 'SSR' || !el ? 1.22 : 1; }
  vider() { this.fx.m.vider(); this.g.clear(); this.L = []; this.pailles = []; this.attentes = []; this.demo = null; this.large = 0; }
  async #poser(noms) { const j = ++this.jeton, X = await Promise.all(noms.map(n => Perso3D.creer(n, this.D.persos[n]))); if (j !== this.jeton) return null; this.vider(); this.L = X; X.forEach(x => { this.g.add(x.racine); const o = new T.Mesh(new T.PlaneGeometry(1.5, 1.1), this.ombre); o.rotation.x = -Math.PI / 2; o.position.y = .012; x.racine.add(o); }); return X; }
  // l'equipe sur l'accueil
  async equipe(noms) {
    const c = 'e' + noms.join(); if (this.mode === c) return; this.mode = c; const X = await this.#poser(noms); if (!X) return; X.forEach((x, i) => { const p = PLACES[i]; x.racine.position.set(p[0], 0, p[1]); x.cap = p[2]; x.racine.rotation.y = p[2]; });
    this.couleur(this.D.persos[noms[0]]?.el); this.ecrire('ASCENDANCE', -.62, 2.42, 5.3); this.camera_({ x: .55, y: 1.28, z: 5.2, bx: .55, by: 1.18 }, 7.6); this.solo = false;
  }
  // un seul perso. ou : ou il se tient dans l'image (-1 gauche, 1 droite)
  async un(n, { ou = -.63, mot = '', el, geste = 'victoire', silhouette = false } = {}) {
    const c = n + ou + mot + el; if (this.mode === c) return this.L[0]; this.mode = c; const X = await this.#poser([n]); if (!X) return null; this.angle = 0; X[0].cap = X[0].racine.rotation.y = -.244; this.montee = 0; X[0].avancer(0); X[0].racine.updateMatrixWorld(true); X[0].racine.scale.setScalar(Math.min(1, 1.95 / Math.max(1, this.#tete(X[0]).y + .22))); /* les colosses sont ramenes a 1,95 m */ this.couleur(el || this.D.persos[n].el); this.ecrire(mot, ou < -.3 ? ou * .957 : -ou * -.4 + .1, 2.34, 4.6);
    if (silhouette) X[0].u.uTeinte.value.setScalar(0); this.camera_({ x: -ou, y: 1.12, z: 3.45, bx: -ou, by: 1.06 }, 4.6); this.solo = true; if (geste && X[0].clips[geste]) X[0].jouer(geste); return X[0];
  }
  #tete(x) { const o = x.os('head'); return o ? o.getWorldPosition(new T.Vector3()) : new T.Vector3(0, 1.5, 0); }
  camera_(v, depuis) { this.voulu = v; this.cam = { ...v, z: depuis }; }
  // montre un coup (Demontrer, VitrinePerso.cpp) : nb = mannequins vises, 0 = sort sur soi
  async coup(clip, nb, eff) {
    const x = this.L[0], j = this.jeton; if (!x || !x.clips[clip]) return; await this.fx.m.charger(); if (j !== this.jeton) return;
    while (this.pailles.length < 3) { const i = this.pailles.length, p = mannequin(this.fx.m), l = 2.45 + (i ? .55 : 0), k = [0, 1.5, -1.5][i]; p.position.set(AXE.x * l - AXE.z * k, 0, AXE.z * l + AXE.x * k); p.rotation.y = Math.atan2(AXE.z, -AXE.x); this.g.add(p); this.pailles.push(p); }
    this.demo = { t: 0, nb, clip, eff, duree: x.clips[clip].duration ?? x.infos.clips[clip].duree, impact: MoteurFx.impact(x.cle, clip), lance: false, el: clip === 'normale' ? null : x.infos.el }; this.nb = nb;
  }
  #demo(dt) {
    const d = this.demo, x = this.L[0]; if (!x) return;
    if (d) { d.t += dt; const t = d.t - ELAN;
      if (t >= 0 && !d.lance) { d.lance = true; if (d.nb) x.racine.rotation.y = Math.atan2(AXE.x, AXE.z); x.jouer(d.clip, { fondu: .12 }); this.fx.m.lancer(x, d.nb ? this.pailles.slice(0, d.nb).map(p => p.userData.X) : [x], d.nb || 1, d.clip, 0, 0, undefined, '', d.eff); }
      if (d.nb && t >= d.impact && t - dt < d.impact) this.surImpact?.(d.el); if (t > d.duree + 1.1) this.demo = null; }
    this.large += ((this.demo ? 1 : 0) - this.large) * Math.min(1, dt * (this.demo ? 9 : 4.5)); this.nombre += (Math.max(1, this.nb) - this.nombre) * Math.min(1, dt * 9);
    this.pailles.forEach((p, i) => { p.visible = i < this.nb && this.large > .12; if (!p.visible) return; const t = this.demo ? this.demo.t - ELAN - this.demo.impact - .05 * i : 9; p.children[0].rotation.z = t > 0 ? .42 * Math.exp(-3.4 * t) * Math.sin(12 * t) : 0; p.scale.setScalar(1.72 * Math.max(.01, T.MathUtils.smoothstep(this.large, .1, .55))); });
  }
  apres(s, f) { this.attentes.push({ t: this.t + s, f }); }
  avancer(dt) {
    this.t += dt; for (const a of [...this.attentes]) if (this.t >= a.t) { this.attentes.splice(this.attentes.indexOf(a), 1); a.f(); }
    this.#demo(dt); for (const x of this.L) { x.avancer(dt); const v = this.demo?.nb ? Math.atan2(AXE.x, AXE.z) : x.cap + (this.solo ? this.angle : 0), r = x.racine.rotation; r.y += (v - r.y) * Math.min(1, dt * (this.solo ? 13 : 9)); x.u.uFlash.value = Math.max(0, x.u.uFlash.value - dt * 2.4); }
    if (!this.solo && this.L.length && (this.salut -= dt) < 0) { this.salut = 7 + Math.random() * 4; const x = this.L[Math.floor(Math.random() * this.L.length)]; if (x.clips.victoire) x.jouer('victoire', { fondu: .25 }); }
    this.fx.avancer(dt); const k = 1 - Math.exp(-dt * 2.6), v = this.voulu; let c = this.cam; for (const q in v) c[q] += (v[q] - c[q]) * k; for (const i of [0, 1]) this.regard[i] += (this.souris[i] - this.regard[i]) * Math.min(1, dt * 4);
    const C = this.camera, a = innerWidth / innerHeight, s = this.fx.secousse * .2; C.aspect = a; C.fov = 2 * Math.atan(Math.tan(26 * Math.PI / 180) / Math.min(Math.max(a, 1.2), 1.95)) * 180 / Math.PI; C.updateProjectionMatrix();
    if (this.solo && this.L.length === 1) { const h = this.#tete(this.L[0]), vue = Math.tan(C.fov * Math.PI / 360) * (document.body.dataset.ecran === 'film' ? .8 : 1) - .026; this.montee += (Math.max(0, h.y + .34 - (v.y + (c.z - h.z) * vue)) - this.montee) * Math.min(1, dt * 14); c = { ...c, y: c.y + this.montee, by: c.by + this.montee }; } /* la tete reste dans le cadre, bandes du film comprises */
    if (this.large > .001) { const n = this.nb, z = n ? 6.4 + .75 * (this.nombre - 1) : 5.2, m = n ? 1.225 : 0, x = AXE.x * m + .165 * 2 * z * Math.tan(C.fov * Math.PI / 360) * a, y = 1.28, u = T.MathUtils.smoothstep(this.large, 0, 1), o = { x, y, z: z + AXE.z * m, bx: x, by: y - .0262 * z }; c = { ...c }; for (const q in o) c[q] += (o[q] - c[q]) * u; }
    C.position.set(c.x + this.regard[0] * .16 + (Math.random() - .5) * s, c.y - this.regard[1] * .07 + (Math.random() - .5) * s, c.z); C.lookAt(c.bx, c.by, 0);
    { const d = c.z + 3.3, haut = c.y + (c.by - c.y) / c.z * d + d * Math.tan(C.fov * Math.PI / 360) * .74 - .58; this.mot.position.y = Math.min(this.motY ?? 2.4, haut); } /* ecran tres large : le mot geant descend pour rester sous l'en-tete */
  }
}
/* le mannequin du PC : 1 m de haut, centre, agrandi par la demonstration ; il bascule autour de son pied */
function mannequin(m) {
  const g = new T.Group(), pied = new T.Group(), f = m.matiere('M_FX_Objet'), u = f.uniforms, o = new T.Mesh(m.maille.SM_O_mannequin, f); u.C0.value.set(.10, .045, .025, 0); u.C1.value.set(.34, .18, .08, .4); u.C2.value.set(.70, .47, .21, .75); u.C3.value.set(.96, .80, .50, 1); u.Acc.value.set(.62, .035, .02, 1);
  o.matrixAutoUpdate = false; o.matrix.set(.01, 0, 0, 0, 0, 0, .01, .5, 0, .01, 0, 0, 0, 0, 0, 1); o.frustumCulled = false; pied.add(o); g.add(pied); g.visible = false; g.userData.X = { racine: g, cle: '', id: 0, u: { uFlash: { value: 0 } } }; return g;
}

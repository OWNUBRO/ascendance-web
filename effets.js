// Effets de combat au trait anime : aplats de 3 ou 4 couleurs decoupes par du bruit, contour sombre, vie courte.
import * as T from 'three';
import { temps } from './persos3d.js';
const C = a => a.map(x => new T.Color(x));
export const PAL = { Feu: C(['#fff6c4', '#ffb21c', '#ff4310', '#6e0c1c']), Eau: C(['#f4ffff', '#74e4ff', '#1c86ea', '#0c2a6b']), Foudre: C(['#ffffff', '#fff48a', '#ffbe14', '#6b3a10']), Glace: C(['#ffffff', '#c8f3ff', '#74bdff', '#2f49ac']),
  Coup: C(['#ffffff', '#ffeeb8', '#ff9550', '#3a1230']), Vapeur: C(['#ffffff', '#e9f2ff', '#b7c9e6', '#6f82aa']), Aurore: C(['#ffffff', '#b6ffe0', '#5fdcc8', '#5a5fd0']), Soin: C(['#ffffff', '#c8ffb0', '#54dd7c', '#12694a']), Garde: C(['#ffffff', '#bfe6ff', '#58a6ff', '#1f3f9a']), Fumee: C(['#9a6a62', '#693840', '#43202c', '#1c0a16']), Rage: C(['#ffe0e0', '#ff5a5a', '#c01030', '#2a0418']) };
const BRUIT = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.29+n(p*4.3+3.)*.16;}`;
// chaque forme rend v : plus il est grand, plus on est au coeur du dessin
const FORMES = {
  boule: `float r=length(p); v=1.02-r*1.05+(fb(p*2.4+g+vec2(0.,-t*2.6))-.5)*1.15-t*t*1.25-smoothstep(.78,1.,r)*1.4;`,
  flamme: `p.y+=.55; float w=.62*(1.-smoothstep(-.1,1.45,p.y)); v=(w-abs(p.x+(n(vec2(p.y*3.-t*7.,g))-.5)*.5*max(0.,p.y+.3)))*2.1+(fb(p*vec2(3.,2.)+vec2(g,-t*6.))-.5)*.75-(1.-smoothstep(-.44,-.12,p.y))*1.6-t*t*.9;`,
  anneau: `float r=length(p),q=mix(.12,.93,1.-pow(1.-t,3.)); v=(1.-abs(r-q)/(.20*(1.-t)+.012))*.9+(fb(vec2(atan(p.y,p.x)*4.,r*5.)+g)-.5)*.8*(.3+t)-t*.35;`,
  etoile: `float a=atan(p.y,p.x)+g,r=length(p); float k=pow(abs(cos(a*3.5)),7.)*.62+pow(abs(cos(a*2.+1.3)),18.)*.40+.20; k*=1.-t*t; v=(k-r)*(2.6/(k+.2))*.5;`,
  croissant: `float r=length(p),a=atan(p.y,p.x); float s=mix(-2.6,2.9,1.-pow(1.-t,2.6)); float q=(s-a)/2.6; float l=.34*smoothstep(1.05,.15,q)*step(0.,q)*smoothstep(0.,.05,q); v=l<=0.?-1.:(1.-abs(r-.80)/l)*(1.-q*.55)+(n(vec2(a*7.,r*16.+g))-.5)*.35-t*t*.35;`,
  nuage: `float r=0.; v=-1.; float o=0.; for(int i=0;i<6;i++){ vec2 c=vec2(h(vec2(g,float(i)))-.5,h(vec2(float(i),g))-.5)*vec2(1.05,.62); float R=.30+.22*h(vec2(g+float(i),2.)); R*=sin(3.1416*min(1.,.18+t*.95)); float d=R-length(p-c*(.8+t*.5)); if(d>v){v=d;o=dot(normalize(p-c+.0001),vec2(-.5,.86));} } v=v<0.?-1.:v<.03?.12:(o>.1?.9:o>-.45?.5:.3);`,
  colonne: `float w=(.62-.18*p.y)*(1.-t*t); v=(1.-abs(p.x+(fb(vec2(p.y*2.-t*9.,g))-.5)*.35)/w)*1.05+(fb(vec2(p.x*5.,p.y*2.2-t*9.+g))-.5)*.7-smoothstep(.45,1.,p.y)*.9-smoothstep(.55,1.,t)*.9-(1.-smoothstep(-1.,-.72,p.y+p.x*p.x*.5))*.9;`,
  eclair: `float x=p.x; float y=p.y; float o=(n(vec2(y*3.+g,floor(uT*22.)))-.5)*.9*(1.-y*y)+(n(vec2(y*11.+g,floor(uT*22.)+9.))-.5)*.28; float w=.15*(1.-t*.8); v=(1.-abs(x-o)/w)*1.0-t*t*.7; `,
  lueur: `float r=length(p); v=(1.-r)*(1.-t);`,
  lignes: `float a=atan(p.y,p.x),r=length(p); float k=n(vec2(a*26.,g+floor(uT*16.))); v=step(.62,k)*smoothstep(.38,.75,r+(k-.8)*.6)*(1.-t)*1.2;`,
};
const SOLS = { Feu: '#ff3a08', Eau: '#0a78ff', Foudre: '#ffc400', Glace: '#b4f1ff' };
const mats = {};
function matiere(forme) {
  return mats[forme] ??= new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, g: { value: 0 }, c: { value: [] }, uT: temps, op: { value: 1 } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,g,uT,op; uniform vec3 c[4]; varying vec2 u; ${BRUIT}
    void main(){ vec2 p=u*2.-1.; float v; ${FORMES[forme]}
      ${forme === 'lueur' ? 'gl_FragColor=vec4(c[1],clamp(v,0.,1.)*clamp(v,0.,1.)*.75*op);' : forme === 'lignes' ? 'if(v<.1)discard; gl_FragColor=vec4(c[0],op);'
    : 'if(v<.07)discard; gl_FragColor=vec4(v>.66?c[0]:v>.42?c[1]:v>.18?c[2]:c[3],op);'}
      #include <colorspace_fragment>
    }` });
}
const PLAN = new T.PlaneGeometry(2, 2), LOSANGE = new T.OctahedronGeometry(1, 0), CRISTAL = new T.CylinderGeometry(.55, 1, 1, 6, 1).translate(0, .5, 0), POINTE = new T.ConeGeometry(.55, .5, 6).translate(0, 1.25, 0);
const alea = (a, b) => a + Math.random() * (b - a), ease = x => 1 - Math.pow(1 - x, 3);

export class Effets {
  constructor(scene) { this.s = scene; this.g = new T.Group(); scene.scene.add(this.g); this.L = []; this.secousse = 0; this.#sol(); this.sommet = new T.Vector3(); }
  formes() { return Object.keys(FORMES).map(f => { const m = new T.Mesh(PLAN, matiere(f)); m.material.uniforms.c.value = PAL.Feu; return m; }); }
  ajouter(o, duree, fait, fin) { this.g.add(o); const e = { o, t: 0, duree, fait, fin }; this.L.push(e); fait?.(0, 0, e); return e; }
  retirer(e) { const i = this.L.indexOf(e); if (i >= 0) this.L.splice(i, 1); this.g.remove(e.o); e.o.traverse?.(x => { if (x.geometry && ![PLAN, LOSANGE, CRISTAL, POINTE].includes(x.geometry)) x.geometry.dispose(); }); }
  avancer(dt) {
    for (const e of [...this.L]) { e.t += dt; const k = e.duree ? Math.min(1, e.t / e.duree) : 0; e.fait?.(k, dt, e); if (e.duree && e.t >= e.duree) { this.retirer(e); e.fin?.(); } }
    this.secousse = Math.max(0, this.secousse - dt * 1.6 * Math.max(.25, this.secousse * 3)); if (this.uSol.front.value < 99) this.uSol.front.value += dt * 11;
  }
  // dessin plat : face camera par defaut, couche au sol avec sol:true
  dessin(forme, pos, taille, duree, pal, { sol = false, monte = 0, grandit = 0, angle = 0, etire = 1, suit = null, op = 1, devant = 0, delai = 0, ordre = 5 } = {}) {
    if (delai) { return void this.ajouter(new T.Object3D(), delai, null, () => this.dessin(forme, pos, taille, duree, pal, { sol, monte, grandit, angle, etire, suit, op, devant, ordre })); }
    const m = new T.Mesh(PLAN, matiere(forme).clone()); m.material.uniforms.uT = temps; m.material.uniforms.c.value = PAL[pal]; m.material.uniforms.g.value = alea(0, 50); m.material.uniforms.op.value = op; m.position.copy(pos); m.renderOrder = ordre;
    if (sol) { m.rotation.set(-Math.PI / 2, 0, alea(0, 6)); m.position.y = Math.max(.05, m.position.y); }
    const p0 = m.position.clone();
    return this.ajouter(m, duree, (k, dt, e) => {
      m.material.uniforms.t.value = k; const s = taille * (1 + grandit * ease(k)); m.scale.set(s, s * etire, 1);
      if (suit) p0.copy(suit()); m.position.copy(p0); m.position.y += monte * k;
      if (!sol) { m.quaternion.copy(this.s.camera.quaternion); if (angle) m.rotateZ(angle); if (devant) m.position.addScaledVector(this.sommet.subVectors(this.s.camera.position, m.position).normalize(), devant); }
    });
  }
  eclats(pos, pal, n = 14, force = 4.5, taille = .07, duree = .55, monte = 1) {
    const M = new T.InstancedMesh(LOSANGE, new T.MeshBasicMaterial({ color: PAL[pal][1] }), n), P = [], o = new T.Object3D(); M.frustumCulled = false;
    for (let i = 0; i < n; i++) { const a = alea(0, 6.28); P.push({ p: pos.clone(), v: new T.Vector3(Math.cos(a) * alea(.4, 1), alea(.2, 1.3) * monte, Math.sin(a) * alea(.4, 1)).multiplyScalar(force * alea(.5, 1)), s: taille * alea(.6, 1.6) }); M.setColorAt(i, PAL[pal][i % 3]); }
    this.ajouter(M, duree, (k, dt) => { P.forEach((q, i) => { q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); o.position.copy(q.p); o.lookAt(q.p.x + q.v.x, q.p.y + q.v.y, q.p.z + q.v.z); const s = q.s * (1 - k * k); o.scale.set(s * .6, s * .6, s * 2.6); o.updateMatrix(); M.setMatrixAt(i, o.matrix); }); M.instanceMatrix.needsUpdate = true; });
  }
  // eclair tendu entre deux points, redessine toutes les 45 ms
  eclair(a, b, duree = .35, large = .09, pal = 'Foudre') {
    const N = 14, mk = (c, o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); const I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, depthWrite: false, transparent: true })); m.frustumCulled = false; m.renderOrder = o; return m; };
    const G = new T.Group(), A = mk(PAL[pal][2], 6), B = mk(PAL[pal][0], 7); G.add(A, B); let prochain = 0;
    const p = new T.Vector3(), d = new T.Vector3(), c = new T.Vector3();
    this.ajouter(G, duree, (k, dt, e) => {
      if (e.t < prochain && k) return; prochain = e.t + .045; const x = typeof a === 'function' ? a() : a, y = typeof b === 'function' ? b() : b, L = x.distanceTo(y);
      const J = [...Array(N)].map((_, i) => i && i < N - 1 ? new T.Vector3(alea(-1, 1), alea(-1, 1), alea(-1, 1)).multiplyScalar(.09 * Math.min(4, L) * .8) : new T.Vector3());
      for (const [m, w] of [[A, large * 2.2], [B, large * .8]]) { const P = m.geometry.attributes.position; for (let i = 0; i < N; i++) { p.lerpVectors(x, y, i / (N - 1)).add(J[i]); d.subVectors(y, x).normalize(); c.subVectors(this.s.camera.position, p).cross(d).normalize().multiplyScalar(w * (1 - k) * (i % 2 ? 1 : .55)); P.setXYZ(i * 2, p.x + c.x, p.y + c.y, p.z + c.z); P.setXYZ(i * 2 + 1, p.x - c.x, p.y - c.y, p.z - c.z); } P.needsUpdate = true; }
    });
  }
  cristaux(pos, n = 7, haut = 1.5, rayon = .55, duree = 1.5, pal = 'Glace') {
    const G = new T.Group(); G.position.copy(pos); G.position.y = 0; const M = [new T.MeshBasicMaterial({ color: PAL[pal][1] }), new T.MeshBasicMaterial({ color: PAL[pal][2] }), new T.MeshBasicMaterial({ color: PAL[pal][0] })], encre = new T.MeshBasicMaterial({ color: '#142052', side: T.BackSide });
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + alea(-.2, .2), h = haut * alea(.55, 1), r = h * .16, c = new T.Group(); for (const [g, m, s] of [[CRISTAL, M[i % 2], 1], [POINTE, M[2], 1], [CRISTAL, encre, 1.14], [POINTE, encre, 1.14]]) { const q = new T.Mesh(g, m); q.scale.set(s, s === 1 ? 1 : 1.03, s); c.add(q); } c.userData = { h, r }; c.position.set(Math.cos(a) * rayon, 0, Math.sin(a) * rayon); c.rotation.set(Math.sin(a) * .35, alea(0, 6), -Math.cos(a) * .35); G.add(c); }
    this.ajouter(G, duree, (k, dt, e) => G.children.forEach((c, i) => { const q = Math.min(1, Math.max(0, e.t * 7 - i * .25)), f = k > .86 ? 1 - (k - .86) / .14 : 1; const s = ease(q) * f; c.scale.set(c.userData.r * s + 1e-4, c.userData.h * s * .8 + 1e-4, c.userData.r * s + 1e-4); }), () => this.eclats(pos.clone().setY(.8), pal, 16, 3.5, .08));
  }
  // rideau de lumiere au-dessus de l'equipe
  aurore(z, duree = 2.1) {
    for (let j = 0; j < 3; j++) {
      const g = new T.PlaneGeometry(10, 2.6, 48, 1), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, uT: temps, g: { value: j * 3.7 } },
        vertexShader: 'varying vec2 u;uniform float uT,g;void main(){u=uv;vec3 p=position;p.z+=sin(p.x*.9+uT*1.6+g)*.5;p.y+=sin(p.x*.5+uT+g)*.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
        fragmentShader: `varying vec2 u;uniform float t,uT,g;${BRUIT}void main(){float r=n(vec2(u.x*22.+uT*.7+g,1.));float a=smoothstep(0.,.18,u.y)*pow(max(0.,1.-u.y),1.3)*(.35+.75*step(.42,r))*sin(3.1416*min(1.,t*1.05))*smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x);vec3 c=mix(vec3(.10,1.,.55),vec3(.35,.35,1.),smoothstep(.1,.8,u.y+sin(u.x*6.+g)*.2));gl_FragColor=vec4(c,clamp(a*.62,0.,.8));}` }));
      m.position.set(0, 1.5 + j * .35, z - .5 + j * .45); this.ajouter(m, duree, k => m.material.uniforms.t.value = k);
    }
  }
  symbole(url, pos, taille = .55, duree = 1.1) { // le symbole de la reaction, grand, au-dessus de la cible
    const m = new T.Sprite(new T.SpriteMaterial({ map: url, depthTest: false, transparent: true })); m.position.copy(pos); m.renderOrder = 20;
    this.ajouter(m, duree, k => { const s = taille * (k < .12 ? 2.4 - 1.4 * ease(k / .12) : k > .8 ? 1 - (k - .8) * 3 : 1); m.scale.set(s, s, 1); m.position.y = pos.y + .12 * Math.sin(k * 3.14); m.material.opacity = k > .8 ? 1 - (k - .8) / .2 : 1; });
  }
  // --------- le sol partage : un seul dessin par element, l'onde part du lanceur
  // Un simple cercle de la couleur de l'element, les dalles restent visibles. Deux couches : l'ancien sol, et le nouveau qui s'ouvre depuis le lanceur.
  #sol() {
    const g = new T.CircleGeometry(5.8, 96).rotateX(-Math.PI / 2); this.uSol = { front: { value: 99 }, o: { value: new T.Vector2() } }; this.couches = {}; this.solActuel = null;
    for (const nom in SOLS) for (const rang of [0, 1]) {
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - rang, polygonOffsetUnits: -4 - rang * 4, uniforms: { uT: temps, c: { value: new T.Color(SOLS[nom]) }, front: rang ? this.uSol.front : { value: 99 }, o: this.uSol.o, efface: rang ? { value: -99 } : this.uSol.front },
        vertexShader: 'varying vec2 w;void main(){w=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 w;uniform float front,efface,uT;uniform vec2 o;uniform vec3 c;
        float trait(float d,float l){float a=fwidth(d);return 1.-smoothstep(l-a,l+a,abs(d));}
        void main(){ float r=length(w),q=length(w-o),f=front-q; if(f<0.||efface>q)discard;
          float a=.60+.16*smoothstep(2.5,5.6,r)+.03*sin(uT*2.),b=max(trait(r-5.60,.11),trait(r-5.24,.03)),onde=1.-smoothstep(.0,.35,f);
          gl_FragColor=vec4(mix(c,vec3(1.),max(b*.22,onde*.8)),max(a,max(b,onde)));
          #include <colorspace_fragment>
        }` })); m.position.y = .035 + rang * .004; m.renderOrder = rang; m.visible = false; this.s.scene.add(m); (this.couches[nom] ??= [])[rang] = m;
    }
  }
  changerSol(el, depuis) {
    const avant = this.solActuel; this.solActuel = el || null; for (const n in this.couches) { this.couches[n][0].visible = !!depuis && n === avant; this.couches[n][1].visible = n === el; }
    this.uSol.o.value.set(depuis?.x || 0, depuis?.z || 0); this.uSol.front.value = depuis ? 0 : 99;
  }

  // --------- vocabulaire : lancer, voyage, impact, pour chaque element
  prepare(pos, el) { this.dessin('anneau', pos.clone().setY(.06), 1.5, .5, el, { sol: true }); this.dessin('lueur', pos.clone().setY(1), 1.6, .5, el); for (let i = 0; i < 5; i++) this.dessin(el === 'Feu' ? 'flamme' : el === 'Foudre' ? 'eclair' : 'boule', pos.clone().add(new T.Vector3(alea(-.6, .6), alea(.1, .6), alea(-.6, .6))), alea(.18, .34), .4, el, { monte: 1.1, delai: i * .05 }); }
  voyage(a, b, el, duree) { // projectile qui arrive pile a l'impact
    const o = new T.Object3D(), p = new T.Vector3(), mil = a.clone().lerp(b, .5); mil.y += .7; let prochain = 0;
    const q = k => p.copy(a).multiplyScalar((1 - k) * (1 - k)).addScaledVector(mil, 2 * k * (1 - k)).addScaledVector(b, k * k);
    if (el === 'Foudre') { this.ajouter(o, Math.max(.02, duree - .12), null, () => { this.eclair(a, b, .32, .13); this.eclair(a, b, .26, .06); }); return; }
    this.ajouter(o, duree, (k, dt, e) => { o.position.copy(q(k * k * (3 - 2 * k))); if (e.t >= prochain) { prochain = e.t + .03; this.dessin(el === 'Glace' ? 'etoile' : 'boule', o.position.clone(), alea(.22, .36), .28, el, { grandit: -.4 }); if (el === 'Glace') this.eclats(o.position.clone(), 'Glace', 2, 1, .06, .4); } });
    this.dessin('boule', a.clone(), .55, duree, el, { suit: () => o.position });
  }
  impact(pos, el, fort = 1) {
    const s = .75 + .35 * fort, bas = pos.clone().setY(.06); this.secousse = Math.max(this.secousse, .10 + .10 * fort);
    this.dessin('etoile', pos, 1.05 * s, .2, el || 'Coup', { devant: .5, grandit: .35 }); this.dessin('anneau', bas, 1.6 * s, .45, el || 'Coup', { sol: true, grandit: .4 }); this.dessin('lueur', pos, 2.2 * s, .3, el || 'Coup');
    this.eclats(pos, el || 'Coup', 10 + 6 * fort, 4 + fort, .06);
    if (el === 'Feu') { for (let i = 0; i < 5; i++) this.dessin('flamme', bas.clone().add(new T.Vector3(alea(-.5, .5), .45, alea(-.4, .4))), alea(.55, .9) * s, alea(.4, .65), 'Feu', { monte: .5, etire: 1.3, delai: i * .04 }); }
    else if (el === 'Eau') { this.dessin('colonne', pos.clone().setY(1), 1.15 * s, .55, 'Eau', { etire: 1.25 }); for (let i = 0; i < 6; i++) this.dessin('boule', pos.clone().add(new T.Vector3(alea(-.6, .6), alea(-.3, .5), alea(-.3, .3))), alea(.16, .32), .45, 'Eau', { monte: .9, delai: i * .03 }); }
    else if (el === 'Foudre') { for (let i = 0; i < 3; i++) this.ajouter(new T.Object3D(), .01 + i * .07, null, () => this.eclair(pos.clone().add(new T.Vector3(alea(-1.2, 1.2), 4.5, alea(-.6, .6))), pos.clone().add(new T.Vector3(alea(-.2, .2), alea(-.6, .3), 0)), .24, .11)); }
    else if (el === 'Glace') this.cristaux(pos, 6, 1.05 * s, .5, .7);
  }
  taille(pos, el, angle, grand = 1) { this.dessin('croissant', pos, 1.35 * grand, .3, el || 'Coup', { devant: .45, angle }); }
  soin(pos) { this.dessin('anneau', pos.clone().setY(.06), 1.1, .6, 'Soin', { sol: true }); for (let i = 0; i < 7; i++) this.dessin('etoile', pos.clone().add(new T.Vector3(alea(-.5, .5), alea(0, 1.2), alea(-.3, .3))), alea(.12, .22), .6, 'Soin', { monte: .9, delai: i * .06 }); }
  bouclier(pos) { this.dessin('anneau', pos.clone().setY(1), 1.25, .55, 'Garde', { devant: .4 }); this.dessin('etoile', pos.clone().setY(1), .8, .35, 'Garde', { devant: .5 }); this.dessin('anneau', pos.clone().setY(.06), 1.2, .5, 'Garde', { sol: true }); }
  brume(z) { // nuages qui entourent l'equipe tant que la prochaine attaque est reduite
    const L = []; for (let i = 0; i < 9; i++) { const p = new T.Vector3(-4.4 + i * 1.1, alea(.2, .75), z + (i % 2 ? .75 : -.85)); let e; const pousse = () => { e = L[i] = this.dessin('nuage', p, alea(.75, 1.05), 0, 'Vapeur', { op: .93 }); const f = e.fait, ph = alea(0, 6); e.fait = (k, dt, x) => { f(0, dt, x); const a = Math.min(1, x.t * 2.2); x.o.material.uniforms.t.value = .16 + .28 * a + .06 * Math.sin(x.t * 1.4 + ph); x.o.position.x += Math.sin(x.t * .7 + ph) * .16; }; }; pousse(); }
    return () => L.forEach(e => { this.dessin('nuage', e.o.position.clone(), e.o.scale.x, .5, 'Vapeur', { monte: .6, op: .8 }); this.retirer(e); });
  }
  reaction(nom, { cible, cibles, equipe, camera }) { // chaque reaction : un geste unique
    const p = cible.clone().setY(1);
    if (nom === 'EXPLOSION') { this.secousse = .55; this.dessin('lueur', p, 4, .5, 'Feu'); this.dessin('etoile', p, 2.3, .2, 'Feu', { devant: .8 }); this.dessin('boule', p, 1.35, .6, 'Feu', { devant: .6, grandit: .35, delai: .05 }); this.dessin('anneau', p.clone().setY(.06), 4.2, .7, 'Feu', { sol: true }); this.dessin('anneau', p.clone().setY(.07), 3, .5, 'Foudre', { sol: true, delai: .08 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; this.dessin(i % 2 ? 'nuage' : 'boule', p.clone().add(new T.Vector3(Math.cos(a) * 1.15, alea(-.4, .7), Math.sin(a) * .8)), alea(.4, .7), alea(.5, .8), i % 2 ? 'Fumee' : 'Feu', { monte: .8, delai: .12 + i * .025 }); } this.eclats(p, 'Feu', 30, 8, .11, .8); }
    if (nom === 'ÉLECTROCUTION') { this.secousse = .35; const o = p.clone().setY(5.5); this.eclair(o, p, .55, .2); cibles.forEach((c, i) => { const q = c.clone().setY(1); this.ajouter(new T.Object3D(), .06 + i * .07, null, () => { this.eclair(p, q, .7, .13); this.eclair(o, q, .4, .1); this.dessin('etoile', q, 1.2, .3, 'Foudre', { devant: .5 }); this.dessin('anneau', q.clone().setY(.06), 1.5, .5, 'Foudre', { sol: true }); this.eclats(q, 'Foudre', 12, 5); }); }); }
    if (nom === 'GEL') { this.secousse = .25; this.cristaux(p, 9, 2.1, .62, 1.7); this.dessin('etoile', p, 1.6, .3, 'Glace', { devant: .5 }); this.dessin('anneau', p.clone().setY(.06), 2.4, .7, 'Glace', { sol: true }); }
    if (nom === 'CHOC THERMIQUE') { this.secousse = .4; this.dessin('colonne', p.clone().setY(1.3), 1.2, .55, 'Feu', { etire: 1.6 }); this.cristaux(p, 6, 1.3, .6, .55); this.dessin('etoile', p, 2.2, .3, 'Glace', { devant: .7, delai: .3 }); this.dessin('croissant', p, 1.7, .35, 'Feu', { devant: .6, angle: .8, delai: .32 }); this.dessin('croissant', p, 1.7, .35, 'Glace', { devant: .6, angle: 3.6, delai: .36 }); this.eclats(p, 'Feu', 14, 6); this.eclats(p, 'Glace', 14, 6); }
    if (nom === 'VAPEUR') { this.secousse = .2; for (let i = 0; i < 6; i++) this.dessin('nuage', p.clone().add(new T.Vector3(alea(-.7, .7), alea(-.4, .5), alea(-.3, .5))), alea(.7, 1.1), .8, 'Vapeur', { monte: 1, delai: i * .04 }); equipe.forEach((q, i) => this.dessin('nuage', q.clone().setY(.7), 1.3, .9, 'Vapeur', { delai: .25 + i * .06, monte: .3 })); }
    if (nom === 'AURORE') this.aurore(equipe.reduce((s, q) => s + q.z, 0) / equipe.length);
  }
}

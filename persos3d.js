// Personnages : chargement des GLB et rendu anime, repris trait pour trait de M_Anime (ImporterAnime.py).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { souder } from './souder.js';

const TENUE = .8; /* seconde du clip garde ou Akatsuki se fige pendant son contre */
const draco = new DRACOLoader().setDecoderPath('lib/draco/');
export const chargeur = new GLTFLoader().setDRACOLoader(draco);
export const temps = { value: 0 };
export const CHALEUR = { '': [1, .72, .2, .9], Feu: [1, .30, .04, 2], Eau: [.15, .55, 1, 1], Foudre: [1, .72, .12, 1.1], Glace: [.22, .62, 1, .9] };

const SOMMET = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec4 vc; varying vec2 vUv2; varying vec3 vN, vP, vPos0; varying vec4 vVC; varying float vHaut;
uniform float uCoque; attribute vec4 ag; flat varying vec4 vG;
#if VISAGE
attribute float rang;
#endif
void main(){
  vUv2 = uv; vVC = vc; vG = ag;
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vPos0 = position * 100.;
  vec4 mv = modelViewMatrix * vec4(transformed, 1.);
  vN = normalize(transformedNormal);
  if (uCoque > 0.) mv.xyz += normalize(vN) * max(.0013, -mv.z * .00032) * uCoque;
  vP = mv.xyz; vHaut = (modelMatrix * vec4(transformed, 1.)).y * 100.;
  gl_Position = projectionMatrix * mv;
  #if VISAGE
  { vec4 f = projectionMatrix * vec4(mv.xy, mv.z + rang * .0007, 1.); gl_Position.z = f.z / f.w * gl_Position.w; } /* yeux, cils et sourcils poses les uns sur les autres : ordre fixe */
  #endif
  if (uCoque > 0.) { vec4 f = projectionMatrix * vec4(mv.xy, mv.z - RECUL, 1.); gl_Position.z = f.z / f.w * gl_Position.w; } /* contour un peu en retrait : il ne perce plus les tissus fins */
}`;

const BRUIT = `
float bh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float bn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z)-.5;}
float bf(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*bn(p);p=p*2.03+17.1;a*=.55;}return s;}`;

// Genre : 0 tissu, 1 peau, 2 metal, 3 cuir, 4 lueur ou visage peint, 5 gemme
// vG = couche de texture, genre, force de la lueur, palette (1 = couleurs nettes, sans niveaux reduits)
const PIXEL = `
uniform mediump sampler2DArray carte; uniform float uTemps, uFlash, uFondu; uniform vec4 uChaleur; uniform vec3 uTeinte, uAura;
varying vec2 vUv2; varying vec3 vN, vP, vPos0; varying vec4 vVC; varying float vHaut; flat varying vec4 vG;
#define sat(x) clamp(x,0.,1.)
#define PAS(x) sat((vm-(x))/d+.5)
${BRUIT}
vec3 dessin(vec3 Tex, vec3 N, vec3 Cam, vec3 L, float l, float dl){
  float ao = vVC.b, bord = 1. - abs(dot(N, Cam)); int G = int(vG.y + .5);
  if (G == 4) return Tex * vG.z * (vG.z > 1.01 ? 1. + .12*sin(uTemps*5. + vPos0.y*.08) : 1.);
  if (G == 1) return Tex * mix(vec3(.76,.52,.56), vec3(1), smoothstep(.20,.23, NEUF == 1 ? l - ao*.20 : l));
  if (G == 5) { float f0 = sat(dot(N,Cam)), b0 = bf(vPos0*.2 + vec3(0,-uTemps*.3,0));
    return Tex*(.45+b0*1.3+(1.-f0)*.35)*1.5 + pow(sat(dot(reflect(-Cam,N),L)),30.)*1.6; }
  if (G == 2) {
    float vm = l - ao*.34, d = max(dl, .004);
    vec3 k = mix(vec3(.26,.20,.40), vec3(.42,.34,.52), PAS(.27));
    k = mix(k, vec3(1), PAS(.30)); k = mix(k, vec3(1.75,1.75,1.85), PAS(.60)); k = mix(k, vec3(3.1,3.1,3.3), PAS(.80));
    vec3 cm = min(Tex*k, vec3(1.05));
    if (vVC.g > .5) {
      float b = bf(vPos0*.15 - vec3(0,uTemps*1.5,0));
      float h = sat((vVC.r*1.10 + b*1.1*smoothstep(.02,.5,vVC.r) - .10)*(.88+.12*sin(uTemps*5.+vPos0.y*.09)));
      cm += (uChaleur.rgb*pow(h,1.4) + pow(h,5.))*uChaleur.a;
    }
    return cm;
  }
  #if NEUF
  float v = l - ao*.40, lum = sat(dot(Tex, vec3(.2126,.7152,.0722))*5.);
  float jau = sat((min(Tex.r,Tex.g)-Tex.b)*1.5);
  vec3 f = mix(mix(vec3(.60,.55,.78), vec3(.46,.42,.60), lum)*mix(vec3(1), vec3(1.22,.76,.62), jau), vec3(1), smoothstep(.271,.299,v));
  f = mix(f, vec3(.30,.25,.46), smoothstep(0.,.16,.10-v)*.55);
  vec3 c = mix(Tex*f, Tex*vec3(1.25,.62,.60), smoothstep(.235,.285,v)*(1.-smoothstep(.289,.355,v))*.20);
  c *= mix(vec3(.74,.70,.84), vec3(1), smoothstep(-10.,95.,vHaut));
  c = mix(c, 1.-(1.-c)*(1.-sat(Tex+vec3(.10,.09,.16))), smoothstep(.70,.78,bord)*smoothstep(.16,.34,l)*.55);
  if (G == 3) {
    float nh = sat(dot(N, normalize(L+Cam))), g = nh*nh*(.0311-1.)+1., s = .75*.0311/(3.14159*g*g)/max(.25,1.-bord);
    c += vec3(.55,.50,.78)*smoothstep(.30,.42,s)*.16 + vec3(.80,.78,1.)*smoothstep(1.15,1.35,s)*.34;
  }
  return c;
  #else
  return Tex * mix(vec3(.46,.42,.60), vec3(1), smoothstep(.27,.30,l));
  #endif
}
void main(){
  vec4 t = texture(carte, vec3(vUv2, vG.x), vG.w > .5 ? -12. : 0.);
  #if TROUS
  if (t.a < .45) discard;
  #endif
  if (vG.z < 0. && !gl_FrontFacing) discard;
  if (uFondu < 1. && bh(floor(gl_FragCoord.xyz)) > uFondu) discard;
  vec3 Cam = normalize(-vP), N = normalize(vN); if (dot(N,Cam) < 0.) N = -N;
  vec3 L = normalize(vec3(-.46,.67,.59)); float l = sat(dot(N,L))*.95;
  vec3 c = dessin(t.rgb*uTeinte, N, Cam, L, l, fwidth(l - vVC.b*.34));
  c += uAura * pow(1.-abs(dot(N,Cam)), 2.5);
  c = mix(c, vec3(1.), uFlash);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const ENCRE = `uniform float uFondu; varying vec2 vUv2; flat varying vec4 vG; uniform mediump sampler2DArray carte; ${BRUIT}
void main(){
#if TROUS
if (texture(carte, vec3(vUv2, vG.x)).a < .45) discard;
#endif
if (uFondu < 1. && bh(floor(gl_FragCoord.xyz)) > uFondu) discard; gl_FragColor = vec4(.012,.006,.018,1.);
#include <colorspace_fragment>
}`;

function genre(n) {
  if (/Eye|Brow|Mouth|Face_00|Lueur/.test(n)) return 4;
  if (/^M_Metal/.test(n)) return 2;
  if (/^M_Gemme/.test(n)) return 5;
  if (/SKIN|^M_Peau/.test(n)) return 1;
  if (/^M_Cuir|^Cuir|^Semelle|^Talon/.test(n)) return 3;
  return 0;
}

// Chaque perso tient en deux pieces, pleine et trouee (cheveux, plumes), avec une seule pile de textures :
// une vingtaine de dessins de moins par perso et par passe. Fait une fois par modele.
const ORDRE = ['Face_00', 'EyeWhite', 'EyeIris', 'EyeExtra', 'EyeHighlight', 'Eyeline', 'Eyelash', 'Brow'];
const COTE = () => reglage.suffixe ? 512 : 1024;
function fusionner(gltf, M, cle) {
  if (gltf.fusion) return gltf.fusion;
  const cartes = [...new Set(M.map(o => o.material.map))], n = COTE(), data = new Uint8Array(n * n * 4 * cartes.length), k = document.createElement('canvas'); k.width = k.height = n; const g = k.getContext('2d', { willReadFrequently: true });
  cartes.forEach((m, i) => { g.clearRect(0, 0, n, n); if (!m?.image) { g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); } else { g.imageSmoothingEnabled = !palette(m); g.drawImage(m.image, 0, 0, n, n); } data.set(g.getImageData(0, 0, n, n).data, i * n * n * 4); m?.dispose(); });
  const carte = new T.DataArrayTexture(data, n, n, cartes.length); Object.assign(carte, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: reglage.suffixe ? 1 : 4, needsUpdate: true }); carte.onUpdate = () => { carte.image.data = null; };
  const plat = (a, F, t, defaut) => { const r = new F(a.count * t); for (let i = 0; i < a.count; i++) for (let k = 0; k < t; k++) r[i * t + k] = k < a.itemSize ? a.getComponent(i, k) : defaut; return new T.BufferAttribute(r, t); };
  const piece = o => { const g = new T.BufferGeometry(), A = o.geometry.attributes, c = A.position.count, m = o.material.map, nom = o.material.name;
    for (const [a, F, t] of [['position', Float32Array, 3], ['normal', Float32Array, 3], ['uv', Float32Array, 2], ['skinIndex', Uint16Array, 4], ['skinWeight', Float32Array, 4]]) g.setAttribute(a, plat(A[a], F, t, 0));
    g.setAttribute('vc', A.color ? plat(A.color, Float32Array, 4, 1) : new T.BufferAttribute(new Float32Array(c * 4), 4)); const f = new Float32Array(c * 4), v = [cartes.indexOf(m), genre(nom), /^M_Lueur/.test(nom) ? 2.2 : DOUBLURE.test(nom) || ENDROIT[cle.toLowerCase()] === nom ? -1 : 1, palette(m) ? 1 : 0]; for (let i = 0; i < c; i++) f.set(v, i * 4); g.setAttribute('ag', new T.BufferAttribute(f, 4));
    if (o.morphTargetDictionary) { g.morphAttributes.position = o.geometry.morphAttributes.position.map(a => plat(a, Float32Array, 3)); g.morphTargetsRelative = o.geometry.morphTargetsRelative; } g.setIndex([...o.geometry.index.array]); return g; };
  const face = M.filter(o => o.morphTargetDictionary).map(o => [Math.max(0, ORDRE.findIndex(x => o.material.name.includes(x))), o]).sort((a, b) => a[0] - b[0]).map(([k, o]) => { const g = piece(o); g.setAttribute('rang', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; });
  const corps = M.filter(o => !o.morphTargetDictionary), L = [corps.filter(o => !o.material.transparent), corps.filter(o => o.material.transparent)].map(l => l.length ? souder(mergeGeometries(l.map(piece))) : null);
  return gltf.fusion = { carte, plein: L[0], troue: L[1], visage: face.length ? mergeGeometries(face) : null, mines: M.find(o => o.morphTargetDictionary)?.morphTargetDictionary };
}
const DOUBLURE = /^Tissu_(manteau_xd|manteau_dd|traine_d|ciel_d|blouse_d|jupe_wd|eau_d|cape_id|vague_d)/; /* dessinee seulement vue de l'interieur, sinon elle traverse le tissu du dessus */
const ENDROIT = { alienor: 'Tissu', cassandre: 'Tissu', ondine: 'Tissu_eau1' }; /* meme chose pour le dessus de leurs manches larges, qui percait la doublure */
const palette = m => /Palette/.test(m?.name || '');
const cache = {};
export const reglage = { suffixe: '' }; // '_l' : modeles legers pour telephone
export function charger(cle, progres) { return cache[cle] ??= chargeur.loadAsync(`persos/${cle.toLowerCase()}${reglage.suffixe}.glb`, progres).catch(e => { delete cache[cle]; throw e; }); /* un echec n'est pas garde : on pourra reessayer */ }

export class Perso3D {
  // infos = data.json persos[cle] : el, neuf, clips { nom: { duree, impact } }, mines { clip: { mine: [[image, poids]] } }
  static async creer(cle, infos) { return new Perso3D(await charger(cle), cle, infos); }
  constructor(gltf, cle, infos) {
    this.cle = cle; this.infos = infos; this.racine = new T.Group(); this.modele = clone(gltf.scene); this.racine.add(this.modele);
    this.u = { uTemps: temps, uFlash: { value: 0 }, uFondu: { value: 1 }, uAura: { value: new T.Color(0, 0, 0) }, uTeinte: { value: new T.Color(1, 1, 1) } };
    this.mines = []; const M = []; this.modele.traverse(o => { if (o.isSkinnedMesh) M.push(o); }); const F = fusionner(gltf, M, cle), chaleur = { value: new T.Vector4(...CHALEUR[infos.el]) }, tete = M[0];
    const dessin = (encre, trous, visage = false) => new T.ShaderMaterial({ vertexShader: SOMMET, fragmentShader: encre ? ENCRE : PIXEL, side: encre ? T.BackSide : T.DoubleSide, defines: { RECUL: '.04', VISAGE: visage ? 1 : 0, NEUF: infos.neuf ? 1 : 0, TROUS: trous ? 1 : 0 }, uniforms: { ...this.u, carte: { value: F.carte }, uChaleur: chaleur, uCoque: { value: encre ? 1 : 0 } } });
    for (const [g, trous] of [[F.plein, false], [F.troue, true]]) if (g) for (const encre of [false, true]) { const k = new T.SkinnedMesh(g, dessin(encre, trous)); k.bind(tete.skeleton, tete.bindMatrix); k.frustumCulled = false; k.castShadow = encre && !trous; k.renderOrder = encre ? 1 : 0;/* contour apres le corps : presque tout est deja cache */ tete.parent.add(k); }
    if (F.visage) { const k = new T.SkinnedMesh(F.visage, dessin(false, true, true)); k.morphTargetDictionary = F.mines; k.morphTargetInfluences = Object.keys(F.mines).map(() => 0); k.name = 'Visage'; k.bind(tete.skeleton, tete.bindMatrix); k.frustumCulled = false; tete.parent.add(k); this.mines.push(k); } // une seule piece : neuf dessins et neuf squelettes de moins par perso
    for (const o of M) o.removeFromParent();
    this.melange = new T.AnimationMixer(this.modele); this.clips = {};
    for (const a of gltf.animations) this.clips[a.name.toLowerCase()] = a;
    this.action = null; this.nom = ''; this.jouer('idle', { boucle: true, fondu: 0 });
    this.melange.setTime(Math.random() * 3);
  }
  os(nom) { this.squelette ??= {}; return this.squelette[nom] ??= this.modele.getObjectByName(T.PropertyBinding.sanitizeNodeName(nom)) || null; } /* un os par son nom d'Unreal */
  duree(nom) { return this.clips[nom]?.duration || 0; }
  impact(nom) { return (this.infos.clips[nom]?.impact ?? 20) / 30; }
  jouer(nom, { boucle = false, fondu = .15, vitesse = 1 } = {}) {
    const c = this.clips[nom]; if (!c) return 0;
    const a = this.melange.clipAction(c); a.reset(); a.timeScale = vitesse; a.setLoop(boucle ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.play();
    if (this.action && this.action !== a) { if (fondu) this.action.crossFadeTo(a, fondu, false); else this.action.stop(); }
    this.action = a; this.nom = nom; return c.duration / vitesse;
  }
  avancer(dt) {
    if (this.tenue && !this.gardeVue && this.action) { this.action.paused = false; this.tenue = false; }
    this.melange.update(dt);
    if (this.gardeVue && this.clips.garde && !this.mort) { /* Akatsuki reste en garde tant que son contre est pret */
      if (this.nom === 'idle') this.jouer('garde', { fondu: .2 });
      if (this.nom === 'garde' && this.action.time >= TENUE) { this.action.time = TENUE; this.action.paused = true; this.tenue = true; }
    }
    if (this.nom !== 'idle' && this.nom !== 'mort' && this.action && this.action.time >= this.action.getClip().duration - .16) this.jouer('idle', { boucle: true, fondu: .22 });
    const J = this.infos.mines?.[this.nom] || {}, im = this.action ? this.action.time * 30 : 0;
    for (const o of this.mines) for (const m in o.morphTargetDictionary) {
      const K = J[m]; let v = 0;
      if (K) { let i = 0; while (i < K.length && K[i][0] <= im) i++; const a = K[i - 1], b = K[i]; v = !a ? 0 : !b ? a[1] : a[1] + (b[1] - a[1]) * (im - a[0]) / Math.max(.001, b[0] - a[0]); }
      o.morphTargetInfluences[o.morphTargetDictionary[m]] = v;
    }
  }
}

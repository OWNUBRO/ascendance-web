/* Moteur d'effets : AEffetAnime (Unreal) porte trait pour trait. Il joue les partitions de partitions.js, 30 images par seconde.
   Tout est calcule dans le repere d'Unreal (cm, Z en haut) ; le groupe racine le pose dans la scene (x, z, y) / 100. */
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { chargeur, temps } from './persos3d.js';
import { CODES } from './matieres_fx.js';
import { Partitions, AURAS, partitionPassif, partitionConsequence } from './partitions.js';
import { bruit } from './bruit.js';
import { V, M, Q4, IDENTITE, plus, moins, fois, neg, copie, Al, Gauss, Pal, Arret, Lames, Coups, MatiereDe, EMat, EVol, EstFeu, EstRoche, EstGlace, MatRoche, SymboleEffet, deReper } from './outils_fx.js';
import { partitionJoker } from './joker_fx.js';
import { partitionQuatre } from './quatre_fx.js';
import { partitionQuatorze, poserQuatorze } from './quatorze_fx.js';

const lin = h => [0, 2, 4].map(k => ((parseInt(h.slice(k, k + 2), 16) / 255 + .055) / 1.055) ** 2.4), TEINTES = { feu: ['4a1a2b', 'a81c1f', 'f2440f', 'ff991a', 'fff29e'], gris: ['66669e', '9ea1d6', 'd6def7', 'ffffff', 'ffffff'], eau: ['0a3394', '1775db', '6bd1fa', 'ffffff', 'ffffff'] };
const PLANCHES = { feu_explo1: ['explosion1', 30, 0, 'feu'], feu_explo2: ['explosion2', 30, 0, 'feu'], feu_foyer: ['flamme', 24, 1, 'feu'], feu_meche: ['meche', 16, 0, 'feu'], nuage: ['fumee', 30, 0, 'gris'], gerbe: ['gerbe', 30, 0, 'eau'], rouleau: ['vague', 30, 0, 'eau'] };
const REFAITS = new Set(['Eclat', 'Coup', 'Croissant', 'Eclair', 'Trainee', 'Trombe'].map(n => 'M_FX_' + n)), ROCHES = { MI_Roche_terre: [.40, .33, .27], MI_Roche_jade: [.34, .37, .34], MI_Glace: null, MI_Glace_sang: [1.15, .30, 1] };
const TETE = o => `precision highp float; varying vec2 UV; varying vec3 Nrm, Cam, Pos; varying vec4 VC; varying float Fonte;
uniform float Age, K, Seed, Fondu, Branches, Images, Boucle, Chaud, Enfer, Trait, uT; uniform vec4 C0, C1, C2, C3, Acc, B0, B1, B2, B3, B4, Teinte; uniform sampler2D Tex;
#define sat(x) clamp(x,0.,1.)
float ss(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
${o < 5 ? 'uniform highp sampler3D bruit; float B_n(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(bruit,(i+f+.5)/32.,0.).r-.5;}' : `float B_h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float B_n(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 return mix(mix(mix(B_h(i),B_h(i+vec3(1,0,0)),f.x),mix(B_h(i+vec3(0,1,0)),B_h(i+vec3(1,1,0)),f.x),f.y),mix(mix(B_h(i+vec3(0,0,1)),B_h(i+vec3(1,0,1)),f.x),mix(B_h(i+vec3(0,1,1)),B_h(i+vec3(1,1,1)),f.x),f.y),f.z)-.5;}`}
float B_f(vec3 p,float o){float a=.5,s=0.;for(int i=0;i<${o};i++){if(float(i)>=o)break;s+=a*B_n(p);p=p*2.03+17.1;a*=.55;}return s;}
vec2 B_g(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float B_v(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);float d=length(o+B_g(i+o)-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
vec3 B_R4(float v,vec4 a,vec4 b,vec4 c,vec4 d){vec3 q=mix(a.rgb,b.rgb,sat((v-a.a)/max(b.a-a.a,1e-4)));q=mix(q,c.rgb,sat((v-b.a)/max(c.a-b.a,1e-4)));return mix(q,d.rgb,sat((v-c.a)/max(d.a-c.a,1e-4)));}
float B_S(float v,float w,float a){return ss(-w,w,v-a);}
float B_D(float v,float s){return B_S(v,max(fwidth(v),1e-4)*.9,s);}
vec3 B_T4(float v,vec4 a,vec4 b,vec4 c,vec4 d){float w=max(fwidth(v),1e-4)*.9;vec3 q=mix(a.rgb,b.rgb,B_S(v,w,.26));q=mix(q,c.rgb,B_S(v,w,.46));return mix(q,d.rgb,B_S(v,w,.72));}
`;
const SOMMET = `varying vec2 UV; varying vec3 Nrm, Cam, Pos; varying vec4 VC; varying float Fonte;
#ifdef USE_INSTANCING
attribute float fonte;
#endif
#ifdef COULEUR
attribute vec4 vc;
#endif
#include <common>
#include <skinning_pars_vertex>
void main(){ UV = uv; Fonte = 0.; VC = vec4(1.); vec3 transformed = position, objectNormal = normal;
  #ifdef COULEUR
  VC = vc;
  #endif
  #ifdef USE_SKINNING
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  #endif
  vec4 m = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  m = instanceMatrix * m; objectNormal = mat3(instanceMatrix) * objectNormal; Fonte = fonte;
  #endif
  m = modelMatrix * m; Pos = m.xzy * 100.; vec4 v = viewMatrix * m; Nrm = normalMatrix * objectNormal; Cam = normalize(-v.xyz); gl_Position = projectionMatrix * v; }`;
/* roche et glace : la matiere des persos (M_Anime) */
const PIERRE = `vec3 N=normalize(Nrm),L=normalize(vec3(-.46,.67,.59)); if(dot(N,Cam)<0.)N=-N; float b=B_f(Pos*.24,5.); float q0=dot(normalize(N+b*.8),L)*.5+.5; return vec4(Teinte.rgb*(.30+q0*q0*.95)*(1.+b*1.1),1.);`;
const GLACE = `vec3 N=normalize(Nrm),L=normalize(vec3(-.46,.67,.59)); if(dot(N,Cam)<0.)N=-N; float f=1.-sat(dot(N,Cam)); float b=B_f(Pos*vec3(.11,.11,.055),5.); float h=ss(0.,70.,Pos.z);
vec3 re3=reflect(-Cam,normalize(N+b*.35)); float re=pow(max(0.,1.-abs((re3.y-.30)*4.)),1.3)*.85+pow(sat(dot(re3,L)),22.)*2.4; float fi=pow(sat(1.-abs(b)*14.),2.);
vec3 g=vec3(.03,.13,.36)*((1.-f)*(.75+b*1.6))+vec3(.26,.58,.90)*(pow(f,1.5)*.8+h*.22+fi*.18)+vec3(.70,.90,1.)*re*.55+vec3(.10,.42,.95)*(1.-h)*(1.-f)*.30; return vec4(Teinte.g<.5?g.zyx*Teinte.rgb:g,1.);`;

class Matiere { /* une matiere et ses reglages, avec les noms d'Unreal */
  constructor(m) { this.m = m; } SetScalarParameterValue(n, v) { const u = this.m.uniforms[n]; if (u) u.value = v; } SetVectorParameterValue(n, a) { const u = this.m.uniforms[n]; if (u) u.value.set(a[0], a[1], a[2], a[3] ?? 1); }
}
class Grains extends Array { Add([P, V_, F0, Vie, Taille, Gravite, Frein, Phase]) { this.push({ P: copie(P), V: copie(V_), F0, Vie, Taille, Gravite, Frein, Phase }); } }
export const ue = p => V(p.x * 100, p.z * 100, p.y * 100), scene3 = (v, o = new T.Vector3()) => o.set(v.X / 100, v.Z / 100, v.Y / 100);
const TMP = new T.Vector3(), MTX = new T.Matrix4(), QT = new T.Quaternion(), PT = new T.Vector3(), ST = new T.Vector3();
/* un perso vu par les partitions */
class ActeurFx {
  constructor(X, moteur) { this.X = X; this.TurnManager = moteur; } pieds() { return ue(this.X.racine.position); } get PersonnageActuel() { return this; }
  GetActorLocation() { const p = this.pieds(); p.Z += 90 * this.X.racine.scale.y; return p; } GetActorForwardVector() { const a = this.X.racine.rotation.y; return V(Math.sin(a), Math.cos(a), 0); } GetActorRightVector() { const f = this.GetActorForwardVector(); return V(-f.Y, f.X, 0); }
  os(nom, v) { const b = this.X.os?.(nom); if (!b) return null; const e = b.matrixWorld.elements, k = .01 / Math.hypot(e[0], e[1], e[2]) * this.X.racine.scale.x; return ue(TMP.set(v.X * k, -v.Y * k, v.Z * k).applyMatrix4(b.matrixWorld)); }
}

class Base {
  constructor(moteur) { Object.assign(this, { m: moteur, F: 0, Fin: 60, bPermanent: false, E: EMat.Feu, Nom: '', Acteur: null, Cibles: [], N: 1, O: V(0, 0, 0), Av: V(1, 0, 0), Dr: V(0, 1, 0), Etire: 0, Partition: [], Cartes: [], Nuees: {}, Rubans: [], Essaims: {}, Doubles: [], Tension: 0, EtatsVus: { Lames: 0, Deuil: 0, Bulle: 0, Brume: 0, Rage: 0, bVise: false, bRagePrete: false, bContre: false, Flammes: 0, Lame: 0, Lie: null, Abri: null } }); }
  get Cam() { return this.m.Cam; } get CamD() { return this.m.CamD; } get CamH() { return this.m.CamH; }
  P(X, Y, Z) { const t = M.Clamp((Y - .9) / 1.2, 0, 1), k = Y * 100 + this.Etire * t * t * (3 - 2 * t); return V(this.O.X + this.Dr.X * X * 100 + this.Av.X * k, this.O.Y + this.Dr.Y * X * 100 + this.Av.Y * k, this.O.Z + Z * 100); }
  Ci(k) { const c = this.Cibles[k]; return c ? c.pieds() : this.P(0, 2.45, 0); }
  H(k, Z = .95) { const c = this.Ci(k); return V(c.X - this.Av.X * 12, c.Y - this.Av.Y * 12, c.Z + Z * 100); }
  Os(nom, l) { return this.Acteur?.os(nom, V(l.X * 100, -l.Y * 100, l.Z * 100)) || this.P(0, .3, 1.1); }
  Pointe() { const L = Lames(this.Nom); return L.length && this.Acteur?.os(L[0].Os, L[0].Haut) || this.Os('hand_l', V(0, 0, 0)); }
  Centre() { let s = V(0, 0, 0); for (let k = 0; k < this.N; k++) s = plus(s, this.Ci(k)); return fois(s, 1 / Math.max(1, this.N)); }
  A(f, a) { this.Partition.push({ F: f, A: a }); this.Fin = Math.max(this.Fin, f + 60); }
  /* outils */
  Carte(mat, co, Pos, Dur, Rx, Ry = 0, Mode = 0, maillage = null) {
    const K = { Pos, Suivi: null, F0: this.F, Duree: Dur, Roulis: 0, Avance: 0, GrandA: 1, GrandB: 1, Age0: 0, Age1: 1, Tourne: 0, Monte: 0, Mode, Bout: V(0, 0, 0), Rot: IDENTITE, Env: null, bMarque: false, mat };
    K.Ech = Mode === 0 || Mode === 1 || Mode === 4 ? V(Rx * 2, (Ry > 0 ? Ry : Rx) * 2, 1) : V(Rx, Rx, Ry > 0 ? Ry : Rx);
    const o = K.C = this.m.prendre(mat, maillage, Mode); K.M = new Matiere(o.material); const p = Pal(co);
    K.M.SetVectorParameterValue('C0', Arret(p.L, .5, 0)); K.M.SetVectorParameterValue('C1', Arret(p.L, 1, .4)); K.M.SetVectorParameterValue('C2', Arret(p.P[3], 1, .75)); K.M.SetVectorParameterValue('C3', [1, 1, .98, 1]); K.M.SetScalarParameterValue('Seed', Al(0, 50)); K.M.SetScalarParameterValue('Fondu', Mode === 1 ? .5 : 18);
    this.Cartes.push(K); if (!this.bPermanent) this.Fin = Math.max(this.Fin, this.F + Dur + 2); return K;
  }
  Lumiere(Pos, force, dur, co) { this.m.lumiere(this, Pos, force, dur, co); }
  Nuee(co, bRoche) { return this.Nuees[co + (bRoche ? 100 : 0)] ??= { G: new Grains(), bRoche, C: this.m.prendreNuee(co, bRoche) }; }
  Braises(Pos, nb, force, co, haut = .8, vie = 24, gravite = 1.6, rayon = .1, taille = 1) {
    const q = this.Nuee(co, false); nb = Math.round(nb * this.m.densite + .3);
    for (let i = 0; i < nb && q.G.length < 600; i++) { const d = Gauss(1).GetSafeNormal(), v = Math.random() ** .6 * 1.3 * force * 100; q.G.Add([plus(Pos, Gauss(rayon * 100)), V(d.X * v, d.Y * v, d.Z * v + haut * Math.random() * force * 50), this.F, vie * Al(.6, 1.3), Al(.35, .95) * taille, gravite, Al(2.5, 5), Al(0, 6)]); }
    if (!this.bPermanent) this.Fin = Math.max(this.Fin, this.F + vie * 1.4);
  }
  Trainees() { } Secoue(k, force) { const c = this.Cibles[k]; if (c && c !== this.Acteur) this.m.touche?.(c.X, Pal(this.E).L, force); }
  Camera(force) { this.m.secouer?.(force); }
  Vol(objet, co, Pose, Taille, Dur, Tient, Ou, acc = EMat.Blanc, esprit = false) {
    const q = this.Essaims[`${objet}_${co}_${acc}_${esprit ? 1 : 0}`] ??= { C: this.m.prendreEssaim(objet, co, acc, esprit), V: [] };
    q.V.push({ Ou, F0: this.F, Duree: Math.max(1, Dur), Tient, Taille, Phase: Al(0, 6.28318), Pose }); if (!this.bPermanent) this.Fin = Math.max(this.Fin, this.F + Dur + Tient + 2);
  }
  Double(Decale, Angle, Dur, co) { /* image du perso, figee dans sa pose */
    const X = this.Acteur?.X; if (!X?.modele) return; const g = new T.Group(), c = clone(X.modele), R = Q4(V(0, 0, 1), Angle), pv = this.Ci(0), m = this.m.matiereDouble(co), P0 = plus(plus(pv, R.RotateVector(moins(ue(X.racine.position), pv))), Decale), hors = [];
    c.traverse(o => { if (o.isSkinnedMesh) { if (o.name === 'Visage' || o.material.side === T.BackSide) hors.push(o); else { o.material = m; o.castShadow = false; o.renderOrder = 4; } } }); hors.forEach(o => o.removeFromParent());
    g.add(c); scene3(P0, g.position); g.rotation.y = X.racine.rotation.y - Angle; g.scale.copy(X.racine.scale); this.m.libre.add(g); this.Doubles.push({ g, m, F0: this.F, Duree: Dur }); this.Fin = Math.max(this.Fin, this.F + Dur + 2);
  }
  /* deroulement */
  avancer(df) {
    this.F += df; if (this.bPermanent && !this.vivre(df)) return true;
    for (let i = 0; i < this.Partition.length; i++) if (this.Partition[i].F <= this.F) { const e = this.Partition.splice(i--, 1)[0]; e.A(); }
    this.tickCartes(); this.tickNuees(df); this.tickVols(); this.tickDoubles(); this.tickRubans(); return this.bPermanent || this.F <= this.Fin || this.Partition.length > 0;
  }
  tickCartes() {
    const cam = this.Cam, H = V(0, 0, 1); let n = 0;
    for (let i = this.Cartes.length - 1; i >= 0; i--) {
      const k = this.Cartes[i], fixe = k.Duree > 1e8, t = fixe ? 0 : (this.F - k.F0) / Math.max(1, k.Duree); if (t >= 1) { this.m.rendre(k.C); this.Cartes.splice(i, 1); continue; }
      const q = k.Suivi ? k.Suivi(this.F) : k.Pos, g = M.Lerp(k.GrandA, k.GrandB, Math.min(1, t * k.Duree / Math.max(1, Math.min(5, k.Duree * .5))) * .8 + t * .2), e = k.C.matrix.elements;
      if (k.Mode === 0 || k.Mode === 4) {
        const f = moins(cam, q).GetSafeNormal(); let d = k.Mode === 4 ? k.Bout : M.CrossProduct(H, neg(f)).GetSafeNormal(), b = neg(M.CrossProduct(neg(f), d).GetSafeNormal());
        if (k.Mode === 0 && k.Roulis) { const c = Math.cos(k.Roulis), s = Math.sin(k.Roulis), d2 = moins(fois(d, c), fois(b, s)); b = plus(fois(b, c), fois(d, s)); d = d2; }
        const x = k.Ech.X * g * (k.mat === 'M_FX_Lignes' ? Math.max(1, this.m.s.camera.aspect * .5625) : 1)/* ecran plus large que 16:9 */, y = k.Ech.Y * g, a = k.Avance * 100; e[0] = d.X * x; e[1] = d.Y * x; e[2] = d.Z * x; e[4] = b.X * y; e[5] = b.Y * y; e[6] = b.Z * y; e[8] = f.X; e[9] = f.Y; e[10] = f.Z; e[12] = q.X + f.X * a; e[13] = q.Y + f.Y * a; e[14] = q.Z + f.Z * a;
      } else if (k.Mode === 1) this.poser(k.C.matrix, Q4(H, k.Roulis + k.Tourne * (fixe ? this.F : t)), V(q.X, q.Y, q.Z + 4.5 + i % 14 * .07), k.Ech.X * g, k.Ech.Y * g, 1); /* un peu plus haut que sur PC : le cercle du sol est a 4 cm */
      else if (k.Mode === 2) this.poser(k.C.matrix, Q4(H, k.Roulis + k.Tourne * t).fois(k.Rot), q, k.Ech.X * g, k.Ech.Y * g, k.Ech.Z * g);
      else { const a0 = this.F - k.F0, reste = k.Duree - a0, z = a0 < 2 ? a0 / 2 * 1.18 : a0 < 4 ? 1.18 - .09 * (a0 - 2) : M.Clamp(reste / 5, .02, 1), l = Math.min(1, .4 + z); this.poser(k.C.matrix, k.Rot, q, k.Ech.X * l, k.Ech.Y * l, k.Ech.Z * Math.max(.02, z)); }
      k.C.visible = k.mat !== 'M_FX_Onde' && !this.cache; k.C.matrixWorldNeedsUpdate = true; let v = 1; const E = k.Env;
      if (E?.length) { v = E.at(-1)[1]; for (let j = 1; j < E.length; j++) if (t <= E[j][0]) { v = M.Lerp(E[j - 1][1], E[j][1], (t - E[j - 1][0]) / Math.max(1e-3, E[j][0] - E[j - 1][0])); break; } }
      const u = k.C.material.uniforms; u.Age.value = fixe ? E?.length ? k.Age0 : (k.Age0 + this.F / 32) % 1 : M.Lerp(k.Age0, k.Age1, t); if (k.mat === 'MI_FX_nuage') { const d = moins(cam, q).Size(), z = M.Clamp((d - 190) / 130, 0, 1); k.C.visible &&= z > .02; v *= z * z * (3 - 2 * z); } /* la poussiere du lanceur ne bouche pas la vue */
      u.K.value = v; if (k.mat === 'M_FX_Onde' && !fixe) this.m.ondes.push([q, k.Ech.X * g * 50, u.Age.value]);
    }
  }
  poser(m, q, p, x, y, z) { m.compose(PT.set(p.X, p.Y, p.Z), QT.set(q.x, q.y, q.z, q.w), ST.set(x, y, z)); }
  tickVols() {
    for (const n in this.Essaims) {
      const q = this.Essaims[n], C = q.C; let nb = 0;
      for (let i = 0; i < q.V.length;) {
        const v = q.V[i], t = this.F - v.F0, reste = v.Duree + v.Tient - t; if (reste <= 0) { q.V[i] = q.V.at(-1); q.V.pop(); continue; } i++;
        const u = M.Clamp(t / v.Duree, 0, 1), p = v.Ou(u), vis = moins(this.Cam, p).GetSafeNormal(); let d = moins(v.Ou(Math.min(1, u + .03)), v.Ou(Math.max(0, u - .03))), r, aile = 1; if (d.SizeSquared() < .01) d = this.Av; const H = V(0, 0, 1), X = V(1, 0, 0);
        switch (v.Pose) {
          case EVol.Ailes: { r = M.MakeFromXZ(d, H); const b = Math.sin(t * (v.Taille < .6 ? 1.4 : .55) + v.Phase); if (v.Taille >= .6) aile = .85 + .5 * b; else { if (b < 0) r = r.fois(Q4(X, Math.PI)); aile = Math.max(.15, Math.abs(b)); } break; }
          case EVol.Court: r = M.MakeFromXZ(V(d.X, d.Y, d.Z * .6), H); break;
          case EVol.Tournoie: r = Q4(V(Math.cos(v.Phase), Math.sin(v.Phase * 1.7), .6).GetSafeNormal(), v.Phase + t * .33); break;
          case EVol.Fleche: r = M.MakeFromZX(d, vis); break;
          case EVol.Roue: r = M.MakeFromXZ(vis, this.CamH).fois(Q4(X, v.Phase + t * (v.Taille < 1 ? .5 : .16))); break;
          case EVol.Debout: r = M.MakeFromXZ(V(vis.X, vis.Y, 0), H); break;
          case EVol.Dalle: r = M.MakeFromXZ(H, this.Av); break;
          case EVol.Sol: r = M.MakeFromXZ(H, this.Av).fois(Q4(X, t * .03)); break;
          default: r = M.MakeFromXZ(vis, this.CamH);
        }
        const n0 = M.Clamp(t / 4, 0, 1) - 1, g = v.Taille * Math.max(.01, 1 + 2.7 * n0 * n0 * n0 + 1.7 * n0 * n0); if (nb >= q.C.instanceMatrix.count) this.m.agrandir(q); const c = q.C;
        this.poser(MTX, r, p, v.Pose === EVol.Dalle ? g * .02 : g, g, g * aile); c.setMatrixAt(nb, MTX); c.geometry.attributes.fonte.array[nb] = 1 - M.Clamp(reste / Math.min(6, .4 * (v.Duree + v.Tient)), 0, 1); nb++;
      }
      q.C.count = nb; q.C.visible = nb > 0 && !this.cache && !(this.bPermanent && n.startsWith('maillon_') && (n.startsWith(`maillon_${EMat.Rouge}_`) ? this.prov : n.startsWith(`maillon_${EMat.Eau}_`) ? this.EtatsVus.Abri : this.EtatsVus.Lie)?.X.racine.visible === false); /* une chaine dont l'autre bout est hors du plan ne traverse pas l'image */ q.C.instanceMatrix.needsUpdate = true; q.C.geometry.attributes.fonte.needsUpdate = true;
    }
  }
  tickDoubles() { for (let i = this.Doubles.length - 1; i >= 0; i--) { const d = this.Doubles[i], t = (this.F - d.F0) / Math.max(1, d.Duree); if (t >= 1) { d.g.removeFromParent(); d.m.dispose(); this.Doubles.splice(i, 1); } else { d.m.uniforms.K.value = 1.15 * (1 - t * t); d.g.visible = !this.cache; } } }
  tickNuees(df) {
    const dt = df / 30, cam = this.Cam, cd = this.CamD, sol = this.O.Z + 1.5, axe = V(1, .3, .5).GetSafeNormal();
    for (const cle in this.Nuees) {
      const q = this.Nuees[cle], a = q.C.instanceMatrix.array; let n = 0;
      for (let i = q.G.length - 1; i >= 0; i--) {
        const g = q.G[i], t = (this.F - g.F0) / g.Vie; if (t >= 1) { q.G[i] = q.G[q.G.length - 1]; q.G.pop(); continue; } if (n >= 600) continue;
        const k = Math.exp(-g.Frein * dt), v = g.V, p = g.P; v.X *= k; v.Y *= k; v.Z = v.Z * k - (q.bRoche ? 980 : g.Gravite * 24) * dt; const w0 = q.bRoche ? 0 : 26 * dt;
        p.X += v.X * dt + Math.sin(this.F * .23 + g.Phase) * w0; p.Y += v.Y * dt + Math.cos(this.F * .2 + g.Phase) * w0; p.Z += v.Z * dt + .8 * w0; if (p.Z < sol) { p.Z = sol; v.Z = 0; }
        if (q.bRoche) { const s = Math.sqrt(1 - t); this.poser(MTX, Q4(axe, g.Phase + this.F * .3), p, g.Taille * .035 * s, g.Taille * .035 * s, g.Taille * .010 * s); q.C.setMatrixAt(n++, MTX); continue; }
        let fx = cam.X - p.X, fy = cam.Y - p.Y, fz = cam.Z - p.Z; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const s = v.X * fx + v.Y * fy + v.Z * fz; let x = v.X - fx * s, y = v.Y - fy * s, z = v.Z - fz * s; const m = Math.hypot(x, y, z); if (m > 1) { x /= m; y /= m; z /= m; } else { x = cd.X; y = cd.Y; z = cd.Z; }
        const W = g.Taille * (1 - t * t * t), L = M.Clamp(Math.hypot(v.X, v.Y, v.Z) * .022, W * 1.2, 9) * .034, w = W * .034, j = 16 * n++;
        a[j] = x * L; a[j + 1] = y * L; a[j + 2] = z * L; a[j + 3] = 0; a[j + 4] = (fy * z - fz * y) * w; a[j + 5] = (fz * x - fx * z) * w; a[j + 6] = (fx * y - fy * x) * w; a[j + 7] = 0; a[j + 8] = fx; a[j + 9] = fy; a[j + 10] = fz; a[j + 11] = 0; a[j + 12] = p.X; a[j + 13] = p.Y; a[j + 14] = p.Z; a[j + 15] = 1;
      }
      q.C.count = n; q.C.visible = n > 0 && !this.cache; q.C.instanceMatrix.needsUpdate = true;
    }
  }
  tickRubans() {
    for (let i = this.Rubans.length - 1; i >= 0; i--) {
      const r = this.Rubans[i], F = this.F; if (F < r.F0) continue; if (F > r.F1 + r.Duree) { if (r.C) { r.C.removeFromParent(); r.C.geometry.dispose(); r.C.material.dispose(); } this.Rubans.splice(i, 1); continue; }
      if (!r.C) { r.C = this.m.ruban(r.E); r.S = []; } if (F <= r.F1) { const b = this.Acteur.os(r.Os, r.Bas), h = this.Acteur.os(r.Os, r.Haut); if (b) r.S.push([F, b, h]); }
      while (r.S.length && F - r.S[0][0] > r.Duree) r.S.shift(); const S = r.S, nb = S.length, geo = r.C.geometry, p = geo.attributes.position.array, u = geo.attributes.uv.array; let n = 0;
      const cub = (a, ta, b, tb, k) => { const k2 = k * k, k3 = k2 * k, A = 2 * k3 - 3 * k2 + 1, B = k3 - 2 * k2 + k, C = k3 - k2, D = -2 * k3 + 3 * k2; return V(a.X * A + ta.X * B + tb.X * C + b.X * D, a.Y * A + ta.Y * B + tb.Y * C + b.Y * D, a.Z * A + ta.Z * B + tb.Z * C + b.Z * D); };
      const Sub = nb > 24 ? 6 : 12; for (let a = 0; a + 1 < nb; a++) {
        const s0 = S[Math.max(0, a - 1)], s1 = S[a], s2 = S[a + 1], s3 = S[Math.min(nb - 1, a + 2)], tb1 = fois(moins(s2[1], s0[1]), .5), tb2 = fois(moins(s3[1], s1[1]), .5), th1 = fois(moins(s2[2], s0[2]), .5), th2 = fois(moins(s3[2], s1[2]), .5), l1 = moins(s1[2], s1[1]), l2 = moins(s2[2], s2[1]), n1 = l1.GetSafeNormal(), n2 = l2.GetSafeNormal(), cs = M.Clamp(M.DotProduct(n1, n2), -1, 1), an = Math.acos(cs), ax = M.CrossProduct(n1, n2).GetSafeNormal();
        for (let s = 0; s < Sub + (a + 2 === nb ? 1 : 0) && n < 1200; s++) {
          const k = s / Sub, vieux = (F - M.Lerp(s1[0], s2[0], k)) / r.Duree, age = Math.max(vieux, .97 * (1 - (a + k) / (nb - 1))), b = cub(s1[1], tb1, s2[1], tb2, k); let h = cub(s1[2], th1, s2[2], th2, k);
          if (cs < .95) h = plus(b, fois(Q4(ax, an * k).RotateVector(n1), M.Lerp(l1.Size(), l2.Size(), k))); const c = M.Clamp(vieux, 0, 1), b2 = M.Lerp(b, h, c * c), j = n * 3; p[j] = b2.X; p[j + 1] = b2.Y; p[j + 2] = b2.Z; p[j + 3] = h.X; p[j + 4] = h.Y; p[j + 5] = h.Z; u[n * 2] = age; u[n * 2 + 1] = 0; u[n * 2 + 2] = age; u[n * 2 + 3] = 1; n += 2;
        }
      }
      r.C.visible = n >= 4 && !this.cache; geo.setDrawRange(0, Math.max(0, n / 2 - 1) * 6); geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true;
    }
  }
  finir() { for (const k of this.Cartes) this.m.rendre(k.C); for (const n in this.Essaims) this.m.rendre(this.Essaims[n].C); for (const n in this.Nuees) this.m.rendre(this.Nuees[n].C); for (const r of this.Rubans) r.C?.removeFromParent(); for (const d of this.Doubles) d.g.removeFromParent(); this.m.eteindre(this); this.Cartes = []; this.Essaims = {}; this.Nuees = {}; this.Rubans = []; this.Doubles = []; }
}
export class Effet extends Partitions(Base) {
  Trainees(F0, F1, co, Dur = 7) { for (const L of Lames(this.Nom)) { this.Rubans.push({ F0, F1, Os: L.Os, Bas: L.Bas, Haut: L.Haut, E: co, Duree: Dur, S: [], C: null }); this.Fin = Math.max(this.Fin, F1 + Dur + 2); } }
  /* effets permanents d'un perso : aura, flammes de l'arme, etats visibles */
  aura() {
    const X = this, au = AURAS[this.Nom], e = this.E, fixe = (mat, c, r, force, tourne) => { const k = X.Carte(mat, c, X.O, 1e9, r, 0, 1); k.Suivi = () => X.O; k.Tourne = tourne; k.Age0 = .35; k.Env = [[0, force], [1, force]]; };
    if (au) { const c1 = EMat[au.C1], c2 = EMat[au.C2]; if (au.G & 16) { fixe('M_FX_Halo', c2, 1.25, 1.1, 0); const k = this.Carte('M_FX_Halo', c1, this.O, 1e9, .85, 1.15); k.Suivi = () => plus(X.O, V(0, 0, 95)); k.Avance = -.45; k.Age0 = .35; k.Env = [[0, .38], [1, .38]]; } if (au.G & 8) fixe(c1 === EMat.Glace ? 'M_FX_Givre' : 'M_FX_Sceau', c1, .8, 1.2, .008); }
    const L = Lames(this.Nom)[0]; if (!EstFeu(e) || !L) return; const nb = e === EMat.Feu ? 8 : 5;
    for (let i = 0; i < nb; i++) { const u = .15 + .82 * (i + .5) / nb, r = (e === EMat.Feu ? .15 : .11) * (1.15 - .5 * u) * Al(.85, 1.2), k = this.Film('feu_foyer', V(0, 0, 0), 1e9, r, .5, i % 2 === 1), loc = M.Lerp(L.Bas, L.Haut, u); k.Suivi = () => { const p = X.Acteur.os(L.Os, loc); return p ? V(p.X, p.Y, p.Z + r * 70) : X.O; }; k.Avance = .03; k.Age0 = Math.random(); k.M.SetScalarParameterValue('Fondu', 3); if (e === EMat.Enfer) k.M.SetScalarParameterValue('Enfer', 1); }
  }
  vivre(df) {
    const X = this.Acteur.X; if (X.retire) return false; this.cache = X.mort || !X.racine.visible; if (this.cache && X.mort) { this.tickCartes(); this.tickVols(); this.tickNuees(df); return true; }
    this.O = ue(X.racine.position); this.O.Z = 0; this.Tension = Math.max(0, this.Tension - .05); const au = AURAS[this.Nom], tour = (r, z) => { const a = Al(0, 6.28318); return plus(this.O, V(Math.cos(a) * r, Math.sin(a) * r, z)); }, chance = p => Math.random() < df * p;
    if (au) { const c1 = EMat[au.C1], c2 = EMat[au.C2], grain = (p, v, vie) => { const q = this.Nuee(Math.random() < .5 ? c1 : c2, false); if (q.G.length < 90) q.G.Add([p, v, this.F, vie * Al(.8, 1.2), Al(.9, 1.7), 0, .3, Al(0, 6)]); };
      if (au.G & 2 && chance(.5)) grain(tour(Al(25, 65), Al(2, 40)), V(0, 0, Al(35, 75)), 48); if (au.G & 4 && chance(.4)) grain(tour(Al(30, 85), Al(150, 225)), V(Al(-14, 14), Al(-14, 14), -62), 75);
      if (au.G & 1 && chance(.09)) { const a = tour(38, Al(35, 145)), m = V(this.O.X, this.O.Y, a.Z), b = plus(plus(m, fois(moins(a, m).RotateAngleAxisRad(Al(35, 65) * Math.PI / 180, V(0, 0, 1)), 1.2)), V(0, 0, Al(-34, 34))), k = this.Carte('M_FX_Eclair', c1, fois(plus(a, b), .5), 6, .36, .20, 4); k.Bout = moins(b, a).GetSafeNormal(); } }
    const L = Lames(this.Nom); if (L.length && chance(.16)) { const l = L[M.RandRange(0, L.length - 1)], p = this.Acteur.os(l.Os, M.Lerp(l.Bas, l.Haut, Math.random())); if (p) this.Braises(p, 1, .3, this.E, EstGlace(this.E) ? -2 : 2.5, 26, 0, .02); } return true;
  }
  /* ce qui dure : bouclier, vise, lien, lames de vengeance, deuil, provocation */
  etats(S, prov) {
    const cle = JSON.stringify([S.Lames, S.Deuil, S.Bulle, S.Brume, S.Rage, S.bRagePrete, S.bContre, S.bVise, S.bTrempe, S.bMaudit, S.bCharme, S.bAube, S.bClone, S.bProie, S.bDuel, S.bTroisieme, S.Flammes, S.Lame, S.Abri?.X.id, S.Lie?.X.id, S.Rouge?.X.id, S.Q, prov?.X.id]); if (cle === this.cle) return; const accroche = prov && prov !== this.prov; this.cle = cle; this.prov = prov;
    for (const n in this.Essaims) for (const v of this.Essaims[n].V) { v.Tient = 0; v.Duree = Math.min(v.Duree, this.F - v.F0 + 4); } for (const k of this.Cartes) if (k.bMarque) { k.bMarque = false; k.Duree = this.F - k.F0 + 1; } for (const d of this.Doubles) d.Duree = Math.min(d.Duree, this.F - d.F0 + 4);
    const avant = this.EtatsVus; this.EtatsVus = S; this.PoserEtats(avant); poserQuatorze(this, S.Q); if (S.Rouge) this.Chaine(S.Rouge, EMat.Rouge, .15, false, 20); if (prov) this.Chaine(prov, EMat.Rouge, .30, accroche);
  }
}

/* les sorts qui ont leur propre dessin (EffetsAnime::Dessin) */
const DESSINS = new Set(['dechainement', 'doubleLame', 'dette', 'coupRempart', 'abri', 'lameTrempee', 'clone', 'trempe', 'prise', 'malediction', 'traque', 'duel', 'morsure', 'charme', 'aube', 'traqueFrappe']);
const TEXTURES = {}, MAILLES = {}; let pret = null;
export class MoteurFx {
  /* simple : telephone, moins de grains et de bruit */
  constructor(scene, simple = false) {
    Object.assign(this, { s: scene, simple, densite: simple ? .5 : 1, L: [], libres: {}, ondes: [], mats: {}, Cam: V(0, 0, 0), CamD: V(1, 0, 0), CamH: V(0, 0, 1) }); this.g = new T.Group(); this.g.matrixAutoUpdate = false; this.g.matrix.set(.01, 0, 0, 0, 0, 0, .01, 0, 0, .01, 0, 0, 0, 0, 0, 1); this.libre = new T.Group(); scene.scene.add(this.g, this.libre);
    this.plan = new T.PlaneGeometry(100, 100); const u = this.plan.attributes.uv, p = this.plan.attributes.position; for (let i = 0; i < 4; i++) u.setXY(i, p.getX(i) / 100 + .5, p.getY(i) / 100 + .5);
    this.feux = Array.from({ length: simple ? 2 : 4 }, () => { const l = new T.PointLight('#fff', 0, 5.2, 1.6); this.libre.add(l); return { l, t0: 0, duree: 0, force: 0, F: null }; }); this.textures = TEXTURES; this.maille = MAILLES;
  }
  charger() { return pret ??= Promise.all([
    chargeur.loadAsync('fx/objets.glb').then(g => g.scene.traverse(o => { if (!o.isMesh) return; const G = new T.BufferGeometry(), A = o.geometry.attributes, n = A.position.count, p = new Float32Array(n * 3), N = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new Float32Array(n * 4).fill(1);
      for (let i = 0; i < n; i++) { p.set([A.position.getX(i) * 100, -A.position.getY(i) * 100, A.position.getZ(i) * 100], i * 3); N.set([A.normal.getX(i), -A.normal.getY(i), A.normal.getZ(i)], i * 3); if (A.uv) uv.set([A.uv.getX(i), A.uv.getY(i)], i * 2); if (A.color) c.set([A.color.getX(i), A.color.getY(i), A.color.getZ(i), 1], i * 4); }
      G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setAttribute('vc', new T.BufferAttribute(c, 4)); const I = [...o.geometry.index.array]; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; G.setIndex(I); this.maille[o.name] = G; })),
    ...Object.values(PLANCHES).map(async ([n]) => { const t = await new T.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(`fx/${n}${this.simple ? '_l' : ''}.webp`), x = this.textures[n] = new T.Texture(t); x.flipY = false; x.generateMipmaps = false; x.minFilter = x.magFilter = T.LinearFilter; x.colorSpace = T.NoColorSpace; x.needsUpdate = true; }),
  ]); }
  /* ---- matieres : une par nom, clonee pour chaque dessin */
  nom(n) { return REFAITS.has(n) ? n.replace('_FX_', '_FX_D_') : n; }
  matiere(n) {
    n = this.nom(n); if (this.mats[n]) return this.mats[n].clone(); const pl = PLANCHES[n.replace('MI_FX_', '')], ro = n in ROCHES, code = ro ? /Glace/.test(n) ? GLACE : PIERRE : CODES[pl ? 'M_FX_Dessin' : n] || 'return vec4(0.);', plein = ro || n === 'M_FX_Objet' || n === 'M_FX_Double', v = (x = 0, y = 0, z = 0, w = 1) => ({ value: new T.Vector4(x, y, z, w) }), te = pl && TEINTES[pl[3]].map(lin);
    const m = new T.ShaderMaterial({ vertexShader: SOMMET, fragmentShader: TETE(this.simple ? 3 : 5) + `vec4 F(){ float x=UV.x*2.-1., y=1.-UV.y*2., r=sqrt(x*x+y*y), q=max(r,.02), T=uT;\n${code}\n}
      void main(){ vec4 c=F(); ${plein ? 'if(c.a<.333)discard; c.a=1.;' : 'c*=sat(Pos.z/(Fondu*.35)); c.a=sat(c.a); c.rgb=min(c.rgb,vec3(1.));'} float mx=max(max(c.a,1e-4),max(c.r,max(c.g,c.b))); gl_FragColor=vec4(linearToOutputTexel(vec4(c.rgb/mx,1.)).rgb*mx,c.a);
      }`, uniforms: { Age: { value: 0 }, K: { value: 1 }, Seed: { value: 1 }, Fondu: { value: 18 }, Branches: { value: 6 }, Images: { value: pl?.[1] ?? 30 }, Boucle: { value: pl?.[2] ?? 0 }, Chaud: { value: pl?.[3] === 'feu' ? 1 : 0 }, Enfer: { value: 0 }, Trait: { value: .0042 }, uT: temps, bruit, C0: v(.5, .18, .02, 0), C1: v(1, .36, .05, .4), C2: v(1, .47, .03, .75), C3: v(1, 1, .98, 1), Acc: v(1, .9, .5), Teinte: v(...(ROCHES[n] || [1, 1, 1])), Tex: { value: pl ? this.textures[pl[0]] : null }, ...Object.fromEntries([0, 1, 2, 3, 4].map(k => ['B' + k, v(...(te?.[k] || [1, 1, 1]))])) },
      side: n === 'M_FX_Objet' || n === 'M_FX_Esprit' ? T.FrontSide : T.DoubleSide, defines: n === 'M_FX_Objet' || n === 'M_FX_Esprit' ? { COULEUR: 1 } : {}, ...(plein ? {} : { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }) });
    const cl = m.clone.bind(m); m.clone = () => { const c = cl(); c.uniforms.uT = temps; c.uniforms.Tex.value = m.uniforms.Tex.value; return c; }; this.mats[n] = m; return m.clone();
  }
  #libre(cle, faire) { const L = this.libres[cle] ??= [], o = L.pop() || faire(); o.userData.cle = cle; o.visible = false; this.g.add(o); return o; }
  rendre(o) { o.removeFromParent(); (this.libres[o.userData.cle] ??= []).push(o); }
  prendre(mat, maillage, mode) {
    const o = this.#libre('c' + mat + maillage, () => { const m = new T.Mesh(maillage ? this.maille[maillage] : this.plan, this.matiere(mat)); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; }); const u = o.material.uniforms, d = this.mats[this.nom(mat)].uniforms;
    for (const n of ['Enfer', 'Branches']) u[n].value = d[n].value; u.Teinte.value.copy(d.Teinte.value); o.renderOrder = mode === 1 ? 2 : mat === 'M_FX_D_Lignes' ? 9 : 5; o.castShadow = mode === 3; return o;
  }
  prendreNuee(co, roche) { const o = this.#libre('n' + (roche ? 'r' : '') + co, () => { const m = this.matiere(roche ? MatRoche(co) : 'M_FX_Braise'), p = Pal(co); if (!roche) { m.uniforms.C1.value.set(...p.L, 1); m.uniforms.C3.value.set(...p.P[4], 1); m.uniforms.Fondu.value = 2; } return this.essaim(roche ? this.maille[EstGlace(co) ? 'SM_Cristal_1' : 'SM_Roche_1'] : this.plan, m, 600); }); o.renderOrder = 6; return o; }
  essaim(geo, m, nb) { const g = new T.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index); g.setAttribute('fonte', new T.InstancedBufferAttribute(new Float32Array(nb), 1)); const o = new T.InstancedMesh(g, m, nb); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.count = 0; return o; }
  prendreEssaim(objet, co, acc, esprit) {
    return this.#libre(`e${objet}_${co}_${acc}_${esprit}`, () => { const m = this.matiere(esprit ? 'M_FX_Esprit' : 'M_FX_Objet'), a = Pal(co), b = Pal(acc); [0, .40, .75, 1].forEach((p, i) => m.uniforms['C' + i].value.set(...a.P[i], p)); m.uniforms.Acc.value.set(...(acc === EMat.Ombre ? b.P[1] : acc === EMat.Rouge && co === acc ? b.P[2] : b.P[3]), 1); const o = this.essaim(this.maille['SM_O_' + objet], m, 24); o.castShadow = !esprit && !this.simple; o.renderOrder = esprit ? 5 : 0; return o; });
  }
  agrandir(q) { const v = q.C, n = this.essaim(v.geometry, v.material, v.instanceMatrix.count * 2); n.instanceMatrix.array.set(v.instanceMatrix.array); n.geometry.attributes.fonte.array.set(v.geometry.attributes.fonte.array); n.castShadow = v.castShadow; n.renderOrder = v.renderOrder; n.userData.cle = v.userData.cle; v.removeFromParent(); this.g.add(n); q.C = n; }
  ruban(co) { const g = new T.BufferGeometry(), I = []; for (let k = 0; k + 3 < 1200; k += 2) I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); g.setAttribute('position', new T.BufferAttribute(new Float32Array(3606), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(2404), 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(3606), 3)); g.setIndex(I); const m = this.matiere('M_FX_Trainee'), p = Pal(co).P, u = m.uniforms, feu = co === EMat.Feu;
    if (feu) { u.C0.value.set(.4, .02, 0, .05); u.C1.value.set(1, .19, .014, .38); u.C2.value.set(1, .46, .06, .66); u.C3.value.set(1, .80, .36, 1); } else [[1, 0], [2, .3], [3, .66], [4, 1]].forEach(([k, a], i) => u['C' + i].value.set(...p[k], a)); u.Fondu.value = 4; u.Seed.value = Al(0, 50); const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; this.g.add(o); return o; }
  matiereDouble(co) { const m = this.matiere('M_FX_Double'), p = Pal(co).P; m.uniforms.C1.value.set(...p[2], 1); m.uniforms.C3.value.set(...p[4], 1); return m; }
  lumiere(E, pos, force, duree, co) { const f = this.feux.reduce((a, b) => b.force <= 0 || b.t0 < a.t0 ? b : a); f.l.color.setRGB(...Pal(co).L); scene3(pos, f.l.position).y += .25; Object.assign(f, { E, t: 0, t0: temps.value, duree, force }); }
  eteindre(E) { for (const f of this.feux) if (f.E === E && !f.force) f.E = null; }
  /* ---- ce que le jeu appelle */
  fx(X) { return X.fx ??= new ActeurFx(X, this); }
  #neuf(X, cibles, E) { const e = new Effet(this); e.Acteur = this.fx(X); e.Cibles = cibles.map(c => this.fx(c)); e.Nom = X.cle.toLowerCase(); e.E = E ?? (X.cle === 'Nyx' ? EMat[X.el || X.infos.el] : MatiereDe(e.Nom)); /* Nyx change d'element a chaque tour */ this.L.push(e); return e; }
  /* un coup. cibles : la cible, puis les autres touches, puis le reste du camp. depart : secondes avant le clip. elan : metres parcourus avant de frapper. */
  lancer(X, cibles, n, clip, depart = 0, elan = 0, maison = X.racine.position, mat = '', eff = '', el = '') {
    const e = this.#neuf(X, cibles), p = ue(maison), soi = cibles[0] === X, v = soi ? e.Acteur.GetActorForwardVector() : moins(e.Ci(0), p); v.Z = 0; const dist = soi ? 245 : v.Size(); e.N = M.Clamp(n, 1, cibles.length); e.Av = v.GetSafeNormal(); e.Dr = M.CrossProduct(V(0, 0, 1), e.Av); e.O = plus(p, fois(e.Av, elan * 100)); e.O.Z = 0; e.Etire = Math.max(0, dist - elan * 100 - 245); e.F = -depart * 30; if (mat) e.E = EMat[mat]; if (X.cle === 'Joker') partitionJoker(e, clip); else if (DESSINS.has(eff)) e.EcrireSort(eff, MoteurFx.impact(X.cle, clip) * 30); else if (!partitionQuatre(e, clip, eff, MoteurFx.impact(X.cle, clip) * 30, el) && !partitionQuatorze(e, clip, eff, MoteurFx.impact(X.cle, clip) * 30)) e.Ecrire(clip); e.Partition.sort((a, b) => a.F - b.F); return e;
  }
  static impact(cle, clip) { return (Coups(cle.toLowerCase()).Find(clip)?.Impact ?? 12) / 30; }
  static contact(cle, clip) { return !!Coups(cle.toLowerCase()).Find(clip)?.bContact; }
  #face(e, X) { e.O = e.Ci(0); e.Av = e.Acteur.GetActorForwardVector(); e.Dr = M.CrossProduct(V(0, 0, 1), e.Av); }
  reaction(X, avant, apres, delai = .65, ensemble = 1) { for (const e of this.L) if (!e.bPermanent) for (const n in e.Essaims) for (const v of e.Essaims[n].V) v.Tient = Math.min(v.Tient, Math.max(0, e.F - v.F0 - v.Duree + 6)); const e = this.#neuf(X, [X], EMat[apres]); this.#face(e); e.EcrireReaction(EMat[avant], EMat[apres], 1, delai * 30, ensemble > 2 ? .5 : ensemble === 2 ? .62 : .75); e.Partition.sort((a, b) => a.F - b.F); return e; }
  consequence(De, Sur, el, trajet = .5) { const s = SymboleEffet(el), e = this.#neuf(De, [De, Sur], s.Lueur); e.O = e.Ci(1); e.Av = this.fx(Sur).GetActorForwardVector(); e.Dr = M.CrossProduct(V(0, 0, 1), e.Av); partitionConsequence(e, s.Lueur, s, trajet * 30, el, true); return e; }
  passif(X, quoi, autre) { if (quoi === 'LIEN') { for (const x of [X, autre]) if (x?.permanent) x.permanent.Tension = 1; return; } const e = this.#neuf(X, [X, autre || X], EMat.Ombre), d = autre && autre !== X; this.#face(e); if (d) { e.Av = moins(e.Ci(1), e.Ci(0)).GetSafeNormal2D(); e.Dr = M.CrossProduct(V(0, 0, 1), e.Av); } e.A(0, () => partitionPassif(e, quoi, d ? plus(this.fx(autre).GetActorLocation(), V(0, 0, 40)) : V(0, 0, 0))); return e; }
  /* un geste libre, ecrit avec les outils des partitions : f(effet) */
  geste(X, el, f, cible = X) { const e = this.#neuf(X, [cible], EMat[el]); this.#face(e); e.A(0, () => f(e, EMat)); return e; }
  /* un geste pose dans le monde, sans perso */
  libre_(pos, co, f) { const e = new Effet(this), p = ue(pos); e.E = co; e.O = V(p.X, p.Y, 0); e.A(0, () => f(e)); this.L.push(e); return e; }
  poserAura(X) { const e = X.permanent = this.#neuf(X, [X]); e.bPermanent = true; e.O = ue(X.racine.position); e.aura(); return e; }
  refaireAura(X) { const i = this.L.indexOf(X.permanent); if (i >= 0) { X.permanent.finir(); this.L.splice(i, 1); } this.poserAura(X); }
  vider() { for (const e of this.L) e.finir(); this.L = []; for (const f of this.feux) { f.force = 0; f.l.intensity = 0; } }
  avancer(dt) {
    const c = this.s.camera; c.updateMatrixWorld(); const m = c.matrixWorld.elements; this.Cam = V(m[12] * 100, m[14] * 100, m[13] * 100); this.CamD = V(m[0], m[2], m[1]); this.CamH = V(m[4], m[6], m[5]); this.ondes = []; const df = dt * 30; for (const X of new Set(this.L.filter(e => e.Acteur && (!e.bPermanent || EstFeu(e.E))).map(e => e.Acteur.X))) X.racine.updateMatrixWorld(true);
    for (const e of [...this.L]) if (!e.avancer(df)) { e.finir(); const i = this.L.indexOf(e); if (i >= 0) this.L.splice(i, 1); }
    for (const f of this.feux) { if (!f.force) continue; f.t += df; const t = Math.min(1, f.t / Math.max(1, f.duree)); f.l.intensity = 16 * f.force * (1 - t) * (1 - t); if (t >= 1) f.force = 0; }
    this.s.ondes?.(this.ondes.map(([p, r, a]) => [scene3(p), r / 100, a]));
  }
  /* toutes les matieres, a compiler avant le premier coup */
  formes() { const L = Object.keys(CODES).filter(n => !['M_FX_Dessin', 'M_FX_Double'].includes(n)).concat(Object.keys(PLANCHES).map(n => 'MI_FX_' + n), 'MI_Glace', 'MI_Roche_terre'); return L.map(n => { const m = this.matiere(n); return n === 'M_FX_Objet' || n === 'M_FX_Esprit' ? Object.assign(this.essaim(this.maille.SM_O_goutte, m, 1), { count: 1 }) : new T.Mesh(this.plan, m); }); }
}

// Fonds dessines par la carte graphique : les pages du menu (M_UI_Fond du PC) et la lame de lumiere de l'invocation.
import * as T from 'three';
import { temps } from './persos3d.js';
const TETE = `varying vec2 v; uniform float uTemps, uA, uT, uRang; uniform vec3 uAccent, uTeinte;
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
float trame(vec2 p, float c, float k){ p = mat2(.7071,-.7071,.7071,.7071)*p/c; float r = sqrt(max(k,0.))*.62, l = length(fract(p)-.5); return step(.003,k)*(1.-smoothstep(r-.07,r+.07,l)); }`;
const PAGE = `${TETE}
void main(){ vec2 uv = vec2(v.x,1.-v.y), T2 = vec2(720.*uA,720.), px = uv*T2; float t = uTemps, a = uA; vec2 p = vec2(uv.x*a,uv.y); float s = (p.x-(.5-p.y)*.2493)/a; vec3 A = uTeinte, F = uAccent;
  vec3 c = vec3(.0052,.0048,.0042)*(1.25-.5*uv.y); vec2 q = px+vec2(t*17.,-t*6.);
  float b1 = .675+.016*sin(t*.55), b2 = .815+.026*sin(t*.41+1.3), b3 = .90+.012*sin(t*.67+2.1);
  float P1 = smoothstep(0.,.0012,s-b1), P2 = smoothstep(0.,.0012,s-b2)*(1.-smoothstep(0.,.0012,s-b2-.047)), P3 = smoothstep(0.,.0012,s-b3);
  vec2 so = vec2((uv.x-.80)*a,uv.y-.62); float sa = atan(so.y,so.x)/6.2831853, sr = length(so), sw = .5/max(6.2831853*sr*T2.y/14.,1.);
  float sk = abs(fract(sa*14.+t*.045)-.5)-.25, soleil = smoothstep(-sw*14.,sw*14.,sk)*smoothstep(.16,.20,sr)*clamp(1.25-sr*1.1,0.,1.);
  c += A*.020*soleil; c = mix(c,A*.050+vec3(.004)+A*.030*soleil,P1); c = mix(c,A*.105,P2); c = mix(c,A*.032,P3);
  float g = clamp((s-.30-.03*sin(t*.13))/.40,0.,1.)*(1.-P1); c += A*.034*trame(q,13.,g*.92);
  float g2 = clamp(1.-(s-.90)/.16,0.,1.)*P3; c += A*.050*trame(q,11.,g2*.85);
  c += F*.55*(1.-smoothstep(0.,1.1,abs(s-b1)*T2.x))+F*.20*(1.-smoothstep(0.,.9,abs(s-b1+.008)*T2.x));
  for (int i=0;i<3;i++){ float fi = float(i), w = t*(.085+.03*fi)+fi*.37, tour = floor(w), x = fract(w)*1.5-.25, l = .0016+.007*h(vec2(tour,fi)); float lame = smoothstep(0.,.0010,s-x)*(1.-smoothstep(0.,.0010,s-x-l)); c = mix(c, i==1 ? F*.42 : A*.20, lame*step(.35,h(vec2(tour,fi+9.)))); }
  c += A*.020*pow(clamp(1.-length(vec2((s-.05)*1.3,uv.y-1.05)),0.,1.),2.);
  c *= 1.-.55*pow(clamp(length((uv-.5)*vec2(1.05,1.15))*1.18,0.,1.),3.); c += (h(floor(px)+floor(t*12.)*.37)-.5)*.0022;
  gl_FragColor = vec4(max(c,0.),1.);
  #include <colorspace_fragment>
}`;
// uT : temps du film en secondes, uRang : 0 R, 1 SR, 2 SSR. La couleur ne trahit la rarete qu'a la fin.
const FILM = `${TETE}
void main(){ vec2 p = vec2((v.x-.5)*uA,v.y-.5); float t = uT, k = clamp(t/1.9,0.,1.);
  vec3 bleu = vec3(.05,.22,.75), viol = vec3(.42,.10,.95), jaune = vec3(1.,.55,.03);
  vec3 C = bleu; if (uRang > .5) C = mix(C,viol,smoothstep(.75,.95,t)); if (uRang > 1.5) C = mix(C,jaune,smoothstep(1.25,1.45,t));
  float x = p.x-p.y*.42, y = p.y+p.x*.42, r = length(p); vec3 c = C*.10*(1.2-r);
  float an = atan(p.y,p.x), ray = step(.55,h(vec2(floor(an*18.+t*.4),3.)))*smoothstep(.1,.9,r); c += C*ray*.22*k;
  for (int i=0;i<3;i++){ float fi = float(i), li = floor(x*(26.+18.*fi)), w = h(vec2(li,fi)); float s = fract(y*(.35+.2*fi)-t*(.9+w*2.2)+w*7.); c += C*step(.72,w)*smoothstep(.86,1.,s)*(.35+.9*k); }
  float large = .002+.028*k*k+.05*smoothstep(1.55,1.9,t), long_ = smoothstep(0.,.16,t-abs(y)*.28);
  float coeur = 1.-smoothstep(large*.6,large,abs(x)), halo = exp(-abs(x)*(26.-19.*k)); c += (C*2.2*halo+vec3(1.6)*coeur)*long_;
  float d = abs(r-(t-.85)*.95); c += viol*2.2*step(.5,uRang)*step(.85,t)*(1.-smoothstep(.0,.035,d))*clamp(1.7-t,0.,1.);
  d = abs(r-(t-1.3)*1.5); c += jaune*3.*step(1.5,uRang)*step(1.3,t)*(1.-smoothstep(0.,.06,d))*clamp(2.1-t,0.,1.);
  c = mix(c,vec3(1.3),smoothstep(1.82,1.98,t)*(1.-smoothstep(.0,.9,r*(2.1-t)*2.)));
  c = mix(c,vec3(1.),smoothstep(1.9,2.02,t));
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
}`;
export class Fond {
  constructor() {
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.accent = new T.Color(1, .624, .01); this.teinte = new T.Color(.62, .15, .03); this.voulu = this.accent.clone(); this.vteinte = this.teinte.clone();
    const u = this.u = { uTemps: temps, uA: { value: 1.78 }, uT: { value: 0 }, uRang: { value: 0 }, uAccent: { value: this.accent }, uTeinte: { value: this.teinte } };
    const vertexShader = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', G = new T.PlaneGeometry(2, 2);
    const faire = fragmentShader => { const s = new T.Scene(), m = new T.Mesh(G, new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); return s; };
    this.page = { scene: faire(PAGE), camera: this.camera }; this.film = { scene: faire(FILM), camera: this.camera };
  }
  // couleur lineaire [r, v, b]. Le jaune du jeu prend une teinte de braise, comme sur PC.
  humeur(c) { this.voulu.setRGB(...c); const j = c[0] > .9 && c[2] < .05; this.vteinte.setRGB(...(j ? [.62, .15, .03] : c)); }
  avancer(dt) { const k = 1 - Math.exp(-5 * dt); this.accent.lerp(this.voulu, k); this.teinte.lerp(this.vteinte, k); this.u.uA.value = innerWidth / innerHeight; }
}

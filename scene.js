// Decor, lumiere, camera et rendu : communs a la visite et au combat.
import * as T from 'three';
import { chargeur, temps } from './persos3d.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { ARENES, LUNES } from './themes.js';
import { BRUIT, bruit } from './bruit.js';
export { ARENES };
/* le theme d'une arene ; le trone prend la couleur du boss (DecorArene.cpp, Habiller) */
const theme = (nom, boss) => { const A = { ...ARENES[nom] ?? ARENES.ruines }; if (nom !== 'trone' || boss < 0) return A; const B = LUNES[boss % LUNES.length], m = (k, a = [0, 0, 0]) => B.map((x, i) => x * k + a[i]);
  return Object.assign(A, { disque: m(1.5), halo: m(.55), nuageClair: m(.5), grain: m(2.6), horizon: m(.10, [.02, .01, .03]), bas: m(.15, [.02, .01, .03]), milieu: m(.035, [.015, .008, .025]), nuageOmbre: m(.06, [.02, .008, .025]), lune: B.map(x => 1 + (x - 1) * .55) }); };
/* exposition et courbe de l'image du PC, calees sur les pixels des photos */
const IMAGE = 'vec3 image(vec3 c){ c=max(c,0.)*.635; return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.); }';

export class Scene3D {
  constructor(toile, { simple = false, modeste = simple } = {}) {
    this.simple = simple; this.mini = simple ? 1 : .75; /* un telephone a peu de points a dessiner : il reste net */ this.direct = modeste; // puce modeste : pas de halo ni d'image intermediaire, deux fois plus fluide
    this.rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    this.rendu.toneMapping = T.NoToneMapping; this.rendu.shadowMap.enabled = !simple; this.rendu.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(38, 1, .1, 400);
    this.soleil = new T.DirectionalLight('#fff', 2.4); this.soleil.position.set(-6, 12, 7); this.soleil.castShadow = !simple;
    Object.assign(this.soleil.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 45 }); this.soleil.shadow.mapSize.set(1024, 1024); this.soleil.shadow.bias = -.002; this.soleil.shadow.normalBias = .02;
    this.air = new T.HemisphereLight('#fff', '#444', 1.3); this.scene.add(this.soleil, this.air);
    this.decor = new T.Group(); this.scene.add(this.decor); this.ciel = this.#ciel(); this.scene.add(this.ciel);
    this.composer = new EffectComposer(this.rendu, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: modeste ? 2 : 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.halo = new UnrealBloomPass(new T.Vector2(1, 1), .28, .45, .97); { const h = this.halo, taille = h.setSize.bind(h); h.setSize = (w, y) => taille(w / 2, y / 2); } this.composer.addPass(this.halo); /* halo a demi-finesse : meme rendu, quatre fois moins cher */ this.composer.addPass(new OutputPass());
    this.qualite = Math.min(devicePixelRatio || 1, simple ? 1.25 : 2); this.tailler(); addEventListener('resize', () => this.tailler());
    this.horloge = performance.now(); this.lent = 0; this.vitesse = 1;
  }
  /* ciel du PC : degrade, etoiles, lune, nuages, aurore, rayons. az et el en degres, la lune derriere le camp d'en face */
  #ciel() {
    const v = () => ({ value: new T.Vector3() }), x = () => ({ value: 0 }), u = this.uCiel = { bas: v(), milieu: v(), haut: v(), disque: v(), halo: v(), nuageOmbre: v(), nuageClair: v(), taille: x(), etoiles: x(), nuages: x(), aurore: x(), rayons: x(), uTemps: temps, bruit };
    const m = new T.Mesh(new T.SphereGeometry(180, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 d; void main(){ d = position - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform vec3 bas, milieu, haut, disque, halo, nuageOmbre, nuageClair; uniform float uTemps, taille, etoiles, nuages, aurore, rayons; varying vec3 d; ${BRUIT} ${IMAGE}
        float ci(float az, float k, float t, float y, float z){ float a = bf(vec3(az*k+t,y,z)); if (az > 263.) a = mix(a, bf(vec3((az-360.)*k+t,y,z)), smoothstep(263.,288.,az)); return a; } /* les deux bouts du tour se fondent */
        void main(){ vec3 v = normalize(d); float el = degrees(asin(clamp(v.y,-1.,1.))), az = degrees(atan(-v.z,-v.x)); if (az < -72.) az += 360.; float T = uTemps;
          vec3 c = mix(bas,milieu,smoothstep(-2.,26.,el)); c = mix(c,haut,smoothstep(24.,70.,el));
          vec2 q = vec2(az*.7,el), i = floor(q), f = fract(q)-.5; float r = bh(vec3(i,3.)); vec2 o = (vec2(bh(vec3(i,5.)),bh(vec3(i,8.)))-.5)*.7; c += step(.80,r)*(1.-smoothstep(0.,.055,length((f-o)*vec2(1.4,1.))))*(.5+.5*sin(T*(1.+r*2.)+r*60.))*vec3(.75,.85,1.)*smoothstep(1.,9.,el)*1.5*etoiles;
          if (aurore > 0.) { float a1 = ci(az,.055,T*.03,3.,T*.05), a2 = ci(az,.09,-T*.04,9.,T*.04), h1 = 8.+a1*26., h2 = 16.+a2*24., g = .65+.35*sin(az*3.1+a1*22.+T*.6); c += aurore*(halo*smoothstep(h1-1.5,h1,el)*exp(-max(0.,el-h1)*.11)*g*1.5+halo.zxy*smoothstep(h2-1.5,h2,el)*exp(-max(0.,el-h2)*.09)*g*.8); }
          if (rayons > 0.) { float s = (el-40.)*.35, g = ci(az,.11,s*.11,1.,T*.10)*.6+ci(az,.31,s*.31,5.,T*.16)*.4; c += rayons*halo*smoothstep(.50,.78,g)*smoothstep(-6.,30.,el)*1.6; }
          vec2 m = vec2(az-108.,el-3.); float l = length(m)*3.7/max(taille,.01), on = step(.1,taille), D = (1.-smoothstep(3.58,3.7,l))*on;
          c += halo*(exp(-l*.17)*.55+exp(-l*.55)*.8)*(1.-D)*on; if (D > 0.) c = mix(c,mix(disque,disque*vec3(.73,.77,.93),smoothstep(.50,.56,bf(vec3(m*.55,2.)))),D);
          float n = ci(az,.075,T*.012,el*.42,1.), w = smoothstep(.48,.66,n)*(1.-smoothstep(6.,24.,el))*.85*nuages; c = mix(c,nuageOmbre+nuageClair*exp(-l*.12)*.6,w*.8);
          gl_FragColor = vec4(image(c),1.);
          #include <colorspace_fragment>
        }` }));
    m.renderOrder = 10; /* apres tout ce qui est opaque : seulement les pixels encore vides */ return m;
  }
  /* petales, neige, braises, bulles : 420 feuilles que le calcul fait tomber */
  #grains(A) {
    const nb = this.simple ? 200 : 420, g = new T.InstancedBufferGeometry(), al = new Float32Array(nb * 3), ou = new Float32Array(nb * 2), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    for (let i = 0; i < nb; i++) { al.set([.05 + .95 * Math.random(), .05 + .95 * Math.random(), .05 + .95 * Math.random()], i * 3); ou.set([Math.random() * 26 - 13, Math.random() * -29 + 9], i * 2); } g.setAttribute('al', new T.InstancedBufferAttribute(al, 3)); g.setAttribute('ou', new T.InstancedBufferAttribute(ou, 2)); g.instanceCount = nb;
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTemps: temps, co: { value: new T.Vector3(...A.grain) }, reg: { value: new T.Vector4(A.chute, A.derive, A.tailleGrain, A.voltige) } },
      vertexShader: `attribute vec3 al; attribute vec2 ou; uniform float uTemps; uniform vec4 reg; varying vec2 u; varying float g;
        void main(){ float T = uTemps, H = 900., z = H*fract(al.r*7.31+al.g*3.77+al.b*5.13)-mod(T*reg.x*(.55+.9*al.r),H); z -= H*floor(z/H); u = uv; g = al.g;
          vec3 p = vec3(ou.x+sin(T*(.5+al.g)+al.b*40.)*reg.y*.01, z*.01, ou.y+cos(T*(.4+.8*al.b)+al.r*30.)*reg.y*.006);
          float a = T*(al.g*3.-1.5)+al.b*6.; vec2 q = position.xy*reg.z*.01*(.55+.9*al.b); q.x *= mix(1.,abs(sin(T*(1.+2.*al.r)+al.g*20.))*.85+.15,reg.w); q = vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); q *= smoothstep(1.7,6.2,distance(p,cameraPosition));
          vec4 v = viewMatrix*vec4(p,1.); v.xy += q; gl_Position = projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 co; uniform vec4 reg; varying vec2 u; varying float g; ${IMAGE} void main(){ vec2 p = u*2.-1.; float rond = 1.-length(p), pet = 1.-length(p*vec2(1.7+.5*p.y,1.))-.35*clamp(p.y-.55,0.,1.)*step(abs(p.x),.16); if (mix(rond,pet,reg.w) < .02) discard; gl_FragColor = vec4(image(co*(.65+.7*g)*mix(1.,.75+.6*u.y,reg.w)),1.);
        #include <colorspace_fragment>
        }` })); m.frustumCulled = false; return m;
  }
  /* pierre peinte du PC : larges taches et coups de pinceau, ombre jamais noire */
  #pierre(A, teinte) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), peu = this.simple;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { teinte: { value: new T.Vector3(...teinte) }, ambiance: { value: new T.Vector3(...A.ambiance) }, bruit });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMonde;').replace('#include <project_vertex>', '#include <project_vertex>\nvMonde = (modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMonde; uniform vec3 teinte, ambiance; ${BRUIT} ${IMAGE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 pw = vec3(-vMonde.x,-vMonde.z,vMonde.y); float pg = ${peu ? 'bn(pw*.9)' : 'bf(pw*.9)'}, pt = .78+.34*smoothstep(.36,.60,pg)${peu ? '' : '+.16*(smoothstep(.44,.5,bf(pw*vec3(3.,3.,9.)))-.5)'}; diffuseColor.rgb *= 2.1*pt*mix(vec3(.86,.95,1.12),vec3(1.08,1.,.94),smoothstep(.35,.65,bn(pw*.33+9.)))*teinte;`)
        .replace('#include <opaque_fragment>', `vec3 pn = normalize(cross(dFdx(vMonde),dFdy(vMonde))); outgoingLight = image(outgoingLight + diffuseColor.rgb*mix(vec3(.13,.13,.24),vec3(.24,.27,.44),clamp(pn.y*.5+.5,0.,1.))*(1.+.5*clamp(pn.z,0.,1.))*ambiance);\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'pierre' + peu; return m;
  }
  async arene(nom, boss = -1) {
    const cle = this.nomArene = nom + boss, A = theme(nom, boss), u = this.uCiel; for (const k in u) if (k in A) Array.isArray(A[k]) ? u[k].value.set(...A[k]) : u[k].value = A[k];
    const h = A.hauteur * Math.PI / 180, a = A.azimut * Math.PI / 180; this.soleil.position.set(Math.cos(h) * Math.cos(a), -Math.sin(h), Math.cos(h) * Math.sin(a)).multiplyScalar(20); this.soleil.color.setRGB(...A.lune); this.soleil.intensity = A.forceLune;
    this.air.color.setRGB(...A.voute.map((v, i) => v * (A.milieu[i] + A.haut[i]) / 2)); this.air.groundColor.setRGB(...A.voute.map((v, i) => v * A.bas[i] * .5)); this.air.intensity = Math.PI * A.forceVoute; this.jour = [A.forceLune, Math.PI * A.forceVoute];
    const L = await Promise.all(['sol', 'loin', nom].map(n => chargeur.loadAsync(`arenes/${n}.glb`))); if (this.nomArene !== cle) return;
    this.decor.traverse(o => { if (o.isMesh) o.material.dispose(); }); this.decor.clear();
    L.forEach((g, i) => { const s = g.scene.clone(true); s.rotation.y = Math.PI; /* le grand decor est derriere les ennemis */
      s.traverse(o => { if (!o.isMesh) return; const n = o.material.name, plat = /Plat/.test(n), lueur = /Lueur/.test(n), contour = /Contour/.test(n);
        if (contour) o.material = new T.MeshBasicMaterial({ color: '#07040a' }); else if (plat || lueur) { const c = plat ? A.horizon.map((x, k) => x / [.055, .085, .19][k]) : (i ? [1, 1, 1] : A.lisere).map(x => x * 2.8), m = o.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); m.onBeforeCompile = z => { z.uniforms.pc = { value: new T.Vector3(...c) }; z.fragmentShader = z.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 pc; ${IMAGE}`).replace('#include <opaque_fragment>', `outgoingLight = image(outgoingLight*pc)${lueur ? '*1.25' : ''};\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'plat' + lueur; }
        else o.material = this.#pierre(A, i ? [1, 1, 1] : A.pierre); o.receiveShadow = !plat && !lueur && !contour; o.castShadow = i === 2 && !contour && !lueur; });
      this.decor.add(s); });
    if (A.tailleGrain) this.decor.add(this.#grains(A));
  }
  /* pendant un coup, l'arene s'assombrit et les effets ressortent (Voile) */
  assombrir(oui, dt) { const v = this.voile ?? 0, w = this.voile = oui ? Math.min(1, v + dt * 7) : Math.max(0, v - dt * 3); if (this.jour) { this.soleil.intensity = this.jour[0] * (1 - .64 * w); this.air.intensity = this.jour[1] * (1 - .61 * w); } }
  tailler() {
    const w = innerWidth, h = innerHeight; this.rendu.setPixelRatio(this.qualite); this.rendu.setSize(w, h, false); if (!this.direct) { this.composer.setPixelRatio(this.qualite); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.surTaille?.();
  }
  // Appelle avance(dt) a chaque image. Baisse la finesse toute seule si l'appareil est trop lent.
  boucle(avance) {
    const t = performance.now(), brut = (t - this.horloge) / 1000, dt = Math.min(brut, .1) * this.vitesse; this.horloge = t; temps.value += dt;
    if (document.visibilityState === 'visible') { this.lent = this.lent * .97 + (brut > 1 / 28 ? .03 : 0); if (this.lent > .7 && this.qualite > this.mini) { this.qualite = Math.max(this.mini, this.qualite * .8); this.lent = 0; this.tailler(); } }
    avance(dt); const V = this.vue; if (V) { this.rendu.shadowMap.autoUpdate = false; this.rendu.render(V.scene, V.camera); } else { this.rendu.shadowMap.autoUpdate = true; this.direct ? this.rendu.render(this.scene, this.camera) : this.composer.render(); } /* vue : une scene de menu a la place du combat */ requestAnimationFrame(() => this.boucle(avance));
  }
}

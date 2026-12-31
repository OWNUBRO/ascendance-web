// Montre un combat : place les persos, rejoue les evenements de regles.js avec camera, coups, effets et sons.
import * as T from 'three';
import { Perso3D } from './persos3d.js';
import { EffetsJeu, SUITE_REAC, PASSIF_PC } from './effets_jeu.js';
import { MoteurFx } from './moteur_fx.js';
import { I, COULR, icPassif } from './icones.js';
import { son, voix } from './son.js';
const V = (x, y, z) => new T.Vector3(x, y, z), doux = k => k * k * (3 - 2 * k);
const SON_REAC = { EXPLOSION: 'reaction_surcharge', 'ÉLECTROCUTION': 'reaction_electrocution', GEL: 'reaction_blizzard', 'CHOC THERMIQUE': 'reaction_fonte', VAPEUR: 'reaction_vapeur', AURORE: 'son_soin' };
const MECA = { sentence: 'son_onglet', sentenceTombe: 'son_boss', carapace: 'son_buff', phase: 'son_boss', colosse: 'son_boss', seisme: 'son_boss', brise: 'son_succes', aTerre: 'son_survol', maudit: 'son_sort', marais: 'son_succes', fil: 'son_survol', filCoupe: 'son_succes', vampire: 'reaction_vapeur', reflet: 'son_buff', jumeau: 'son_onglet' };
const JOUE = new Set(['phase', 'colosse', 'maudit', 'vampire', 'fil']), VERT = '#7dffb0', ROUGE = '#ff7a7a', BLEU = '#8fc4ff', OR = '#ffd24a', MAUVE = '#c9a8ff';
// un effet = un symbole = un geste : [symbole, couleur, dessin au sol ou autour, palette, son]
const ACHATS = { atk: 'augmenteAttaque', action: 'celerite', x2: 'double', argent: 'or', boost: 'haut', rejoue: 'celerite' };
const SIGNES = { silence: ['silence', MAUVE, 'nuage', 'Rage', 'son_sort'], bombe: ['bombe', '#ffb14a', 'boule', 'Feu', 'son_onglet'], contagion: ['contagion', '#c5e85a', 'nuage', 'Soin', 'son_sort'], marque: ['marque', ROUGE, 'anneau', 'Rage', 'son_sort'], rempart: ['rempart', BLEU, 'bouclier', '', 'son_buff'], distorsion: ['distorsion', MAUVE, 'anneau', 'Garde', 'son_buff'], reinit: ['reinit', OR, 'colonne', 'Foudre', 'son_buff'], reserve: ['reserve', '#ffb14a', 'colonne', 'Rage', 'son_buff'], pacte: ['pacte', ROUGE, 'colonne', 'Rage', 'son_buff'], pacteFin: ['pacte', ROUGE, 'nuage', 'Rage', 'son_mort'], curee: ['curee', '#ffb14a', 'colonne', 'Rage', 'son_buff'], rejoue: ['celerite', '#ffe45c', 'colonne', 'Foudre', 'son_buff'], explose: ['explose', '#ffb14a', 'explose', 'Feu', 'reaction_surcharge'] };
const PASSIFS = new Set(['endurance', 'ancetres', 'vengeance', 'focus', 'proie', 'jumelle', 'talion', 'instinct', 'bobine', 'grace', 'abois', 'boussole', 'pile', 'face', 'pleure', 'joie', 'rancoeur', 'serment', 'meneur']), TRISTE = new Set(['face', 'pleure', 'faible']); // boss du Chateau : son de chaque moment, le compteur au-dessus de lui bat en meme temps
const timbres = {}, CHAMP = new T.Frustum(), MAT = new T.Matrix4(), BOULE = new T.Sphere(new T.Vector3(), 2);
function timbre(nom, c) { // symbole en grand, cercle d'encre et trait clair
  if (timbres[nom]) return timbres[nom]; const k = document.createElement('canvas'); k.width = k.height = 256; const t = timbres[nom] = new T.CanvasTexture(k), im = new Image(); t.colorSpace = T.SRGBColorSpace;
  im.onload = () => { const g = k.getContext('2d'); g.fillStyle = '#120a18'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = c; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.drawImage(im, 48, 48, 160, 160); t.needsUpdate = true; };
  im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="160" height="160" fill="${c}" color="${c}" fill-rule="evenodd">${I[nom]}</svg>`); return t;
}

export class Combat3D {
  constructor(scene, donnees) { this.s = scene; this.D = donnees; this.g = new T.Group(); scene.scene.add(this.g); this.fx = new EffetsJeu(scene, scene.simple); this.vues = {}; this.P = []; this.cam = { pos: V(0, 3, 9), but: V(0, 1, 0), pv: V(0, 3, 9), bv: V(0, 1, 0), force: 5, fov: 38, fv: 38 }; this.anim = []; this.attentes = []; this.t = 0; this.moi = 0; this.allure = 1; /* vitesse choisie par le joueur */ }
  attendre(s) { return new Promise(r => this.attentes.push({ t: this.t + s, r })); } // en temps du jeu, donc suit les ralentis
  mouvement(duree, f) { return new Promise(r => this.anim.push({ t: 0, duree, f, r })); }
  vider() { this.g.clear(); this.P = []; this.anim = []; this.attentes = []; this.fx.m.vider(); this.enScene = null; this.fini = false; this.fx.changerSol(null); this.jeton = {}; }
  async placer(etat, B = []) { const boss = B[0] ?? -1; this.boss = boss >= 0;
    this.vider(); const jeton = this.jeton, [, ...L] = await Promise.all([this.fx.m.charger(), ...etat.persos.map(p => Perso3D.creer(p.cle, this.D.persos[p.cle]))]); if (jeton !== this.jeton) return false;
    const cote = p => p.camp === this.moi ? 0 : 1, nb = [0, 1].map(c => etat.persos.filter(p => cote(p) === c).length), rang = [0, 0];
    this.P = etat.persos.map((p, i) => {
      const X = L[i], c = cote(p), n = nb[c], j = rang[c]++, k = (n - 1) / 2 - j; /* placement du PC : le premier est a droite, 1,70 m entre deux */ X.id = i; X.camp = c; X.el = p.el; X.maison = V(k * 1.7, 0, c ? -2.9 : 2.9); X.cap = c ? 0 : Math.PI;
      X.racine.position.copy(X.maison); X.racine.rotation.y = X.cap; this.g.add(X.racine);
      const a = X.anneau = new T.Mesh(new T.RingGeometry(.56, .64, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: c ? '#ff4d5e' : '#4db4ff', transparent: true, depthWrite: false })); a.position.copy(X.maison).setY(.05); a.renderOrder = 2; this.g.add(a); if (p.larve) this.enLarve(X, p); else if (B.includes(i)) { const k = 1.4; X.racine.scale.setScalar(k); X.hauteur = 2.05 * k; X.large = k * 1.1; } return X;
    });
    this.fx.changerSol(etat.sol);
    // reprise en plein combat : remettre morts, brume et marques
    for (const X of this.P) { if (etat.persos[X.id].pv <= 0) { X.mort = true; X.racine.visible = false; } X.fendu = etat.fendues.includes(X.id); } for (const X of this.P) { X.racine.updateMatrixWorld(true); this.fx.m.poserAura(X); } this.etats(etat);
    return true;
  }
  // une larve de la Reine : un garde en petit, devant la ligne ennemie
  enLarve(X, p) { X.larve = true; const k = this.P.filter(q => q?.larve && q !== X && !q.mort).length || 0, x = [-1.25, 1.25, -3.5, 3.5][(p.rangLarve ?? k) % 4]; X.maison = V(x, 0, -1.55); X.racine.scale.setScalar(.52); X.hauteur = 1.1; X.large = .6; X.racine.position.copy(X.maison); X.anneau.position.copy(X.maison).setY(.05); }
  async naitre(p) { const X = await Perso3D.creer(p.cle, this.D.persos[p.cle]), v = this.P[p.id]; const libres = [0, 1, 2, 3].filter(k => !this.P.some(q => q !== v && q.larve && !q.mort && q.rangLarve === k)); if (v) { v.retire = true; this.g.remove(v.racine); this.g.remove(v.anneau); }
    X.id = p.id; X.camp = 1; X.el = p.el; X.cap = 0; X.rangLarve = p.rangLarve = libres[0] ?? 0; const a = X.anneau = new T.Mesh(new T.RingGeometry(.56, .64, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff4d5e', transparent: true, depthWrite: false })); this.P[p.id] = X; this.enLarve(X, p); this.g.add(X.racine, a); this.fx.m.poserAura(X); return X; }
  /* ce qui dure sur un perso, dessine tant que c'est vrai (TickMarque). seuls : les champs que l'evenement vient de changer */
  etats(etat, id = null) { for (const X of this.P) { const p = etat.persos[X?.id]; if (!p || !X.permanent || id !== null && id !== X.id) continue; const f = i => i !== undefined && this.P[i] && !this.P[i].mort ? this.fx.m.fx(this.P[i]) : null, lie = etat.liens?.find(l => l.ids?.includes(X.id));
    X.permanent.etats({ Lames: p.sorts?.some(q => q.eff === 'vengeance') ? Math.min(6, Math.floor(p.veng || 0)) : 0, Deuil: p.passif?.t === 'rancoeur' ? Math.min(3, p.morts || 0) : 0, Bulle: p.immunise ? 2 : p.bouclier > 0 ? 1 : 0, Brume: Math.min(2, etat.brume[p.camp] || 0), Rage: p.passif?.t === 'rage' ? Math.min(5, p.rage) : 0, bRagePrete: !!p.ragePrete, bContre: !!p.posture, bVise: !!p.buffs?.some(b => b.t === 'marque'), Lie: lie ? f(lie.ids.find(i => i !== X.id)) : null }, f(p.provoque?.par)); } }
  centre(id, y = 1.05) { const X = this.P[id]; return X.racine.position.clone().setY(X.larve ? y * .52 : y); }
  ecran(id, y = 2.15) { const v = this.centre(id, y).project(this.s.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, devant: v.z < 1 }; }
  // ---------- camera
  plan(pos, but, coupe = false, force = 5) { this.enScene = null; this.cam.suivi = null; this.cam.fov = 38; if (coupe) this.cam.fv = 38; this.cam.pos.copy(pos); this.cam.but.copy(but); this.cam.force = force; if (coupe) { this.cam.pv.copy(pos); this.cam.bv.copy(but); } }
  /* camera generale du PC (AssurerCameraDeSecours) : 12 degres vers le bas, 18 en diagonale, reculee juste assez pour les deux equipes. vise : perso regarde, elle s'en approche un peu (Viser) */
  general(vise = null, coupe = false) {
    const L = this.P.filter(X => X?.maison && !X.larve), a = Math.PI / 10, b = Math.PI / 15, dr = V(Math.cos(a), 0, Math.sin(a)), av = V(Math.sin(a), 0, -Math.cos(a)), r = this.s.camera.aspect, tan = Math.tan(23 * Math.PI / 180); let la = 2, pr = 2;
    for (const X of L) { la = Math.max(la, Math.abs(X.maison.dot(dr)) + .45); pr = Math.max(pr, Math.abs(X.maison.dot(av)) + .8); }
    const d = Math.max(la / tan, (pr * Math.sin(b) + 1.5) / (tan / r)) * .98 + pr * Math.cos(b) * .4, but = V(0, 2.18, 0), pos = but.clone().addScaledVector(av, -d * Math.cos(b)).setY(but.y + d * Math.sin(b));
    if (vise) { const p = vise.maison.clone().setY(1.68); pos.lerp(p, .18); but.lerp(p, .13); } this.plan(pos, but, coupe, 4); this.cam.fov = 2 * Math.atan(tan / r) * 180 / Math.PI; if (coupe) this.cam.fv = this.cam.fov;
  }
  planChoix(id, coupe) { this.general(null, coupe); }
  planCible(c, coupe = true, recul = 1) { const p = this.P[c].racine.position, d = this.P[c].camp ? 1 : -1, X = this.P[this.att], dx = X && X.camp !== this.P[c].camp ? X.maison.x - p.x : 0, s = Math.abs(dx) > .6 ? -Math.sign(dx) : p.x > 0 ? -1 : 1; /* a l'oppose de l'attaquant, sinon son dos cache la cible */ this.plan(V(p.x + s * 2.7 * recul, 1.2 + .35 * recul, p.z + d * 2.7 * recul), V(p.x + s * .15, 1.0, p.z + d * .35), coupe, 3); this.cote = s; }
  planLanceur(a) { const p = this.P[a].maison, d = this.P[a].camp ? 1 : -1, s = p.x > 0 ? -1 : 1; this.plan(V(p.x + s * 1.5, .95, p.z + d * 3.1), V(p.x, 1.2, p.z), true, 2.2); }
  /* ---- cadrages du PC (CadrerCoup). large : angle en largeur sur un ecran 16:9 */
  cadrer(pos, but, large, suivi = null) { this.plan(pos, but, true, 6); this.cam.fov = this.cam.fv = 2 * Math.atan(Math.tan(large * Math.PI / 360) * .5625) * 180 / Math.PI; this.cam.suivi = suivi; }
  tete(X) { const o = X.os('head'); return o ? V().setFromMatrixPosition(o.matrixWorld) : X.racine.position.clone().setY(1.5); }
  portrait(a, c) { const X = this.P[a], A = X.maison, d = X.camp ? 1 : -1, h = Math.min(2.3, Math.max(.9, this.tete(X).y)); this.cote = this.coteDe(a, c); this.cadrer(V(A.x + this.cote * 1.5, h - .18, A.z + d * 2.85), V(A.x, h - .14, A.z), 42, { X, repos: V(A.x, h, A.z) }); this.enScene = new Set([a]); }
  coteDe(a, c) { const A = this.P[a].maison, C = this.P[c].maison; return (C.x - A.x) / (A.distanceTo(C) || 1) < -.1 ? -1 : 1; }
  cadreContact(a, c) { const A = this.P[a].maison, C = this.P[c].maison, d = this.P[c].camp ? 1 : -1, s = this.cote = this.coteDe(a, c), m = C.clone().addScaledVector(C.clone().sub(A).setY(0).normalize(), -1.25); this.cadrer(V(C.x + s * 4.4, 1.25, C.z + d * 3.3), m.setY(1.28), 62); this.enScene = new Set([a, c]); }
  cadreCibles(ids, a) { const L = ids.map(i => this.P[i]), n = L.length, C = L.reduce((q, X) => q.addScaledVector(X.maison, 1 / n), V()), l = Math.max(...L.map(X => Math.abs(X.maison.x - C.x))), d = L[0].camp ? 1 : -1, s = this.cote = a === undefined ? 1 : this.coteDe(a, ids[0]), k = Math.max(1, this.s.camera.aspect * .5625);
    const r = n > 1 ? Math.max(4.5, (l + 1.65) / .74 / k) : 4.1, f = Math.min(74, Math.max(58, 2 * Math.atan2(l + (n > 1 ? 1.65 : 1.1), r) * 180 / Math.PI)); this.cadrer(V(C.x + s * (n > 1 ? .9 : 1.7), 1.35, C.z + d * r), V(C.x, 1.16, C.z), n > 1 && k > 1 ? Math.min(f, 74) : f); this.enScene = new Set(ids); }
  planReaction(c) { const X = this.P[c], p = X.maison, d = X.camp ? 1 : -1, s = this.cote || 1, h = Math.max(1, (X.hauteur || 2.05) / 2.05); this.plan(V(p.x + s * 1.7, 1.75, p.z + d * 4.7 * h), V(p.x, 1.5 * h, p.z), false, 9); this.enScene = new Set([c]); } /* les deux elements se rejoignent a 2 m du sol : ils restent dans l'image */
  planGroupe(camp, coupe = true) { const z = camp ? -2.9 : 2.7, d = camp ? 1 : -1; this.plan(V(d * 2.2, 2.5, z + d * 7.4), V(0, .85, z), coupe, 2.5); this.enScene = new Set(this.P.filter(q => q.camp === camp).map(q => q.id)); }
  // ---------- boucle
  avancer(dt) {
    this.t += dt; for (const a of [...this.attentes]) if (this.t >= a.t) { this.attentes.splice(this.attentes.indexOf(a), 1); a.r(); }
    for (const a of [...this.anim]) { a.t += dt; const k = Math.min(1, a.t / a.duree); a.f(k); if (k >= 1) { this.anim.splice(this.anim.indexOf(a), 1); a.r(); } }
    for (const X of this.P) { X.avancer(dt * (X.gele ? .12 : 1)); X.u.uFlash.value = Math.max(0, X.u.uFlash.value - dt * 7); const c = X.u.uAura.value, v = X.aura; if (v) { const b = .55 + .45 * Math.sin(this.t * 6); c.setRGB(v[0] * b, v[1] * b, v[2] * b); } else if (X.gele) c.setRGB(.25, .6, 1); else if (X.fendu) c.setRGB(.9, .25, .1); else c.setRGB(0, 0, 0); const s = X.id === this.actif ? 1.12 + .08 * Math.sin(this.t * 5) : 1; X.anneau.scale.set(s * (X.large || 1), 1, s * (X.large || 1)); X.anneau.material.opacity = X.mort ? 0 : X.id === this.actif ? 1 : .55; X.anneau.position.x = X.racine.position.x; X.anneau.position.z = X.racine.position.z; }
        const K = this.cam, q = 1 - Math.exp(-dt * K.force); K.pv.lerp(K.pos, q); K.bv.lerp(K.but, q); K.fv += (K.fov - K.fv) * q; const C = this.s.camera; C.position.copy(K.pv); const but = K.bv.clone(); if (K.suivi) { const d = this.tete(K.suivi.X).sub(K.suivi.repos).clampLength(0, 1.2); K.dec = (K.dec || V()).lerp(d, 1 - Math.exp(-dt * 12)); C.position.add(K.dec); but.add(K.dec); } else K.dec = null; if (Math.abs(C.fov - K.fv) > .01) { C.fov = K.fv; C.updateProjectionMatrix(); } const s = this.fx.secousse * .35; if (s > 0) C.position.add(V((Math.random() - .5) * s, (Math.random() - .5) * s, (Math.random() - .5) * s)); C.lookAt(but);
    // un perso colle a la camera cache l'action : on l'efface
    C.updateMatrixWorld(); CHAMP.setFromProjectionMatrix(MAT.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse));
    for (const X of this.P) if (!X.mort && !X.hors) { BOULE.center.copy(X.racine.position).y += 1.1; const pres = Math.hypot(X.racine.position.x - C.position.x, X.racine.position.z - C.position.z); X.racine.visible = CHAMP.intersectsSphere(BOULE) && (this.enScene ? this.enScene.has(X.id) || X.id === this.att && pres > 2.4 : X.id === this.att || pres > 2.9); X.anneau.visible = !this.fini && (!this.enScene || this.enScene.has(X.id)); }
    this.s.assombrir(this.P.some(X => X.enCoup), dt); this.fx.m.PersonnageActuel = this.P[this.actif] ? this.fx.m.fx(this.P[this.actif]) : null; this.fx.avancer(dt);
  }
  async arret(duree = .07) { this.s.vitesse = .04; await new Promise(r => setTimeout(r, duree * 1000 / this.allure)); this.s.vitesse = this.allure; }
  ralenti(ms, v = .3) { this.s.vitesse = v * this.allure; setTimeout(() => this.s.vitesse = this.allure, ms); }
  signal(nom, id, c = "#ffd24a", taille = .65, duree = .8) { this.fx.symbole(timbre(nom, c), this.centre(id, 2.4), taille, duree); }
  planSigne(id) { this.planCible(id, true, 1.6); } // assez loin pour voir le perso et le symbole au-dessus de lui // le symbole de l'effet au-dessus du perso
  /* PASSIFS : ceux qui n'ont pas de geste a eux */
  // ---------- lecture des evenements ; ui = { chiffre, plaque, tour, reaction }
  async lire(ev, etat, ui) {
    let att = null, coup = null, touches = 0; const jeton = this.jeton;
    const rentrer = async (vite = false) => {
      if (att === null) return; const X = this.P[att], c = coup; att = null; if (X) X.enCoup = false; if (!X || X.mort) return; const reste = Math.max(.12, Math.min(.75, c.fin - this.t)); if (!vite) await this.attendre(reste);
      if (c.bouge) { const a = X.racine.position.clone(); X.racine.rotation.y = X.cap; await this.mouvement(.34, k => { X.racine.position.lerpVectors(a, X.maison, doux(k)); }); X.racine.position.copy(X.maison); }
    };
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i], suite = ev[i + 1]; if (jeton !== this.jeton) return;
      if (e.t === 'action') {
        await rentrer(); const X = this.P[e.id], p = etat.persos[e.id];
        if (e.sort === -2) { ui.action?.(e, null); this.planLanceur(e.id); X.gardeVue = true; son('son_buff'); this.fx.garde(this.P[e.id]); ui.signe(e.id); await this.attendre(.9); continue; }
        const s = e.sort >= 0 ? p.sorts[e.sort] : null, clip = X.clips[s ? s.clip : 'normale'] ? (s ? s.clip : 'normale') : 'elem', aoe = !!s?.aoe, c = e.c, allie = this.P[c].camp === X.camp;
        const pose = ev.slice(i + 1).find(x => x.t === 'charge'), imp = MoteurFx.impact(X.cle, clip), contact = MoteurFx.contact(X.cle, clip) && !allie && !pose; ui.action?.(e, s); touches = 0;
        voix(X.cle, !s ? (Math.random() < .5 ? 'att1' : 'att2') : aoe ? 'zone' : clip === 'elem' ? 'elem' : 'sort', true); att = this.att = e.id; X.enCoup = true; coup = { bouge: false, fin: 0 };
        const pc = this.P[c].maison, dir = pc.clone().sub(X.maison).setY(0), dist = dir.length(), elan = contact ? Math.max(0, dist - 2.45) : 0, course = contact ? .2 : .05, camp = this.P.filter(q => q.camp === this.P[c].camp && !q.mort && q.id !== c), vus = pose ? [] : aoe ? [this.P[c], ...camp] : allie && c === e.id ? [] : [this.P[c]]; dir.normalize();
        if (c !== e.id) X.racine.rotation.y = Math.atan2(dir.x, dir.z); this.fx.m.lancer(X, pose ? [X] : [this.P[c], ...camp], aoe ? 1 + camp.length : 1, clip, course, elan, X.maison, s?.hasard ? e.el : ''); son(contact ? 'son_survol' : 'son_sort', .45);
        if (contact) { this.cadreContact(e.id, c); if (camp.length && ['chaine', 'contagion', 'fission', 'provoc', 'garde'].includes(clip)) camp.forEach(q => this.enScene.add(q.id)); coup.bouge = elan > 0; const dep = X.maison.clone(), arr = dep.clone().addScaledVector(dir, elan); if (elan) this.mouvement(course + .06, k => X.racine.position.lerpVectors(dep, arr, doux(k))); }
        else { const coupe = course + imp - .14, montrer = () => { if (jeton === this.jeton && vus.length && att === e.id) this.cadreCibles(vus.map(q => q.id), e.id); }; if (coupe >= .36 || !vus.length) { this.portrait(e.id, c); this.attendre(coupe).then(montrer); } else montrer(); if (c !== e.id) this.attendre(Math.max(1.6, X.duree(clip))).then(() => X.racine.rotation.y = X.cap); }
        await this.attendre(course); coup.fin = this.t + X.jouer(clip, { fondu: .08 }); await this.attendre(imp);
        this.element = s ? s.el || e.el || X.el || null : null; if (s?.hasard) ui.tirage?.(e);
      }
      else if (e.t === 'degats') {
        const X = this.P[e.id], p = this.centre(e.id), n = e.n + e.absorbe, fort = Math.min(2, n / (etat.persos[e.id].pvMax * .16));
        if (e.reac) this.fx.eclats(p, 'Coup', 10); else if (e.boss) this.fx.impact(p, null, 1); else if (e.fil !== undefined || e.lien !== undefined && e.lien !== false) { this.planGroupe(X.camp, touches < 2); if (typeof e.fil === 'number') this.fx.eclair(this.centre(e.fil), p, .4, .06, 'Garde'); await this.attendre(.12); this.fx.eclats(p, 'Garde', 10); } else if (e.bombe) this.fx.impact(p, 'Feu', 1.2); else if (e.pacte) this.fx.eclats(p, 'Rage', 12); else if (e.echo || e.riposte || e.souffle) { this.planCible(e.id); await this.attendre(.25); this.fx.impact(p, this.P[e.par].el, .8); }
       
        else { if (e.chaine !== undefined) { if (this.enScene && !this.enScene.has(e.id)) this.cadreCibles(this.P.filter(q => q.camp === X.camp && !q.mort).map(q => q.id), this.att); await this.attendre(.12); this.fx.eclair(this.centre(e.chaine), p, .3, .1, this.element || this.P[e.par].el); } if (e.fission) await this.attendre(.18); this.fx.secousse = Math.max(this.fx.secousse, .1 + .1 * fort); }
        touches++; son(this.element && !e.reac ? `impact_${this.element.toLowerCase()}` : 'son_impact', .55 + .2 * fort, .94 + Math.random() * .12); if (e.absorbe > 0) this.fx.garde(X);
        X.u.uFlash.value = .4; ui.degats(e, n, fort); X.fendu = etat.fendues.includes(e.id);
        if (e.mort) await this.tomber(X, ui); else { if (e.n > 0) { X.jouer('touchee', { fondu: .05, vitesse: 1.25 }); if (Math.random() < .5) voix(X.cle, 'touche'); } }
        const groupe = suite?.t === 'degats' && !suite.fission && suite.chaine === undefined && !!suite.reac === !!e.reac && suite.id !== e.id; if (!groupe) { await this.arret(.06 + .05 * fort); await this.attendre(.2); }
      }
      else if (e.t === 'reaction') {
        await this.attendre(.16); if (coup?.bouge) await rentrer(true); // l'attaquant s'ecarte, sinon il cache la reaction
        const C = this.P[e.sur], camp = this.P[e.par].camp, vif = q => q && !q.mort, suite_ = e.nom === 'ÉLECTROCUTION' ? this.P.filter(q => vif(q) && q.camp !== camp) : e.nom === 'VAPEUR' || e.nom === 'AURORE' ? this.P.filter(q => vif(q) && q.camp === camp) : [C], court = (this.vues[e.nom] = (this.vues[e.nom] || 0) + 1) > 2;
        this.planReaction(e.sur); this.cam.force = 9; son(SON_REAC[e.nom], .35, .7); C.u.uFlash.value = .35; this.fx.m.reaction(C, e.avant, e.el, .65, 1); await this.attendre(.65);
        son(SON_REAC[e.nom], .85); this.ralenti(450, .35); this.fx.secousse = .5; C.u.uFlash.value = .45; ui.reaction(e); await this.attendre(court ? .3 : .5);
        if (suite_[0] && (suite_.length > 1 || suite_[0] !== C)) this.planGroupe(suite_[0].camp, false); /* vide : le coup a tue le dernier ennemi */ else this.planReaction(e.sur); this.cam.force = 5; await this.attendre(court ? .1 : .25);
        for (const q of suite_) this.fx.m.consequence(C, q, SUITE_REAC[e.nom], .5); await this.attendre(.5); ui.apresReaction?.(e);
      }
      else if (e.t === 'sol' && e.de !== undefined) { this.fx.changerSol(e.el || null, this.P[e.de].maison); ui.sol(e.el || null); await this.attendre(.35); }
      else if (MECA[e.t]) { const s = MECA[e.t], X = this.P[e.id]; this.planSigne(e.id); if (e.t === 'carapace') { X.el = e.el; this.fx.garde(this.P[e.id]); } this.fx.dessin(e.t === 'brise' || e.t === 'colosse' ? 'anneau' : 'colonne', this.centre(e.id, e.t === 'brise' || e.t === 'colosse' ? .06 : 1.2), 1.8, .6, e.recule ? 'Glace' : 'Rage', e.t === 'brise' || e.t === 'colosse' ? { sol: true } : { etire: 1.5 }); son(s, .7, e.recule ? 1.3 : 1); ui.meca(e); if (JOUE.has(e.t)) X.jouer(X.clips.elem ? 'elem' : 'normale'); if (e.ids) { this.planGroupe(0, false); await this.attendre(.25); const [a, b] = e.ids; this.fx.eclair(this.centre(a), this.centre(b), .7, .07, e.t === 'fil' ? 'Garde' : 'Soin'); for (const i of e.ids) { this.signal(e.t, i, e.t === 'fil' ? MAUVE : VERT); ui.signe(i); } } if (e.t === 'vampire') for (const q of this.P) if (!q.camp && !q.mort) this.fx.voyage(this.centre(q.id), this.centre(e.id, 1.3), 'Eau', .6); if (e.t === 'reflet') this.signal('reflet', e.id, MAUVE); await this.attendre(.85);
        if (e.t === 'sentenceTombe' || e.t === 'seisme') { X.jouer(X.clips.multi ? 'multi' : 'elem'); await this.attendre(.45); this.planGroupe(0); this.element = null; this.angle = null; this.fx.secousse = .6; const z = V(0, .06, this.P[0].maison.z); this.fx.dessin('anneau', z, 5, .7, 'Rage', { sol: true }); this.fx.eclats(z.clone().setY(.3), 'Rage', 24, 5, .1); son('reaction_surcharge', .8, .8); await this.attendre(.2); } }
      else if (e.t === 'larve') { const p = etat.persos[e.id], X = await this.naitre(p); if (jeton !== this.jeton) return; ui.larve?.(e.id); this.planCible(e.id, true, 2.2); this.fx.dessin('colonne', X.maison.clone().setY(.6), .8, .6, X.el, { etire: 1.5 }); this.fx.eclats(X.maison.clone().setY(.3), X.el, 14); son('son_carte', .6); await this.attendre(.5); }
      else if (e.t === 'debout') { const X = this.P[e.id]; X.mort = false; X.u.uFondu.value = 1; X.racine.visible = true; X.racine.position.copy(X.maison); X.racine.rotation.y = X.cap; X.jouer('idle', { boucle: true, fondu: 0 }); this.planSigne(e.id); this.fx.dessin('colonne', this.centre(e.id, 1.1), 1.3, .9, 'Soin', { etire: 1.6 }); this.signal('AURORE', e.id, VERT); son('reaction_vapeur', .8); ui.debout?.(e); await this.attendre(1); }
      else if (e.t === 'refletJoue') { this.planSigne(e.id); this.signal('reflet', e.id, MAUVE); this.P[e.id].jouer('elem'); son('son_buff'); ui.meca(e); await this.attendre(.8); }
      else if (e.t === 'lien') { this.planGroupe(this.P[e.ids[0]].camp); await this.attendre(.2); for (let k = 0; k < e.ids.length; k++) { this.signal('lien', e.ids[k], BLEU); if (k) this.fx.eclair(this.centre(e.ids[k - 1]), this.centre(e.ids[k]), .6, .06, 'Garde'); ui.signe(e.ids[k]); } son('son_buff'); await this.attendre(.75); }
      else if (e.t === 'prolongation') { ui.prolongation?.(); son('son_boss', .5); await this.attendre(.6); }
      else if (SIGNES[e.t]) { const [ic, c, g, pal, bruit] = SIGNES[e.t], voisin = suite?.t === e.t; if (voisin || ev[i - 1]?.t === e.t) this.planGroupe(this.P[e.id].camp, false); else this.planSigne(e.id); this.signal(ic, e.id, c); if (e.t === 'contagion') this.fx.voyage(this.centre(e.de), this.centre(e.id), 'Glace', .3); if (g === 'bouclier') this.fx.garde(this.P[e.id]); else if (g === 'explose') { this.fx.impact(this.centre(e.id), 'Feu', 2); this.fx.secousse = .5; this.element = null; } else if (g === 'anneau') this.fx.dessin('anneau', this.centre(e.id, .06), 1.5, .5, pal, { sol: true }); else this.fx.dessin(g, this.centre(e.id, 1.1), 1, .6, pal, { etire: g === 'colonne' ? 1.5 : 1, op: .85 }); ui.signe(e.id); if (!voisin) { son(bruit, .6); await this.attendre(.65); } }
      else if (e.t === 'sol') { const p = this.P[ev.slice(0, i).findLast(x => x.t === 'action')?.id ?? 0]; const c = ev.slice(0, i).findLast(x => x.t === 'action')?.c; this.fx.changerSol(e.el, c !== undefined ? this.P[c].maison : p.maison); ui.sol(e.el); await this.attendre(.3); }
      else if (e.t === 'gel') { const X = this.P[e.id]; X.gele = true; ui.signe(e.id); await this.attendre(.9); }
      else if (e.t === 'fendu') { this.P[e.id].fendu = true; ui.signe(e.id); await this.attendre(.5); }
      else if (e.t === 'brume') { this.etats(etat); await this.attendre(.45); }
      else if (e.t === 'voile') { this.fx.dessin('nuage', this.centre(e.id), 1.1, .6, 'Vapeur', { devant: .4 }); son('reaction_vapeur', .4); ui.voile(e.id); }
      else if (e.t === 'soin') { this.fx.soigne(this.P[e.id]); son('son_soin', .45); ui.soin(e); if (suite?.t !== 'soin') await this.attendre(.7); }
      else if (e.t === 'bouclier') { this.planCible(e.id); this.fx.garde(this.P[e.id]); this.etats(etat, e.id); son('son_buff'); ui.bouclier(e); await this.attendre(.7); }
      else if (e.t === 'bouclierFin') { this.etats(etat, e.id); ui.bouclier({ id: e.id, n: 0 }); await this.attendre(.3); }
      else if (e.t === 'charge') { const X = this.P[e.id]; X.charge = this.fx.ajouter(new T.Object3D(), 0, (k, dt, q) => { if (q.t > (q.p || 0)) { q.p = q.t + .22; this.fx.dessin('etoile', this.centre(e.id, .5 + Math.random()).add(V((Math.random() - .5) * .9, 0, (Math.random() - .5) * .5)), .22, .5, X.el, { monte: 1 }); } }); ui.signe(e.id); await this.attendre(.6); }
      else if (e.t === 'stat') { const n = (e.plus ? 'augmente' : 'baisse') + ({ atk: 'Attaque', def: 'Defense' }[e.stat] || 'Vitesse'), c = e.plus ? '#7dffb0' : '#ff7a7a'; this.planSigne(e.id); this.signal(n, e.id, c); this.fx.m.passif(this.P[e.id], e.plus ? 'MONTE' : 'BAISSE'); son(e.plus ? 'son_buff' : 'son_sort', .5, e.plus ? 1 : .75); ui.signe(e.id); await this.attendre(.65); }
      else if (e.t === 'celerite') { this.planSigne(e.id); this.signal('celerite', e.id, '#ffe45c'); const p = this.centre(e.id, 0); this.fx.eclair(p.clone().setY(4), p, .4, .12, 'Foudre'); this.fx.dessin('anneau', p.setY(.06), 1.6, .5, 'Foudre', { sol: true }); son('son_buff'); ui.signe(e.id); await this.attendre(.65); }
      else if (e.t === 'argent') { ui.argent?.(e); if (e.n > 0) { son('son_gemmes', .5); await this.attendre(.45); } }
      else if (e.t === 'pari') { this.planSigne(e.id); ui.pari?.(e); son(e.gagne ? 'son_succes' : 'son_erreur', .7); if (e.gagne) this.fx.argent(this.P[e.id], 26); else this.fx.dessin('nuage', this.centre(e.id, 1.1), 1, .6, 'Rage'); await this.attendre(1.3); }
      else if (e.t === 'achat') { this.planSigne(e.id); this.signal(ACHATS[e.quoi], e.id, '#ffd24a', .8); son('son_buff', .6); ui.achat?.(e); await this.attendre(e.quoi === 'rejoue' ? .7 : 1.3); }
      else if (e.t === 'verrou' || e.t === 'absorption' || e.t === 'posture') { if (e.t === 'posture') { this.planLanceur(e.id); this.P[e.id].gardeVue = true; } else this.planSigne(e.id); this.signal(e.t, e.id, e.t === 'absorption' ? '#7dffb0' : '#8fc4ff'); this.fx.garde(this.P[e.id]); this.etats(etat, e.id); son('son_buff'); ui.signe(e.id); await this.attendre(.7); }
      else if (e.t === 'absorbe') { this.planSigne(e.id); this.signal('absorption', e.id, '#7dffb0'); this.fx.garde(this.P[e.id]); ui.signe(e.id); await this.attendre(.2); }
      else if (e.t === 'double') { if (suite?.t === 'double' || ev[i - 1]?.t === 'double') this.planGroupe(this.P[e.id].camp, false); this.signal('double', e.id, '#ffb14a', .7); this.fx.dessin('colonne', this.centre(e.id, 1.1), .9, .55, 'Rage', { etire: 1.5 }); ui.signe(e.id); if (suite?.t !== 'double') { son('son_buff'); await this.attendre(.75); } }
      else if (e.t === 'riposte') { const X = this.P[e.id], d = this.P[e.sur].racine.position.clone().sub(X.maison); this.planSigne(e.id); X.gardeVue = false; this.etats(etat, e.id); X.racine.rotation.y = Math.atan2(d.x, d.z); X.jouer('riposte', { fondu: .05 }); this.fx.m.lancer(X, [this.P[e.sur]], 1, 'riposte', 0, 0, X.maison); this.signal('posture', e.id, '#8fc4ff'); this.fx.eclats(this.centre(e.id), X.el, 16); son('impact_glace', .7); ui.signe(e.id); await this.attendre(X.impact('riposte')); this.attendre(.6).then(() => X.racine.rotation.y = X.cap); }
      else if (e.t === 'purge') { this.signal('detonation', e.id, '#ffb14a'); this.fx.eclats(this.centre(e.id), 'Rage', 14); ui.signe(e.id); await this.attendre(.3); }
      else if (e.t === 'provoque') { this.etats(etat, e.id); ui.signe(e.id); await this.attendre(.35); }
      else if (e.t === 'echoPose') { this.fx.dessin('anneau', this.centre(e.id), 1, .6, 'Garde', { devant: .5 }); ui.signe(e.id); }
      else if (e.t === 'passif' && PASSIFS.has(e.quoi)) { const triste = TRISTE.has(e.quoi), pc = PASSIF_PC[e.quoi]; this.planSigne(e.id); if (pc) this.fx.m.passif(this.P[e.id], pc, this.P[e.sur]); this.signal(icPassif(etat.persos[e.id].passif), e.id, triste ? ROUGE : OR, .8); if (!pc) this.fx.dessin(triste ? 'nuage' : 'colonne', this.centre(e.id, 1.1), 1, .6, triste ? 'Rage' : this.P[e.id].el, { etire: triste ? 1 : 1.5, op: .85 }); if (e.sur !== undefined && e.sur >= 0 && this.P[e.sur]) this.fx.voyage(this.centre(e.id), this.centre(e.sur), this.P[e.id].el, .35); son(triste ? 'son_sort' : 'son_buff', .5, triste ? .75 : 1); ui.passif(e); if (e.sur !== undefined && e.sur >= 0) ui.signe(e.sur); await this.attendre(.55); }
      else if (e.t === 'passif') { const fort = ['rebond', 'ragePrete', 'fort', 'combo', 'premierSang', 'meute', 'forge', 'souffle', 'decisif'].includes(e.quoi); if (['meute', 'forge', 'souffle'].includes(e.quoi)) { this.planSigne(e.id); this.signal(e.quoi, e.id, '#ffd24a', 1); } if (e.quoi === 'forge') for (let k = 0; k < 7; k++) { const a = k * .9; this.fx.dessin('boule', this.P[e.id].maison.clone().add(V(Math.cos(a) * 2, .2, Math.sin(a) * 2)), .3, .5, e.el, { suit: null, monte: 1 }); } if (e.quoi === 'rebond') { this.planCible(e.id); this.fx.m.passif(this.P[e.id], 'GELEE'); this.etats(etat, e.id); son('son_buff'); ui.bouclier(e); } else if (e.quoi === 'souffle') this.fx.m.passif(this.P[e.id], 'SOUFFLE', this.P[e.sur]); else if (e.quoi === 'boost' && SUITE_REAC[e.nom]) this.fx.m.passif(this.P[e.id], 'BOOST' + SUITE_REAC[e.nom]); else if (fort) { this.fx.dessin('colonne', this.centre(e.id, 1.1), 1, .6, ['fort', 'combo', 'forge', 'meute', 'souffle'].includes(e.quoi) ? this.P[e.id].el : 'Rage', { etire: 1.5 }); son('son_buff', .4); } if (e.quoi === 'faible') this.fx.m.passif(this.P[e.id], 'BAISSE'); ui.passif(e); if (fort) await this.attendre(.45); }
      else if (e.t === 'tour') { await rentrer(); const X = this.P[e.id]; this.actif = e.id; X.gardeVue = false; if (X.gele) { X.gele = false; this.fx.eclats(this.centre(e.id), 'Glace', 18, 4, .08); } ui.tour(e); }
      else if (e.t === 'echo') { this.fx.dessin('anneau', this.centre(e.id), 1.2, .35, 'Garde', { devant: .5 }); }
      if (e.t === 'action' && e.liberee) { const X = this.P[e.id]; if (X.charge) { this.fx.retirer(X.charge); X.charge = null; } }
      if (e.t === 'fin') { await this.attendre(.8); }
    }
    await rentrer(); this.element = null; if (jeton === this.jeton) this.etats(etat);
  }
  async tomber(X, ui) {
    X.mort = true; X.gele = X.fendu = false; if (X.charge) { this.fx.retirer(X.charge); X.charge = null; } this.ralenti(420, .25); this.planCible(X.id, false); X.jouer('mort', { fondu: .06 }); voix(X.cle, 'ko', true); son('son_mort', .7); ui.mort(X.id); await this.attendre(.55);
    this.attendre(1.5).then(() => this.mouvement(.7, k => { X.u.uFondu.value = 1 - k; if (k === 1) X.racine.visible = false; })).then(() => this.fx.eclats(X.racine.position.clone().setY(.4), X.el, 16, 2.5, .07, .9, 1.6));
  }
  async victoire(gagnant) { const camp = gagnant === this.moi ? 0 : 1;
    this.fini = true; const G = this.P.filter(p => p.camp === camp && !p.mort); this.actif = -1; const z = camp ? -2.9 : 2.7, d = camp ? 1 : -1; this.plan(V(-2 * d, 1.25, z + d * 6.4), V(-1.35 * d, 1.05, z), true, 1); this.cam.pos.set(-4.5 * d, 1.7, z + d * 7); this.cam.force = .5;
    for (const X of this.P) { X.anneau.visible = false; if (!G.includes(X)) { X.hors = true; X.racine.visible = false; } } /* les perdants sortent du champ */
    for (const X of G) { X.racine.position.set((G.indexOf(X) - (G.length - 1) / 2) * 1.45, X.maison.y, z); X.racine.rotation.y = X.cap; if (X.clips.victoire) X.jouer('victoire'); } for (const X of G) X.permanent?.etats({ Lames: 0, Deuil: 0, Bulle: 0, Brume: 0, Rage: 0, bVise: false, bRagePrete: false, bContre: false, Lie: null }, null); /* plus de chaines ni de bulles sur la photo */ if (G[0]) voix(G[0].cle, 'victoire', true);
  }
}

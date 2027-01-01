/* Petit socle pour rejouer les partitions d'effets d'Unreal : vecteurs en cm (X, Y, Z en haut), hasard, tables. */
import { PALETTES, LAMES, ATELIER, COUPS, MATIERES } from './partitions.js';
const NOMS = ['Feu', 'Enfer', 'Eau', 'Foudre', 'Vent', 'Terre', 'Jade', 'Glace', 'Acier', 'Rouge', 'Sang', 'Or', 'Rose', 'Ombre', 'Blanc', 'Cendre'];
export const EMat = Object.fromEntries(NOMS.map((n, i) => [n, i]));
const memes = L => Object.fromEntries(L.map(n => [n, n]));
export const EVol = memes(['Face', 'Ailes', 'Court', 'Tournoie', 'Fleche', 'Roue', 'Debout', 'Sol', 'Dalle']), EArme = memes(['Lame', 'Double', 'Lourde', 'Hampe', 'Griffes', 'Poings', 'Magie', 'Arc']), EElement = memes(['Aucun', 'Feu', 'Eau', 'Foudre', 'Glace', 'Terre', 'Vent']);
class Vec {
  constructor(x, y, z) { this.X = x; this.Y = y; this.Z = z; }
  Size() { return Math.hypot(this.X, this.Y, this.Z); }
  SizeSquared() { return this.X * this.X + this.Y * this.Y + this.Z * this.Z; }
  GetSafeNormal() { const l = this.Size(); return l > 1e-4 ? V(this.X / l, this.Y / l, this.Z / l) : V(0, 0, 0); }
  GetSafeNormal2D() { return V(this.X, this.Y, 0).GetSafeNormal(); }
  IsNearlyZero() { return this.Size() < 1e-4; }
  IsZero() { return !this.X && !this.Y && !this.Z; }
  RotateAngleAxisRad(a, k) { return Q4(k, a).RotateVector(this); }
}
export const V = (x, y, z) => new Vec(x, y, z), V2 = (X, Y) => ({ X, Y }), RVB = (r, g, b, a = 1) => [r, g, b, a], copie = v => V(v.X, v.Y, v.Z);
const tri = (a, b, f) => typeof a === 'number' ? typeof b === 'number' ? f(a, b) : V(f(a, b.X), f(a, b.Y), f(a, b.Z)) : typeof b === 'number' ? V(f(a.X, b), f(a.Y, b), f(a.Z, b)) : V(f(a.X, b.X), f(a.Y, b.Y), f(a.Z, b.Z));
export const plus = (a, b) => typeof a === 'string' ? a + b : tri(a, b, (x, y) => x + y), moins = (a, b) => tri(a, b, (x, y) => x - y), sur = (a, b) => tri(a, b, (x, y) => x / y);
export const fois = (a, b) => a instanceof Quat ? a.fois(b) : tri(a, b, (x, y) => x * y), neg = a => typeof a === 'number' ? -a : V(-a.X, -a.Y, -a.Z);
export const ou = (a, b) => typeof a === 'object' ? M.DotProduct(a, b) : a | b;
class Quat {
  constructor(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; }
  fois(q) { const p = this; return new Quat(p.w * q.x + p.x * q.w + p.y * q.z - p.z * q.y, p.w * q.y - p.x * q.z + p.y * q.w + p.z * q.x, p.w * q.z + p.x * q.y - p.y * q.x + p.z * q.w, p.w * q.w - p.x * q.x - p.y * q.y - p.z * q.z); }
  RotateVector(v) { const { x, y, z, w } = this, a = 2 * (y * v.Z - z * v.Y), b = 2 * (z * v.X - x * v.Z), c = 2 * (x * v.Y - y * v.X); return V(v.X + w * a + y * c - z * b, v.Y + w * b + z * a - x * c, v.Z + w * c + x * b - y * a); }
}
export const Q4 = (axe, an) => { const s = Math.sin(an / 2); return new Quat(axe.X * s, axe.Y * s, axe.Z * s, Math.cos(an / 2)); }, IDENTITE = new Quat(0, 0, 0, 1);
/* quaternion d'un repere X, Y, Z */
export function deReper(X, Y, Z) {
  const a = X.X, e = Y.Y, i = Z.Z, t = a + e + i; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); return new Quat((Y.Z - Z.Y) * s, (Z.X - X.Z) * s, (X.Y - Y.X) * s, .25 / s); }
  if (a > e && a > i) { s = 2 * Math.sqrt(1 + a - e - i); return new Quat(.25 * s, (Y.X + X.Y) / s, (Z.X + X.Z) / s, (Y.Z - Z.Y) / s); }
  if (e > i) { s = 2 * Math.sqrt(1 + e - a - i); return new Quat((Y.X + X.Y) / s, .25 * s, (Z.Y + Y.Z) / s, (Z.X - X.Z) / s); }
  s = 2 * Math.sqrt(1 + i - a - e); return new Quat((Z.X + X.Z) / s, (Z.Y + Y.Z) / s, .25 * s, (X.Y - Y.X) / s);
}
const ecarte = n => Math.abs(n.Z) < .999 ? V(0, 0, 1) : V(1, 0, 0), croix = (a, b) => V(a.Y * b.Z - a.Z * b.Y, a.Z * b.X - a.X * b.Z, a.X * b.Y - a.Y * b.X);
const deux = (p, s) => { p = p.GetSafeNormal(); if (Math.abs(M.DotProduct(p, s.GetSafeNormal())) > .9999) s = ecarte(p); return [p, s]; };
export const M = {
  Abs: Math.abs, FloorToFloat: Math.floor, Atan2: Math.atan2, Cos: Math.cos, Sin: Math.sin, Sqrt: Math.sqrt, Max: Math.max, Min: Math.min, Atoi: x => x,
  Clamp: (x, a, b) => Math.max(a, Math.min(b, x)), Square: x => x * x, Cube: x => x * x * x, FRand: Math.random, RandBool: () => Math.random() < .5, FRandRange: (a, b) => a + (b - a) * Math.random(), RandRange: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  RoundToInt: x => Math.floor(x + .5), Lerp: (a, b, t) => typeof a === 'number' ? a + (b - a) * t : V(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t, a.Z + (b.Z - a.Z) * t),
  VRand: () => { const z = Math.random() * 2 - 1, a = Math.random() * 6.28318, r = Math.sqrt(1 - z * z); return V(r * Math.cos(a), r * Math.sin(a), z); },
  DotProduct: (a, b) => a.X * b.X + a.Y * b.Y + a.Z * b.Z, CrossProduct: croix, Dist: (a, b) => moins(a, b).Size(), Strcmp: (a, b) => a === b ? 0 : 1,
  MakeFromXZ: (x, z) => { const [X, s] = deux(x, z), Y = croix(s, X).GetSafeNormal(); return deReper(X, Y, croix(X, Y)); },
  MakeFromZX: (z, x) => { const [Z, s] = deux(z, x), Y = croix(Z, s).GetSafeNormal(); return deReper(croix(Y, Z), Y, Z); },
  MakeFromYZ: (y, z) => { const [Y, s] = deux(y, z), X = croix(Y, s).GetSafeNormal(); return { ToQuat: () => deReper(X, Y, croix(X, Y)) }; },
};
export const Al = M.FRandRange, Haut = V(0, 0, 100), Tour = (a, r) => V(Math.cos(a) * r * 100, Math.sin(a) * r * 100, 0), Fixe = p => () => p;
export const Arc = (a, b, bosse) => { const m = plus(fois(plus(a, b), .5), bosse); return u => { const p = (1 - u) * (1 - u), q = 2 * u * (1 - u), r = u * u; return V(a.X * p + m.X * q + b.X * r, a.Y * p + m.Y * q + b.Y * r, a.Z * p + m.Z * q + b.Z * r); }; };
export const Leve = (p, m) => u => V(p.X, p.Y, p.Z - 100 * m * (1 - u) * (1 - u));
export const Gauss = s => { const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(6.28318 * Math.random()) * s; return V(g(), g(), g()); };
class Table extends Map { Find(k) { return this.get(k) ?? null; } }
export const table = L => new Table(L), ens = L => { const s = new Set(L); s.Contains = k => s.has(k); return s; }, obj = (noms, L) => Object.fromEntries(noms.map((n, i) => [n, L[i]]));
/* le meme calcul qu'Unreal : chaque perso garde l'angle et la variante de zone qu'il a sur PC */
const CRC = Array.from({ length: 256 }, (_, i) => { let c = i << 24; for (let k = 0; k < 8; k++) c = c & 0x80000000 ? c << 1 ^ 0x04C11DB7 : c << 1; return c >>> 0; });
export function hachage(s) { let h = 0; for (const x of s.toUpperCase()) { const b = x.charCodeAt(0); h = (h >>> 8 & 0xFFFFFF ^ CRC[(h ^ b) & 255]) >>> 0; h = (h >>> 8 & 0xFFFFFF ^ CRC[(h ^ b >> 8) & 255]) >>> 0; } return h | 0; }
export const Dessine = () => true, HauteurPlanche = n => ({ nuage: .74, rouleau: .70, feu_foyer: .95, gerbe: .90 })[n] ?? .77;
export const EstFeu = m => m === EMat.Feu || m === EMat.Enfer, EstRoche = m => m === EMat.Terre || m === EMat.Jade, EstGlace = m => m === EMat.Glace || m === EMat.Sang;
export const MatRoche = m => m === EMat.Glace ? 'MI_Glace' : m === EMat.Sang ? 'MI_Glace_sang' : m === EMat.Jade ? 'MI_Roche_jade' : 'MI_Roche_terre';
export const IconeElement = m => EstFeu(m) ? 'flamme' : m === EMat.Eau ? 'goutte' : m === EMat.Foudre ? 'eclair' : EstGlace(m) ? 'flocon' : EstRoche(m) ? 'rocher' : 'volute';
const S = (Objet, c, a, l) => ({ Objet, Couleur: EMat[c], Accent: EMat[a], Lueur: EMat[l] }), EFFETS = { Eau: S('coeur', 'Rouge', 'Blanc', 'Or'), Feu: S('bombe', 'Ombre', 'Feu', 'Feu'), Glace: S('sablier', 'Glace', 'Blanc', 'Glace'), Terre: S('bouclier_fendu', 'Acier', 'Rouge', 'Rouge'), Vent: S('nuage', 'Blanc', 'Blanc', 'Blanc'), Foudre: S('eclair', 'Foudre', 'Blanc', 'Foudre') };
export const SymboleEffet = el => EFFETS[el]; // sol partage : chaque effet de reaction a son symbole
export const Pal = m => PALETTES[m], Arret = (c, k, a) => [c[0] * k, c[1] * k, c[2] * k, a];
const lames = {}; export const Lames = n => lames[n] ??= (LAMES[n] || []).map(([Os, b, h]) => ({ Os, Bas: V(...b), Haut: V(...h) }));
const coup = c => c && { Impact: c[0], bContact: c[1] }, livre = C => ({ Find: k => coup(C?.[k]) }), ateliers = {};
export const Coups = n => livre(COUPS[n] || ATELIER[n]?.Coups), Atelier = n => ATELIER[n] ? ateliers[n] ??= { E: EMat[ATELIER[n].E], Arme: ATELIER[n].Arme, Coups: livre(ATELIER[n].Coups) } : null;
export const MatiereDe = n => MATIERES[n] ? EMat[MATIERES[n]] : Atelier(n)?.E ?? EMat.Acier;

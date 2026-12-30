/* Les modeles allegees arrivent avec un point par coin de triangle, chacun sa normale : trois fois trop de points, et des ombres en facettes.
   Au meme endroit, les normales proches (moins de 45 degres) sont moyennees comme sur le modele PC, puis les points identiques n'en font plus qu'un. */
function numeroter(vues, n) { // meme numero pour les points dont toutes les valeurs sont egales au bit pres
  const m = 1 << Math.ceil(Math.log2(n * 2 + 2)), T = new Int32Array(m).fill(-1), id = new Int32Array(n), un = [];
  for (let i = 0; i < n; i++) {
    let h = 17; for (const [v, t] of vues) for (let k = i * t; k < (i + 1) * t; k++) h = Math.imul(h ^ v[k], 0x9E3779B1) ^ (h >>> 15);
    let c = (h ^ h >>> 16) & m - 1; cherche: for (; T[c] >= 0; c = c + 1 & m - 1) { const j = un[T[c]]; for (const [v, t] of vues) for (let k = 0; k < t; k++) if (v[i * t + k] !== v[j * t + k]) continue cherche; break; }
    if (T[c] < 0) { T[c] = un.length; un.push(i); } id[i] = T[c];
  }
  return { id, un };
}
const bits = a => [a.array instanceof Float32Array ? new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length) : a.array, a.itemSize];
export function souder(g) {
  const A = g.attributes, n = A.position.count, N = A.normal.array, R = new Float32Array(N.length), Q = new Int8Array(N.length), P = numeroter([bits(A.position)], n), tete = new Int32Array(P.un.length).fill(-1), suite = new Int32Array(n);
  for (let i = 0; i < n; i++) { suite[i] = tete[P.id[i]]; tete[P.id[i]] = i; }
  for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const a = i * 3; for (let j = tete[P.id[i]]; j >= 0; j = suite[j]) { const b = j * 3; if (N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] > .7) { x += N[b]; y += N[b + 1]; z += N[b + 2]; } } const l = Math.hypot(x, y, z) || 1; R[a] = x / l; R[a + 1] = y / l; R[a + 2] = z / l; for (let k = 0; k < 3; k++) Q[a + k] = Math.round(R[a + k] * 12); }
  N.set(R); const { id, un } = numeroter([...Object.entries(A).filter(([k]) => k !== 'normal').map(([, a]) => bits(a)), [Q, 3]], n);
  for (const k in A) { const a = A[k], t = a.itemSize, r = new a.array.constructor(un.length * t); un.forEach((i, j) => { for (let q = 0; q < t; q++) r[j * t + q] = a.array[i * t + q]; }); a.array = r; a.count = un.length; }
  g.setIndex(Array.from(g.index.array, i => id[i])); return g;
}

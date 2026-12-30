/* Le bruit de peinture, range une fois dans une texture 3D de 32 cases : une lecture au lieu de huit calculs par pixel. */
import * as T from 'three';
const N = 32, fr = x => x - Math.floor(x), d = new Uint8Array(N ** 3);
for (let z = 0, k = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b, c] = [x, y, z].map(v => fr(v * .3183 + .1) * 17); d[k++] = 255 * fr(a * b * c * (a + b + c)); }
const t = new T.Data3DTexture(d, N, N, N); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
export const bruit = { value: t };
/* bh : hasard d'une case ; bn : bruit lisse de 0 a 1 ; bf : trois finesses */
export const BRUIT = `uniform highp sampler3D bruit; float bh(vec3 p){ return textureLod(bruit,(p+.5)/32.,0.).r; }
  float bn(vec3 x){ vec3 i=floor(x), f=x-i; f=f*f*(3.-2.*f); return textureLod(bruit,(i+f+.5)/32.,0.).r; }
  float bf(vec3 x){ return bn(x)*.5+bn(x*2.1+7.)*.3+bn(x*4.3+3.)*.2; }`;

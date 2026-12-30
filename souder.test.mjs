import * as T from './lib/three.module.js'; import { souder } from './souder.js'; import assert from 'node:assert';
/* deux triangles d'un meme plan se soudent en 4 points ; un angle droit reste net */
const f = (P, N) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex([0, 1, 2, 3, 4, 5]); return souder(g); };
const p = [0,0,0, 1,0,0, 0,1,0, 1,0,0, 1,1,0, 0,1,0]; let g = f(p, Array(6).fill([0,0,1]).flat()); assert.equal(g.attributes.position.count, 4); assert.deepEqual([...g.index.array], [0,1,2,1,3,2]);
g = f(p, [...Array(3).fill([0,0,1]).flat(), ...Array(3).fill([1,0,0]).flat()]); assert.equal(g.attributes.position.count, 6); console.log('souder ok');

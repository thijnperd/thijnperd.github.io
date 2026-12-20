// Run with node scripts/bake-pierre-preview.mjs when the printable mesh changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { PLYExporter } from 'three/addons/exporters/PLYExporter.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const source = new URL('../public/Little Pierre/3D/Little-Pierre-Sitting-v3.stl', import.meta.url);
const stl = readFileSync(source);
const { position } = new STLLoader().parse(stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.length)).attributes;
await MeshoptSimplifier.ready;
const indices = MeshoptSimplifier.generatePositionRemap(position.array, 3);

// Paint the raised eyes and recessed smile in the STL's millimetre coordinates.
const blue = new Color('#3285e6'), white = new Color('#fffdf6');
const ink = new Color('#0b2254'), tongue = new Color('#63aeff');
const colors = new Float32Array(position.array.length);
for (let i = 0; i < position.count; i++) {
  if (indices[i] !== i) continue;
  const x = Math.abs(position.getX(i)), y = position.getY(i), z = position.getZ(i);
  let color = blue;
  if (y < -15) {
    if (Math.hypot(x - 8.6, Math.max(0, Math.abs(z - 49) - 3.4)) < 3.08) color = white;
    const u = x / 5;
    if (u < 1 && z < 40.3 + u*u && z > 40.6 - 5.3 * Math.sqrt(1 - u*u)) {
      color = (x / 2.7) ** 2 + ((z - 36.3) / 1.2) ** 2 < 1 ? tongue : ink;
    }
  }
  color.toArray(colors, 3 * i);
}

// Preserve the painted edges while reducing the 580k triangles for a small canvas.
const [faces] = MeshoptSimplifier.simplifyWithAttributes(
  indices, position.array, 3, colors, 3, [1, 1, 1], null, 24000 * 3, .001, ['Sparse'],
);
const [remap, count] = MeshoptSimplifier.compactMesh(faces);
const preview = new BufferGeometry();
preview.setIndex(Array.from(faces));
for (const [name, values] of [['position', position.array], ['color', colors]]) {
  const attr = new Float32BufferAttribute(count * 3, 3);
  remap.forEach((dest, i) => {
    if (dest < count) attr.setXYZ(dest, values[3*i], values[3*i+1], values[3*i+2]);
  });
  preview.setAttribute(name, attr);
}
preview.rotateX(-Math.PI / 2);
const ply = new PLYExporter().parse(new Mesh(preview), null, { binary: true, littleEndian: true });
writeFileSync(new URL('./Little-Pierre-Sitting-v3.ply', source), new Uint8Array(ply));
console.log(`Pierre preview: ${faces.length / 3} triangles, ${ply.byteLength} bytes`);

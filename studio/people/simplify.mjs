// node studio/people/simplify.mjs job.bin   Reads a mesh, writes index lists for each wanted triangle count. The kept vertices are a subset, so weights and morphs come along for free.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier } = await import(pathToFileURL(createRequire(process.cwd() + '/tools/').resolve('meshoptimizer')).href);
await MeshoptSimplifier.ready;
const f = process.argv[2], h = JSON.parse(readFileSync(f + '.json')), b = readFileSync(f), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const n = h.verts, pos = new Float32Array(ab, 0, n * 3), att = new Float32Array(ab, n * 12, n * h.attrs), lock = new Uint8Array(ab, n * 12 + n * h.attrs * 4, n), idx = new Uint32Array(ab, h.indexAt, h.count);
let cur = idx; const out = [];
for (const want of h.targets) {
  const [r, err] = MeshoptSimplifier.simplifyWithAttributes(cur, pos, 3, att, h.attrs, h.weights, want === h.targets[0] ? lock : null, Math.min(cur.length, want * 3), h.error ?? 1, h.flags ?? []);
  cur = r; out.push(r); console.log('simplify', idx.length / 3, '->', r.length / 3, 'error', err.toFixed(5));
}
writeFileSync(f + '.out', Buffer.concat(out.map((r) => { const q = Buffer.alloc(4 + r.length * 4); q.writeUInt32LE(r.length, 0); Buffer.from(r.buffer, r.byteOffset, r.length * 4).copy(q, 4); return q; })));

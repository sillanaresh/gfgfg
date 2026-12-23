// Files, each fetched once. `progress` drives the needle on the loading dial.
import * as T from '../../vendor/three.js';

export class Assets {
  #cache = new Map();
  #total = 0; #done = 0;
  onProgress = null;

  constructor(renderer) {
    this.gltf = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
    this.images = new T.TextureLoader();
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  #get(key, load) {
    if (!this.#cache.has(key)) {
      this.#total++;
      const p = load().finally(() => { this.#done++; this.onProgress?.(this.progress); });
      this.#cache.set(key, p);
    }
    return this.#cache.get(key);
  }

  get progress() { return this.#total ? this.#done / this.#total : 0; }

  /** Resolves to the loaded glTF. Clone the scene if you need more than one. */
  glb(path) { return this.#get(path, () => this.gltf.loadAsync(path)); }
  json(path) { return this.#get(path, () => fetch(path).then((r) => { if (!r.ok) throw new Error(`${r.status} ${path}`); return r.json(); })); }
  bin(path) { return this.#get(path, () => fetch(path).then((r) => { if (!r.ok) throw new Error(`${r.status} ${path}`); return r.arrayBuffer(); })); }
  tex(path, { srgb = true, repeat = false, flipY = false } = {}) {
    return this.#get(`${path}|${srgb}|${repeat}|${flipY}`, async () => {
      const t = await this.images.loadAsync(path);
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
      t.flipY = flipY; t.anisotropy = this.maxAniso; t.needsUpdate = true;
      return t;
    });
  }
}

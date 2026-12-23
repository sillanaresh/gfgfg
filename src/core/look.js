// Lighting hooks. The building team replaces `dynamic` with one that reads the baked light probes.
import * as T from '../../vendor/three.js';

export function defaultLook() {
  const tinted = new Map();
  return {
    dynamic(material) { return material; },
    tint(object, colour) {
      object.traverse((o) => {
        if (!o.isMesh || !o.material.emissive) return;
        if (colour) {
          if (!tinted.has(o)) { tinted.set(o, o.material); o.material = o.material.clone(); }
          o.material.emissive.set(colour); o.material.emissiveIntensity = 0.35;
        } else if (tinted.has(o)) { o.material.dispose(); o.material = tinted.get(o); tinted.delete(o); }
      });
    },
    crude: new T.HemisphereLight(0xcfe0e6, 0x6b5a48, 1.4),
  };
}

// Everything the game needs from three.js + N8AO, bundled into vendor/three.js.
// Rebuild with: cd tools && npm install --legacy-peer-deps && npm run vendor && npm run physics
export * from 'three';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export { N8AOPass } from 'n8ao';

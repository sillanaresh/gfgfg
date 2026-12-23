// Lays every material picture into two texture stacks, so the whole shell is one material and few draw calls.
// colour: rgb as painted, a = how much a spot keeps its own colour. surface: rg = slope, b = height, a = roughness.
import * as T from '../../vendor/three.js';

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COLOUR = 'varying vec2 vUv; uniform sampler2D a,b; void main(){ gl_FragColor=vec4(texture2D(a,vUv).rgb,texture2D(b,vUv).b); }';
const SURFACE = `varying vec2 vUv; uniform sampler2D b; uniform vec2 px; uniform float bump;
  float h(vec2 o){ return texture2D(b,fract(vUv+o*px)).r; }
  void main(){ vec2 g=vec2(h(vec2(-1,0))-h(vec2(1,0))+.5*(h(vec2(-2,0))-h(vec2(2,0))),h(vec2(0,-1))-h(vec2(0,1))+.5*(h(vec2(0,-2))-h(vec2(0,2))))*bump; g/=sqrt(1.+dot(g,g)); vec4 t=texture2D(b,vUv); gl_FragColor=vec4(g*.5+.5,t.r,t.g); }`;

export async function stack(ctx, layers) {
  const { assets, stage } = ctx, r = stage.renderer, n = layers.names.length, low = ctx.quality === 'low';
  const pics = await Promise.all(layers.names.map((k) => Promise.all([assets.tex(`assets/building/mat/${k}.webp`, { srgb: false }), assets.tex(`assets/building/mat/${k}-x.webp`, { srgb: false })])));
  const make = (size) => {
    const rt = new T.WebGLArrayRenderTarget(size, size, n, { depthBuffer: false, type: T.UnsignedByteType }), t = rt.texture;
    t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = low ? 2 : assets.maxAniso; return rt;
  };
  const colour = make(low ? 512 : 1024), surface = make(low ? 512 : 1024);
  const mat = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const mc = mat(COLOUR, { a: { value: null }, b: { value: null } }), ms = mat(SURFACE, { b: { value: null }, px: { value: new T.Vector2() }, bump: { value: 1 } }), quad = new T.FullScreenQuad(mc);
  const was = r.getRenderTarget();
  pics.forEach(([a, b], i) => {
    for (const rt of [colour, surface]) rt.texture.generateMipmaps = i === n - 1;
    for (const t of [a, b]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; }
    mc.uniforms.a.value = a; mc.uniforms.b.value = b; quad.material = mc; r.setRenderTarget(colour, i); quad.render(r);
    ms.uniforms.b.value = b; ms.uniforms.px.value.setScalar(1 / b.image.width); ms.uniforms.bump.value = layers.bump[i] * 1.6; quad.material = ms; r.setRenderTarget(surface, i); quad.render(r);
    a.dispose(); b.dispose();
  });
  r.setRenderTarget(was); mc.dispose(); ms.dispose(); quad.dispose();
  return { colour: colour.texture, surface: surface.texture };
}

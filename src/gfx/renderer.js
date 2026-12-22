// Renderer, mirror pass, post-processing and automatic quality control.
import * as T from '../../vendor/three.js';
import { U } from './materials.js';

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uExposure: { value: 1 }, uTime: U.uTime, uFade: { value: 0 }, uFadeCol: { value: new T.Color(0x0b0806) }, uVig: { value: 0.3 }, uRes: { value: new T.Vector2(1, 1) }, uSat: { value: 1.04 }, uWB: { value: new T.Vector3(0.93, 1.0, 1.17) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExposure,uTime,uFade,uVig,uSat; uniform vec3 uWB; uniform vec3 uFadeCol; uniform vec2 uRes;
    // Filmic curve with a gentle shoulder that keeps warm highlights warm.
    vec3 curve(vec3 x){ x*=.92; vec3 a=x*(2.32*x+.045), b=x*(2.18*x+.62)+.12; return a/b; }
    void main(){
      vec3 col=max(texture2D(tDiffuse,vUv).rgb,0.)*uExposure*uWB;
      float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uSat);
      // Very bright colours drift towards white instead of clipping.
      float m=max(col.r,max(col.g,col.b)); col=mix(col,vec3(m),smoothstep(1.2,9.,m)*.55);
      col=clamp(curve(max(col,0.)),0.,1.);
      vec2 q=(vUv-.5)*vec2(min(uRes.x/uRes.y,1.6)/1.6,1.); col*=1.-uVig*smoothstep(.28,.95,length(q)*1.25);
      col=pow(col,vec3(1./2.2));
      col=mix(col,col*col*(3.-2.*col),.12);
      float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; col+=g*.011;
      gl_FragColor=vec4(mix(col,uFadeCol,uFade),1.);
    }`,
};

export const TIERS = {
  high: { dpr: 2, ao: true, aoHalf: false, mirror: 0.75, shadow: 2048, bloom: true, samples: 4 },
  medium: { dpr: 1.5, ao: true, aoHalf: true, mirror: 0.5, shadow: 2048, bloom: true, samples: 4 },
  low: { dpr: 1.15, ao: false, aoHalf: true, mirror: 0.35, shadow: 1024, bloom: true, samples: 2 },
};

export class Stage {
  constructor(canvas, tier) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = T.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(50, 1, 0.08, 1400);
    this.composer = new T.EffectComposer(this.renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }));
    this.ao = new T.N8AOPass(this.scene, this.camera, 4, 4);
    Object.assign(this.ao.configuration, { aoRadius: 0.95, distanceFalloff: 0.8, intensity: 2.7, gammaCorrection: false, aoSamples: 14, denoiseSamples: 6, denoiseRadius: 10, transparencyAware: false });
    this.ao.configuration.color = new T.Color(0x1a0d06);
    this.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.32, 0.72, 1.05);
    this.final = new T.Pass();
    this.finalQuad = new T.FullScreenQuad(new T.ShaderMaterial({ ...FINAL, depthTest: false, depthWrite: false, toneMapped: false }));
    this.final.needsSwap = false;
    this.final.render = (r, write, read) => {
      this.finalQuad.material.uniforms.tDiffuse.value = read.texture;
      r.setRenderTarget(this.final.renderToScreen ? null : write);
      this.finalQuad.render(r);
    };
    this.fu = this.finalQuad.material.uniforms;
    // Used instead of the AO pass on low quality.
    this.plain = new T.Pass();
    this.plain.needsSwap = false;
    this.plain.render = (r, write, read) => { r.setRenderTarget(read); r.clear(); r.render(this.scene, this.camera); };
    this.composer.addPass(this.plain);
    this.composer.addPass(this.ao);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.final);
    this.mirrorRT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    this.mirrorCam = new T.PerspectiveCamera();
    U.uRefl.value = this.mirrorRT.texture;
    this.mirrors = [];
    this.scaleK = 1;
    this.frameMs = 14;
    this.slowFor = 0;
    this.setTier(tier);
    addEventListener('resize', () => this.resize());
  }

  setTier(name) {
    this.tierName = TIERS[name] ? name : 'medium';
    this.tier = TIERS[this.tierName];
    this.scaleK = 1;
    this.ao.enabled = this.tier.ao;
    this.plain.enabled = !this.tier.ao;
    this.ao.configuration.halfRes = this.tier.aoHalf;
    this.bloom.enabled = this.tier.bloom;
    this.ao.beautyRenderTarget.samples = this.tier.samples;
    this.ao.beautyRenderTarget.dispose();
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) { rt.samples = this.tier.ao ? 0 : this.tier.samples; rt.dispose(); }
    this.onTier?.(this.tier);
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, this.tier.dpr) * this.scaleK * (this.viewK ?? 1);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fu.uRes.value.set(w, h);
    const mw = Math.max(64, Math.round(w * dpr * this.tier.mirror)), mh = Math.max(64, Math.round(h * dpr * this.tier.mirror));
    this.mirrorRT.setSize(mw, mh);
    U.uReflSize.value.set(mw, mh);
    this.onResize?.(w, h);
  }

  // Draws the room upside down so polished floors can show it.
  renderMirror(planeY) {
    const cam = this.camera, m = this.mirrorCam;
    if (planeY === null || cam.position.y < planeY + 0.05) { U.uReflOn.value = 0; return; }
    const look = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    m.position.set(cam.position.x, 2 * planeY - cam.position.y, cam.position.z);
    m.up.set(up.x, -up.y, up.z);
    m.lookAt(m.position.x + look.x, m.position.y - look.y, m.position.z + look.z);
    m.updateMatrixWorld();
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(cam.projectionMatrix);
    U.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // Slanted near plane: nothing below the floor may appear in the mirror.
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -planeY).applyMatrix4(m.matrixWorldInverse);
    const cp = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = m.projectionMatrix.elements;
    const q = new T.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cp.multiplyScalar(2 / cp.dot(q));
    e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.001; e[14] = cp.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    U.uReflOn.value = 0;
    for (const f of this.mirrors) f.visible = false;
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.clear();
    this.renderer.render(this.scene, m);
    this.renderer.setRenderTarget(null);
    for (const f of this.mirrors) f.visible = true;
    U.uReflOn.value = 1;
  }

  render(planeY) {
    this.renderer.info.reset();
    const live = this.liveShadow !== false;
    if (live) this.renderer.shadowMap.needsUpdate = true;
    this.renderMirror(planeY);
    if (live) this.renderer.shadowMap.needsUpdate = planeY === null;
    this.composer.render();
  }

  // Lowers the resolution a little when a device cannot keep up.
  govern(ms) {
    if (document.hidden || ms > 250) return;
    this.frameMs += (ms - this.frameMs) * 0.05;
    if (this.frameMs > 26) this.slowFor += ms; else if (this.frameMs < 19) this.slowFor = Math.max(0, this.slowFor - ms * 2);
    if (this.slowFor > 2200) {
      this.slowFor = 0; this.frameMs = 18;
      if (this.scaleK > 0.72) { this.scaleK *= 0.86; this.resize(); }
      else if (this.tierName === 'high') this.setTier('medium');
      else if (this.tierName === 'medium') this.setTier('low');
    }
  }
}

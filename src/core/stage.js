// Renderer, sun shadows and the film look.
import * as T from '../../vendor/three.js';

// Exposure, a soft film curve, a slight colour separation, halation round lamps, vignette, grain.
const FILM = /* glsl */`
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExposure,uTime,uFade,uVignette,uGrain,uSat,uLift; uniform vec3 uFadeCol,uShadowTint,uLightTint; uniform vec2 uRes;
  vec3 curve(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec3 c=max(texture2D(tDiffuse,vUv).rgb,0.)*uExposure;
    float peak=max(c.r,max(c.g,c.b)); c=mix(c,vec3(peak),smoothstep(1.5,12.,peak)*.6);
    c=curve(c*.82); float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,uSat);
    c*=mix(uShadowTint,uLightTint,smoothstep(.0,.75,l));
    c=pow(max(c,0.),vec3(1./2.2)); c=c*(1.-uLift)+uLift*vec3(.95,1.,1.05);
    vec2 q=(vUv-.5)*vec2(min(uRes.x/uRes.y,1.7)/1.7,1.); c*=1.-uVignette*smoothstep(.25,.95,length(q)*1.3);
    float g=rnd(floor(gl_FragCoord.xy)+floor(uTime*18.)*7.13)+rnd(floor(gl_FragCoord.xy)*1.7-floor(uTime*18.)*3.1)-1.; c+=g*uGrain*(1.-.6*l);
    gl_FragColor=vec4(mix(c,uFadeCol,uFade),1.);
  }`;

export const TIERS = {
  high: { dpr: 2, ao: true, aoHalf: false, shadow: 2048, samples: 4 },
  medium: { dpr: 1.5, ao: true, aoHalf: true, shadow: 2048, samples: 4 },
  low: { dpr: 1.1, ao: false, aoHalf: true, shadow: 1024, samples: 2 },
};

export class Stage {
  constructor(canvas, tier) {
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    r.info.autoReset = false;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(30, 1, 0.1, 900);

    this.sun = new T.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);

    this.composer = new T.EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }));
    this.ao = new T.N8AOPass(this.scene, this.camera, 4, 4);
    Object.assign(this.ao.configuration, { aoRadius: 0.55, distanceFalloff: 0.6, intensity: 2.2, gammaCorrection: false, aoSamples: 14, denoiseSamples: 6, denoiseRadius: 8, transparencyAware: false });
    this.ao.configuration.color = new T.Color(0x0c0a0c);
    this.plain = new T.Pass(); this.plain.needsSwap = false;
    this.plain.render = (_, write, read) => { r.setRenderTarget(read); r.clear(); r.render(this.scene, this.camera); };
    this.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.22, 0.75, 1.1);
    const quad = new T.FullScreenQuad(new T.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null }, uExposure: { value: 1 }, uTime: { value: 0 }, uFade: { value: 1 }, uFadeCol: { value: new T.Color(0x050403) }, uVignette: { value: 0.34 }, uGrain: { value: 0.045 },
        uSat: { value: 1.02 }, uLift: { value: 0.022 }, uShadowTint: { value: new T.Color(0.93, 1.0, 1.05) }, uLightTint: { value: new T.Color(1.035, 1.0, 0.95) }, uRes: { value: new T.Vector2(1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FILM, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.film = quad.material.uniforms;
    const film = new T.Pass(); film.needsSwap = false;
    film.render = (_, write, read) => { this.film.tDiffuse.value = read.texture; r.setRenderTarget(film.renderToScreen ? null : write); quad.render(r); };
    for (const p of [this.plain, this.ao, this.bloom, film]) this.composer.addPass(p);

    this.before = new Set();   // functions run just before drawing (mirrors, wet floors…)
    this.scaleK = 1; this.frameMs = 14; this.slow = 0; this.govern = true;
    this.setTier(tier);
    addEventListener('resize', () => this.resize());
  }

  setTier(name) {
    this.tierName = TIERS[name] ? name : 'medium';
    const t = this.tier = TIERS[this.tierName];
    this.ao.enabled = t.ao; this.plain.enabled = !t.ao; this.ao.configuration.halfRes = t.aoHalf;
    this.ao.beautyRenderTarget.samples = t.samples; this.ao.beautyRenderTarget.dispose();
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) { rt.samples = t.ao ? 0 : t.samples; rt.dispose(); }
    this.sun.shadow.mapSize.set(t.shadow, t.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.onTier?.(this.tierName);
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, this.tier.dpr) * this.scaleK;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.film.uRes.value.set(w, h);
    this.onResize?.(w, h);
  }

  /** Points the sun and wraps its shadow round a ball that covers what the camera is looking at. */
  aimSun(dir, centre, radius) {
    const s = this.sun, c = s.shadow.camera, step = (radius * 2) / this.tier.shadow;
    // Snap to whole shadow pixels so edges do not crawl when the camera moves.
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir), inv = q.clone().invert();
    const p = centre.clone().applyQuaternion(inv); p.x = Math.round(p.x / step) * step; p.y = Math.round(p.y / step) * step; p.applyQuaternion(q);
    s.target.position.copy(p); s.position.copy(p).addScaledVector(dir, radius + 45);
    if (c.right !== radius) { c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 1; c.far = radius * 2 + 90; c.updateProjectionMatrix(); }
    s.target.updateMatrixWorld();
  }

  render(t) {
    this.film.uTime.value = t;
    this.renderer.info.reset();
    for (const fn of this.before) fn(this);
    this.composer.render();
  }

  /** Gives up some sharpness, then some effects, when a device cannot keep up. */
  watch(ms) {
    if (!this.govern || document.hidden || ms > 250) return;
    this.frameMs += (ms - this.frameMs) * 0.05;
    this.slow = this.frameMs > 25 ? this.slow + ms : Math.max(0, this.slow - ms * 2);
    if (this.slow < 2500) return;
    this.slow = 0; this.frameMs = 18;
    if (this.scaleK > 0.75) { this.scaleK *= 0.87; this.resize(); }
    else if (this.tierName !== 'low') { this.scaleK = 1; this.setTier(this.tierName === 'high' ? 'medium' : 'low'); }
  }
}

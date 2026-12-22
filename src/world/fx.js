// Moving effects the rooms share: water, fire, falling things, screens.
import * as T from '../../vendor/three.js';
import { U, patch } from '../gfx/materials.js';
import { canvasTexture } from '../gfx/textures.js';

export function makeFx(M, rnd) {
  const tex = M.tex, fx = {};
  const solo = (m) => { m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; return m; };

  fx.water = (w, d, { color = 0x2f9fb0, opacity = 0.78, scale = 2.4, speed = 0.03 } = {}) => {
    const g = new T.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * w / scale, uv.getY(i) * d / scale);
    const m = new T.Mesh(g, patch(new T.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6 }), {
      uniforms: { uRip: { value: tex.bumpWater } }, fPars: 'uniform sampler2D uRip;',
      fNormal: `{ vec2 q=vWP.xz/${scale.toFixed(2)}; vec2 a=q+uTime*vec2(.031,.02), b=q*1.37-uTime*vec2(.022,.035); float e=.012; 
        float h0=texture2D(uRip,a).r+texture2D(uRip,b).r, hx=texture2D(uRip,a+vec2(e,0.)).r+texture2D(uRip,b+vec2(e,0.)).r, hy=texture2D(uRip,a+vec2(0.,e)).r+texture2D(uRip,b+vec2(0.,e)).r;
        normal=normalize((viewMatrix*vec4(normalize(vec3((h0-hx)*.9,1.,(h0-hy)*.9)),0.)).xyz); diffuseColor.rgb*=.75+.5*pow(h0*.62,3.); }`,
    }));
    m.renderOrder = 3; m.receiveShadow = true;
    return m;
  };

  // Rippling light, as thrown by water.
  fx.caustics = (w, h, color = 0x9fe8ff, power = 0.5, scale = 2.2) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uTime: U.uTime, uTex: { value: tex.bumpWater }, uC: { value: new T.Color(color).multiplyScalar(power) }, uS: { value: new T.Vector2(w / scale, h / scale) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform sampler2D uTex; uniform vec3 uC; uniform vec2 uS; void main(){ vec2 q=vUv*uS; float a=texture2D(uTex,q*.23+uTime*.012).r, b=texture2D(uTex,q*.19-uTime*.015+.4).r; float c=pow(clamp(1.35-abs(a-b)*7.,0.,1.),4.); vec2 e=smoothstep(0.,.18,vUv)*smoothstep(1.,.82,vUv); gl_FragColor=vec4(uC*c*e.x*e.y,1.); }',
    }));
    m.renderOrder = 4;
    return solo(m);
  };

  fx.fire = (w, h, tint = 0xff7a22) => {
    const g = new T.Group(), mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
      uniforms: { uTime: U.uTime, uTex: { value: tex.clouds }, uC: { value: new T.Color(tint) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform sampler2D uTex; uniform vec3 uC; void main(){ vec2 u=vUv; float n=texture2D(uTex,vec2(u.x*.32,u.y*.22-uTime*.32)).r+texture2D(uTex,vec2(u.x*.6+.3,u.y*.4-uTime*.55)).g*.6; float s=1.-abs(u.x-.5)*2.; float f=smoothstep(.18,.75,n*.72+s*.62-u.y*.95); f*=smoothstep(0.,.12,s)*smoothstep(1.,.7,u.y); vec3 c=mix(uC*1.4,vec3(1.,.78,.36)*3.4,f*f); gl_FragColor=vec4(c*f*1.6,1.); }',
    });
    for (let i = 0; i < 3; i++) { const p = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), mat); p.rotation.y = (i * Math.PI) / 3; p.renderOrder = 4; g.add(solo(p)); }
    return g;
  };

  // Snow, petals, dust, bubbles.
  fx.particles = ({ n = 300, box, fall = 0.4, drift = 0.25, size = 0.03, color = 0xffffff, soft = true, glow = 1 }) => {
    const p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([rnd(), rnd(), rnd()], i * 3); s[i] = rnd(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
    const [x0, y0, z0, x1, y1, z1] = box;
    const m = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: soft ? T.NormalBlending : T.AdditiveBlending,
      uniforms: { uTime: U.uTime, uC: { value: new T.Color(color).multiplyScalar(glow) }, uA: { value: new T.Vector3(x0, y0, z0) }, uB: { value: new T.Vector3(x1 - x0, y1 - y0, z1 - z0) }, uR: U.uReflSize },
      vertexShader: `attribute float aS; uniform float uTime; uniform vec3 uA,uB; uniform vec2 uR; varying float vA; void main(){ vec3 q=position; q.y=fract(q.y-uTime*${(fall / Math.max(0.01, y1 - y0)).toFixed(4)}*(.6+aS*.8)); vA=smoothstep(0.,.06,q.y)*smoothstep(1.,.92,q.y); vec3 w=uA+q*uB; w.x+=sin(uTime*(.5+aS)+aS*40.)*${drift.toFixed(3)}; w.z+=cos(uTime*(.4+aS)+aS*70.)*${drift.toFixed(3)}; vec4 mv=modelViewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; gl_PointSize=${size.toFixed(4)}*(.6+aS*.8)*uR.y*1.8/max(-mv.z,1.4); }`,
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.22,d)*vA; if(a<.02) discard; gl_FragColor=vec4(uC,a); }',
    }));
    m.renderOrder = 5;
    return solo(m);
  };

  // A display that redraws itself a few times a second.
  fx.screen = (w, h, px, draw, { glow = 1.5, fps = 8 } = {}) => {
    const t = canvasTexture(px, Math.round((px * h) / w), (g, a, b) => draw(g, a, b, 0));
    const mat = M.image(t, { glow, rough: 0.25 }); mat.color.set(0x050506); mat.userData.noShadow = true;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    let next = 0;
    m.userData.tick = (time, ...a) => { if (time < next) return; next = time + 1 / fps; t.userData.redraw((g, x, y) => draw(g, x, y, time, ...a)); };
    return m;
  };

  fx.beam = (r0, r1, h, color, power = 0.12) => {
    const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 32, 1, true).translate(0, -h / 2, 0), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: new T.Color(color).multiplyScalar(power) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN,vV; uniform vec3 uC; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6); gl_FragColor=vec4(uC*f*pow(max(vUv.y,0.),1.4),1.); }',
    }));
    m.renderOrder = 6;
    return solo(m);
  };

  fx.inst = (geo, mat, n, place) => {
    const m = new T.InstancedMesh(geo, mat, n), o = new T.Object3D(), c = new T.Color();
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); const tint = place(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint !== undefined) m.setColorAt(i, c.set(tint)); }
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    m.userData.move = (fn) => { for (let i = 0; i < n; i++) { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); fn(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
    return m;
  };
  return fx;
}

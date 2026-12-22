// Sky, sun and time of day.
import * as T from '../../vendor/three.js';
import { U } from './materials.js';

const c = (h) => new T.Color(h);
// hour, zenith, horizon, sun colour, sun strength, daylight, lamp strength, exposure
const KEYS = [
  [0, c(0x050817), c(0x1c2746), c(0x8fa8d8), 0.35, 0.05, 1.0, 1.16],
  [5, c(0x0a1130), c(0x35385e), c(0x8fa8d8), 0.3, 0.1, 1.0, 1.14],
  [6.3, c(0x3a5590), c(0xf0a47a), c(0xffa261), 1.6, 0.4, 0.9, 1.06],
  [8, c(0x4d84c6), c(0xf0dcc0), c(0xffdfb2), 4.2, 0.8, 0.75, 1.0],
  [12, c(0x3b7acb), c(0xcfe1ee), c(0xfff3df), 5.2, 1.0, 0.62, 0.96],
  [15.5, c(0x447cc2), c(0xe6dfce), c(0xffe8c4), 5.2, 0.92, 0.68, 0.98],
  [17.3, c(0x4a70b0), c(0xf8cc98), c(0xffc684), 5.0, 0.66, 0.8, 1.02],
  [18.6, c(0x3b4b88), c(0xf68f5c), c(0xff8c4c), 2.4, 0.36, 0.92, 1.08],
  [19.5, c(0x1b2453), c(0xa85d74), c(0xc08aa0), 0.2, 0.16, 1.0, 1.12],
  [21, c(0x080c20), c(0x232c50), c(0x8fa8d8), 0.35, 0.06, 1.0, 1.16],
  [24, c(0x050817), c(0x1c2746), c(0x8fa8d8), 0.35, 0.05, 1.0, 1.16],
];

export class Sky {
  constructor(tex) {
    this.hour = 17.1;
    this.rain = 0;
    this.sunDir = new T.Vector3(0, 1, 0);
    this.state = { zenith: c(0), horizon: c(0), sun: c(0), sunI: 1, day: 1, lamps: 1, exposure: 1, night: 0 };
    this.u = {
      uZenith: { value: c(0) }, uHorizon: { value: c(0) }, uSunCol: { value: c(0) }, uSunDir: { value: this.sunDir },
      uMoonDir: { value: new T.Vector3(-0.35, 0.42, -0.84).normalize() }, uDay: { value: 1 }, uNightK: { value: 0 }, uRain: { value: 0 },
      uClouds: { value: tex.clouds }, uTime: U.uTime, uFlash: { value: 0 },
    };
    const mat = new T.ShaderMaterial({
      uniforms: this.u, side: T.BackSide, depthWrite: false, depthTest: true, toneMapped: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*400.,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */`
        varying vec3 vD; uniform vec3 uZenith,uHorizon,uSunCol,uSunDir,uMoonDir; uniform float uDay,uNightK,uRain,uTime,uFlash; uniform sampler2D uClouds;
        float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){
          vec3 d=normalize(vD); float y=max(d.y,0.);
          float s=max(dot(d,uSunDir),0.);
          vec3 col=mix(uHorizon,uZenith,1.-exp(-y*3.4));
          col+=uSunCol*(pow(s,6.)*.22+pow(s,60.)*.5)*(1.-uNightK)*(1.-uRain*.85);
          col+=uSunCol*smoothstep(.99965,.9998,s)*28.*(1.-uNightK)*(1.-uRain);
          if(d.y>0.){
            vec3 g=floor(d*210.); float r=h(g); vec3 f=fract(d*210.)-.5; float st=smoothstep(.994,1.,r)*smoothstep(.32,.0,length(f));
            col+=st*uNightK*(1.4+sin(uTime*2.+r*900.)*.5)*smoothstep(.03,.25,d.y)*(1.-uRain);
            float m=dot(d,uMoonDir); vec3 mc=vec3(.95,.93,.85);
            float cr=texture2D(uClouds,d.xy*9.).r; col+=mc*(smoothstep(.9988,.99895,m)*(1.6+cr*1.4)+pow(max(m,0.),300.)*.18)*uNightK*(1.-uRain);
            vec2 q=d.xz/(d.y+.16); vec4 n1=texture2D(uClouds,q*.055+uTime*.0011), n2=texture2D(uClouds,q*.13-uTime*.0008);
            float cov=mix(.52,.30,uRain); float a=smoothstep(cov,cov+.3,n1.r*.78+n2.r*.3)*smoothstep(.015,.2,d.y);
            float lit=clamp((n1.r-texture2D(uClouds,q*.055+uTime*.0011+uSunDir.xz*.014).r)*5.+.62,0.,1.);
            vec3 cl=mix(uZenith*.75+uHorizon*.42,uSunCol*.62+uHorizon*.62,lit)*mix(1.,.5,uRain); cl=mix(cl,uHorizon*.42+vec3(.01,.012,.02),uNightK);
            col=mix(col,cl,a*mix(.85,.96,uRain));
          }
          col=mix(col,uHorizon*.8,smoothstep(.0,-.12,d.y)); col+=uFlash*vec3(.7,.75,.95);
          gl_FragColor=vec4(col,1.);
        }`,
    });
    this.mesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.set(this.hour);
  }

  set(hour) {
    this.hour = ((hour % 24) + 24) % 24;
    const h = this.hour, s = this.state;
    let i = 0;
    while (KEYS[i + 1][0] < h) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = T.MathUtils.smoothstep(h, a[0], b[0]);
    s.zenith.lerpColors(a[1], b[1], k); s.horizon.lerpColors(a[2], b[2], k); s.sun.lerpColors(a[3], b[3], k);
    s.sunI = T.MathUtils.lerp(a[4], b[4], k); s.day = T.MathUtils.lerp(a[5], b[5], k);
    s.lamps = T.MathUtils.lerp(a[6], b[6], k); s.exposure = T.MathUtils.lerp(a[7], b[7], k);
    s.night = 1 - T.MathUtils.smoothstep(s.day, 0.12, 0.5);
    if (h > 5.8 && h < 19.3) {
      const az = T.MathUtils.degToRad(115 - (h - 6) * 14.3), el = Math.max(0.03, T.MathUtils.degToRad(58) * Math.sin(Math.PI * (h - 5.9) / 13.3));
      this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    } else this.sunDir.set(-0.5, 0.62, 0.6).normalize();
    const w = this.rain, grey = c(0x8a93a0).multiplyScalar(0.25 + s.day * 0.55);
    this.u.uZenith.value.copy(s.zenith).lerp(grey, w * 0.8).multiplyScalar(1 - w * 0.35);
    this.u.uHorizon.value.copy(s.horizon).lerp(grey, w * 0.75).multiplyScalar(1 - w * 0.2);
    this.u.uSunCol.value.copy(s.sun);
    this.u.uDay.value = s.day; this.u.uNightK.value = s.night; this.u.uRain.value = w;
    this.sunPower = s.sunI * (1 - w * 0.93);
    U.uNight.value = Math.min(1, s.night + w * 0.3);
    U.uWet.value = w;
  }
}

// The look of the shell: tinted photographs from the stack, wear painted in the light map's space, baked light, live sun.
import * as T from '../../vendor/three.js';
import { LIGHT, LAMP } from './light.js';

const rep = (src, pairs) => { for (const [a, b] of pairs) { if (!src.includes(a)) throw new Error('shader hook missing: ' + a); src = src.replace(a, b); } return src; };

const HEAD = (n) => /* glsl */`
  uniform highp sampler2DArray uCol,uSurf; uniform sampler2D uDay,uLamp,uAux,uWear; uniform float uHas,uOpen,uMetal[${n}]; uniform vec3 uGlow[8]; uniform vec4 uBulb[2]; uniform vec3 uBulbC;
  varying vec3 vTint; varying float vLayer; varying vec2 vT,vL; varying vec3 vW,vWN; ${LIGHT}
  vec3 gE=vec3(0.),gGlow=vec3(0.); vec4 gSurf; vec3 gWear; float gKeep,gLamp; bool gShine;
  mat3 frame(vec3 n,vec3 p,vec2 uv){ vec3 dx=dFdx(p),dy=dFdy(p); vec2 du=dFdx(uv),dv=dFdy(uv); vec3 a=cross(dy,n),b=cross(n,dx); vec3 t=a*du.x+b*dv.x,s=a*du.y+b*dv.y; float k=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-20)); return mat3(t*k,s*k,n); }`;

const COLOUR = (n) => /* glsl */`
  int L=int(vLayer+.5); gShine=L>=40; gWear=texture2D(uWear,vL).rgb;
  if(gShine){ gGlow=vTint*uGlow[L-40]; diffuseColor.rgb=vTint*.7; gSurf=vec4(.5,.5,.5,.4); gKeep=0.; }
  else {
    vec4 c=texture(uCol,vec3(vT,float(L))); c.rgb=pow(c.rgb,vec3(2.2)); gSurf=texture(uSurf,vec3(vT,float(L))); gKeep=c.a;
    vec3 far=pow(texture(uCol,vec3(vT.yx*.137+.31,float(L))).rgb,vec3(2.2)); float av=dot(textureLod(uCol,vec3(.5,.5,float(L)),9.).rgb,vec3(.333)); av=pow(av,2.2);
    diffuseColor.rgb=mix(c.rgb*vTint,c.rgb,gKeep)*mix(1.,clamp(dot(far,vec3(.333))/av,.6,1.4),.45*(1.-gKeep));
    // grime darkens and warms, damp cools and eats the paint, hands and feet polish
    diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.335,.26),gWear.r*(1.15-.35*gSurf.b)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.60,.52)+vec3(.012,.013,.010),gWear.g);
  }`;

const FACE = /* glsl */`
  #include <normal_fragment_begin>
  { vec2 g=(gSurf.rg*2.-1.)*(1.-.6*gWear.b); normal=normalize(frame(normalize(normal),-vViewPosition,vT)*vec3(g,1.)); }`;

const INDIRECT = /* glsl */`
  { vec3 d=texture2D(uDay,vL).rgb,l=texture2D(uLamp,vL).rgb,a=texture2D(uAux,vL).rgb; d*=d; l*=l*${LAMP.toFixed(1)}; a*=a;
    if(uHas<.5){ float up=vWN.y*.5+.5; d=vec3(mix(.25,.5,up)); a=vec3(.5,0.,.05); l=vec3(.4); }
    // the bake knows the flat wall; let the grain of the surface catch a little of it
    float grain=1.+.55*dot(normal-normalize(vNormal),normalize(vec3(.2,.9,.35))); gLamp=max(l.r,max(l.g,l.b)); gE=baked(d,l,a)*grain; irradiance=gE;
    float shut=mix(1.,.55,step(.9,vWN.y)); radiance=gE*RECIPROCAL_PI*shut; }`;

const SHINE = /* glsl */`
  #include <lights_fragment_end>
  for(int i=0;i<2;i++){ if(uBulb[i].w<=0.) continue; vec3 lp=(viewMatrix*vec4(uBulb[i].xyz,1.)).xyz+vViewPosition; float d2=dot(lp,lp); vec3 ld=lp/sqrt(d2); float nl=saturate(dot(normal,ld)); if(nl<=0.) continue;
    PhysicalMaterial pm=material; pm.roughness=max(pm.roughness,.12); reflectedLight.directSpecular+=uBulbC*uBulb[i].w*nl/(d2+.3)*smoothstep(.0,.5,gLamp)*BRDF_GGX(ld,geometryViewDir,normal,pm); }`;

/** One of these per light map. They share a program. `floor` picks the lamps. */
export function shellMaterial(ctx, light, layers, pics, maps, floor) {
  const m = new T.MeshStandardMaterial({ shadowSide: floor >= 0 ? null : T.DoubleSide }), n = layers.names.length, black = pics.black;
  const own = m.userData.own = {
    uCol: { value: pics.colour }, uSurf: { value: pics.surface }, uDay: { value: maps?.day ?? black }, uLamp: { value: maps?.lamp ?? black }, uAux: { value: maps?.aux ?? black }, uWear: { value: maps?.wear ?? black }, uHas: { value: maps?.day ? 1 : 0 },
    uMetal: { value: layers.metal }, uGlow: { value: Array.from({ length: 8 }, () => new T.Color()) }, uBulb: { value: [new T.Vector4(), new T.Vector4()] }, uBulbC: { value: new T.Color() }, uLampC: light.lamps[floor] ?? light.outside, uGain: floor >= 0 ? light.inside : light.plain,
  };
  m.customProgramCacheKey = () => 'shell';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, light.shared);
    s.vertexShader = rep(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 color; attribute vec2 uv1; varying vec3 vTint; varying float vLayer; varying vec2 vT,vL; varying vec3 vW,vWN;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvTint=color.rgb*color.rgb; vLayer=color.a*255.; vT=uv*24.; vL=uv1; vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);']]);
    s.fragmentShader = rep(s.fragmentShader, [['#include <common>', '#include <common>' + HEAD(n)], ['#include <map_fragment>', COLOUR(n)], ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gSurf.a+.25*gWear.r-.16*gWear.b,.06,1.);'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=gShine?0.:uMetal[int(vLayer+.5)]*(1.-gKeep)*(1.-.6*gWear.r);'], ['#include <normal_fragment_begin>', FACE],
      ['#include <lights_fragment_maps>', INDIRECT], ['#include <lights_fragment_end>', SHINE], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;']]);
  };
  return m;
}

/** The same painted surfaces for parts that move. Pass it through look.dynamic afterwards. */
export function movingMaterial(ctx, layers, pics) {
  const m = new T.MeshStandardMaterial({ side: T.FrontSide }), n = layers.names.length;
  const own = { uCol: { value: pics.colour }, uSurf: { value: pics.surface }, uMetal: { value: layers.metal }, uGlow: { value: Array.from({ length: 8 }, () => new T.Color()) } };
  const head = HEAD(n).replace('uniform sampler2D uDay,uLamp,uAux,uWear; uniform float uHas,uOpen,', 'uniform float ').replace(LIGHT, '');
  m.customProgramCacheKey = () => 'moving';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = rep(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 color; varying vec3 vTint; varying float vLayer; varying vec2 vT,vL; varying vec3 vW,vWN;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvTint=color.rgb*color.rgb; vLayer=color.a*255.; vT=uv*24.; vL=vec2(0.); vW=position; vWN=normal;']]);
    s.fragmentShader = rep(s.fragmentShader, [['#include <common>', '#include <common>' + head], ['#include <map_fragment>', COLOUR(n).replace('texture2D(uWear,vL).rgb', 'vec3(.10+.35*smoothstep(.45,.0,vW.y),0.,.2*smoothstep(.35,.0,abs(vW.y-1.)))')], ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gSurf.a-.1*gWear.b,.08,1.);'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=uMetal[min(int(vLayer+.5),' + (n - 1) + ')]*(1.-gKeep);'], ['#include <normal_fragment_begin>', FACE]]);
  };
  return m;
}

/** Painted signs, chalk, cracks and stains: one picture with alpha, lit by the same maps as the wall under them. */
export function signMaterial(ctx, light, sheet, maps, floor) {
  const m = new T.MeshStandardMaterial({ map: sheet, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }), black = light.black;
  const own = { uDay: { value: maps?.day ?? black }, uLamp: { value: maps?.lamp ?? black }, uAux: { value: maps?.aux ?? black }, uLampC: light.lamps[floor] ?? light.outside, uGain: floor >= 0 ? light.inside : light.plain };
  m.customProgramCacheKey = () => 'sign';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, light.shared);
    s.vertexShader = rep(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 color; attribute vec2 uv1; varying vec3 vTint; varying vec2 vL;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvTint=color.rgb*color.rgb; vL=uv1;']]);
    s.fragmentShader = rep(s.fragmentShader, [['#include <common>', '#include <common>\nuniform sampler2D uDay,uLamp,uAux; varying vec3 vTint; varying vec2 vL;' + LIGHT], ['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vTint*.92;'],
      ['#include <lights_fragment_maps>', `vec3 d_=texture2D(uDay,vL).rgb,l_=texture2D(uLamp,vL).rgb,a_=texture2D(uAux,vL).rgb; irradiance=baked(d_*d_,l_*l_*${LAMP.toFixed(1)},a_*a_); radiance=irradiance*RECIPROCAL_PI*.6;`]]);
  };
  return m;
}

export function glassMaterial(ctx, light) {
  const make = (o, glow, tinted) => {
    const m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.12, side: T.DoubleSide, ...o });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, light.shared); 
      s.vertexShader = rep(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 color; varying vec3 vTint; varying vec3 vWN,vW;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvTint=color.rgb*color.rgb; vWN=normalize(mat3(modelMatrix)*normal); vW=(modelMatrix*vec4(position,1.)).xyz;']]);
      s.fragmentShader = rep(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec3 vTint; varying vec3 vWN,vW; uniform vec3 uFront,uBack; uniform float uOpen;'], ['#include <map_fragment>', tinted ? 'diffuseColor.rgb*=vTint;' : ''],
        // daylight arriving through the pane from outside, and a faint sky in the reflection
        ['#include <emissivemap_fragment>', `vec3 sky=vW.z<-3.?uBack:uFront; vec3 vd=normalize(cameraPosition-vW); float fr=pow(1.-abs(dot(vd,normalize(vWN))),4.); totalEmissiveRadiance+=sky*${glow}${tinted ? '*vTint' : ''}+sky*fr*.5; diffuseColor.a=min(1.,diffuseColor.a+fr*.35);`], ['#include <lights_fragment_maps>', 'irradiance=vec3(0.); radiance=vec3(0.);']]);
    };
    m.customProgramCacheKey = () => 'glass' + glow + tinted; return m;
  };
  return { glass: make({ color: 0x9fb4ae, opacity: 0.10 }, '.0', false), frost: make({ color: 0xdfe6de, opacity: 0.93, roughness: 0.55 }, '.75', false), stained: make({ color: 0xffffff, opacity: 0.94, roughness: 0.35 }, '.95', true) };
}
/** Casts a shadow, draws nothing. */
export const shadowOnly = () => new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: T.DoubleSide });

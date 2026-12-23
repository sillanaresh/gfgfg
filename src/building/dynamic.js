// Lights whatever moves with the same baked light as the walls, read from a grid of probes at each vertex.
import * as T from '../../vendor/three.js';
import { LIGHT, LAMP } from './light.js';

const VERT = (P, L) => /* glsl */`
  uniform highp sampler3D uProbe; varying vec3 vPA,vPX,vPY,vPZ; ${LIGHT}
  void probeLight(vec3 p){
    float x=${P.x.slice(1).reduce((s, [bx, bi], i) => { const [ax, ai] = P.x[i]; return `p.x<${bx.toFixed(3)}?mix(${ai.toFixed(1)},${bi.toFixed(1)},clamp((p.x-(${ax.toFixed(3)}))/${(bx - ax).toFixed(3)},0.,1.)):${s}`; }, P.x.at(-1)[1].toFixed(1))};
    float g=p.y<${L.FLOOR_Y[1].toFixed(2)}?0.:min(floor((p.y-${L.FLOOR_Y[1].toFixed(2)})/3.4)+1.,7.), base=g<.5?0.:${L.FLOOR_Y[1].toFixed(2)}+(g-1.)*3.4, H=(g<.5?${L.heightOf(0).toFixed(2)}:g>6.5?${L.heightOf(7).toFixed(2)}:3.4)-${L.SLAB.toFixed(2)};
    float h=p.y-base, e=${P.edge.toFixed(3)}, top=H-e, y=g*${P.layers}.+(h<top?clamp((h-e)/(top-e),0.,1.)*${P.layers - 1}.:0.);
    if(h<e&&g>0.) y=g*${P.layers}.-1.+(h+${L.SLAB.toFixed(2)}+e)/(${L.SLAB.toFixed(2)}+2.*e); else if(h>top) y=g*${P.layers}.+${P.layers - 1}.+min((h-top)/(${L.SLAB.toFixed(2)}+2.*e),1.);
    float z=clamp((p.z-(${P.z[0].toFixed(3)}))/${(P.z[1] - P.z[0]).toFixed(3)},0.,1.)*${P.size[2] - 1}.;
    vec3 s=vec3(${P.size[0]}.,${P.size[1]}.,${P.size[2] * P.blocks}.), c=vec3(x+.5,min(y,${P.size[1] - 1}.)+.5,z+.5)/s; float d=${P.size[2]}./s.z;
    vec4 a=textureLod(uProbe,c,0.),b=textureLod(uProbe,c+vec3(0,0,d),0.),o=textureLod(uProbe,c+vec3(0,0,2.*d),0.),l=textureLod(uProbe,c+vec3(0,0,3.*d),0.),m=textureLod(uProbe,c+vec3(0,0,4.*d),0.);
    a*=a; l*=l*${LAMP.toFixed(1)}; vec3 none=vec3(0.);
    vec3 eDay=baked(a.rgb,none,vec3(0.,a.a,b.a*b.a)), eOpen=baked(none,none,vec3(o.a*o.a,0.,0.)), eLamp=baked(none,l.rgb,none);
    vec3 dd=b.xyz*2.-1., od=o.xyz*2.-1., ld=m.xyz*2.-1.;
    // out in the street there is only the sky, and a little back off the road
    float out_=clamp(max((p.z-.05)*1.4,max(p.x-15.4,-12.2-p.x)),0.,1.); vec3 sky=PI*(uFront*.62+uBack*.12);
    vPA=mix(eDay+eOpen+eLamp,sky,out_); vPX=mix(eDay*dd.x+eOpen*od.x+eLamp*ld.x,vec3(0.),out_); vPY=mix(eDay*dd.y+eOpen*od.y+eLamp*ld.y,sky*.55,out_); vPZ=mix(eDay*dd.z+eOpen*od.z+eLamp*ld.z,sky*.25,out_);
  }`;
const FRAG_HEAD = /* glsl */`
  varying vec3 vPA,vPX,vPY,vPZ;
  vec3 probeE(vec3 n){ return max(vPA+vPX*n.x+vPY*n.y+vPZ*n.z,vPA*.12); }
  // What a polished thing sees: the bright side of the room with its window bars, a paler ceiling, a dark floor.
  float roomShape(vec3 r,float rough){ float w=smoothstep(-.1,.35,r.y+.25)*smoothstep(.75,.35,r.y)*smoothstep(.15,.6,r.z), bars=.55+.45*smoothstep(.06,.14,abs(fract(atan(r.x,r.z)*2.2)-.5)); float s=.45+.35*smoothstep(-.2,.9,r.y)+2.1*w*bars; return mix(s,1.,smoothstep(.15,.75,rough)); }`;
const FRAG = /* glsl */`
  { vec3 wn=inverseTransformDirection(normal,viewMatrix); irradiance=probeE(wn);
    #ifdef RE_IndirectSpecular
      vec3 wr=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); radiance=probeE(wr)*RECIPROCAL_PI*roomShape(wr,material.roughness);
    #endif
  }`;

export async function dynamicLight(ctx, light) {
  const { assets, layout: L } = ctx, [P, bin] = await Promise.all([assets.json('assets/building/probes.json'), assets.bin('assets/building/probes.bin')]);
  const t = new T.Data3DTexture(new Uint8Array(bin), P.size[0], P.size[1], P.size[2] * P.blocks); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  const shared = { uProbe: { value: t }, uLampC: { value: Array.from({ length: 4 }, () => new T.Color()) }, uGain: light.inside }, head = VERT(P, L), done = new WeakSet();
  // Lamps differ a little from floor to floor; things that move get the average.
  const update = () => shared.uLampC.value.forEach((c, i) => { c.set(0); for (const f of light.lamps) c.add(f.value[i]); c.multiplyScalar(1 / light.lamps.length); });
  const dynamic = (m) => {
    if (!m || done.has(m) || m.isShaderMaterial || m.isMeshBasicMaterial) return m; done.add(m);
    const was = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) {
      was?.call(this, s, r); Object.assign(s.uniforms, light.shared, shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifndef PI\n#define PI 3.141592653589793\n#endif\n' + head)
        .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 pw=vec4(transformed,1.);\n#ifdef USE_BATCHING\npw=batchingMatrix*pw;\n#endif\n#ifdef USE_INSTANCING\npw=instanceMatrix*pw;\n#endif\nprobeLight((modelMatrix*pw).xyz); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_HEAD).replace('#include <lights_fragment_maps>', FRAG);
    };
    m.customProgramCacheKey = function () { return 'probe|' + (key ? key.call(this) : ''); }; m.needsUpdate = true;
    return m;
  };
  return { dynamic, update };
}

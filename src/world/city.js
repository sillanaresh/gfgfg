// The city outside the windows: towers, streets, a park, traffic and trees.
import * as T from '../../vendor/three.js';
import { rng } from '../sim/engine.js';
import { U } from '../gfx/materials.js';

const BLOCK = 46, STREET = 15, PITCH = BLOCK + STREET;

export function buildCity(sky, quality) {
  const group = new T.Group(), r = rng(42);
  const COMMON = /* glsl */`
    uniform vec3 uZenith,uHorizon,uSunCol,uSunDir; uniform float uDay,uNightK,uRain,uTime,uSunPow;
    float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 haze(vec3 col,vec3 wp){ vec3 v=wp-cameraPosition; float d=length(v); vec3 dir=v/d; float s=max(dot(dir,uSunDir),0.);
      vec3 hz=uHorizon*mix(.92,.85,uNightK)+uSunCol*pow(s,5.)*.2*(1.-uNightK)*(1.-uRain); float f=1.-exp(-pow(d*mix(.0015,.0042,uRain),1.25)); f*=mix(1.,.72,smoothstep(0.,140.,wp.y)); return mix(col,hz,clamp(f,0.,.97)); }`;
  const uniforms = { ...sky.u, uSunPow: { value: 1 } };
  const buildings = [], roofs = [], trees = [];
  const N = quality === 'low' ? 5 : 7;
  for (let bx = -N; bx <= N; bx++) for (let bz = -N; bz <= N; bz++) {
    const cx = bx * PITCH, cz = bz * PITCH + 10;
    const front = bz >= 1 && bz <= 2 && Math.abs(bx) <= 1; // the park opposite our tower
    if (bx === 0 && bz === 0) continue;
    if (front) { for (let i = 0; i < 26; i++) trees.push([cx + (r() - 0.5) * (BLOCK + 8), cz + (r() - 0.5) * (BLOCK + 8), 2.6 + r() * 3.4]); continue; }
    const dist = Math.hypot(bx, bz), core = Math.exp(-Math.pow(Math.hypot(bx + 2.5, bz + 4) / 3, 2)) + 0.75 * Math.exp(-Math.pow(Math.hypot(bx - 4, bz - 4) / 2.4, 2));
    const near = dist < 1.6;
    const parts = near ? 4 : r() < 0.35 ? 1 : r() < 0.6 ? 2 : 4;
    const s = parts === 1 ? [[0, 0, 1, 1]] : parts === 2 ? [[-0.25, 0, 0.48, 1], [0.25, 0, 0.48, 1]] : [[-0.25, -0.25, 0.48, 0.48], [0.25, -0.25, 0.48, 0.48], [-0.25, 0.25, 0.48, 0.48], [0.25, 0.25, 0.48, 0.48]];
    for (const [ox, oz, sx, sz] of s) {
      let h = 14 + r() * 26 + core * (50 + r() * 95);
      if (near) h = 12 + r() * 22;
      const w = BLOCK * sx * (0.86 + r() * 0.12), d = BLOCK * sz * (0.86 + r() * 0.12), x = cx + ox * BLOCK, z = cz + oz * BLOCK, seed = r();
      buildings.push([x, 0, z, w, h, d, seed]);
      if (h > 60 && r() < 0.75) { const h2 = h * (0.12 + r() * 0.2); buildings.push([x, h, z, w * 0.66, h2, d * 0.66, seed]); if (r() < 0.5) buildings.push([x, h + h2, z, w * 0.3, h2 * 0.8, d * 0.3, seed]); if (h > 110) roofs.push([x, h + h2, z, 0.5, 26, 0.5]); }
      const n = 1 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) roofs.push([x + (r() - 0.5) * w * 0.7, h, z + (r() - 0.5) * d * 0.7, 2 + r() * 4, 1.2 + r() * 2.4, 2 + r() * 4]);
    }
    if (near) for (let i = 0; i < 6; i++) trees.push([cx + (i / 5 - 0.5) * BLOCK, cz + (bz >= 0 ? -1 : 1) * (BLOCK / 2 + 2.5), 2 + r()]);
  }
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) trees.push([sx * (19 + r() * 3), -14 + i * 5.2, 2.2 + r() * 1.2]);

  const dummy = new T.Object3D();
  const boxGeo = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const makeBoxes = (list, detail) => {
    const mesh = new T.InstancedMesh(boxGeo.clone(), new T.ShaderMaterial({
      uniforms, defines: detail ? { WINDOWS: 1 } : {},
      vertexShader: 'attribute vec4 aSize; varying vec3 vP,vN,vL; varying vec4 vS; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vL=position*aSize.xyz; vS=aSize; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vP,vN,vL; varying vec4 vS; ${COMMON}
        void main(){
          float seed=vS.w; vec3 n=normalize(vN); float sun=max(dot(n,uSunDir),0.);
          vec3 a=mix(vec3(.62,.53,.44),vec3(.40,.42,.46),step(.45,seed)); a=mix(a,vec3(.72,.66,.58),step(.72,seed)); a=mix(a,vec3(.42,.27,.21),step(.88,seed)); a*=.75+.4*fract(seed*7.3);
          vec3 amb=mix(uHorizon,uZenith,.5+.5*n.y)*mix(.75,1.,.5+.5*n.y)*mix(.5,1.,smoothstep(0.,22.,vP.y));
          vec3 light=amb*.8+uSunCol*sun*uSunPow*.34; vec3 emit=vec3(0.);
          #ifdef WINDOWS
          if(abs(n.y)<.5){
            vec2 q=abs(n.x)>.5?vL.zy:vL.xy; float gl=step(.45,fract(seed*3.7)); vec2 cell=mix(vec2(2.1,3.4),vec2(1.5,3.6),gl); vec2 g=q/cell+vec2(50.,0.); vec2 f=fract(g),id=floor(g);
            vec2 fw=fwidth(g); float fade=smoothstep(.75,.22,max(fw.x,fw.y));
            vec2 lo=mix(vec2(.24,.26),vec2(.06,.14),gl), hi=mix(vec2(.76,.80),vec2(.94,.92),gl);
            vec2 e=smoothstep(lo-fw,lo+fw,f)*smoothstep(hi+fw,hi-fw,f); float w=e.x*e.y; float area=(hi.x-lo.x)*(hi.y-lo.y); w=mix(area,w,fade);
            w*=step(3.2,q.y)*step(q.y,vS.y-1.2);
            vec3 V=normalize(cameraPosition-vP), R=reflect(-V,n); float fr=.12+.75*pow(1.-max(dot(V,n),0.),4.);
            vec3 rf=mix(uHorizon,uZenith,smoothstep(0.,.7,R.y+.1)); rf+=uSunCol*pow(max(dot(R,uSunDir),0.),24.)*2.2*(1.-uRain);
            vec3 glass=mix(vec3(.05,.07,.09)*light*2.,rf,fr+.22*gl); a=mix(a,vec3(0.),w); 
            float r1=h2(id+seed*391.), r2=h2(id*1.7+seed*77.); float fl=h2(vec2(id.y,seed*51.)); float on=step(r1,mix(.10,.42,uNightK)*mix(.6,1.5,fl))*smoothstep(.08,.6,uNightK+uRain*.25);
            vec3 lamp=mix(vec3(1.,.62,.28),vec3(1.,.86,.62),r2); lamp=mix(lamp,vec3(.62,.8,1.),step(.93,r2)); float avg=mix(.24,1.,fade);
            emit=glass*w+lamp*w*on*avg*(.35+.8*r2)*1.25;
          }
          #endif
          vec3 col=a*light+emit; gl_FragColor=vec4(haze(col,vP),1.);
        }`,
    }), list.length);
    const size = new Float32Array(list.length * 4);
    list.forEach(([x, y, z, w, h, d, s = 0.5], i) => { dummy.position.set(x, y, z); dummy.scale.set(w, h, d); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); size.set([w, h, d, s], i * 4); });
    mesh.geometry.setAttribute('aSize', new T.InstancedBufferAttribute(size, 4));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    return mesh;
  };
  group.add(makeBoxes(buildings, true), makeBoxes(roofs, false));

  // Ground: streets with lane markings, pavements, park paths and a pond.
  const ground = new T.Mesh(new T.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying vec3 vP; ${COMMON} uniform sampler2D uClouds;
      void main(){
        vec2 p=vec2(vP.x,vP.z-10.); vec2 g=(p+${(PITCH / 2).toFixed(1)})/${PITCH.toFixed(1)}; vec2 c=(fract(g)-.5)*${PITCH.toFixed(1)}; vec2 id=floor(g);
        vec2 a=abs(c); float edge=${(BLOCK / 2).toFixed(1)}; float road=step(edge+2.6,max(a.x,a.y)); float n=texture2D(uClouds,p*.02).r;
        vec3 col=mix(vec3(.46,.43,.39)*(.85+.3*n),vec3(.115,.115,.125)*(.8+.4*n),road);
        vec2 mid=${(PITCH / 2).toFixed(1)}-a; float dash=step(.5,fract((a.x>a.y?c.y:c.x)*.16)); float ln=smoothstep(.16,.08,min(mid.x,mid.y))*dash*step(edge+2.6,max(a.x,a.y))*step(max(min(a.x,a.y),0.),edge);
        col=mix(col,vec3(.8,.76,.66),ln*.8);
        float along=min(a.x,a.y); float zeb=step(edge+.2,along)*0.+step(edge-2.4,along)*step(along,edge+.2)*step(.5,fract((a.x>a.y?c.x:c.y)*.55))*road; col=mix(col,vec3(.72),zeb*.7);
        bool park=id.y>=1.&&id.y<=2.&&abs(id.x)<=1.;
        if(park&&road<.5||(vP.z>42.&&vP.z<162.&&abs(vP.x)<88.&&road>.5&&false)){
          vec3 gr=mix(vec3(.16,.24,.09),vec3(.30,.37,.14),texture2D(uClouds,p*.045).r); vec2 w=p-vec2(0.,${(PITCH * 1.5).toFixed(1)}); float path=abs(length(w)-26.); path=min(path,abs(w.x+sin(p.y*.08)*7.)); path=min(path,abs(w.y-sin(p.x*.06)*9.));
          gr=mix(vec3(.62,.54,.42),gr,smoothstep(1.2,1.6,path)); float pond=length(w*vec2(1.,1.25)-vec2(4.,2.)*sin(atan(w.y,w.x)*3.)*.5); 
          col=mix(uZenith*.5+uHorizon*.35,gr,smoothstep(12.5,13.2,pond)); }
        float sun=max(uSunDir.y,0.); vec3 light=mix(uHorizon,uZenith,.7)*.75+uSunCol*sun*uSunPow*.24;
        col*=light; 
        float lamp=0.; vec2 lp=vec2(fract(c.x/14.)-.5,fract(c.y/14.)-.5)*14.; float e1=length(vec2(a.y-edge-1.6,lp.x)),e2=length(vec2(a.x-edge-1.6,lp.y)); lamp=exp(-e1*e1*.03)+exp(-e2*e2*.03);
        col+=vec3(1.,.62,.3)*lamp*.26*uNightK*(.4+road); col=mix(col,(uHorizon*.5+uZenith*.3)*1.1,uRain*road*.35);
        gl_FragColor=vec4(haze(col,vP),1.);
      }`,
  }));
  ground.position.y = -0.15; ground.updateMatrix(); ground.matrixAutoUpdate = false;
  group.add(ground);

  // Trees.
  const blob = new T.IcosahedronGeometry(1, 2), bp = blob.attributes.position;
  for (let i = 0; i < bp.count; i++) { const v = new T.Vector3().fromBufferAttribute(bp, i), k = 1 + 0.16 * Math.sin(v.x * 6.1 + v.y * 4.7) + 0.12 * Math.sin(v.z * 7.3 - v.y * 5.1); bp.setXYZ(i, v.x * k, v.y * k * 0.95, v.z * k); }
  blob.computeVertexNormals();
  const tm = new T.InstancedMesh(blob, new T.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP,vN; varying float vS; uniform float uTime; void main(){ vec4 w=instanceMatrix*vec4(position,1.); w.x+=sin(uTime*.9+w.z)*.05*position.y; vP=w.xyz; vN=normal; vS=fract(instanceMatrix[3][0]*.731); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP,vN; varying float vS; ${COMMON} void main(){ vec3 n=normalize(vN); float s=max(dot(n,uSunDir)*.7+.3,0.); vec3 a=mix(vec3(.16,.25,.09),vec3(.36,.36,.12),vS); a=mix(a,vec3(.50,.26,.10),step(.8,vS)*.7);
      vec3 l=mix(uHorizon,uZenith,.5+.5*n.y)*mix(.45,.95,.5+.5*n.y)+uSunCol*s*uSunPow*.3; gl_FragColor=vec4(haze(a*l,vP),1.); }`,
  }), trees.length);
  const trunkGeo = new T.CylinderGeometry(0.12, 0.2, 1, 6).translate(0, 0.5, 0), trunks = [];
  trees.forEach(([x, z, s], i) => { dummy.rotation.set(0, i * 1.7, 0); dummy.position.set(x, s * 1.35, z); dummy.scale.set(s * 0.8, s, s * 0.8); dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix); trunks.push([x, 0, z, 0.35, s, 0.35, 0.9]); });
  dummy.rotation.set(0, 0, 0);
  tm.frustumCulled = false;
  group.add(tm, makeBoxes(trunks, false));
  trunkGeo.dispose();

  // Traffic. Every car drives along its street in the vertex shader.
  const cars = quality === 'low' ? 160 : 420, cg = new T.BoxGeometry(1.9, 1.35, 4.4).translate(0, 0.8, 0);
  const lane = new Float32Array(cars * 4), tint = new Float32Array(cars * 3), pal = [0xd8d4cc, 0x2a2c30, 0xb23a2e, 0xe0a52c, 0x32506e, 0x8a8f94, 0xf0b62e];
  for (let i = 0; i < cars; i++) {
    const axis = r() < 0.5 ? 0 : 1, k = Math.floor(r() * (2 * N)) - N + 0.5, dir = r() < 0.5 ? 1 : -1;
    lane.set([axis, k * PITCH + (axis ? 10 : 0) + dir * (axis ? 1 : -1) * 2.6, r() * 1000, dir * (6 + r() * 6)], i * 4);
    new T.Color(pal[Math.floor(r() * pal.length)]).toArray(tint, i * 3);
  }
  const cm = new T.InstancedMesh(cg, new T.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec4 aLane; attribute vec3 aTint; varying vec3 vP,vN,vC; varying vec3 vL; varying float vF; uniform float uTime;
      void main(){ float s=mod(aLane.z+uTime*aLane.w,900.)-450.; vec3 q=position; q.xz*=mix(1.,.82,step(1.,q.y)); if(aLane.w<0.) q.xz=-q.xz; vL=position; vN=normal*vec3(sign(aLane.w),1.,sign(aLane.w)); vC=aTint;
        vec3 w= aLane.x<.5 ? vec3(aLane.y+q.x,q.y,s+q.z) : vec3(s+q.z,q.y,aLane.y-q.x); if(aLane.x>.5) vN=vec3(vN.z,vN.y,-vN.x); vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 vP,vN,vC,vL; ${COMMON} void main(){ vec3 n=normalize(vN); vec3 l=mix(uHorizon,uZenith,.5+.5*n.y)*.7+uSunCol*max(dot(n,uSunDir),0.)*uSunPow*.3; vec3 a=mix(vC,vec3(.05),step(.95,vL.y)*step(vL.y,1.4)*(1.-step(.9,abs(vL.y-.8)/.7)));
      vec3 c=a*l; float fr=step(2.15,vL.z)*step(.45,abs(vL.x))*step(vL.y,1.1), bk=step(vL.z,-2.15)*step(.45,abs(vL.x))*step(vL.y,1.1); float on=.15+uNightK; c+=vec3(1.,.9,.7)*fr*3.*on+vec3(1.,.08,.04)*bk*1.6*on; gl_FragColor=vec4(haze(c,vP),1.); }`,
  }), cars);
  cm.geometry.setAttribute('aLane', new T.InstancedBufferAttribute(lane, 4));
  cm.geometry.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3));
  cm.frustumCulled = false;
  group.add(cm);

  group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  // Rain: streaks in a box that travels with the camera, kept out of the building.
  const n = quality === 'low' ? 1400 : 3200, rp = new Float32Array(n * 6), re = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); rp.set([a, b, c, a, b, c], i * 6); re[i * 2 + 1] = 1; }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('aE', new T.BufferAttribute(re, 1));
  const rain = new T.LineSegments(rg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...uniforms, uBox: { value: new T.Vector3(46, 34, 46) }, uTop: { value: 83.5 } },
    vertexShader: `attribute float aE; uniform vec3 uBox; uniform float uTime,uRain,uTop; varying float vA;
      void main(){ vec3 q=position; float sp=.75+fract(q.x*91.7)*.5; vec3 w=q*uBox; w.y-=uTime*21.*sp; w.x+=uTime*2.4; w=mod(w-cameraPosition,uBox)-uBox*.5+cameraPosition;
        float inside=step(abs(w.x),12.3)*step(-3.1,w.z)*step(w.z,10.3)*step(w.y,uTop); w.y+=aE*(.55+sp*.5); w.x-=aE*.09;
        vec4 v=viewMatrix*vec4(w,1.); vA=(1.-inside)*step(fract(q.z*57.3),uRain)*smoothstep(.6,3.,-v.z)*smoothstep(23.,9.,-v.z)*(.25+aE*.75); gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'varying float vA; uniform vec3 uHorizon,uZenith; uniform float uFlash; void main(){ if(vA<.01) discard; gl_FragColor=vec4(mix(uHorizon,uZenith,.3)*1.5+.1+uFlash,vA*.42); }',
  })); rain.frustumCulled = false; rain.renderOrder = 7; rain.visible = false; group.add(rain);
  return { group, rain, update: () => { uniforms.uSunPow.value = sky.sunPower; rain.visible = sky.rain > 0.02; } };
}

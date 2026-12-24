// One material for the whole street. It knows the sky, the sun, four street lamps, rain on asphalt, and who has left a light on.
import * as T from '../../vendor/three.js';
export const LAMPS = [[-24.5, 7.6, 5.6], [-14.2, 7.6, 5.6], [17.2, 7.6, 5.6], [31, 7.6, 5.6]];
export const NOISE = /* glsl */`
  float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }`;
export const SKY = /* glsl */`
  uniform vec3 uZenith,uEast,uWest,uSunC,uSunDir; uniform float uSunP,uCover,uFlash,uTime,uNight,uLamps; ${NOISE}
  vec3 skyAt(vec3 d,float detail){
    float side=smoothstep(-.7,.7,d.z), up=clamp(d.y,0.,1.); vec3 low=mix(uEast,uWest,side), c=mix(low,uZenith,pow(up,.42));
    float s=max(dot(d,uSunDir),0.); c+=uSunC*uSunP*(.10*pow(s,6.)+.5*pow(s,90.))*(1.-.85*uCover);
    if(detail>0.){
      vec2 q=vec2(atan(d.x,-d.z)*3.4,(d.y+.06)*(9.+6.*uCover)); q.x+=uTime*.004*(1.+2.*uCover);
      float n=fbm(q*vec2(1.,1.5)+vec2(0.,uTime*.0018)), m=fbm(q*vec2(2.6,3.6)+n*1.4+4.), dens=smoothstep(.60-.34*uCover,.86-.22*uCover,n*.68+m*.42);
      vec3 lit=mix(low*1.18+uSunC*uSunP*.085*(1.-uCover),low*.60+uZenith*.12,clamp(m*1.25-.18+.35*uCover,0.,1.)); lit+=uLamps*vec3(.045,.030,.016)*smoothstep(.45,0.,up);
      c=mix(c,lit,dens*(.55+.35*uCover)*smoothstep(-.06,.05,d.y)); c+=uFlash*vec3(.55,.62,.8)*(.25+dens*1.3*fbm(q*1.7+9.));
      c+=uNight*uLamps*(1.-uCover)*(1.-dens)*step(.9965,h2(floor(d.xy*420.)))*vec3(.5)*smoothstep(.02,.4,up);
    }
    return c;
  }`;
const VERT = /* glsl */`
  attribute vec3 color; attribute vec2 kind; varying vec3 vC,vN,vP; varying vec2 vK; uniform float uTime,uWind;
  void main(){ vC=color; vK=kind; vec4 p=vec4(position,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
    p=modelMatrix*p; vN=normalize(mat3(modelMatrix)*n);
    if(kind.x>5.5&&kind.x<6.5){ float h=max(p.y-4.,0.)*.03+kind.y*.12; p.x+=sin(uTime*1.7+p.x*.4+kind.y*9.)*h*uWind*2.4-h*uWind*1.6; p.y+=sin(uTime*2.3+p.z+p.x)*h*uWind*.7; }
    if(kind.x>10.5){ p.z+=sin(uTime*2.1+p.x*2.+p.y)*.07*uWind*kind.y; }
    vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;
const FRAG = /* glsl */`
  varying vec3 vC,vN,vP; varying vec2 vK; uniform float uWet,uHour,uFog; uniform vec3 uLamp[4]; uniform vec3 uCar[6]; ${SKY}
  vec3 light(vec3 p,vec3 n){
    vec3 a=mix(mix(uEast,uWest,n.z*.5+.5)*.42,uZenith*.55+mix(uEast,uWest,.5)*.45,n.y*.5+.5); a*=.92; a+=uSunC*uSunP*max(dot(n,uSunDir),0.)*.31*(1.-.6*uCover); a+=uFlash*vec3(.5,.58,.75)*(.3+max(n.y,0.));
    for(int i=0;i<4;i++){ vec3 d=uLamp[i]-p; float r=dot(d,d); d/=sqrt(r); a+=uLamps*vec3(1.,.60,.22)*max(dot(n,d)*.85+.15,0.)*max(d.y,0.)*13./(8.+r); }
    vec3 q=vec3(0.,1.5,1.)-p; float r=dot(q,q); a+=uLamps*vec3(1.,.74,.45)*max(dot(n,q/sqrt(r))*.6+.4,0.)*2.2/(5.+r)*step(0.,p.z); return a; }
  void main(){
    vec3 n=normalize(vN),v=normalize(cameraPosition-vP),c=vC,o; float k=floor(vK.x+.5),rnd=vK.y,dist=length(cameraPosition-vP);
    if(!gl_FrontFacing) n=-n;
    if(k==3.) o=c*(.35+6.*uLamps);
    else if(k==7.) o=c*(.5+9.*max(uLamps,uCover*.5));
    else if(k==8.) o=c*(.25+3.*max(uLamps,uCover*.4));
    else if(k==2.){ // a window: sky on the glass, a dark room, or somebody at home
      float lit=step(rnd,mix(.16,.62,smoothstep(17.5,19.6,uHour)*(1.-smoothstep(22.,24.,uHour))))*uLamps, warm=h2(vec2(rnd,3.)); vec3 r=reflect(-v,n); float f=.06+.7*pow(1.-max(dot(n,v),0.),4.);
      float fold=.75+.25*sin(vP.x*34.+vP.z*34.+rnd*40.), curtain=step(.45,h2(vec2(rnd,8.))); vec3 room=mix(vec3(.018,.02,.022),c*.12*fold,curtain)*(uWest+uZenith);
      o=room+skyAt(vec3(r.x,abs(r.y),r.z),0.)*f*1.25; o+=lit*mix(vec3(1.,.62,.27),warm>.72?vec3(.72,.95,.88):vec3(1.,.74,.42),.6)*mix(1.,fold,curtain)*(curtain>0.?c*1.15+.12:vec3(.9))*(.55+.5*h2(vec2(rnd,5.)));
      if(warm>.93) o+=lit*vec3(.1,.22,.4)*(.6+.4*sin(uTime*7.+sin(uTime*3.1)*4.)); }
    else {
      float gloss=0.,rough=1.; vec3 nn=n;
      if(k==1.||k==9.){ float s=fbm(vec2((vP.x+vP.z)*1.9+rnd*30.,vP.y*.16+rnd*9.)),b=fbm(vP.xy*.35+vP.z*.3+rnd*13.); c*=mix(1.,.62,smoothstep(.42,.78,s))*(.84+.3*b); c=mix(c,c*vec3(.62,.68,.60),smoothstep(3.2,0.,vP.y+b*2.)*.6); }
      if(k==9.){ // far off: windows are only a pattern
        float x=abs(n.z)>.5?vP.x:vP.z; vec2 g=vec2(x/1.55+rnd*7.,vP.y/3.1),i=floor(g),f=fract(g); float w=step(.24,f.x)*step(f.x,.70)*step(.34,f.y)*step(f.y,.76)*step(abs(n.y),.3), q=h2(i+rnd*50.); vec3 a=light(vP,n);
        o=mix(c*a,mix(uWest,uEast,.4)*.16+c*.03,w); o=mix(o,c*a*.72,step(abs(f.y-.86),.035)*step(abs(n.y),.3)); o+=w*uLamps*step(q,mix(.06,.24,smoothstep(17.5,19.6,uHour)*(1.-smoothstep(22.,24.,uHour))))*mix(vec3(1.,.63,.28),vec3(.75,.95,.85),step(.8,h2(i.yx+rnd)))*(.16+.34*h2(i+3.)); }
      else {
        if(k==5.||k==10.){ // asphalt and paving
          float a=fbm(vP.xz*.55),g=vn(vP.xz*22.); c*=.80+.35*a+.16*(g-.5); float puddle=smoothstep(.62-.34*uWet,.72-.24*uWet,fbm(vP.xz*vec2(.23,.5)+3.));
          if(k==5.){ float lane=step(abs(vP.z-11.),.07)*step(.5,fract(vP.x/5.)); c=mix(c,vec3(.55,.53,.45),lane*(.55+.4*a)); c*=mix(1.,.86,smoothstep(.9,.2,abs(fract((vP.z-5.)/3.)-.5)*2.)); }
          else { vec2 t=vP.xz/vec2(.9,.6); t.x+=.5*mod(floor(t.y),2.); vec2 e=abs(fract(t)-.5); c*=1.-.35*step(.478,max(e.x,e.y))-.10*h2(floor(t)); }
          c*=mix(1.,.55,uWet); gloss=uWet*mix(.45,1.,puddle); vec2 r=vec2(vn(vP.xz*9.+uTime*2.),vn(vP.xz*9.-uTime*2.+7.))-.5; float drop=uCover*uWet; nn=normalize(n+vec3(r.x,0.,r.y)*(.03+.10*drop)*step(.5,n.y)); }
        if(k==4.) gloss=.55; if(k==6.) c*=.75+.5*vn(vP.xz*3.);
        o=c*light(vP,n); if(k==6.||k==11.) o+=c*light(vP,-n)*.45;
        if(gloss>0.){ vec3 r=reflect(-v,nn); float f=.03+.97*pow(1.-max(dot(nn,v),0.),5.); f=mix(f,min(f,.55),step(4.5,k)); vec3 s=skyAt(vec3(r.x,abs(r.y)+.02,r.z),0.); if(k>4.5) s*=r.z<0.?mix(.35,1.,smoothstep(12.,46.,abs(vP.x-1.))):1.; o+=s*gloss*f*.85;
          if(k>4.5){ // lamps, headlamps and the lit house stand on their heads in the wet road
            for(int i=0;i<4;i++){ float w=.35+.05*abs(vP.z-uLamp[i].z)+.25*(h2(floor(vP.zz*7.))-.5); o+=uLamps*gloss*vec3(1.,.58,.2)*.55*exp(-pow((vP.x-uLamp[i].x+nn.x*4.)/w,2.))*exp(-abs(vP.z-uLamp[i].z-3.)*.16); }
            o+=uLamps*gloss*vec3(1.,.70,.38)*.20*smoothstep(15.,9.,abs(vP.x-1.))*(.5+.5*vn(vec2(vP.x*1.3,1.)))*exp(-max(vP.z,0.)*.14); }
          else o+=uSunC*uSunP*pow(max(dot(r,uSunDir),0.),60.)*.9*(1.-uCover); }
        if(k>4.5) for(int i=0;i<6;i++){ float dir=uCar[i].z,dx=(vP.x-uCar[i].x)*dir; if(dir!=0.&&dx>0.) o+=max(uLamps,uCover*.25)*vec3(1.,.86,.6)*(c+.10*gloss)*1.5*exp(-dx*.16)*smoothstep(1.7+.13*dx,.4,abs(vP.z-uCar[i].y))*smoothstep(0.,1.5,dx); } } }
    float far=max(-vP.z-12.,0.)*.8+max(dist-150.,0.)*.4+max(abs(vP.x)-15.,0.)*.35; if(k!=3.&&k!=7.) o=mix(o,mix(uEast,uWest,smoothstep(-8.,30.,vP.z))*mix(1.,.8,uCover),1.-exp(-far*(.004+.022*uFog)));
    gl_FragColor=vec4(o,1.); }`;
export class CityLook {
  constructor(ctx) {
    this.ctx = ctx; const c = () => ({ value: new T.Color() }), f = (value = 0) => ({ value });
    this.u = { uZenith: c(), uEast: c(), uWest: c(), uSunC: c(), uSunDir: { value: new T.Vector3() }, uSunP: f(), uCover: f(), uFlash: f(), uTime: f(), uNight: f(), uLamps: f(), uWet: f(), uHour: f(), uFog: f(), uWind: f(), uLamp: { value: LAMPS.map((p) => new T.Vector3(...p)) }, uCar: { value: Array.from({ length: 6 }, () => new T.Vector3()) } };
    this.material = new T.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, toneMapped: false });
    this.dome = new T.Mesh(new T.SphereGeometry(60, 48, 24), new T.ShaderMaterial({ uniforms: this.u, side: T.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor=vec4(skyAt(normalize(vD),1.),1.); }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
  }
  sea() {
    const g = new T.PlaneGeometry(1500, 700, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, -2.6, 372.6); return new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, toneMapped: false, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uWind,uFog; ${SKY}
      float w(vec2 p){ return vn(p*.09+uTime*vec2(.05,-.16))*1.5+vn(p*.31+uTime*vec2(-.1,-.35))*.6+vn(p*1.1-uTime*vec2(.2,.8))*.24; }
      void main(){ vec2 p=vP.xz; float d=length(cameraPosition-vP),e=.35; vec3 v=normalize(cameraPosition-vP),n=normalize(vec3(w(p)-w(p+vec2(e,0.)),e*(1.4+d*.02)/(.6+uWind),w(p)-w(p+vec2(0.,e)))); vec3 r=reflect(-v,n); r.y=abs(r.y); float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
        vec3 deep=vec3(.05,.085,.075)*(uWest+uZenith), c=mix(deep,skyAt(normalize(r),0.),clamp(f,0.,.8)); c+=uSunC*uSunP*pow(max(dot(r,uSunDir),0.),140.)*2.; float foam=smoothstep(.72,.95,fract(p.y*.021+w(p*.6)*.14-uTime*.035))*smoothstep(70.,24.,p.y); c+=foam*.3*(uWest+uZenith)*vn(p*2.2); c=mix(c,uWest,1.-exp(-d*(.0012+.004*uFog))); gl_FragColor=vec4(c,1.); }` }));
  }
  update(extra) { const { env, clock } = this.ctx, u = this.u; u.uZenith.value.copy(env.sky); u.uEast.value.copy(env.horizon); u.uWest.value.copy(extra.west); u.uSunC.value.copy(env.sunColor); u.uSunDir.value.copy(env.sunDir); u.uSunP.value = env.sunPower; u.uCover.value = extra.cover; u.uFlash.value = extra.flash; u.uTime.value = clock.t; u.uNight.value = 1 - extra.day; u.uLamps.value = env.lamps; u.uWet.value = env.wet; u.uHour.value = ((env.hour % 24) + 24) % 24; u.uFog.value = env.fog; u.uWind.value = env.wind; }
}

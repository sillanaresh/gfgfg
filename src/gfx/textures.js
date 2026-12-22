// Surface textures painted by the graphics card at start-up, so there is
// nothing to download. RGB is colour, alpha is "polish" (0 dull, 1 glossy).
import * as T from '../../vendor/three.js';

const NOISE = /* glsl */`
precision highp float; precision highp int;
varying vec2 vUv;
uint h1(uvec2 p){ p = p*uvec2(1597334673u,3812015801u); uint n=(p.x^p.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return n; }
float hash(vec2 p){ return float(h1(uvec2(ivec2(p)+ivec2(4096))))/4294967295.0; }
vec2 hash2(vec2 p){ uint n=h1(uvec2(ivec2(p)+ivec2(4096))); return vec2(float(n&0xffffu),float(n>>16))/65535.0; }
vec2 wrap(vec2 i, vec2 per){ return mod(i, per); }
float vnoise(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(wrap(i,per)),hash(wrap(i+vec2(1,0),per)),f.x),mix(hash(wrap(i+vec2(0,1),per)),hash(wrap(i+vec2(1,1),per)),f.x),f.y); }
float fbm(vec2 p, vec2 per, int oct){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*vnoise(p,per); p*=2.; per*=2.; a*=.5; } return s; }
vec2 warp(vec2 p, vec2 per){ return vec2(fbm(p+vec2(3.1,7.7),per,4),fbm(p+vec2(11.3,1.9),per,4))-.5; }
float vein(vec2 p, vec2 per, float w, float k){ vec2 q=p+warp(p,per)*w; float n=fbm(q,per,5); return pow(1.-abs(n*2.-1.),k); }
vec2 voro(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=hash2(wrap(i+g,per)); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; } return vec2(d1,d2); }
vec3 srgb(int h){ vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.; return pow(c,vec3(2.2)); }
float line(float x,float w){ float d=abs(fract(x+.5)-.5); float a=fwidth(x)*.8; return 1.-smoothstep(w-a,w+a,d); }
`;

const RECIPES = {
  marble: `vec4 tex(vec2 u){ vec2 p=u*vec2(3.),per=vec2(3.);
    float v=vein(p,per,1.5,17.)*.8+vein(p*2.+5.,per*2.,1.1,24.)*.3; float cloud=fbm(p*2.,per*2.,5);
    float gate=smoothstep(.36,.66,fbm(p+9.,per,3)); v*=gate;
    vec3 c=mix(srgb(0xf1ede6),srgb(0xe0d9ce),smoothstep(.35,.75,cloud)); c=mix(c,srgb(0x8d8074),clamp(v,0.,1.)*.8);
    c=mix(c,srgb(0xc79a5a),pow(vein(p+2.,per,1.3,30.),1.)*.35*gate); return vec4(c,.86-.1*v); }`,
  marbleDark: `vec4 tex(vec2 u){ vec2 p=u*vec2(3.),per=vec2(3.);
    float v=vein(p,per,1.7,22.)+vein(p*2.+3.,per*2.,1.2,34.)*.6; float cloud=fbm(p*3.,per*3.,5);
    vec3 c=mix(srgb(0x15120f),srgb(0x2c241d),cloud); c=mix(c,srgb(0xc9a878),clamp(v,0.,1.)*.62); return vec4(c,.92); }`,
  marbleGreen: `vec4 tex(vec2 u){ vec2 p=u*vec2(3.),per=vec2(3.);
    float v=vein(p,per,2.1,14.)+vein(p*2.+3.,per*2.,1.6,26.)*.6; float cloud=fbm(p*3.,per*3.,5);
    vec3 c=mix(srgb(0x12352b),srgb(0x2c5b49),cloud); c=mix(c,srgb(0xb8d2bd),clamp(v,0.,1.)*.5); return vec4(c,.9); }`,
  floorTile: `vec4 tex(vec2 u){ vec2 g=u*4.; vec2 id=floor(g),f=fract(g);
    float chk=mod(id.x+id.y,2.); float r=hash(id+31.); vec2 per=vec2(4.); vec2 p=u*4.+r*0.;
    float v=vein(u*4.+vec2(r*3.,0.)*0.,per,1.4,18.); float cloud=fbm(u*12.,vec2(12.),4);
    vec3 a=mix(srgb(0xeae0d0),srgb(0xddd0bc),cloud), b=mix(srgb(0xd0bea4),srgb(0xc0aa8c),cloud);
    vec3 c=mix(a,b,chk); c*=.94+.1*r; c=mix(c,srgb(0x8a6b4a),v*.22);
    float j=max(line(g.x,.004),line(g.y,.004)); c=mix(c,srgb(0xa9812f),j*.9); return vec4(c,.93-.35*j); }`,
  terrazzo: `vec4 tex(vec2 u){ vec3 c=srgb(0xe9e1d4); for(int k=0;k<3;k++){ float s=k==0?18.:k==1?34.:60.; vec2 w=voro(u*s,vec2(s)); float r=hash(floor(u*s)+float(k)*7.);
    float chip=smoothstep(.30,.27,w.x); vec3 q=r<.3?srgb(0xb96f4a):r<.55?srgb(0x6e7f72):r<.8?srgb(0xd3a94f):srgb(0x4b4540); c=mix(c,q,chip*.85); } return vec4(c,.8); }`,
  walnut: `vec4 tex(vec2 u){ vec2 per=vec2(4.,4.); float pl=floor(u.x*4.); float r=hash(vec2(pl,3.)); vec2 p=vec2(u.x*28.,u.y*2.+r*0.);
    float w=fbm(vec2(u.x*8.,u.y*2.),vec2(8.,2.),4); float rings=sin((u.x*26.+w*7.+r*9.)*6.2831*.5)*.5+.5;
    float fine=fbm(vec2(u.x*160.,u.y*6.),vec2(160.,6.),3); vec3 c=mix(srgb(0x4a2d1a),srgb(0x855535),rings*.55+fine*.45);
    c*=.86+.26*r; c=mix(c,srgb(0x23140b),line(u.x*4.,.006)*.85); return vec4(c,.45+.3*fine); }`,
  oak: `vec4 tex(vec2 u){ float pl=floor(u.x*4.); float r=hash(vec2(pl,8.)); float w=fbm(vec2(u.x*8.,u.y*2.),vec2(8.,2.),4);
    float rings=sin((u.x*22.+w*6.+r*7.)*3.14159)*.5+.5; float fine=fbm(vec2(u.x*180.,u.y*6.),vec2(180.,6.),3);
    vec3 c=mix(srgb(0xc09769),srgb(0xe2c497),rings*.45+fine*.55); c*=.92+.13*r; c=mix(c,srgb(0x7a5a38),line(u.x*4.,.004)*.7); return vec4(c,.4+.25*fine); }`,
  parquet: `vec4 tex(vec2 u){ vec2 p=u*4.; float a=floor(p.x)+floor(p.y); vec2 f=fract(p); bool flip=mod(a,2.)<.5; vec2 q=flip?f.yx:f; float s=floor(q.x*5.); float r=hash(floor(p)*7.+s);
    float g=fbm(vec2(q.x*40.+r*20.,q.y*3.+r*9.),vec2(4096.),3); vec3 c=mix(srgb(0x7a4a28),srgb(0xb67c4a),g*.6+r*.4);
    float j=max(line(q.x*5.,.02),max(line(p.x,.004),line(p.y,.004))); c=mix(c,srgb(0x3a2212),j*.8); return vec4(c,.72-.3*j); }`,
  brushed: `vec4 tex(vec2 u){ float s=fbm(vec2(u.x*3.,u.y*420.),vec2(3.,420.),3); float t=fbm(vec2(u.x*2.,u.y*60.),vec2(2.,60.),2); return vec4(vec3(.9+.14*s),.35+.55*(s*.6+t*.4)); }`,
  fabric: `vec4 tex(vec2 u){ vec2 p=u*96.; float w=sin(p.x*6.2831)*sin(p.y*6.2831); float n=fbm(u*24.,vec2(24.),4); return vec4(vec3(.8+.16*w+.2*n),.1+.1*n); }`,
  carpet: `vec4 tex(vec2 u){ float n=fbm(u*120.,vec2(120.),3),m=fbm(u*10.,vec2(10.),3); return vec4(vec3(.62+.5*n+.16*m),.05); }`,
  concrete: `vec4 tex(vec2 u){ float n=fbm(u*8.,vec2(8.),6),m=fbm(u*90.,vec2(90.),2); float pit=smoothstep(.12,.06,voro(u*26.,vec2(26.)).x)*.25; return vec4(vec3(.72+.4*n+.1*m-pit),.25+.2*n); }`,
  brick: `vec4 tex(vec2 u){ vec2 p=u*vec2(8.,24.); float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 id=vec2(mod(floor(p.x),8.),row); vec2 f=fract(p);
    float r=hash(id); float n=fbm(u*60.,vec2(60.),3); vec2 e=min(f,1.-f)*vec2(3.,1.); float m=smoothstep(.05,.12,min(e.x,e.y));
    vec3 c=mix(srgb(0x8c4a32),srgb(0xb87052),r)*(.75+.5*n); c=mix(srgb(0xbcae9b)*.8,c,m); return vec4(c,.12+.1*m); }`,
  poolTile: `vec4 tex(vec2 u){ vec2 g=u*16.; vec2 id=floor(g); float r=hash(id); float j=max(line(g.x,.03),line(g.y,.03)); vec3 c=mix(srgb(0x6fc3cf),srgb(0xb7e6e6),r); c=mix(c,srgb(0xf1f6f2),j); return vec4(c,.92-.4*j); }`,
  whiteTile: `vec4 tex(vec2 u){ vec2 g=u*vec2(8.,16.); g.x+=mod(floor(g.y),2.)*.5; vec2 id=floor(g); float r=hash(mod(id,vec2(8.,16.))); float j=max(line(g.x,.012),line(g.y,.024)); vec3 c=srgb(0xf2efe6)*(.93+.08*r); c=mix(c,srgb(0xb9b1a2),j); return vec4(c,.9-.5*j); }`,
  checker: `vec4 tex(vec2 u){ vec2 g=u*4.; float c=mod(floor(g.x)+floor(g.y),2.); float v=vein(u*4.,vec2(4.),1.2,16.); vec3 a=mix(srgb(0xf1ebdf),srgb(0xb3a48f),v*.4),b=mix(srgb(0x20302b),srgb(0x7d8f86),v*.3); return vec4(mix(a,b,c),.92); }`,
  sand: `vec4 tex(vec2 u){ float n=fbm(u*160.,vec2(160.),2); float w=sin(u.y*6.2831*22.)*.5+.5; vec3 c=mix(srgb(0xd8c7a6),srgb(0xf2e7cf),w*.75+n*.35); return vec4(c,.05); }`,
  snow: `vec4 tex(vec2 u){ float n=fbm(u*10.,vec2(10.),5),s=step(.993,hash(floor(u*400.))); return vec4(mix(srgb(0xd5e2f0),srgb(0xfbfdff),n)+s*.3,.25+s*.6); }`,
  grass: `vec4 tex(vec2 u){ float n=fbm(u*12.,vec2(12.),5),m=fbm(vec2(u.x*220.,u.y*120.),vec2(220.,120.),2); return vec4(mix(srgb(0x3e5f2a),srgb(0x8aa552),n*.6+m*.5),.08); }`,
  bark: `vec4 tex(vec2 u){ float n=vein(u*vec2(12.,3.),vec2(12.,3.),1.,3.); return vec4(mix(srgb(0x3c2a1c),srgb(0x7d6048),n),.1); }`,
  bumpFine: `vec4 tex(vec2 u){ float n=fbm(u*90.,vec2(90.),4); return vec4(vec3(n),1.); }`,
  bumpWater: `vec4 tex(vec2 u){ float a=1.-voro(u*7.,vec2(7.)).x,b=fbm(u*9.,vec2(9.),4); return vec4(vec3(a*.6+b*.5),1.); }`,
  clouds: `vec4 tex(vec2 u){ float a=fbm(u*5.+warp(u*5.,vec2(5.))*1.2,vec2(5.),7); float b=fbm(u*18.,vec2(18.),4); return vec4(a,b,vnoise(u*3.,vec2(3.)),1.); }`,
};

export function bakeTextures(renderer, { size = 1024 } = {}) {
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  scene.add(quad);
  const out = {};
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const [name, body] of Object.entries(RECIPES)) {
    const data = name.startsWith('bump') || name === 'clouds';
    const s = ['marble', 'floorTile', 'walnut', 'oak'].includes(name) ? size : Math.min(size, 1024);
    const rt = new T.WebGLRenderTarget(s, s, {
      depthBuffer: false, generateMipmaps: true, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping,
      minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: aniso,
      colorSpace: data ? T.NoColorSpace : T.SRGBColorSpace,
    });
    quad.material = new T.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `${NOISE}\n${body}\nvoid main(){ gl_FragColor=clamp(tex(vUv),0.,1.); }`,
      depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false,
    });
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    quad.material.dispose();
    out[name] = rt.texture;
  }
  renderer.setRenderTarget(null);
  return out;
}

// Text and graphics drawn with the 2D canvas.
export function canvasTexture(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.userData = { canvas: c, g, redraw: (fn) => { fn(g, w, h); t.needsUpdate = true; } };
  return t;
}

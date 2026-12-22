// Procedural "trailers" for the four made-up films, drawn on the cinema screen.
import * as THREE from 'three';

export const screenFrag = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime, uMode, uPlay, uAspect, uHasPoster;
uniform sampler2D uPoster;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }

vec3 hills(vec2 uv, float t){
  vec3 sky = mix(vec3(1.,.62,.32), vec3(.32,.16,.42), smoothstep(.25,1.,uv.y));
  float sun = smoothstep(.13,.11, length((uv-vec2(.62,.42+.04*sin(t*.1)))*vec2(uAspect,1.)));
  sky = mix(sky, vec3(1.,.93,.7), sun);
  sky += vec3(1.,.6,.3)*.35*exp(-8.*length((uv-vec2(.62,.42))*vec2(uAspect*.5,1.)));
  vec3 col = sky;
  for(int i=0;i<5;i++){
    float fi=float(i);
    float y = .42 - fi*.075 + .06*fbm(vec2(uv.x*(2.+fi)+t*.02*(fi+1.)+fi*7., fi));
    vec3 hc = mix(vec3(.55,.28,.32), vec3(.05,.04,.08), fi/4.);
    col = mix(col, hc, smoothstep(y+.004,y-.004,uv.y));
    col = mix(col, sky, .12*exp(-abs(uv.y-y)*20.)*(1.-fi/5.));
  }
  return col;
}
vec3 forest(vec2 uv, float t){
  vec3 col = mix(vec3(.02,.06,.04), vec3(.08,.22,.14), uv.y);
  col += vec3(.2,.5,.35)*.5*fbm(uv*3.+vec2(t*.05,0.));
  for(int i=0;i<4;i++){
    float fi=float(i); float sc = 6.+fi*5.;
    float x = uv.x*sc + t*.03*(fi+1.);
    float id = floor(x); float fx = fract(x)-.5;
    float w = .06+.1*hash(vec2(id,fi));
    float trunk = smoothstep(w,w-.03,abs(fx+.2*(hash(vec2(id+3.,fi))-.5)));
    col = mix(col, vec3(.01,.02,.015)*(1.+fi*.6), trunk*(.55+fi*.12));
  }
  for(int i=0;i<24;i++){
    float fi=float(i);
    vec2 p = vec2(hash(vec2(fi,1.)), hash(vec2(fi,2.)));
    p += .05*vec2(sin(t*.7+fi), cos(t*.5+fi*1.3));
    float b = .5+.5*sin(t*3.+fi*2.1);
    col += vec3(.8,1.,.4)*b*.004/max(.0002, pow(length((uv-p)*vec2(uAspect,1.)),2.));
  }
  return col;
}
vec3 lake(vec2 uv, float t){
  float hz = .45;
  vec3 sky = mix(vec3(.05,.1,.25), vec3(.01,.02,.07), smoothstep(hz,1.,uv.y));
  vec2 mp = vec2(.35,.74);
  float moon = smoothstep(.07,.065, length((uv-mp)*vec2(uAspect,1.)));
  sky += vec3(.7,.8,1.)*moon + vec3(.2,.3,.6)*.25*exp(-6.*length((uv-mp)*vec2(uAspect*.6,1.)));
  float st = step(.997, hash(floor(uv*vec2(400.,200.))));
  sky += st*vec3(.8)*smoothstep(hz,1.,uv.y);
  float isl = hz + .05*smoothstep(.55,.62,uv.x)*smoothstep(.95,.78,uv.x)*(.7+.3*noise(vec2(uv.x*20.,1.)));
  vec3 col = sky;
  col = mix(col, vec3(.01,.015,.03), step(uv.y,isl)*step(hz,uv.y));
  if(uv.y<hz){
    float d = hz-uv.y;
    vec2 ruv = vec2(uv.x + .01*sin(uv.y*120.+t*2.)*(d*4.), hz+d);
    vec3 refl = mix(vec3(.05,.1,.25), vec3(.01,.02,.07), smoothstep(hz,1.,ruv.y));
    refl += vec3(.7,.8,1.)*smoothstep(.03,.0, abs(ruv.x-mp.x)*uAspect*(1.+d*.5))*smoothstep(.0,.3,d)*(.6+.4*noise(vec2(uv.y*80.-t*3.,uv.x*30.)));
    col = refl*.8 + vec3(0.,.02,.05);
  }
  vec2 bp = vec2(.15+.02*t - floor((.15+.02*t))*1.,.43);
  col += vec3(1.,.7,.3)*.002/max(.0001,pow(length((uv-vec2(fract(.1+t*.015),.43))*vec2(uAspect,1.)),2.));
  return col;
}
vec3 warp(vec2 uv, float t){
  vec2 p = (uv-.5)*vec2(uAspect,1.);
  float r = length(p), a = atan(p.y,p.x);
  vec3 col = vec3(.02,.01,.05);
  float z = fract(1./max(r,.02)*.25 - t*.35);
  float s = step(.985, hash(vec2(floor(a*60.), floor(1./max(r,.02)*.25 - t*.35))));
  col += s*vec3(.7,.6,1.)*smoothstep(0.,.25,r)*(1.-z);
  float ring = smoothstep(.012,.0,abs(r-.28-.01*sin(a*6.+t)));
  col += ring*vec3(.7,.5,1.)*1.6 + vec3(.4,.2,.9)*.25*exp(-abs(r-.28)*12.);
  col += vec3(1.)*smoothstep(.06,.0,r)*.9;
  return col;
}
void main(){
  vec2 uv = vUv; float t = uTime;
  vec3 film;
  if(uMode<.5) film = hills(uv,t); else if(uMode<1.5) film = forest(uv,t); else if(uMode<2.5) film = lake(uv,t); else film = warp(uv,t);
  if(uHasPoster>.5) film = texture2D(uPoster, uv).rgb*(.96+.04*sin(t*1.3));
  // letterbox and vignette
  film *= smoothstep(.0,.08,uv.y)*smoothstep(1.,.92,uv.y);
  film *= .75+.25*smoothstep(1.,.3,length(uv-.5)*1.3);
  film += (hash(uv*vec2(800.,450.)+t)-.5)*.03;
  vec3 blank = vec3(.5,.55,.66)*(.8+.2*smoothstep(1.,.2,length(uv-.5)));
  vec3 col = mix(blank, film, uPlay);
  gl_FragColor = vec4(col,1.);
}`;

export const screenVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';

export function makeScreenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMode: { value: 0 }, uPlay: { value: 0 }, uAspect: { value: 2.35 }, uHasPoster: { value: 0 }, uPoster: { value: null } },
    vertexShader: screenVert, fragmentShader: screenFrag, toneMapped: false
  });
}

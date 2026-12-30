// The Kigali Universe photo in 3D: a depth map splits it into layers, so the terrace, the bar and
// the building move apart as you scroll in and move the mouse. Warm bokeh lights drift in front.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const FS = `precision highp float; varying vec2 vUv;
uniform sampler2D uImg, uDepth; uniform vec2 uRes, uImgRes, uMouse; uniform float uZoom, uTime;
void main(){
  // cover-fit the photo like object-fit: cover
  float ra = uRes.x/uRes.y, ri = uImgRes.x/uImgRes.y;
  vec2 uv = vUv;
  if (ra > ri) uv.y = (uv.y-.5)*ri/ra+.5; else uv.x = (uv.x-.5)*ra/ri+.5;
  vec2 f = vec2(.34,.68);                       // focus: the Kigali Universe sign
  float d = texture2D(uDepth, uv).r;
  for (int i=0;i<2;i++){                        // refine depth at the displaced point
    vec2 c = (uv-f)/(1.+uZoom*(.28+d*.5)) + f - uMouse*(d-.25)*.03;
    d = texture2D(uDepth, c).r;
  }
  vec2 c = (uv-f)/(1.+uZoom*(.28+d*.5)) + f - uMouse*(d-.25)*.03;
  c += vec2(sin(uTime*.35), cos(uTime*.27))*.0025*d;
  vec3 col = texture2D(uImg, clamp(c,.001,.999)).rgb;
  // a slow light sweep across the sign
  float sweep = smoothstep(.06,0.,abs((c.x-c.y*.35) - (fract(uTime*.07)*1.8-.4)));
  float sign = smoothstep(.5,.6,c.y)*smoothstep(.8,.7,c.y)*step(c.x,.56);
  col += vec3(1.,.85,.55)*sweep*sign*.18;
  col *= 1. - .25*length((vUv-.5)*vec2(1.,.8));  // vignette
  gl_FragColor = vec4(col,1.);
}`;

export function createPhoto3d(box, { mobile }) {
  const img = box.querySelector('img');
  const canvas = document.createElement('canvas'); canvas.className = 'intro-gl'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const sharp = () => renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.6)); sharp(); addEventListener('tvslow', sharp);
  renderer.autoClear = false;
  const L = new THREE.TextureLoader();
  const U = {
    uImg: { value: null }, uDepth: { value: L.load('media/universe-depth.png') }, uRes: { value: new THREE.Vector2(1, 1) },
    uImgRes: { value: new THREE.Vector2(16, 9) }, uMouse: { value: new THREE.Vector2() }, uZoom: { value: 0 }, uTime: { value: 0 }
  };
  const scene = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }));
  quad.frustumCulled = false; scene.add(quad);

  // warm bokeh: soft lights floating between you and the terrace
  const N = mobile ? 70 : 160, pos = new Float32Array(N * 3), size = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([(Math.random() - .5) * 16, (Math.random() - .5) * 9, -Math.random() * 8 - 1], i * 3); size[i] = 20 + Math.random() * 70; seed[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const PU = { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uFade: { value: 1 } };
  const bokeh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: PU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size, seed; uniform float uTime, uPR; varying float vA; varying float vS;
      void main(){ vec3 p=position; p.y=mod(p.y+uTime*.12+4.5,9.)-4.5; p.x+=sin(uTime*.3+seed)*.3;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*uPR/(-mv.z);
        vA=.25+.25*sin(uTime*.8+seed*3.); vS=seed; }`,
    fragmentShader: `uniform float uFade; varying float vA; varying float vS;
      void main(){ float r=length(gl_PointCoord-.5); float a=smoothstep(.5,.32,r)*(.55+.45*smoothstep(.3,.5,r));
        vec3 c=mix(vec3(1.,.74,.38),vec3(1.,.9,.7),fract(vS)); gl_FragColor=vec4(c*a*vA*uFade,1.); }`
  }));
  const pscene = new THREE.Scene(); pscene.add(bokeh);
  const cam = new THREE.PerspectiveCamera(50, 1, .1, 50); cam.position.z = 4;

  const tex = new THREE.Texture(img);
  let ready = false;
  const onImg = () => { tex.image = img; tex.needsUpdate = true; U.uImg.value = tex; U.uImgRes.value.set(img.naturalWidth, img.naturalHeight); ready = true; box.classList.add('gl-on'); draw(); };
  // <picture> may swap the source; follow it
  img.addEventListener('load', () => { if (ready) { tex.image = img; tex.needsUpdate = true; U.uImgRes.value.set(img.naturalWidth, img.naturalHeight); } });
  box.append(canvas);

  const resize = () => { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h, false); U.uRes.value.set(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);

  let p = 0, t = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, running = false, last = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  function draw() {
    if (!ready) return;
    mx += (tx - mx) * .06; my += (ty - my) * .06;
    U.uMouse.value.set(mx, -my); U.uZoom.value = p * 1.1; U.uTime.value = t; PU.uTime.value = t; PU.uFade.value = 1 - Math.min(1, p * 1.6);
    cam.position.set(mx * .8, -my * .5, 4 - p * 3); cam.lookAt(0, 0, -6);
    renderer.clear(); renderer.render(scene, ortho); renderer.render(pscene, cam);
  }
  if (img.complete && img.naturalWidth) onImg(); else img.addEventListener('load', onImg, { once: true });
  function frame(now) { t += Math.min(.05, (now - last) / 1000); last = now; draw(); if (running) raf = requestAnimationFrame(frame); }
  return {
    setProgress(v) { p = v; if (!running) draw(); },
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
}

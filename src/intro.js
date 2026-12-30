// Night flight over Kigali up to the cinema on Rebero hill.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const RX = 46, RZ = -70; // Rebero hilltop

export function height(x, z) {
  let h = 7 * Math.sin(x * 0.028 + 0.4) * Math.cos(z * 0.023)
    + 4 * Math.sin(x * 0.061 + 1.3) * Math.sin(z * 0.048 + 0.7)
    + 1.6 * Math.sin(x * 0.13 + z * 0.11) + 1.1 * Math.cos(x * 0.21 - z * 0.17);
  const d2 = (x - RX) ** 2 + (z - RZ) ** 2;
  h += 26 * Math.exp(-d2 / (2 * 24 * 24));
  // valley floor of the city
  h -= 5 * Math.exp(-(x * x + z * z) / (2 * 60 * 60));
  return h;
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256);
  g.font = '170px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffc23a'; g.shadowColor = '#ffb000'; g.shadowBlur = 30;
  g.fillText('UMUCYO', 512, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createIntro(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  const sharp = () => renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75)); sharp(); addEventListener('tvslow', sharp);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.FogExp2(0x070a16, 0.0065);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);

  // sky dome with a gradient
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = clamp(vP.y,0.,1.); vec3 a = vec3(.10,.07,.16); vec3 b = vec3(.012,.016,.04); vec3 c = mix(a,b,pow(h,.45)); gl_FragColor = vec4(c,1.); }'
  }));
  scene.add(sky);

  // stars
  {
    const n = 1800, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.45 * Math.PI;
      p[i * 3] = 520 * Math.cos(th) * Math.cos(ph); p[i * 3 + 1] = 520 * Math.sin(ph) + 20; p[i * 3 + 2] = 520 * Math.sin(th) * Math.cos(ph);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, map: dotTexture(), transparent: true, depthWrite: false, color: 0xcfd8ff, fog: false, sizeAttenuation: false, opacity: .7 })));
  }

  // terrain
  const SIZE = 420, SEG = mobile ? 140 : 220;
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  tg.computeVertexNormals();
  scene.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0x131b30, roughness: .95, metalness: 0 })));
  scene.add(new THREE.HemisphereLight(0x4a5a99, 0x05060a, .8));
  const moon = new THREE.DirectionalLight(0x9fb2ff, .45); moon.position.set(-80, 120, 60); scene.add(moon);

  // city lights
  const dot = dotTexture();
  {
    const n = mobile ? 9000 : 16000, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    const warm = new THREE.Color(0xffb35a), white = new THREE.Color(0xfff1d6), cool = new THREE.Color(0x9cc8ff);
    let k = 0;
    while (k < n) {
      // clustered around neighbourhoods
      const cx = (Math.random() - .5) * 300, cz = (Math.random() - .5) * 300;
      const x = cx + (Math.random() - .5) * 18, z = cz + (Math.random() - .5) * 18;
      const dR = Math.hypot(x - RX, z - RZ);
      if (dR < 16) continue; // Rebero top is dark parkland
      const dc = Math.hypot(x, z);
      if (Math.random() > Math.exp(-dc / 140)) continue;
      p[k * 3] = x; p[k * 3 + 1] = height(x, z) + .5; p[k * 3 + 2] = z;
      const r = Math.random(), col = r < .62 ? warm : r < .92 ? white : cool;
      c[k * 3] = col.r; c[k * 3 + 1] = col.g; c[k * 3 + 2] = col.b; k++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  // tall towers in the centre (Kigali skyline hint) incl. a domed building glow
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: .6, emissive: 0x2a3a66, emissiveIntensity: .35 });
    const win = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    for (let i = 0; i < 26; i++) {
      const x = (Math.random() - .5) * 46 - 10, z = (Math.random() - .5) * 40 + 10;
      const hgt = 4 + Math.random() * (i < 3 ? 22 : 10);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4 + Math.random() * 2, hgt, 2.4 + Math.random() * 2), mat);
      b.position.set(x, height(x, z) + hgt / 2, z); scene.add(b);
      const s = new THREE.Mesh(new THREE.BoxGeometry(.25, hgt * .8, .25), win);
      s.position.set(x, height(x, z) + hgt / 2, z + 1.4); scene.add(s);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x1a2440, emissive: 0x3a5cc0, emissiveIntensity: .7, roughness: .3 }));
    dome.scale.y = 1.5; dome.position.set(-30, height(-30, 30), 30); scene.add(dome);
  }

  // roads with moving car lights
  const roads = [], cars = [];
  {
    const mk = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, height(x, z) + .7, z)));
    roads.push(mk([[-180, 40], [-90, 20], [-20, 5], [20, -20], [RX - 20, RZ + 30], [RX - 6, RZ + 12]]));
    roads.push(mk([[-160, -120], [-60, -60], [0, -10], [60, 30], [170, 60]]));
    roads.push(mk([[-120, 160], [-40, 60], [10, 0], [40, -40], [120, -150]]));
    roads.push(mk([[180, 120], [80, 50], [10, 20], [-80, -20], [-190, -40]]));
    const n = mobile ? 160 : 320;
    const geo = new THREE.SphereGeometry(.2, 6, 4);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const red = new THREE.Color(0xff3a2a), wh = new THREE.Color(0xfff4dd);
    for (let i = 0; i < n; i++) {
      cars.push({ r: i % roads.length, t: Math.random(), v: (0.004 + Math.random() * .006) * (i % 2 ? 1 : -1) });
      im.setColorAt(i, i % 2 ? wh : red);
    }
    scene.add(im); cars.im = im;
    // faint road glow line
    roads.forEach((c) => {
      const g = new THREE.BufferGeometry().setFromPoints(c.getPoints(200));
      scene.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff9a40, transparent: true, opacity: .35 })));
    });
  }

  // the cinema on Rebero
  const top = height(RX, RZ);
  const face = new THREE.Vector2(-RX, -RZ).normalize(); // faces the city
  const building = new THREE.Group();
  building.position.set(RX, top - .4, RZ);
  building.rotation.y = Math.atan2(face.x, face.y);
  scene.add(building);
  {
    const dark = new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: .7, metalness: .2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 12), dark); body.position.set(0, 3.5, -2); building.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(20, .5, 14), dark); roof.position.set(0, 7.2, -2); building.add(roof);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), new THREE.MeshBasicMaterial({ color: 0xa8651f }));
    glass.position.set(0, 2.5, 4.02); building.add(glass);
    // mullions
    const mull = new THREE.MeshBasicMaterial({ color: 0x1a1208 });
    for (let i = -6; i <= 6; i += 2) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.18, 4.6), mull); m.position.set(i, 2.5, 4.05); building.add(m); }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.4), new THREE.MeshBasicMaterial({ color: 0xe0a656 }));
    door.position.set(0, 1.7, 4.06); building.add(door);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, .35, 3), dark); canopy.position.set(0, 5, 5.4); building.add(canopy);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(16, .12, .12), new THREE.MeshBasicMaterial({ color: 0xffc23a })); strip.position.set(0, 4.8, 6.9); building.add(strip);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.25), new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true, blending: THREE.AdditiveBlending }));
    sign.position.set(0, 6.05, 4.25); building.add(sign);
    const glow = new THREE.PointLight(0xffa640, 22, 40, 1.6); glow.position.set(0, 3, 9); building.add(glow);
    // plaza lamps
    for (let i = -3; i <= 3; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
      l.position.set(i * 2.6, .9, 11); building.add(l);
    }
    // sky beams
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: .028, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.ConeGeometry(2.2, 140, 24, 1, true), beamMat);
      b.position.set(s * 8, 60, -4); b.rotation.z = s * .22; building.add(b); building.userData[s] = b;
    });
  }

  // camera path: high over the city, down the valley, up Rebero to the doors
  const W = (x, y, z) => new THREE.Vector3(x, y, z);
  const local = (x, y, z) => building.localToWorld(new THREE.Vector3(x, y, z));
  building.updateMatrixWorld(true);
  const path = new THREE.CatmullRomCurve3([
    W(-150, 95, 150), W(-80, 55, 90), W(-20, 30, 30), W(15, 24, -10),
    local(0, 16, 50), local(0, 8, 30), local(0, 4, 18), local(0, 2.6, 11)
  ], false, 'catmullrom', .2);
  const look = new THREE.CatmullRomCurve3([
    W(0, 0, 0), W(10, 2, -20), W(RX - 10, top - 4, RZ + 10), W(RX, top, RZ),
    local(0, 5, 0), local(0, 4, 0), local(0, 3.9, 0), local(0, 4.1, 0)
  ]);

  let composer = null;
  if (!mobile) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .5, .32));
    composer.addPass(new OutputPass());
  }

  let progress = 0, mx = 0, my = 0, running = false, raf = 0, last = performance.now();
  const tmp = new THREE.Vector3(), tgt = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < h ? 68 : 50; camera.updateProjectionMatrix();
    composer && composer.setSize(w, h);
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    path.getPoint(p, tmp); look.getPoint(p, tgt);
    camera.position.copy(tmp);
    camera.position.x += mx * 2 * (1 - p); camera.position.y += my * 1.4 * (1 - p);
    camera.lookAt(tgt);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; c.t = (c.t + c.v * dt * 6 + 1) % 1;
      roads[c.r].getPoint(c.t, tmp); dummy.position.copy(tmp); dummy.updateMatrix(); cars.im.setMatrixAt(i, dummy.matrix);
    }
    cars.im.instanceMatrix.needsUpdate = true;
    const s = Math.sin(now / 1400) * .25;
    building.userData[-1].rotation.z = -.22 + s; building.userData[1].rotation.z = .22 - s;
    composer ? composer.render() : renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  const dummy = new THREE.Object3D();

  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = .5 - e.clientY / innerHeight; }, { passive: true });

  return {
    setProgress(p) { progress = p; if (!running) frame(performance.now()); },
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    render() { frame(performance.now()); }
  };
}

// 3D cinema hall with a seat picker that flies the camera into your seat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeScreenMaterial } from './screen.js';

const ROWS = 'ABCDEFGHIJ'.split('');
const SCREEN = { y: 5.6, z: -13, w: 19, h: 8.1 };
export const TIERS = { front: { name: 'Front', price: 5000 }, middle: { name: 'Middle', price: 7000 }, back: { name: 'Recliner', price: 10000 } };

function seatGeometry(recliner) {
  const w = recliner ? .9 : .66;
  const parts = [];
  const add = (g, x, y, z, rx = 0) => { g.rotateX(rx); g.translate(x, y, z); parts.push(g); };
  add(new THREE.BoxGeometry(w, .2, .62), 0, .45, 0);                 // cushion
  add(new THREE.BoxGeometry(w, recliner ? .95 : .8, .16), 0, .9, .32, -.18); // back
  add(new THREE.BoxGeometry(.09, .32, .62), -w / 2 - .02, .58, .02);    // arms
  add(new THREE.BoxGeometry(.09, .32, .62), w / 2 + .02, .58, .02);
  add(new THREE.BoxGeometry(w * .8, .36, .5), 0, .18, .04);            // base
  if (recliner) add(new THREE.BoxGeometry(w * .9, .12, .4), 0, .3, -.48, -.6); // foot rest
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  g.computeVertexNormals();
  return g;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 40, 2, 32, 90, 140);
  gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.3, 'rgba(255,170,90,.35)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

export function createHall(canvas, { mobile, onHover, onSelect }) {
  RectAreaLightUniformsLib.init();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const sharp = () => renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75)); sharp(); addEventListener('tvslow', sharp);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050506);
  scene.fog = new THREE.Fog(0x050506, 30, 70);
  const camera = new THREE.PerspectiveCamera(52, 1, .05, 200);

  // room
  // real acoustic wall photo (Arnan's image), its gold strips glow through emissive
  const wallTex = new THREE.TextureLoader().load(mobile ? (window.tvRatio ? 'img/hd/cinema-wall-t.webp' : 'img/hd/cinema-wall-m.webp') : 'img/hd/cinema-wall.webp');
  wallTex.colorSpace = THREE.SRGBColorSpace; wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(2, 1);
  wallTex.anisotropy = 8;
  const backTex = wallTex.clone(); backTex.repeat.set(1.5, 1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, map: wallTex, emissive: 0xffffff, emissiveMap: wallTex, emissiveIntensity: .55, roughness: .85 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, map: backTex, emissive: 0xffffff, emissiveMap: backTex, emissiveIntensity: .45, roughness: .85 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x14080b, roughness: 1 });
  const room = new THREE.Group(); scene.add(room);
  const W = 26, D = 34, H = 14;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.z = 2; room.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 2); room.add(ceil);
  [-1, 1].forEach((s) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
    wall.rotation.y = -s * Math.PI / 2; wall.position.set(s * W / 2, H / 2, 2); room.add(wall);
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), backMat); back.position.set(0, H / 2, 2 + D / 2); back.rotation.y = Math.PI; room.add(back);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1 }));
  front.position.set(0, H / 2, SCREEN.z - .3); room.add(front);

  // acoustic slats on the side walls
  {
    const n = 2 * 26, slat = new THREE.InstancedMesh(new THREE.BoxGeometry(.18, H - 2, .5), new THREE.MeshStandardMaterial({ color: 0x2a1a1e, roughness: .7 }), n);
    const m = new THREE.Object3D(); let k = 0;
    [-1, 1].forEach((s) => { for (let i = 0; i < 26; i++) { m.position.set(s * (W / 2 - .3), H / 2, SCREEN.z + 2 + i * 1.2); m.updateMatrix(); slat.setMatrixAt(k++, m.matrix); } });
    slat.visible = false; room.add(slat); // the wall photo has its own panels now
  }

  // wall sconces with light washes (the warm "cones" up the walls)
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .4 });
  const sconces = [], leds = [];
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 5; i++) {
      const z = SCREEN.z + 5 + i * 5.6;
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.4), glowMat);
      wash.position.set(s * (W / 2 - .6), 4.6, z); wash.rotation.y = -s * Math.PI / 2; room.add(wash); sconces.push(wash);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(.2, .3, .5), new THREE.MeshBasicMaterial({ color: 0xffd6a0 }));
      lamp.position.set(s * (W / 2 - .65), 2.1, z); room.add(lamp); sconces.push(lamp);
      const pl = new THREE.PointLight(0xffb070, 6, 9, 1.8); pl.position.set(s * (W / 2 - 1.2), 3, z); room.add(pl); sconces.push(pl);
    }
  });
  // ceiling downlights
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.SpotLight(0xffd2a0, 70, 26, .6, .7, 1.5);
    sp.position.set(0, H - .2, -6 + i * 6); sp.target.position.set(0, 0, -6 + i * 6); room.add(sp, sp.target); sconces.push(sp);
  }
  const amb = new THREE.AmbientLight(0x3a262c, 1.2); scene.add(amb);

  // screen, frame and curtains
  const screenMat = makeScreenMaterial();
  const sg = new THREE.PlaneGeometry(SCREEN.w, SCREEN.h, 40, 1);
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, (x * x) * .012); } }
  const screen = new THREE.Mesh(sg, screenMat); screen.position.set(0, SCREEN.y, SCREEN.z); room.add(screen);
  const screenLight = new THREE.RectAreaLight(0xcfdcff, 2.2, SCREEN.w, SCREEN.h);
  screenLight.position.set(0, SCREEN.y, SCREEN.z + .2); screenLight.lookAt(0, SCREEN.y, 10); room.add(screenLight);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(W - 1, .9, 2.4), new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: .8 }));
  stage.position.set(0, .45, SCREEN.z + 1.1); room.add(stage);
  const curtainGeo = new THREE.PlaneGeometry(3.2, H - 1, 32, 1);
  { const p = curtainGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * .12); curtainGeo.computeVertexNormals(); }
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x5a0a12, roughness: .75, side: THREE.DoubleSide });
  [-1, 1].forEach((s) => { const c = new THREE.Mesh(curtainGeo, curtainMat); c.position.set(s * (SCREEN.w / 2 + 1.9), (H - 1) / 2, SCREEN.z + .25); room.add(c); });

  // tiers and seats
  const seats = []; // {row, num, tier, booked, pos, rec, idx}
  const rand = rng(250);
  const rowZ = (r) => -5 + r * 1.55 + (r >= 7 ? (r - 7) * .5 : 0);
  const rowY = (r) => r * .42;
  ROWS.forEach((row, r) => {
    const rec = r >= 7;
    const per = rec ? 12 : 16, gap = rec ? 1.12 : .78, aisle = 1.4;
    const tier = r < 3 ? 'front' : r < 7 ? 'middle' : 'back';
    // riser
    if (r > 0) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(W - 2, rowY(r), (rowZ(r) - rowZ(r - 1)) + 40), floorMat);
      riser.position.set(0, rowY(r) / 2, rowZ(r) + 20 - .8); room.add(riser);
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, .04), new THREE.MeshBasicMaterial({ color: 0xffb040 }));
      led.userData.c0 = led.material.color.clone(); leds.push(led);
      [-1, 1].forEach((s) => { const l = led.clone(); l.position.set(s * (W / 2 - 2.2), rowY(r) + .03, rowZ(r) - .8); room.add(l); });
    }
    for (let i = 0; i < per; i++) {
      const half = per / 2, side = i < half ? -1 : 1;
      const k = i < half ? half - 1 - i : i - half;
      const x = side * (aisle / 2 + gap / 2 + k * gap);
      const curve = (x * x) * .012;
      const booked = rand() < (rec ? .38 : .3);
      seats.push({ row, num: i + 1, tier, booked, rec, pos: new THREE.Vector3(x, rowY(r), rowZ(r) - curve), r });
    }
  });

  const seatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75, metalness: .05 });
  const groups = [false, true].map((rec) => {
    const list = seats.filter((s) => s.rec === rec);
    const im = new THREE.InstancedMesh(seatGeometry(rec), seatMat, list.length);
    const m = new THREE.Object3D();
    list.forEach((s, j) => {
      s.mesh = im; s.idx = j;
      m.position.copy(s.pos); m.rotation.y = Math.atan2(s.pos.x, 26) * .7; m.updateMatrix(); im.setMatrixAt(j, m.matrix);
    });
    room.add(im); im.userData.list = list; return im;
  });

  const C = { free: new THREE.Color(0x8c1420), freeRec: new THREE.Color(0x7a1a14), taken: new THREE.Color(0x26262b), hover: new THREE.Color(0xff6a3a), mine: new THREE.Color(0xf5b51b), dim: new THREE.Color(0x3a0a10) };
  let hovered = null, selected = null, tierFilter = null;
  function paint() {
    seats.forEach((s) => {
      let c = s.booked ? C.taken : s.rec ? C.freeRec : C.free;
      if (!s.booked && tierFilter && s.tier !== tierFilter) c = C.dim;
      if (s === hovered && !s.booked) c = C.hover;
      if (s === selected) c = C.mine;
      s.mesh.setColorAt(s.idx, c);
    });
    groups.forEach((g) => (g.instanceColor.needsUpdate = true));
  }
  paint();

  // camera states
  const OVER = { pos: new THREE.Vector3(0, 13.5, 20), tgt: new THREE.Vector3(0, .6, -1.5) };
  const cam = { pos: OVER.pos.clone(), tgt: OVER.tgt.clone() };
  let mode = 'over', look = { x: 0, y: 0 }, lookTo = { x: 0, y: 0 }, mx = 0, my = 0;

  let composer = null;
  if (!mobile) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .38, .45, .72));
    composer.addPass(new OutputPass());
  }

  // film state
  const state = { play: 0, lights: 1 };
  let film = { mode: 0, color: new THREE.Color(0xffa860) };
  const posterTex = {};
  function setFilm(mode, hex, poster) {
    film.mode = mode; film.color.setHex(hex); screenMat.uniforms.uMode.value = mode;
    const u = screenMat.uniforms; u.uHasPoster.value = 0;
    if (!poster) return;
    const ready = (t) => { if (film.mode === mode) { u.uPoster.value = t; u.uHasPoster.value = 1; } };
    if (posterTex[poster]) return ready(posterTex[poster]);
    new THREE.TextureLoader().load(poster, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; posterTex[poster] = t; ready(t); });
  }
  function setLights(on) {
    gsap.to(state, { lights: on ? 1 : 0, play: on ? (mode === 'seat' ? .9 : 0) : 1, duration: 1.6, ease: 'power2.inOut' });
  }

  function flyTo(pos, tgt, dur = 2.2) {
    gsap.to(cam.pos, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: 'power3.inOut' });
    gsap.to(cam.tgt, { x: tgt.x, y: tgt.y, z: tgt.z, duration: dur, ease: 'power3.inOut' });
  }
  // upright phones: widen the lens until the whole screen fits across, whatever the seat
  const lens = { fov: 0 };
  const seatFov = (eye) => {
    if (camera.aspect >= 1) return baseFov();
    const d = Math.hypot(eye.x * .85, eye.z - SCREEN.z), half = SCREEN.w * .53 / d / camera.aspect;
    return Math.min(104, Math.max(72, THREE.MathUtils.radToDeg(2 * Math.atan(half))));
  };
  const baseFov = () => (camera.aspect < 1 ? OVER_FOV : 52);
  const OVER_FOV = 72;
  const zoomTo = (fov, dur) => gsap.to(lens, { fov, duration: dur, ease: 'power3.inOut', onUpdate: () => { camera.fov = lens.fov; camera.updateProjectionMatrix(); } });
  function sit(s) {
    selected = s; mode = 'seat'; paint();
    const eye = s.pos.clone().add(new THREE.Vector3(0, s.rec ? 1.05 : 1.18, .12));
    lens.fov = camera.fov; zoomTo(seatFov(eye), 2.2);
    flyTo(eye, new THREE.Vector3(s.pos.x * .15, SCREEN.y - 1.5, SCREEN.z));
    gsap.to(state, { play: 1, lights: .15, duration: 2.2, ease: 'power2.inOut' });
    lookTo.x = lookTo.y = 0;
  }
  function overview() {
    lens.fov = camera.fov; zoomTo(baseFov(), 1.8);
    mode = 'over'; flyTo(OVER.pos, OVER.tgt, 1.8);
    gsap.to(state, { play: 0, lights: 1, duration: 1.6 });
  }

  // picking
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(groups, false)[0];
    return hit ? hit.object.userData.list[hit.instanceId] : null;
  }
  // a fingertip is wider than a seat: take the closest free one within reach
  const at = new THREE.Vector3();
  function near(e) {
    const r = canvas.getBoundingClientRect(); let best = null, d = mode === 'over' ? 26 : 34;
    seats.forEach((s) => {
      if (s.booked || s === selected) return;
      at.copy(s.pos); at.y += .5; at.project(camera); if (at.z > 1) return;
      const n = Math.hypot((at.x + 1) / 2 * r.width + r.left - e.clientX, (1 - at.y) / 2 * r.height + r.top - e.clientY);
      if (n < d) { d = n; best = s; }
    });
    return best;
  }
  let down = null;
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5;
    if (down && mode === 'seat') {
      lookTo.x = THREE.MathUtils.clamp(lookTo.x - (e.clientX - down.x) * .004, -1.1, 1.1);
      lookTo.y = THREE.MathUtils.clamp(lookTo.y + (e.clientY - down.y) * .003, -.5, .5);
      down = { x: e.clientX, y: e.clientY, moved: true };
      return;
    }
    if (mode !== 'over' || e.pointerType === 'touch') return;
    const s = pick(e);
    if (s !== hovered) { hovered = s; paint(); canvas.style.cursor = s && !s.booked ? 'pointer' : ''; onHover && onHover(s); }
  });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false }; });
  addEventListener('pointerup', () => { setTimeout(() => (down = null), 0); });
  addEventListener('pointercancel', () => { down = null; }); // the finger turned into a page scroll
  canvas.addEventListener('click', (e) => {
    if (down && down.moved) return;
    let s = pick(e);
    if (e.pointerType === 'touch' || (mobile && mode === 'over')) s = s && !s.booked ? s : near(e);
    if (s && !s.booked) { onSelect && onSelect(s); sit(s); }
  });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = mode === 'seat' ? seatFov(cam.pos) : baseFov(); camera.updateProjectionMatrix();
    // upright phones look from higher up, so the rows spread out and a finger can hit one seat
    if (w < h) { OVER.pos.set(0, 21, 17); OVER.tgt.set(0, -1, -.5); } else { OVER.pos.set(0, 13.5, 20); OVER.tgt.set(0, .6, -1.5); }
    if (mode === 'over') { cam.pos.copy(OVER.pos); cam.tgt.copy(OVER.tgt); }
    composer && composer.setSize(w, h);
  }
  resize(); addEventListener('resize', resize);

  let taken = 0;
  let running = false, raf = 0, t0 = performance.now();
  const tmp = new THREE.Vector3(), white = new THREE.Color(0xcfdcff), lc = new THREE.Color();
  function frame(now) {
    const t = (now - t0) / 1000;
    screenMat.uniforms.uTime.value = t;
    screenMat.uniforms.uPlay.value = state.play;
    // house lights
    sconces.forEach((o) => {
      if (o.isPointLight) o.intensity = 6 * state.lights;
      else if (o.isSpotLight) o.intensity = 70 * state.lights;
      else if (o.material === glowMat) o.material.opacity = .4 * state.lights;
      else if (o.material && o.material.isMeshBasicMaterial) { o.material.color.copy(o.userData.c0 || (o.userData.c0 = o.material.color.clone())).multiplyScalar(state.lights); }
    });
    leds.forEach((o) => o.material.color.copy(o.userData.c0).multiplyScalar(state.lights));
    // lights off = truly dark: only the screen (and its spill) stays lit
    wallMat.emissiveIntensity = .55 * state.lights; backMat.emissiveIntensity = .45 * state.lights;
    amb.intensity = .02 + 1.18 * state.lights;
    const flicker = .85 + .15 * Math.sin(t * 2.3) * Math.sin(t * 5.1);
    lc.copy(white).lerp(film.color, state.play);
    screenLight.color.copy(lc);
    screenLight.intensity = 2.2 + state.play * (1 - state.lights) * 2.4 * flicker;
    // camera
    look.x += (lookTo.x - look.x) * .08; look.y += (lookTo.y - look.y) * .08;
    camera.position.copy(cam.pos);
    if (mode === 'over') { camera.position.x += mx * 2.5; camera.position.y -= my * 1.2; }
    tmp.copy(cam.tgt);
    if (mode === 'seat') { tmp.sub(cam.pos); tmp.applyAxisAngle(new THREE.Vector3(0, 1, 0), look.x); tmp.y += look.y * 8; tmp.add(cam.pos); }
    camera.lookAt(tmp);
    composer ? composer.render() : renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  // food delivery: a glowing tray walks from the kitchen door up the aisle to your seat
  const tray = new THREE.Group();
  tray.add(new THREE.Mesh(new THREE.BoxGeometry(.7, .07, .45), new THREE.MeshBasicMaterial({ color: 0xffd27a })));
  const waiter = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .95, 4, 12), new THREE.MeshStandardMaterial({ color: 0x18161c, roughness: .6 }));
  waiter.position.set(0, -.45, .35); tray.add(waiter);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.245, .025, 6, 24), new THREE.MeshBasicMaterial({ color: 0xf5b51b }));
  band.rotation.x = Math.PI / 2; band.position.set(0, -.2, .35); tray.add(band);
  const trayLight = new THREE.PointLight(0xffb84a, 0, 7, 1.4); trayLight.position.y = .4; tray.add(trayLight);
  const dotC = document.createElement('canvas'); dotC.width = dotC.height = 64; { const g = dotC.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(.3, 'rgba(255,180,80,.5)'); gr.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dotC), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  halo.scale.set(2.2, 2.2, 1); halo.position.y = .1; tray.add(halo); tray.visible = false; room.add(tray);
  function deliver(s, onStep) {
    const r = s.r, fz = rowZ(r) - .8, hy = rowY(r) + 1.15;
    const pts = [
      new THREE.Vector3(-W / 2 + 1.5, 1.6, SCREEN.z + 3),
      new THREE.Vector3(0, 1.4, rowZ(0) - 1.2),
      new THREE.Vector3(0, hy, fz),
      new THREE.Vector3(s.pos.x, hy, fz),
      new THREE.Vector3(s.pos.x, rowY(r) + .9, s.pos.z - .25)
    ];
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const o = { t: 0 };
    tray.visible = true; tray.position.copy(pts[0]);
    const side = s.pos.x >= 0 ? 1 : -1;
    const tl = gsap.timeline();
    tl.add(() => onStep && onStep(1), 0)
      .to(halo.material, { opacity: .9, duration: .6 }, 0)
      .to(trayLight, { intensity: 8, duration: .6 }, 0)
      .add(() => { flyTo(new THREE.Vector3(side * 7, rowY(r) + 5.5, fz + 7), new THREE.Vector3(s.pos.x * .3, rowY(r) - .5, fz - 4), 1.8); }, 0)
      .add(() => onStep && onStep(2), 1.6)
      .to(o, { t: 1, duration: 5.5, ease: 'power1.inOut', onUpdate() { path.getPointAt(o.t, tray.position); tray.position.y += Math.abs(Math.sin(o.t * 60)) * .04; } }, 1.6)
      .add(() => onStep && onStep(3))
      .to(halo.material, { opacity: 0, duration: .8 }, '+=.6')
      .to(trayLight, { intensity: 0, duration: .8 }, '<')
      .add(() => { tray.visible = false; sit(s); });
    return tl;
  }

  return {
    seats,
    deliver,
    setFilm,
    setLights,
    // the screen's 4 corners in canvas pixels (TL, TR, BR, BL), for laying the trailer over it
    screenQuad() {
      const hw = SCREEN.w / 2, hh = SCREEN.h / 2, cz = SCREEN.z + hw * hw * .012, W2 = canvas.clientWidth, H2 = canvas.clientHeight;
      return [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([x, y]) => {
        const v = new THREE.Vector3(x, SCREEN.y + y, cz).project(camera);
        return [(v.x + 1) / 2 * W2, (1 - v.y) / 2 * H2, v.z];
      });
    },
    setTier(t) { tierFilter = t; paint(); if (mode !== 'over') overview(); },
    overview() { selected = null; paint(); overview(); },
    lightsOn: () => state.lights > .5,
    start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    render() { frame(performance.now()); },
    // TV remote: nobody can point at a seat, so take a free one near the middle; asked again, the next one
    take(t) {
      const free = seats.filter((s) => !s.booked && String(s.tier) === String(t)).sort((a, b) => Math.abs(a.pos.x) - Math.abs(b.pos.x)), s = free[(taken++) % Math.min(free.length, 6)];
      if (s) { onSelect && onSelect(s); sit(s); }
    },
    debugSit(i) { const s = seats.filter((x) => !x.booked)[i]; onSelect && onSelect(s); sit(s); return s; }
  };
}

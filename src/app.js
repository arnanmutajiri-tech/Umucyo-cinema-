import { createDepthView } from './depthview.js';
import { projector, popcorn } from './ambience.js';
import { initKit, scrubFilm, initFullView, prime } from './kit.js';
import qrcode from 'qrcode-generator';
import { createHall, TIERS } from './hall.js';
initFullView();

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const rwf = (n) => n.toLocaleString('en-US') + ' RWF';

gsap.registerPlugin(ScrollTrigger);

// smooth scroll
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: .09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollTo = (el) => lenis ? lenis.scrollTo(el, { duration: 1.4 }) : el.scrollIntoView();
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const el = id === '#top' ? document.body : $(id);
  if (el) { e.preventDefault(); scrollTo(id === '#top' ? 0 : el); }
}));

// hide-on-scroll nav
{
  const nav = $('[data-nav]'); let lastY = 0;
  addEventListener('scroll', () => { const y = scrollY; nav.classList.toggle('hide', y > lastY && y > 200); lastY = y; }, { passive: true });
}

/* ---------- films ---------- */
const FILMS = [
  { id: 'doomsday', title: 'Avengers: Doomsday', short: 'Doomsday', meta: 'Action · Marvel Studios', tag: 'Number 1 this week', mode: 3, light: 0x8fbf6a, poster: 'doom', screen: 'img/hd/screen-doomsday.webp', poster2d: 'img/hd/poster-doomsday-raw.webp' },
  { id: 'hills', title: 'Thousand Hills', short: 'Thousand Hills', meta: 'Drama · 1h 58m', tag: 'Rwandan premiere', mode: 0, light: 0xffa860, poster: 'hills' },
  { id: 'nyungwe', title: 'Nyungwe After Dark', short: 'Nyungwe After Dark', meta: 'Thriller · 1h 44m', tag: 'New', mode: 1, light: 0x6fe0a0, poster: 'forest' },
  { id: 'kivu', title: 'Kivu Blue', short: 'Kivu Blue', meta: 'Romance · 1h 36m', tag: 'Date night', mode: 2, light: 0x6aa8ff, poster: 'lake' }
];
const TIMES = ['16:00', '19:30', '22:15'];
const booking = { film: FILMS[0], time: TIMES[1], seat: null, food: null };

function paintPoster(cv, kind) {
  const w = cv.width = 600, h = cv.height = 900, g = cv.getContext('2d');
  const R = (a, b) => a + Math.random() * (b - a);
  if (kind === 'doom') {
    const gr = g.createRadialGradient(w / 2, h * .42, 10, w / 2, h * .42, h * .8);
    gr.addColorStop(0, '#3a1460'); gr.addColorStop(.5, '#12061f'); gr.addColorStop(1, '#030106'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(220,200,255,${R(.1, .8)})`; g.fillRect(R(0, w), R(0, h), 1.5, 1.5); }
    g.strokeStyle = '#c9a6ff'; g.shadowColor = '#9b5cff'; g.shadowBlur = 40;
    for (let k = 0; k < 3; k++) { g.lineWidth = 6 - k * 2; g.beginPath(); g.arc(w / 2, h * .42, 150 + k * 22, 0, Math.PI * 2); g.stroke(); }
    g.shadowBlur = 0;
    // cracked mask silhouette
    g.fillStyle = '#05020a'; g.beginPath(); g.ellipse(w / 2, h * .44, 82, 112, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7d5cff'; g.fillRect(w / 2 - 48, h * .41, 30, 8); g.fillRect(w / 2 + 18, h * .41, 30, 8);
    g.strokeStyle = 'rgba(160,120,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 + 10, h * .32); g.lineTo(w / 2 - 6, h * .4); g.lineTo(w / 2 + 14, h * .47); g.lineTo(w / 2 - 4, h * .55); g.stroke();
    // heroes as tiny silhouettes on a ridge
    g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, h * .84); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * .82 + Math.sin(x * .03) * 10); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 7; i++) { const x = 140 + i * 52; g.fillRect(x, h * .78 - (i % 2) * 6, 12, 34); g.beginPath(); g.arc(x + 6, h * .775 - (i % 2) * 6, 7, 0, 7); g.fill(); }
  } else if (kind === 'hills') {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a1d4a'); gr.addColorStop(.5, '#ff9a55'); gr.addColorStop(.62, '#ffd59a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(w * .62, h * .5, 70, 0, 7); g.fill();
    const cols = ['#c0596a', '#8e3a55', '#5a2342', '#33152c', '#1a0b18'];
    cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); const base = h * (.55 + i * .08); g.moveTo(0, h); for (let x = 0; x <= w; x += 10) g.lineTo(x, base - 40 * Math.sin(x * .012 + i * 1.7) - 20 * Math.sin(x * .031 + i)); g.lineTo(w, h); g.fill(); });
  } else if (kind === 'forest') {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e2a1c'); gr.addColorStop(1, '#020805'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let l = 0; l < 4; l++) for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(0,0,0,${.3 + l * .18})`; g.fillRect(R(-20, w), 0, R(10, 30) * (l + 1) * .6, h); }
    for (let i = 0; i < 40; i++) { const x = R(0, w), y = R(h * .2, h * .9), r = R(2, 4); const gg = g.createRadialGradient(x, y, 0, x, y, r * 6); gg.addColorStop(0, 'rgba(210,255,120,.9)'); gg.addColorStop(1, 'rgba(210,255,120,0)'); g.fillStyle = gg; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12); }
    g.fillStyle = 'rgba(200,255,220,.12)'; g.fillRect(0, h * .6, w, h * .1);
  } else {
    const gr = g.createLinearGradient(0, 0, 0, h * .55); gr.addColorStop(0, '#020616'); gr.addColorStop(1, '#122a66'); g.fillStyle = gr; g.fillRect(0, 0, w, h * .55);
    g.fillStyle = '#06102a'; g.fillRect(0, h * .55, w, h * .45);
    g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(w * .4, h * .22, 46, 0, 7); g.fill();
    for (let y = h * .56; y < h; y += 6) { const ww = R(10, 60) * (1 + (y - h * .55) / 200); g.fillStyle = `rgba(220,230,255,${R(.2, .7)})`; g.fillRect(w * .4 - ww / 2 + R(-6, 6), y, ww, 2); }
    g.fillStyle = '#01030c'; g.beginPath(); g.moveTo(w * .6, h * .55); g.quadraticCurveTo(w * .78, h * .48, w, h * .53); g.lineTo(w, h * .55); g.fill();
  }
}

// real poster art with depth motion: pushes in on hover, layers follow the mouse
const POSTER_IMG = { doom: 'poster-doomsday', hills: 'poster-thousand-hills', forest: 'poster-nyungwe', lake: 'poster-kivu-blue' };
function posterPhoto(b, f) {
  const n = POSTER_IMG[f.poster], base = 'img/hd/' + n;
  $('canvas', b).remove();
  const dv = createDepthView(b, { layers: [{ src: base + '.webp', srcM: base + '-m.webp', depth: base + '-depth.png', focus: [.5, .55] }], mobile: !fine, amount: f.poster === 'doom' ? .35 : .55, vignette: .12, className: 'poster-dv' });
  const z = { v: .12 }; dv.setZoom(z.v);
  b.addEventListener('pointerenter', () => gsap.to(z, { v: .7, duration: 1.4, ease: 'power2.out', onUpdate: () => dv.setZoom(z.v) }));
  b.addEventListener('pointerleave', () => gsap.to(z, { v: .12, duration: 1, ease: 'power2.out', onUpdate: () => dv.setZoom(z.v) }));
}
const beam = projector($('#films'));
beam.tint(FILMS[0].light);
{
  const grid = $('[data-films]');
  FILMS.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'film'; b.setAttribute('role', 'listitem'); b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.innerHTML = `<canvas aria-hidden="true"></canvas><span class="f-tag"></span><span class="f-info"><h3></h3><p class="f-meta"></p></span>`;
    $('.f-tag', b).textContent = f.tag; $('h3', b).textContent = f.title; $('.f-meta', b).textContent = f.meta;
    b.addEventListener('click', () => { selectFilm(f); scrollTo($('#seats')); });
    b.addEventListener('pointerenter', () => beam.tint(f.light));
    b.addEventListener('pointerleave', () => beam.tint(booking.film.light));
    b.addEventListener('mousemove', (e) => { if (!fine || reduced) return; const r = b.getBoundingClientRect(); gsap.to(b, { rotateY: ((e.clientX - r.left) / r.width - .5) * 10, rotateX: -((e.clientY - r.top) / r.height - .5) * 10, transformPerspective: 800, duration: .4 }); });
    b.addEventListener('mouseleave', () => gsap.to(b, { rotateX: 0, rotateY: 0, duration: .6 }));
    grid.appendChild(b); f.el = b;
    posterPhoto(b, f);
  });
  const st = $('[data-showtimes]');
  TIMES.forEach((t) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', t === booking.time ? 'true' : 'false');
    b.addEventListener('click', () => { booking.time = t; $$('button', st).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); updateHallTitle(); });
    st.appendChild(b);
  });
}
function updateHallTitle() {
  $('[data-hall-film]').textContent = booking.film.title;
  $('[data-hall-time]').textContent = 'Tonight, ' + booking.time;
}
function selectFilm(f) {
  booking.film = f;
  FILMS.forEach((x) => x.el.setAttribute('aria-pressed', x === f ? 'true' : 'false'));
  hall && hall.setFilm(f.mode, f.light, f.screen);
  paintHallArt();
  beam.tint(f.light);
  updateHallTitle();
}

/* ---------- intro ---------- */
let intro = null;
{
  const steps = [0, 1, 2].map((i) => $$(`[data-step="${i}"]`));
  // the 4K establishing shot: a slow push-in toward the Kigali Universe sign, with a little mouse depth
  const photo = $('[data-intro-photo] img'), photoBox = $('[data-intro-photo]');
  let mx = 0, my = 0, pp = 0;
  const place = () => { const z = 1.04 + pp * .42; photo.style.transform = `translate(${-mx * 14}px,${-my * 10}px) scale(${z})`; photoBox.style.opacity = 1 - Math.min(1, Math.max(0, (pp - .74) / .08)); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; place(); }, { passive: true });
  // 3D: depth layers + drifting lights over the photo (falls back to the plain photo)
  // Kigali from the air at dusk, then down onto the rooftop with the big screen (both push in with depth)
  let gl = null;
  if (!reduced) try {
    const L = (n, focus, zoom) => ({ src: 'img/hd/' + n + '.webp', srcM: 'img/hd/' + n + '-m.webp', depth: 'img/hd/' + n + '-depth.png', focus, zoom });
    const dv = createDepthView(photoBox, { layers: [L('kigali-aerial', [.55, .62], 1.1), L('rooftop', [.62, .55], .8)], mobile, amount: .6, vignette: .25, className: 'intro-dv' });
    photoBox.classList.add('gl-on');
    // aerial photo (gentle push) → drone film flies down (scrubbed) → rooftop photo pushes in
    const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    gl = { setProgress: (p) => (p < .5 ? dv.setImage(0, sm(p, 0, .16) * .12) : dv.setImage(1, sm(p, .5, .74) * .8)), start: dv.start, stop: dv.stop };
  } catch (e) { console.warn(e); }
  intro = { setProgress(p) { pp = p; place(); gl && gl.setProgress(p); }, start() { gl && gl.start(); }, stop() { gl && gl.stop(); } };
  place(); intro.start();
  // drone film between the two photos: starts on the aerial, ends on the rooftop, scrubbed by scroll
  const drone = $('[data-intro-drone]');
  let droneSet = false, dWant = 0, dBusy = false;
  const loadDrone = () => { if (droneSet || reduced) return; droneSet = true; drone.preload = 'auto'; drone.src = mobile ? (window.tvRatio ? 'media/drone-scrub-t.mp4' : 'media/drone-scrub-m.mp4') : 'media/drone-scrub.mp4'; prime(drone, () => { dBusy = false; dSeek(); }); };
  const dSeek = () => { if (dBusy || !drone.duration) return; const t = dWant * (drone.duration - .05); if (Math.abs(drone.currentTime - t) < .02) return; dBusy = true; drone.currentTime = t; };
  drone.addEventListener('seeked', () => { dBusy = false; dSeek(); });
  drone.addEventListener('loadedmetadata', dSeek);
  const droneAt = (p) => { if (p > .02) loadDrone(); const a = Math.min(1, Math.max(0, (p - .13) / .04)) * (1 - Math.min(1, Math.max(0, (p - .49) / .03))); drone.style.opacity = a; dWant = Math.min(1, Math.max(0, (p - .16) / .32)); dSeek(); };
  if (document.readyState === 'complete') setTimeout(loadDrone, 600); else addEventListener('load', () => setTimeout(loadDrone, 600), { once: true });
  // real arrival footage: fades in over the 3D fly-in, scrubbed by scroll
  const vid = $('[data-intro-video]');
  // the arrival film starts loading once the page has opened (not before the first screen)
  let vidSet = false;
  const loadVid = () => { if (vidSet || reduced) return; vidSet = true; vid.preload = 'auto'; vid.src = mobile ? (window.tvRatio ? 'media/arrive-scrub-t.mp4' : 'media/arrive-scrub-m.mp4') : 'media/arrive-scrub.mp4'; prime(vid, () => { busy = false; seek(); }); };
  if (document.readyState === 'complete') setTimeout(loadVid, 1200); else addEventListener('load', () => setTimeout(loadVid, 1200), { once: true });
  let want = 0, busy = false;
  const seek = () => { if (busy || !vid.duration) return; const t = want * (vid.duration - .05); if (Math.abs(vid.currentTime - t) < .02) return; busy = true; vid.currentTime = t; };
  vid.addEventListener('seeked', () => { busy = false; seek(); });
  vid.addEventListener('loadedmetadata', seek);
  const ssv = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const videoAt = (p) => { if (p > .2) loadVid(); vid.style.opacity = ssv(p, .68, .8); want = ssv(p, .7, .99); seek(); };
  gsap.set([...steps[1], ...steps[2]], { autoAlpha: 0, y: 40 });
  if (reduced) {
    intro && intro.setProgress(.98); vid.poster = 'media/arrive-end.jpg'; vid.removeAttribute('src'); vid.style.opacity = 1;
    gsap.set([...steps[0], ...steps[1]], { autoAlpha: 0 }); gsap.set(steps[2], { autoAlpha: 1, y: 0 });
  } else {
    gsap.from(steps[0], { autoAlpha: 0, y: 50, duration: 1.2, stagger: .12, ease: 'power3.out', delay: .2 });
    const tl = gsap.timeline({ scrollTrigger: { trigger: '[data-intro]', start: 'top top', end: 'bottom bottom', scrub: true,
      onUpdate: (s) => { intro && intro.setProgress(s.progress); droneAt(s.progress); videoAt(s.progress); $('[data-intro-bar]').style.transform = `scaleX(${s.progress})`; } } });
    tl.to(steps[0], { autoAlpha: 0, y: -40, stagger: .03, duration: .12 }, .18)
      .to('[data-cue]', { autoAlpha: 0, duration: .1 }, .1)
      .to(steps[1], { autoAlpha: 1, y: 0, duration: .12 }, .34)
      .to(steps[1], { autoAlpha: 0, y: -40, duration: .1 }, .62)
      .to(steps[2], { autoAlpha: 1, y: 0, duration: .12 }, .76)
      .to('.intro-shade', { opacity: 1.4, duration: .2 }, .8);
    ScrollTrigger.create({ trigger: '[data-intro]', start: 'top bottom', end: 'bottom top', onToggle: (s) => intro && (s.isActive ? intro.start() : intro.stop()) });
  }
}

/* ---------- visit: looping arrival clip, loaded near the viewport ---------- */
{
  const v = $('[data-visit-video]');
  if (!reduced) ScrollTrigger.create({ trigger: '#visit', start: 'top 150%', end: 'bottom top',
    onToggle: (s) => { if (s.isActive) { if (!v.src) v.src = mobile ? (window.tvRatio ? 'media/arrive-loop-t.mp4' : 'media/arrive-loop-m.mp4') : 'media/arrive-loop.mp4'; v.play().catch(() => {}); } else v.pause(); } });
}

/* ---------- hall ---------- */
let hall = null;
const panel = {
  seat: $('[data-pick-seat]'), meta: $('[data-pick-meta]'), back: $('[data-back]'), book: $('[data-book]'), food: $('[data-food]'), hint: $('[data-hint]')
};
function seatLabel(s) { return `Row ${s.row} · Seat ${s.num}`; }
function onHover(s) {
  if (booking.seat) return;
  if (s && !s.booked) { panel.seat.textContent = seatLabel(s); panel.meta.textContent = `${TIERS[s.tier].name} · ${rwf(TIERS[s.tier].price)} · tap to sit here`; }
  else if (s && s.booked) { panel.seat.textContent = seatLabel(s); panel.meta.textContent = 'Already taken'; }
  else if (onTV) { panel.seat.textContent = 'Pick where to sit'; panel.meta.textContent = 'Choose Front, Middle or Recliners. Press it again for another seat.'; }
  else { panel.seat.textContent = 'Tap any red seat'; panel.meta.textContent = "You'll see the screen from that exact spot."; }
}
function onSelect(s) {
  booking.seat = s; booking.food = null;
  panel.seat.textContent = seatLabel(s);
  panel.meta.textContent = `${TIERS[s.tier].name} · ${rwf(TIERS[s.tier].price)} · this is your view`;
  panel.back.disabled = panel.book.disabled = panel.food.disabled = false;
  panel.hint.classList.add('show'); setTimeout(() => panel.hint.classList.remove('show'), 3200);
  $('[data-lights]').setAttribute('aria-pressed', 'true');
}
function initHall() {
  if (hall) return;
  try {
    hall = createHall($('[data-hall-canvas]'), { mobile, onHover, onSelect });
  } catch (e) { $('[data-hall-loading]').textContent = 'Your browser could not start 3D. Try Chrome or Safari.'; return; }
  hall.setFilm(booking.film.mode, booking.film.light, booking.film.screen);
  $('[data-hall-loading]').classList.add('done');
  const free = hall.seats.length;
  $('[data-seats]').dataset.count = free;
  ScrollTrigger.create({ trigger: '#seats', start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? hall.start() : hall.stop()) });
  if (ScrollTrigger.isInViewport && ScrollTrigger.isInViewport('#seats')) hall.start();
}
// the real hall photo comes first (depth push-in on scroll, tonight's film on its screen);
// tapping it fades into the 3D hall where the camera flies to your seat
const hallPhoto = $('[data-hall-photo]');
let hallDV = null, hallOpen = false;
function paintHallArt() {
  const cv = $('[data-hp-art]'); if (!cv) return;
  const f = booking.film, w = cv.width = 1200, h = cv.height = 420, g = cv.getContext('2d');
  const c = '#' + f.light.toString(16).padStart(6, '0');
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b0710'); gr.addColorStop(.55, c); gr.addColorStop(1, '#120a08');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const rg = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .6); rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,.4)');
  g.fillStyle = rg; g.fillRect(0, 0, w, h);
  if (f.screen) {
    // the film's own poster, uncropped, on a soft blurred copy of itself
    const im = new Image(); im.onload = () => {
      if (booking.film !== f) return;
      const r = im.width / im.height;
      g.filter = 'blur(28px) brightness(.55)'; g.drawImage(im, -40, -h * .9, w + 80, (w + 80) / r); g.filter = 'none';
      const ph = h * .84, pw = ph * r;
      g.filter = 'brightness(1.3)'; g.drawImage(im, (w - pw) / 2, h * .04, pw, ph); g.filter = 'none';
    };
    im.src = f.poster2d; return;
  }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '400 26px Inter, sans-serif'; g.fillText('NOW SHOWING · HALL 1 · ' + booking.time, w / 2, h * .26);
  let size = 120; g.font = `400 ${size}px Anton, Impact, sans-serif`;
  while (g.measureText(f.title.toUpperCase()).width > w * .86 && size > 40) { size -= 6; g.font = `400 ${size}px Anton, Impact, sans-serif`; }
  g.fillText(f.title.toUpperCase(), w / 2, h * .56);
}
function placeHallScreen() {
  if (!hallDV || hallOpen) return;
  const [x0, y0] = hallDV.project(0, 1, 0), [x1, y1] = hallDV.project(1, 0, 0);
  const el = $('.hp-screen'); el.style.left = x0 + 'px'; el.style.top = y0 + 'px'; el.style.width = (x1 - x0) + 'px'; el.style.height = (y1 - y0) + 'px';
}
function initHallPhoto() {
  if (hallDV || !hallPhoto) return;
  const b = 'img/hd/cinema-hall';
  hallDV = createDepthView(hallPhoto, { layers: [{ src: b + '.webp', srcM: b + '-m.webp', depth: b + '-depth.png', focus: [.5, .66] }], mobile, amount: .6, vignette: .2, className: 'hp-dv' });
  paintHallArt(); document.fonts && document.fonts.ready.then(paintHallArt);
  ScrollTrigger.create({ trigger: '#seats', start: 'top bottom', end: 'top top', onUpdate: (s) => { hallDV.setZoom(s.progress * .75); placeHallScreen(); } });
  gsap.ticker.add(placeHallScreen); addEventListener('resize', placeHallScreen);
}
function openHall() {
  if (hallOpen || !hallPhoto) return; hallOpen = true;
  hallPhoto.classList.add('gone'); gsap.ticker.remove(placeHallScreen);
  setTimeout(() => { hallDV && hallDV.stop(); }, 1200);
}
if (hallPhoto) {
  hallPhoto.addEventListener('click', openHall);
  $$('[data-tier], [data-lights]').forEach((b) => b.addEventListener('click', openHall));
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { initHallPhoto(); io.disconnect(); } }, { rootMargin: '150% 0px' }).observe($('#seats'));
}
// build the hall when it gets near
new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { initHall(); io.disconnect(); } }, { rootMargin: '120% 0px' }).observe($('#seats'));

panel.back.addEventListener('click', () => {
  booking.seat = null; hall.overview();
  panel.back.disabled = panel.book.disabled = panel.food.disabled = true;
  onHover(null); $('[data-lights]').setAttribute('aria-pressed', 'false');
});
// Lights off: the projector comes on, the picture grows across the screen and the official trailer plays
const hallTrailer = (() => {
  const box = document.createElement('div'); box.className = 'hall-trailer'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div class="ht-in"><div class="ht-flash"></div></div>';
  $('.hall').appendChild(box);
  const inner = $('.ht-in', box), BW = 1175, BH = 500; // 2.35:1, like the hall screen
  let fr = null, on = false;
  // homography: rectangle (0,0)-(BW,BH) onto quad q
  function fit(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    const m = [a / BW, d / BW, 0, g / BW, b / BH, e / BH, 0, h / BH, 0, 0, 1, 0, x0, y0, 0, 1];
    box.style.transform = `matrix3d(${m.map((v) => +v.toFixed(8)).join(',')})`;
  }
  const tick = () => { if (hall && on) { const q = hall.screenQuad(); if (q.every((p) => p[2] < 1)) fit(q); } };
  function start() {
    if (on || !hall) return; on = true; tick(); gsap.ticker.add(tick);
    box.classList.add('on');
    gsap.fromTo(inner, { scaleX: .02, scaleY: .006, opacity: 0 }, { scaleX: 1, scaleY: 1, opacity: 1, duration: reduced ? .01 : 1.6, delay: reduced ? 0 : .9, ease: 'expo.out' });
    gsap.fromTo($('.ht-flash', box), { opacity: 1 }, { opacity: 0, duration: reduced ? .01 : 2.4, delay: reduced ? 0 : 1.2, ease: 'power2.out' });
    setTimeout(() => {
      if (!on || fr) return;
      fr = document.createElement('iframe'); fr.title = 'Avengers: Doomsday official trailer';
      fr.allow = 'autoplay; encrypted-media; picture-in-picture'; fr.referrerPolicy = 'strict-origin-when-cross-origin';
      fr.src = 'https://www.youtube-nocookie.com/embed/AVjdUMbaEsA?autoplay=1&mute=1&playsinline=1&rel=0&controls=0&modestbranding=1&loop=1&playlist=AVjdUMbaEsA';
      inner.prepend(fr);
    }, reduced ? 0 : 1000);
  }
  function stop() {
    if (!on) return; on = false; box.classList.remove('on'); gsap.ticker.remove(tick);
    gsap.to(inner, { opacity: 0, scaleY: .006, duration: .5, ease: 'power2.in', onComplete: () => { if (!on && fr) { fr.remove(); fr = null; } } });
  }
  // follow the Lights button however it gets pressed (button, sitting down, other seats)
  new MutationObserver(() => ($('[data-lights]').getAttribute('aria-pressed') === 'true' ? start() : stop())).observe($('[data-lights]'), { attributes: true, attributeFilter: ['aria-pressed'] });
  ScrollTrigger.create({ trigger: '#seats', start: 'top bottom', end: 'bottom top', onLeave: stop, onLeaveBack: stop,
    onEnter: () => $('[data-lights]').getAttribute('aria-pressed') === 'true' && start(), onEnterBack: () => $('[data-lights]').getAttribute('aria-pressed') === 'true' && start() });
  return { start, stop };
})();
$('[data-lights]').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
  hall && hall.setLights(!on);
});
const onTV = document.documentElement.classList.contains('tv'); // see js/tv.js
if (onTV) { panel.seat.textContent = 'Pick where to sit'; panel.meta.textContent = 'Choose Front, Middle or Recliners. Press it again for another seat.'; }
$$('[data-tier]').forEach((b) => b.addEventListener('click', () => {
  if (onTV && hall) { $$('[data-tier]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); hall.setTier(b.dataset.tier); hall.take(b.dataset.tier); return; }
  const on = b.getAttribute('aria-pressed') !== 'true';
  $$('[data-tier]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (booking.seat) panel.back.click();
  hall && hall.setTier(on ? b.dataset.tier : null);
}));

/* ---------- dialogs ---------- */
function openDlg(d) { d.showModal(); lenis && lenis.stop(); }
function closeDlg(d) { d.close(); lenis && lenis.start(); }

/* food */
const MENU = [
  { id: 'pop', em: '🍿', name: 'Popcorn, salted or caramel', note: 'Large tub', price: 3000 },
  { id: 'bro', em: '🍢', name: 'Beef brochettes', note: '2 skewers with chips', price: 6000 },
  { id: 'sam', em: '🥟', name: 'Samosas', note: '3 pieces, beef or veg', price: 2500 },
  { id: 'piz', em: '🍕', name: 'Flatbread pizza', note: 'Cut into 6, easy in the dark', price: 8000 },
  { id: 'jui', em: '🧃', name: 'Fresh passion juice', note: '500 ml', price: 2000 },
  { id: 'cof', em: '☕', name: 'Rwandan coffee', note: 'Hot, with a lid', price: 1500 }
];
const cart = {};
const foodDlg = $('[data-food-dlg]');
{
  const ul = $('[data-menu]');
  const pop = popcorn(foodDlg);
  MENU.forEach((m) => {
    cart[m.id] = 0;
    const li = document.createElement('li');
    li.innerHTML = `<span class="em" aria-hidden="true"></span><span><b></b><small></small></span><span class="qty"><button type="button" aria-label="Remove one">−</button><output>0</output><button type="button" aria-label="Add one">+</button></span>`;
    $('.em', li).textContent = m.em; $('b', li).textContent = m.name; $('small', li).textContent = `${m.note} · ${rwf(m.price)}`;
    const [minus, plus] = $$('button', li), out = $('output', li);
    const set = (n) => { cart[m.id] = Math.max(0, Math.min(9, n)); out.textContent = cart[m.id]; li.classList.toggle('has', cart[m.id] > 0); total(); };
    minus.addEventListener('click', () => set(cart[m.id] - 1)); plus.addEventListener('click', () => { set(cart[m.id] + 1); pop(plus); });
    ul.appendChild(li);
  });
  $$('[data-when]').forEach((b) => b.addEventListener('click', () => $$('[data-when]').forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false'))));
}
function total() {
  const t = MENU.reduce((a, m) => a + cart[m.id] * m.price, 0);
  $('[data-food-total]').textContent = rwf(t); $('[data-food-send]').disabled = t === 0; return t;
}
panel.food.addEventListener('click', () => {
  $('[data-food-seat]').textContent = `Row ${booking.seat.row}, Seat ${booking.seat.num}`;
  $('.food', foodDlg).hidden = false; $('[data-track]').hidden = true; openDlg(foodDlg);
});
$$('[data-food-close]').forEach((b) => b.addEventListener('click', () => closeDlg(foodDlg)));
$('[data-food-send]').addEventListener('click', () => {
  const items = MENU.filter((m) => cart[m.id]).map((m) => `${cart[m.id]}× ${m.name.split(',')[0]}`);
  const when = $('[data-when][aria-checked="true"]').dataset.when;
  booking.food = { items, total: total(), when };
  $('[data-track-no]').textContent = '#' + Math.floor(1000 + Math.random() * 8999);
  $('.food', foodDlg).hidden = true; $('[data-track]').hidden = false;
  const lis = $$('[data-st]'); lis.forEach((l) => l.classList.remove('on')); lis[0].classList.add('on');
  $('[data-track-title]').textContent = when === 'Right now' ? 'On its way to your seat' : `Coming ${when.toLowerCase()}`;
  // watch it arrive in the hall
  setTimeout(() => {
    closeDlg(foodDlg);
    hall.deliver(booking.seat, (n) => { lis.forEach((l, i) => l.classList.toggle('on', i <= n)); if (n === 3) { panel.meta.textContent = `Food delivered to ${seatLabel(booking.seat)}. Enjoy the film.`; } });
    panel.meta.textContent = 'Watch your order come up the aisle…';
  }, 1400);
});

/* ticket */
const ticketDlg = $('[data-ticket]');
panel.book.addEventListener('click', () => {
  const s = booking.seat, f = booking.film, price = TIERS[s.tier].price;
  const d = new Date(); const date = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const code = 'INY-' + f.id.slice(0, 3).toUpperCase() + '-' + s.row + String(s.num).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  $('[data-t-film]').textContent = f.title; $('[data-t-date]').textContent = date; $('[data-t-time]').textContent = booking.time;
  $('[data-t-row]').textContent = s.row; $('[data-t-seat]').textContent = s.num; $('[data-t-price]').textContent = rwf(price);
  $('[data-t-code]').textContent = code;
  const foodLine = $('[data-t-food]');
  if (booking.food) { foodLine.hidden = false; foodLine.textContent = `Food: ${booking.food.items.join(', ')} (${rwf(booking.food.total)}), ${booking.food.when.toLowerCase()}`; } else foodLine.hidden = true;
  const qr = qrcode(0, 'M'); qr.addData(`${code}|${f.title}|${date} ${booking.time}|Hall 1|Row ${s.row} Seat ${s.num}`); qr.make();
  $('[data-t-qr]').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  booking.qr = qr; booking.code = code; booking.date = date;
  openDlg(ticketDlg);
  if (!reduced) {
    gsap.fromTo('[data-ticket-card]', { y: 80, rotateX: 40, autoAlpha: 0 }, { y: 0, rotateX: 0, autoAlpha: 1, duration: 1, ease: 'power3.out', transformPerspective: 900 });
    gsap.fromTo('.t-stamp', { scale: 2.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .35, delay: .9, ease: 'back.out(3)' });
  } else gsap.set('.t-stamp', { autoAlpha: 1 });
});
$('[data-close]').addEventListener('click', () => { closeDlg(ticketDlg); panel.back.click(); });
ticketDlg.addEventListener('close', () => lenis && lenis.start());
foodDlg.addEventListener('close', () => lenis && lenis.start());
$('[data-save]').addEventListener('click', () => {
  const s = booking.seat, f = booking.film, c = document.createElement('canvas'); c.width = 1200; c.height = 520;
  const g = c.getContext('2d');
  g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, 1200, 520);
  g.fillStyle = '#7a7468'; g.font = '600 20px Inter, sans-serif'; g.fillText('UMUCYO · KIGALI UNIVERSE', 50, 70);
  g.fillStyle = '#a3121f'; g.font = '84px Anton, Impact, sans-serif'; g.fillText(f.title.toUpperCase(), 50, 170, 820);
  const cells = [['DATE', booking.date], ['TIME', booking.time], ['HALL', '1'], ['ROW', s.row], ['SEAT', String(s.num)], ['PRICE', rwf(TIERS[s.tier].price)]];
  cells.forEach(([k, v], i) => { const x = 50 + (i % 3) * 270, y = 250 + Math.floor(i / 3) * 100; g.fillStyle = '#7a7468'; g.font = '600 16px Inter, sans-serif'; g.fillText(k, x, y); g.fillStyle = '#141210'; g.font = '800 34px Inter, sans-serif'; g.fillText(v, x, y + 42); });
  if (booking.food) { g.fillStyle = '#4b463d'; g.font = '18px Inter, sans-serif'; g.fillText(('Food: ' + booking.food.items.join(', ')).slice(0, 90), 50, 480); }
  g.setLineDash([10, 10]); g.strokeStyle = '#cfc7b4'; g.lineWidth = 3; g.beginPath(); g.moveTo(900, 0); g.lineTo(900, 520); g.stroke();
  const n = booking.qr.getModuleCount(), cs = Math.floor(240 / n), ox = 1050 - (n * cs) / 2, oy = 120;
  g.fillStyle = '#141210'; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (booking.qr.isDark(r, q)) g.fillRect(ox + q * cs, oy + r * cs, cs, cs);
  g.font = '600 16px Inter, sans-serif'; g.textAlign = 'center'; g.fillText(booking.code, 1050, 420);
  c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `umucyo-ticket-${s.row}${s.num}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
});

/* ---------- scroll-lit text, counters, cards, cursor ---------- */
{
  const p = $('[data-lit]'); const words = p.textContent.split(' ');
  p.textContent = '';
  words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'w' + (/Umucyo|seat|dark\.?$/.test(w) ? ' g' : ''); s.textContent = w + ' '; p.appendChild(s); });
  const spans = $$('.w', p);
  if (reduced) spans.forEach((s) => s.classList.add('on'));
  else ScrollTrigger.create({ trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: (st) => { const n = Math.round(st.progress * spans.length); spans.forEach((s, i) => s.classList.toggle('on', i < n)); } });
}
$$('[data-count]').forEach((el) => {
  ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => {
    const to = +el.dataset.count || +(el.dataset.count = hall ? hall.seats.length : 168);
    const o = { v: to > 2000 ? 2000 : 0 };
    gsap.to(o, { v: to, duration: reduced ? 0 : 1.6, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(o.v)) });
  } });
});
if (!reduced) {
  $$('.cards .card').forEach((c, i) => gsap.from(c, { y: 60, autoAlpha: 0, duration: 1, delay: i * .08, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 88%' } }));
  gsap.from('.sec-head > *', { y: 40, autoAlpha: 0, stagger: .1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.sec-head', start: 'top 85%' } });
  gsap.from('.film', { y: 80, autoAlpha: 0, stagger: .08, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.film-grid', start: 'top 85%' } });
}
if (fine && !reduced) {
  $$('.tilt').forEach((c) => {
    c.addEventListener('mousemove', (e) => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
      gsap.to(c, { rotateY: (x - .5) * 8, rotateX: -(y - .5) * 8, transformPerspective: 900, duration: .4 }); });
    c.addEventListener('mouseleave', () => gsap.to(c, { rotateX: 0, rotateY: 0, duration: .6 }));
  });
  $$('.magnetic').forEach((b) => {
    b.addEventListener('mousemove', (e) => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .25, y: (e.clientY - r.top - r.height / 2) * .35, duration: .3 }); });
    b.addEventListener('mouseleave', () => gsap.to(b, { x: 0, y: 0, duration: .5, ease: 'elastic.out(1,.4)' }));
  });
  const cur = $('.cursor'); const xTo = gsap.quickTo(cur, 'x', { duration: .25 }), yTo = gsap.quickTo(cur, 'y', { duration: .25 });
  addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('big', !!e.target.closest('a,button,.film')));
}
updateHallTitle();

/* peak kit: loader, curtain jumps, section wipes, cursor, magnetic, progress ring, F for full view */
initKit({ lenis: () => lenis, cursor: false, magnetic: '.btn:not(.magnetic)', topLabel: 'Umucyo', menuExtra: [['#trailer', 'Trailer'], ['#contact', 'Contact']] });

/* walk-inside film between the films and the 3D hall; the lights go down at the end */
scrubFilm(document.querySelector('section[data-film]'), { src: 'media/inside-scrub.mp4', srcMobile: 'media/inside-scrub-m.mp4', flash: '#07080c', steps: [[0, .3], [.3, .62], [.62, .92]] });

/* Hall 1: the official Avengers: Doomsday trailer on the big screen (Marvel Entertainment, YouTube) */
{
  const sec = $('[data-trailer]');
  if (sec) {
    try { projector(sec, 0xd8503c); } catch (e) { console.warn(e); }
    const box = $('[data-yt]', sec), btn = $('[data-yt-play]', sec);
    const ID = 'AVjdUMbaEsA';
    let fr = null;
    const cmd = (func) => fr && fr.contentWindow && fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube-nocookie.com');
    const mount = (auto) => {
      if (fr) return;
      fr = document.createElement('iframe');
      fr.title = 'Avengers: Doomsday official trailer';
      fr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      fr.allowFullscreen = true; fr.referrerPolicy = 'strict-origin-when-cross-origin';
      fr.src = `https://www.youtube-nocookie.com/embed/${ID}?autoplay=${auto ? 1 : 0}&mute=1&playsinline=1&rel=0&enablejsapi=1`;
      btn.remove(); box.append(fr);
    };
    btn.addEventListener('click', () => { mount(true); });
    // once you scroll away from the player, give the keyboard back to the page (so F works again)
    addEventListener('scroll', () => { const f = document.activeElement; if (f && f.tagName === 'IFRAME') { f.blur(); window.focus(); } }, { passive: true });
    // starts by itself (muted) when you reach the hall, pauses when you leave
    if (!reduced) ScrollTrigger.create({ trigger: sec, start: 'top 45%', end: 'bottom 30%',
      onEnter: () => (fr ? cmd('playVideo') : mount(true)), onEnterBack: () => fr && cmd('playVideo'),
      onLeave: () => cmd('pauseVideo'), onLeaveBack: () => cmd('pauseVideo') });
  }
}

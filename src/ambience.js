// Cinema mood: a projector beam with floating dust over the films, page tint per film, popcorn bursts.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export function projector(section, color) {
  const cv = document.createElement('canvas'); cv.className = 'beam'; cv.setAttribute('aria-hidden', 'true');
  section.prepend(cv);
  const g = cv.getContext('2d');
  const c0 = color ? [(color >> 16) & 255, (color >> 8) & 255, color & 255] : [163, 123, 255];
  let W = 0, H = 0, dpr = 1, tint = [...c0], target = [...c0], mx = .5, sx = .5, on = false, raf = 0;
  const dust = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, v: Math.random() * .2 + .05, ph: Math.random() * 6 }));
  const size = () => { dpr = Math.min(devicePixelRatio, 1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  section.addEventListener('pointermove', (e) => { const r = section.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; });
  function draw(t) {
    for (let i = 0; i < 3; i++) tint[i] += (target[i] - tint[i]) * .05;
    sx += (mx - sx) * .03;
    const [r, gg, b] = tint.map((v) => v | 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const ox = W * (.5 + (sx - .5) * .25), oy = -20, spread = W * .55, aim = W * (.5 + (sx - .5) * .6);
    g.globalCompositeOperation = 'lighter';
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(${r},${gg},${b},.28)`); grad.addColorStop(.6, `rgba(${r},${gg},${b},.07)`); grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    for (let k = 0; k < 3; k++) {
      const w = spread * (1 - k * .28);
      g.beginPath(); g.moveTo(ox - 6, oy); g.lineTo(aim - w / 2, H); g.lineTo(aim + w / 2, H); g.lineTo(ox + 6, oy); g.closePath();
      g.fillStyle = grad; g.globalAlpha = .5 + k * .2 + .08 * Math.sin(t * .002 + k); g.fill();
    }
    g.globalAlpha = 1;
    dust.forEach((d) => {
      d.y -= d.v * .0006 * 16; d.x += Math.sin(t * .0004 + d.ph) * .0003;
      if (d.y < 0) { d.y = 1; d.x = Math.random(); }
      const px = d.x * W, py = d.y * H;
      const cx = ox + (aim - ox) * (py - oy) / (H - oy), half = 6 + (spread / 2) * (py - oy) / (H - oy);
      const inBeam = Math.max(0, 1 - Math.abs(px - cx) / half);
      const a = .08 + inBeam * .75 * d.z;
      g.fillStyle = `rgba(${Math.min(255, r + 90)},${Math.min(255, gg + 90)},${Math.min(255, b + 90)},${a})`;
      g.beginPath(); g.arc(px, py, (.6 + d.z * 1.6), 0, 7); g.fill();
    });
    g.globalCompositeOperation = 'source-over';
    if (on) raf = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([e]) => { on = e.isIntersecting && !reduced; if (on) raf = requestAnimationFrame(draw); else cancelAnimationFrame(raf); }).observe(section);
  if (reduced) requestAnimationFrame(draw);
  return {
    tint(n) {
      target = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      section.style.setProperty('--tint', hex(n));
      document.documentElement.style.setProperty('--film-tint', hex(n));
    }
  };
}

export function popcorn(host) {
  if (reduced) return () => {};
  const cv = document.createElement('canvas'); cv.className = 'popcorn'; cv.setAttribute('aria-hidden', 'true'); host.append(cv);
  const g = cv.getContext('2d'); let bits = [], raf = 0, last = 0;
  function kernel(x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#fff3d6';
    for (let i = 0; i < 5; i++) { const a = i * 1.256; g.beginPath(); g.arc(Math.cos(a) * s * .45, Math.sin(a) * s * .45, s * .55, 0, 7); g.fill(); }
    g.fillStyle = '#f5b51b'; g.beginPath(); g.arc(s * .15, s * .2, s * .28, 0, 7); g.fill();
    g.restore();
  }
  function step(t) {
    const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
    g.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter((b) => b.life > 0);
    bits.forEach((b) => { b.vy += 1400 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.life -= dt; g.globalAlpha = Math.min(1, b.life * 2); kernel(b.x, b.y, b.s, b.r); });
    g.globalAlpha = 1;
    if (bits.length) raf = requestAnimationFrame(step); else raf = 0;
  }
  return (fromEl) => {
    const r = fromEl.getBoundingClientRect();
    cv.width = innerWidth; cv.height = innerHeight;
    for (let i = 0; i < 16; i++) bits.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, vx: (Math.random() - .5) * 520, vy: -420 - Math.random() * 520, r: Math.random() * 6, vr: (Math.random() - .5) * 10, s: 5 + Math.random() * 5, life: 1.1 + Math.random() * .4 });
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  };
}

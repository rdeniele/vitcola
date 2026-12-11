/* =========================================================
   Vi+Cola — scroll engine
   GSAP + ScrollTrigger + Lenis, liquid drawn on a 2D canvas
   ========================================================= */
gsap.registerPlugin(ScrollTrigger);

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const vw = () => window.innerWidth;
const vh = () => window.innerHeight;
// phones, and tablets held upright, get the stacked layout
const isMobile = () => innerWidth <= 900 || (innerWidth <= 1180 && innerHeight > innerWidth * 1.15);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* =========================================================
   LIQUID
   ========================================================= */
// every variation is cola inside, so the liquid is always cola; only the scene's mood colour changes
const COLA = { r: 86, g: 36, b: 12 };
// the cola stays cola; each flavour only adds a light tint of its theme colour (mostly near the surface)
const COLORS = {
  // w = how strongly the flavour colour takes over the cola (glow is the reference mix)
  strength: { tr: 247, tg: 135, tb: 30,  w: 1.3 },   // vitamin orange, a bit stronger
  recovery: { tr: 28,  tg: 200, tb: 190, w: 1.75 },  // blue-green dominant, a hint of cola
  glow:     { tr: 232, tg: 69,  tb: 122, w: 1 },
};
const liq = { level: 0.3, intro: 1, alpha: 0.7, amp: 1, ...COLA, ...COLORS.strength };
const mixC = (k, a0) => { const amt = Math.min(0.92, a0 * (liq.w ?? 1)); return [liq.r * k + (liq.tr - liq.r * k) * amt, liq.g * k + (liq.tg - liq.g * k) * amt, liq.b * k + (liq.tb - liq.b * k) * amt].map(v => Math.max(0, Math.min(255, v)) | 0).join(','); };
const canvas = $('#liquid');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, bubbles = [];

function sizeCanvas() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function newBubble(x, y, burst = false) {
  return {
    x: x ?? Math.random() * W,
    y: y ?? H + Math.random() * H * 0.4,
    r: burst ? 2 + Math.random() * 7 : 1 + Math.random() * 4,
    v: burst ? 2.5 + Math.random() * 4 : 0.4 + Math.random() * 1.3,
    vx: burst ? (Math.random() - 0.5) * 6 : 0,
    w: Math.random() * Math.PI * 2,
    burst,
  };
}
function initBubbles() { bubbles = Array.from({ length: isMobile() ? 40 : 80 }, () => newBubble(undefined, Math.random() * H + H * 0.3)); }
sizeCanvas(); initBubbles();
window.addEventListener('resize', () => { sizeCanvas(); });

let velAmp = 0, t0 = performance.now();
lenis.on('scroll', e => { velAmp = Math.min(Math.abs(e.velocity) / 14, 3); });

function surfaceY(x, t, phase = 0) {
  const lvl = liq.level * (0.15 + 0.85 * liq.intro);
  const y0 = H * (1 - lvl);
  const A = (9 + velAmp * 9) * liq.amp;
  return y0 + Math.sin(x * 0.007 + t * 1.3 + phase) * A + Math.sin(x * 0.019 - t * 1.7 + phase * 2) * A * 0.45 + rippleAt(x);
}

/* SPLASHES: a crater + rings in the surface, and cola drops thrown into the air */
let drops = [], ripples = [], nowS = 0;
function rippleAt(x) {
  let d = 0;
  for (const r of ripples) {
    const dt = nowS - r.t, dx = x - r.x, w = 50 + dt * 300;
    d += r.amp * Math.exp(-dt * 1.7) * Math.cos(dx * 0.045 - dt * 9) * Math.exp(-(dx * dx) / (2 * w * w));
  }
  return d;
}
function splash(x, power = 1, spread = 70) {
  if (reduced) return;
  const y = surfaceY(x, nowS);
  const n = Math.round((isMobile() ? 34 : 64) * power);
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    drops.push({
      x: x + side * (spread * 0.25 + Math.random() * spread * 0.75), y: y + 2,
      vx: side * (0.6 + Math.random() * 4.6) * power, vy: -(5 + Math.random() * 12) * power,
      r: 1.5 + Math.random() * 4.5,
    });
  }
  ripples.push({ x, t: nowS, amp: 24 * power });
  liq.amp = Math.max(liq.amp, 1.8);
}
function drawDrops() {
  ripples = ripples.filter(r => nowS - r.t < 2.6);
  const k = Math.min(gsap.ticker.deltaRatio(60), 3);   // same speed at any frame rate
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy += 0.38 * k; d.x += d.vx * k; d.y += d.vy * k;
    if ((d.vy > 0 && d.y > surfaceY(d.x, nowS) + 3) || d.y > H + 20) { drops.splice(i, 1); continue; }
    const sp = Math.hypot(d.vx, d.vy);
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.vy, d.vx));
    ctx.beginPath(); ctx.ellipse(0, 0, d.r * (1 + sp * 0.07), d.r, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${mixC(1.25, 0.22)},.95)`; ctx.fill();
    ctx.beginPath(); ctx.arc(d.r * 0.3, -d.r * 0.35, d.r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
    ctx.restore();
  }
}
function drawLiquid() {
  const t = (performance.now() - t0) / 1000;
  nowS = t;
  velAmp *= 0.95;
  liq.amp += (1 - liq.amp) * 0.03;
  ctx.clearRect(0, 0, W, H);
  const lvl = liq.level * (0.15 + 0.85 * liq.intro);
  const cover = gsap.utils.clamp(0, 1, (lvl - 0.82) / 0.25);
  const a = liq.alpha + (1 - liq.alpha) * cover;
  const step = 16;

  // back wave
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, surfaceY(x, t * 0.8, 2.1) - 14);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = `rgba(${mixC(0.7, 0.5)},${a * 0.55})`;   // back wave: mostly flavour colour
  ctx.fill();

  // front wave
  ctx.beginPath(); ctx.moveTo(0, H);
  let top = H;
  for (let x = 0; x <= W + step; x += step) { const y = surfaceY(x, t); top = Math.min(top, y); ctx.lineTo(x, y); }
  ctx.lineTo(W, H); ctx.closePath();
  const grd = ctx.createLinearGradient(0, Math.max(top, 0), 0, H);
  // flavour colour at the surface, melting into deep cola below
  grd.addColorStop(0, `rgba(${mixC(1.2, 0.62)},${a})`);
  grd.addColorStop(0.22, `rgba(${mixC(1, 0.34)},${a})`);
  grd.addColorStop(0.55, `rgba(${mixC(0.8, 0.12)},${Math.min(1, a + 0.1)})`);
  grd.addColorStop(1, `rgba(${mixC(0.45, 0.03)},${Math.min(1, a + 0.25)})`);
  ctx.fillStyle = grd; ctx.fill();

  // surface highlight
  ctx.beginPath();
  for (let x = 0; x <= W + step; x += step) { const y = surfaceY(x, t) + 1; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.strokeStyle = `rgba(${mixC(2.4, 0.45)},.55)`; ctx.lineWidth = 2; ctx.stroke();

  // bubbles
  ctx.lineWidth = 1.2;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const bb = bubbles[i];
    bb.y -= bb.v; bb.w += 0.05; bb.x += Math.sin(bb.w) * 0.4 + bb.vx; bb.vx *= 0.96;
    const s = surfaceY(bb.x, t);
    if (bb.y < s + bb.r) {
      if (bb.burst) { bubbles.splice(i, 1); continue; }
      Object.assign(bb, newBubble()); continue;
    }
    ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
  }
  drawDrops();
}
gsap.ticker.add(drawLiquid);

function burst(x, y, n = 45) {
  for (let i = 0; i < n; i++) bubbles.push(newBubble(x + (Math.random() - 0.5) * 60, y + Math.random() * 80, true));
  liq.amp = 3.2;
}

/* =========================================================
   CAN: mouse tilt + shake
   ========================================================= */
const can = $('#can'), canTilt = $('#canTilt'), canShake = $('#canShake');
gsap.set(can, { xPercent: -50, yPercent: -50 });

const stagePin = $('.stage__pin');
stagePin.addEventListener('pointermove', e => {
  if (isMobile()) return;
  const dx = e.clientX / vw() - 0.5, dy = e.clientY / vh() - 0.5;
  gsap.to(canTilt, { rotation: dx * 10, x: dx * 24, y: dy * 14, duration: 1.1, ease: 'power3.out', overwrite: 'auto' });
});
function shakeCan() {
  gsap.fromTo(canShake, { rotation: 0 }, {
    keyframes: [{ rotation: -14, y: -30 }, { rotation: 12 }, { rotation: -9 }, { rotation: 6 }, { rotation: 0, y: 0 }],
    duration: 0.7, ease: 'power1.inOut',
  });
  const r = canShake.getBoundingClientRect();
  burst(r.left + r.width / 2, Math.max(r.top + r.height * 0.5, surfaceY(r.left + r.width / 2, 0) + 30));
  splash(r.left + r.width / 2, 0.55, r.width * 0.6);
}

/* water dew: condensation drops on the cold can (masked to the can's shape) */
const dew = document.createElement('div');
dew.className = 'can__dew'; dew.setAttribute('aria-hidden', 'true');
for (let i = 0; i < 80; i++) {
  const x = 6 + Math.random() * 88, edge = Math.abs(x - 50) / 44;   // smaller toward the curved edges
  const el = document.createElement('i');
  el.className = 'dew';
  Object.assign(el.style, { left: x + '%', top: 15 + Math.random() * 77 + '%', width: (1.2 + Math.random() * 3.4) * (1 - edge * 0.55) + '%', opacity: 0.45 + Math.random() * 0.45 });
  dew.appendChild(el);
}
for (let i = 0; i < 6; i++) {   // a few drops slowly running down
  const el = document.createElement('i');
  el.className = 'dew dew--run';
  Object.assign(el.style, { left: 14 + Math.random() * 72 + '%', top: 16 + Math.random() * 40 + '%', animationDelay: -Math.random() * 9 + 's', animationDuration: 7 + Math.random() * 5 + 's' });
  dew.appendChild(el);
}
canShake.appendChild(dew);
canShake.addEventListener('click', shakeCan);
canShake.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shakeCan(); } });

/* glow petals & pearls */
const decorGlow = $('#decorGlow');
for (let i = 0; i < 16; i++) {
  const el = document.createElement('span');
  const pearl = i % 3 === 0;
  el.className = pearl ? 'pearl' : 'petal';
  const s = pearl ? 10 + Math.random() * 16 : 22 + Math.random() * 30;
  Object.assign(el.style, { width: s + 'px', height: (pearl ? s : s * 0.8) + 'px', left: Math.random() * 100 + '%', top: Math.random() * 70 + '%' });
  decorGlow.appendChild(el);
  if (!reduced) gsap.to(el, { y: '+=' + (20 + Math.random() * 40), rotation: (Math.random() - 0.5) * 120, duration: 3 + Math.random() * 3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
}

/* =========================================================
   STAGE TIMELINE
   ========================================================= */
const canW = () => can.offsetWidth;
const chips = $$('#chips .chip');
const heroLines = $$('#sceneHero .line > span');
const GAP = () => Math.max(18, vw() * 0.018);
const chipW = () => chips[0].offsetWidth;
const X = {
  hero: () => (isMobile() ? 0 : vw() * 0.2),
  // B-complex: can sits so two chip columns fit on its right
  bx:   () => (isMobile() ? 0 : vw() - padPx() - 2 * chipW() - 3 * GAP() - canW() / 2 - vw() / 2),
  flv:  () => (isMobile() ? 0 : vw() * 0.1),
};
function padPx() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad')) || vw() * 0.045; }
/* where the can's left edge is in each scene: text must stay left of it */
const canLeft = key => vw() / 2 + X[key]() - canW() / 2 - GAP() * 1.5;
// (the can's hero position lives in the master timeline so it follows resizes)
gsap.set('#needle', { rotation: -90, svgOrigin: '60 62' });

// chip layout: desktop = two columns to the RIGHT of the can, mobile = one column each side
function chipPos(i) {
  const col = i < 4 ? 0 : 1, row = i % 4;
  if (isMobile()) {
    const cx = vw() / 2, { cy, h, colL, colR } = compact;
    const step = Math.max(h / 4, (chips[0]?.offsetHeight || 0) + 6); // never let chips stack on each other
    return { x: col ? colR : colL, y: cy + (row - 1.5) * step, cx, cy };
  }
  const cx = vw() / 2 + X.bx(), cy = vh() * 0.5;
  const x = cx + canW() / 2 + GAP() + chipW() / 2 + col * (chipW() + GAP());
  return { x, y: cy + (row - 1.5) * Math.min(vh() * 0.16, 130), cx, cy };
}

/* tablet & phone: the can gets exactly the free space between the top text and the bottom buttons,
   and the vitamin chips fit in the columns beside it, so nothing ever covers the product */
const compact = { cy: 0, h: 0, colL: 0, colR: 0 };
function compactLayout() {
  chips.forEach(c => (c.style.width = ''));
  if (!isMobile()) { can.style.setProperty('--can-h', ''); can.style.setProperty('--can-top', ''); return; }
  const gap = 16, boxes = sel => $$(sel).map(layoutBox).filter(Boolean);
  const T = Math.max(...boxes('#sceneHero h1, .bx__head, #sceneBx .kicker, .flv__head').map(b => b.bottom)) + gap;
  const B = Math.min(...boxes('#heroCta, .flv .cta-block, #switcher').map(b => b.top)) - gap;
  // never taller than the free gap, so the can can't reach the CTA or the switcher
  const h = Math.max(90, Math.min(vh() * 0.52, B - T));
  const cy = (T + B) / 2;
  can.style.setProperty('--can-h', h + 'px');
  can.style.setProperty('--can-top', cy + 'px');
  const cw = h * 341 / 900, pad = padPx();
  const colW = Math.max(68, vw() / 2 - cw / 2 - gap - pad);
  chips.forEach(c => (c.style.width = colW + 'px'));
  Object.assign(compact, { cy, h, colL: pad + colW / 2, colR: vw() - pad - colW / 2 });
  // flavour ingredient chips use the same columns beside the can
  stagePin.style.setProperty('--fc-top', cy - h / 2 + 'px'); stagePin.style.setProperty('--fc-h', h + 'px'); stagePin.style.setProperty('--fc-col', colW + 'px');
}

/* shrink a headline until its right edge clears the can */
function fitRight(els, limit) {
  els = els.filter(Boolean);
  els.forEach(e => (e.style.fontSize = ''));
  if (isMobile()) return;
  for (let n = 0; n < 40; n++) {
    const right = Math.max(...els.map(e => e.getBoundingClientRect().right));
    if (right <= limit) break;
    els.forEach(e => (e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 0.95 + 'px'));
  }
}
function fitAll() {
  fitRight(heroLines, canLeft('hero'));
  fitRight([$('#bxEight'), $('.attract--bx')], canLeft('bx'));
  $$('.flv').forEach(f => { fitRight([$('.attract--flv', f)], canLeft('flv')); fitRight([$('.flv__line', f)], canLeft('flv')); });
}
ScrollTrigger.addEventListener('refreshInit', () => { compactLayout(); fitAll(); });

/* waterline per scene: it always sits in a gap between text blocks, never through text.
   "above" = text that stays dry, "below" = text that sits inside the cola. */
function layoutBox(el) {
  if (!el || !el.offsetParent || getComputedStyle(el).display === 'none') return null;
  let top = 0, e = el;
  while (e && e !== stagePin) { top += e.offsetTop; e = e.offsetParent; }
  return { top, bottom: top + el.offsetHeight };
}
function waterLevel(above, below, extraAbove = 0) {
  const H = vh();
  const a = Math.max(extraAbove, ...above.map(layoutBox).filter(Boolean).map(b => b.bottom));
  const bs = below.map(layoutBox).filter(Boolean).map(b => b.top);
  const y = bs.length ? (a + Math.min(...bs)) / 2 : a + 44;
  return 1 - gsap.utils.clamp(H * 0.3, H * 0.88, y) / H;
}
const LV = {
  hero: () => waterLevel([$('#sceneHero h1'), ...heroLines], [$('#sceneHero .copy'), $('#heroCta')]),
  bx:   () => waterLevel([$('.bx__head'), $('#sceneBx .copy'), $('#sceneBx .cta')], [],
                         Math.max(...chips.map((c, i) => chipPos(i).y + c.offsetHeight / 2))),
  flv:  () => Math.min(...['#flvS', '#flvR', '#flvG'].map(p =>
                 waterLevel([$(p + ' .flv__head'), $(p + ' .flv__card'), ...(isMobile() ? [] : [$(p + ' .fchips')])], [$(p + ' .flv__copy'), $(p + ' .cta-block')]))),
};
chips.forEach((c, i) => gsap.set(c, { xPercent: -50, yPercent: -50, x: () => chipPos(i).cx, y: () => chipPos(i).cy, scale: 0.2 }));

const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
const eight = { v: 1 };

tl.addLabel('hero', 0)
  // hero out
  // the headline leaves as one block (the lines only arrive one by one on load)
  .to('#sceneHero h1', { y: () => -vh() * 0.2, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0)
  .to('#sceneHero .kicker, #sceneHero .copy', { autoAlpha: 0, y: -30, duration: 0.4 }, 0)
  .to('#heroCta, #scrollCue', { autoAlpha: 0, y: 30, duration: 0.4 }, 0)
  // can moves & turns to its feature side
  .fromTo(can, { x: X.hero }, { x: X.bx, duration: 1.1 }, 0) // hero start is re-measured on every resize
  .to('[data-can="s-front"]', { opacity: 0, duration: 0.15 }, 0.45)
  .fromTo(canShake, { scaleX: 1 }, { scaleX: 0.82, duration: 0.15, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.35)
  .to('[data-can="s-side"]', { opacity: 1, duration: 0.15 }, 0.45)
  .fromTo(liq, { level: () => LV.hero() }, { level: () => LV.bx(), duration: 1 }, 0)
  // ghost + bx copy
  .fromTo('#ghostB', { autoAlpha: 0, xPercent: -40 }, { autoAlpha: 1, xPercent: -50, duration: 1 }, 0.2)
  .to('#ghostB', { xPercent: -62, duration: 2, ease: 'none' }, 1.2)
  .fromTo('#sceneBx', { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.6)
  // vitamins burst out of the can
  .to(chips, { autoAlpha: 1, scale: 1, x: i => chipPos(i).x, y: i => chipPos(i).y, stagger: 0.09, duration: 0.5, ease: 'back.out(1.4)' }, 1.15)
  .fromTo(eight, { v: 1 }, { v: 8, duration: 1, ease: 'none', onUpdate: () => { $('#bxEight').textContent = Math.round(eight.v); } }, 1.15)
  .addLabel('bcomplex', 2.2);

/* flood transitions between flavours */
function flood(at, key, opts) {
  const peak = at + 0.6;
  tl.to(liq, { level: 1.25, duration: 0.6, ease: 'power2.in' }, at)
    .to(liq, { ...COLORS[key], duration: 0.6, ease: 'none' }, at)
    .to(liq, { alpha: opts.alpha ?? 0.7, duration: 0.01 }, peak);
  // previous things out
  if (opts.out) tl.to(opts.out, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, at);
  // can is always in front, so it dives out of view under the flood and comes back up
  // hop, plunge into the cola with a splash, then burst back out of it with another splash
  const canX = () => vw() / 2 + gsap.getProperty(can, 'x');
  tl.to(can, { y: () => -vh() * 0.06, duration: 0.12, ease: 'power2.out' }, at)
    .to(can, { y: () => vh() * 0.35, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, at + 0.12)
    .add(() => splash(canX(), 1.1), at + 0.22)
    .fromTo(can, { y: () => vh() * 0.35 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.6)', immediateRender: false }, at + 0.75)
    .add(() => splash(canX(), 1.25, 90), at + 0.86);
  // swap the world while the screen is flooded
  tl.to('#stageBg', { backgroundColor: opts.bg, duration: 0.01 }, peak)
    .to('.can__img', { opacity: 0, duration: 0.01 }, peak)
    .to(`[data-can="${opts.can}"]`, { opacity: 1, duration: 0.01 }, peak)
    .to(can, { x: X.flv, duration: 0.01 }, peak)
    .to('.ghost', { autoAlpha: 0, duration: 0.01 }, peak)
    .to(opts.decorOff, { autoAlpha: 0, duration: 0.01 }, peak)
    .to(opts.decorOn, { autoAlpha: 1, duration: 0.01 }, peak)
    .to('#gauge', { color: opts.ink, duration: 0.01 }, peak)
    // drain
    .to(liq, { level: () => LV.flv(), duration: 0.6, ease: 'power2.out' }, peak)
    .fromTo(opts.ghost, { autoAlpha: 0, xPercent: -30 }, { autoAlpha: 1, xPercent: -50, duration: 0.7, ease: 'power2.out' }, peak + 0.1)
    .to(opts.ghost, { xPercent: -64, duration: 1.2, ease: 'none' }, peak + 0.8)
    .fromTo(opts.panel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, peak + 0.2)
    .fromTo(`${opts.panel} .flv__head > *`, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, stagger: 0.05, duration: 0.4, ease: 'power3.out' }, peak + 0.2)
    .fromTo(`${opts.panel} .flv__card, ${opts.panel} .fchip, ${opts.panel} .flv__copy, ${opts.panel} .cta-block`, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.03, duration: 0.24, ease: 'power3.out' }, peak + 0.28) // all in before the scene settles
    .fromTo('#needle', { rotation: -90 }, { rotation: opts.needle, duration: 0.4, ease: 'back.out(2)', svgOrigin: '60 62' }, peak + 0.3);
}

const bxOut = ['#sceneBx', ...chips];
tl.to(chips, { scale: 0.6, duration: 0.35, ease: 'power2.in' }, 2.8);
// Strength (the original) is already showcased by the opening and B-complex,
// so B-complex floods straight into Recovery, then Glow.
flood(2.8, 'recovery', { out: bxOut, bg: '#08403d', can: 'r-front', ghost: '#ghostR', panel: '#flvR', decorOff: '#decorHero', decorOn: '#decorRecovery', ink: '#f5f5f2', needle: -55 });
tl.to('#hint', { color: '#f5f5f2', duration: 0.01 }, 3.4)
  .to(['#gauge', '#switcher', '#hint'], { autoAlpha: 1, duration: 0.3 }, 3.6)
  .addLabel('recovery', 4.1);

flood(5.0, 'glow', { out: '#flvR', bg: '#f9d3da', can: 'g-front', ghost: '#ghostG', panel: '#flvG', decorOff: '#decorRecovery', decorOn: '#decorGlow', ink: '#3d0f1f', needle: -50 });
tl.to('#hint', { color: '#f5f5f2', duration: 0.01 }, 5.6)
  .addLabel('glow', 6.3)
  .to({}, { duration: 1.1 }, 6.3)
  .addLabel('end');

/* OPENING, one detail per scroll:
   intro      dark screen, just the can, very big
   hero       the can settles, the nav, "POWER" and the cola rise in
   heroThrough  "THROUGH"
   heroRep      "EVERY REP."
   heroCopy     the copy
   heroCta      the price note and the CTA
   ...then the headline block moves on together into B-complex.
   Everything built above moves later by HERO_STEPS to make room. */
const HERO_STEPS = 4.0;
tl.shiftChildren(HERO_STEPS, true, 0);
const bigCan = () => Math.min(1.7, (vh() * 0.84) / (can.offsetHeight || 1));   // can fills ~84% of the screen height
const canHomeY = () => (isMobile() ? compact.cy : vh() / 2);
const up = { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out' };
tl.fromTo(can, { scale: bigCan, x: 0, y: () => vh() / 2 - canHomeY() }, { scale: 1, x: X.hero, y: 0, duration: 0.75, ease: 'power2.inOut' }, 0)
  .fromTo(liq, { level: -0.08 }, { level: () => LV.hero(), duration: 0.7, ease: 'power2.out' }, 0.08)
  .add(() => splash(vw() / 2 + X.hero(), 0.8, 80), 0.55)
  .fromTo('.nav > *', { autoAlpha: 0, y: -24 }, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.4, ease: 'power3.out' }, 0.1)
  .fromTo('#sceneHero .kicker', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.25)
  .fromTo(heroLines[0], { yPercent: 115, autoAlpha: 1 }, up, 0.3)
  .to('#scrollCue', { autoAlpha: 0, duration: 0.2 }, 0)
  .fromTo(heroLines[1], { yPercent: 115 }, up, 1.0)
  .fromTo(heroLines[2], { yPercent: 115 }, up, 1.8)
  .fromTo('#sceneHero .copy', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 2.6)
  .fromTo('#heroCta', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 3.4)
  .addLabel('intro', 0)
  .addLabel('hero', 0.8)
  .addLabel('heroThrough', 1.6)
  .addLabel('heroRep', 2.4)
  .addLabel('heroCopy', 3.2)
  .addLabel('heroCta', HERO_STEPS);

let jumping = false;
const stageST = ScrollTrigger.create({
  trigger: '#stage',
  pin: '.stage__pin',
  start: 'top top',
  end: () => '+=' + vh() * 11.3,
  scrub: reduced ? true : 0.8,
  animation: tl,
  invalidateOnRefresh: true,
  onUpdate: self => {
    const time = self.progress * tl.duration() - HERO_STEPS;
    const active = time < 3.4 ? 'heroCta' : time < 5.6 ? 'recovery' : 'glow';
    $$('#switcher button').forEach(b => b.classList.toggle('is-active', b.dataset.jump === active));
  },
});

/* scene snapping (driven by Lenis so it never fights the smooth scroll) */
let snapTimer;
function doSnap() {
  const range = stageST.end - stageST.start, y = lenis.scroll;
  if (y <= stageST.start + 2 || y >= stageST.end - 2) return;
  const v = (y - stageST.start) / range;
  const pts = Object.values(tl.labels).map(t => t / tl.duration()).sort((a, b) => a - b);
  const near = pts.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  let target = near;
  if (Math.abs(near - v) * range > 60) target = lenis.direction >= 0 ? (pts.find(p => p > v) ?? 1) : ([...pts].reverse().find(p => p < v) ?? 0);
  if (Math.abs(target - v) * range < 2) return;
  jumping = true;
  lenis.scrollTo(stageST.start + target * range, { duration: 1, onComplete: () => setTimeout(() => (jumping = false), 120) });
}
if (!reduced) lenis.on('scroll', () => {
  clearTimeout(snapTimer);
  if (jumping || drawer.classList.contains('is-open')) return;
  snapTimer = setTimeout(doSnap, 180);
});

/* jump links (nav, switcher, CTAs) */
function jumpTo(label) {
  const labels = ['intro', 'hero', 'heroThrough', 'heroRep', 'heroCopy', 'heroCta', 'bcomplex', 'recovery', 'glow'];
  if (labels.includes(label)) {
    const p = tl.labels[label] / tl.duration();
    jumping = true;
    lenis.scrollTo(stageST.start + (stageST.end - stageST.start) * p, { duration: 1.6, onComplete: () => setTimeout(() => (jumping = false), 300) });
  }
}
$$('[data-jump]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); jumpTo(el.dataset.jump); }));
$$('a[href^="#"]:not([data-jump])').forEach(a => a.addEventListener('click', e => {
  const href = a.getAttribute('href'); if (href.length < 2) { e.preventDefault(); return; }   // placeholder links (#)
  const target = $(href); if (!target) return;
  e.preventDefault(); lenis.scrollTo(target, { duration: 1.6 });
}));

/* =========================================================
   INTRO
   ========================================================= */
function intro() {
  // load: a dark screen, then the can rises out of the dark, very big. Everything else waits for the scroll.
  liq.intro = 1;
  const t = gsap.timeline({ defaults: { ease: 'power3.out' } });
  t.fromTo(canTilt, { autoAlpha: 0, y: vh() * 0.12, rotation: 8 }, { autoAlpha: 1, y: 0, rotation: 0, duration: 2 }, 0.3)
    .fromTo('#decorHero', { autoAlpha: 0 }, { autoAlpha: 1, duration: 2.2, ease: 'power2.out' }, 0.6)
    .fromTo('#scrollCue', { autoAlpha: 0 }, { autoAlpha: 0.75, duration: 0.8 }, 2.0);
}

/* =========================================================
   ATHLETES — horizontal track
   ========================================================= */
const track = $('#track'), aPin = $('.athletes__pin');
const hScroll = () => Math.max(0, aPin.scrollWidth - vw());
const hTween = gsap.to(['.athletes__intro', track], { x: () => -hScroll(), ease: 'none' });
ScrollTrigger.create({
  trigger: '#athletes', pin: aPin, start: 'top top',
  end: () => '+=' + hScroll(), scrub: 0.8, animation: hTween, invalidateOnRefresh: true,
  onUpdate: s => gsap.set('#trackBar', { scaleX: s.progress }),
});
$$('.moment').forEach(m => {
  const img = $('.moment__img img', m);
  gsap.fromTo(img, { xPercent: -3 }, { xPercent: 3, ease: 'none', scrollTrigger: { trigger: m, containerAnimation: hTween, start: 'left right', end: 'right left', scrub: true } });
  gsap.from($$('.moment__text > *', m), { y: 40, autoAlpha: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: m, containerAnimation: hTween, start: 'left 70%' } });
});
gsap.from('.athletes__intro > *', { y: 60, autoAlpha: 0, stagger: 0.1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#athletes', start: 'top 70%' } });

/* =========================================================
   NUMBERS, MARQUEE, FINAL
   ========================================================= */
$$('.num b').forEach(b => {
  const to = +b.dataset.count, suf = b.dataset.suffix || '', o = { v: 0 };
  ScrollTrigger.create({
    trigger: b, start: 'top 85%', once: true,
    onEnter: () => gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: () => (b.textContent = Math.round(o.v) + suf) }),
  });
  b.textContent = '0' + suf;
});
gsap.from('.num', { y: 60, autoAlpha: 0, stagger: 0.1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.numbers', start: 'top 75%' } });

const mq = gsap.to('#marquee', { xPercent: -50, duration: 22, ease: 'none', repeat: -1 });
lenis.on('scroll', e => { mq.timeScale(1 + Math.min(Math.abs(e.velocity) / 8, 4) * Math.sign(e.velocity || 1)); });

gsap.set('.fc', { xPercent: -50, yPercent: -50 });
const ftl = gsap.timeline({ scrollTrigger: { trigger: '#final', start: 'top 80%', end: 'center center', scrub: 1 } });
ftl.fromTo('.fc--s', { y: vh() * 0.6, rotation: 30 }, { y: 0, rotation: -6, ease: 'power2.out' }, 0)
  .fromTo('.fc--r', { y: vh() * 0.8, x: 0, rotation: 40 }, { y: vh() * 0.04, x: -vw() * 0.11, rotation: -22, ease: 'power2.out' }, 0.05)
  .fromTo('.fc--g', { y: vh() * 0.8, x: 0, rotation: 20 }, { y: vh() * 0.04, x: vw() * 0.11, rotation: 10, ease: 'power2.out' }, 0.1)
  .from('.final__text > *', { y: 80, autoAlpha: 0, stagger: 0.12, ease: 'power3.out' }, 0.1);

/* =========================================================
   SHOP — single cans or 8-packs (random · 8 of one · choose your 8)
   Everything fits in the drawer; nothing needs scrolling.
   ========================================================= */
const SINGLE = 55, PACK = 399, PACK_SIZE = 8;
const FLAVS = ['strength', 'recovery', 'glow'];
const IMG = { strength: 'assets/can-strength-front.webp', recovery: 'assets/can-recovery-front.webp', glow: 'assets/can-glow-front.webp' };
const NAME = { strength: 'Strength', recovery: 'Recovery', glow: 'Glow' };
const cart = { singles: { strength: 0, recovery: 0, glow: 0 }, packs: [] };
const draft = { mode: 'random', flav: 'strength', cans: [] };
const drawer = $('#drawer');
const peso = n => '₱' + n.toLocaleString('en-PH');
const randomCans = () => Array.from({ length: PACK_SIZE }, () => FLAVS[Math.random() * 3 | 0]);
const counts = cans => FLAVS.map(k => cans.filter(c => c === k).length);
const packKey = p => (p.mode === 'random' ? 'random' : p.mode === 'same' ? 'same:' + p.cans[0] : 'custom:' + counts(p.cans).join('-'));
const packLabel = p => {
  if (p.mode === 'random') return ['Random 8-pack', 'Surprise mix'];
  if (p.mode === 'same') return [`${NAME[p.cans[0]]} 8-pack`, '8 × ' + NAME[p.cans[0]]];
  const c = counts(p.cans);
  return ['Your 8-pack', FLAVS.map((k, i) => c[i] && `${c[i]} ${NAME[k]}`).filter(Boolean).join(' · ')];
};

function setTab(tab) {
  $$('[data-shoptab]').forEach(b => b.classList.toggle('is-on', b.dataset.shoptab === tab));
  $$('[data-pane]').forEach(p => p.classList.toggle('is-on', p.dataset.pane === tab));
}
function setMode(mode, flav) {
  draft.mode = mode;
  if (flav) draft.flav = flav;
  draft.cans = mode === 'random' ? randomCans() : mode === 'same' ? Array(PACK_SIZE).fill(draft.flav) : [];
  render();
}

function render() {
  const singles = FLAVS.reduce((n, k) => n + cart.singles[k], 0);
  const cans = singles + cart.packs.length * PACK_SIZE;
  const total = singles * SINGLE + cart.packs.length * PACK;
  $('#cartCount').textContent = cans;
  $('#fridgeCount').textContent = cans + (cans === 1 ? ' can' : ' cans');
  $('#total').textContent = peso(total);
  $('#checkout').disabled = cans === 0;

  // fridge shelf
  const shelf = [];
  FLAVS.forEach(k => { for (let i = 0; i < cart.singles[k]; i++) shelf.push(k); });
  cart.packs.forEach(p => shelf.push(...p.cans));
  $('#fridgeShelf').innerHTML = shelf.slice(0, 34).map(k => `<img src="${IMG[k]}" alt="">`).join('');

  // single cans
  FLAVS.forEach(k => ($(`[data-single-qty="${k}"]`).textContent = cart.singles[k]));

  // 8-pack builder
  $$('[data-packmode]').forEach(b => b.classList.toggle('is-on', b.dataset.packmode === draft.mode));
  $('#slots').innerHTML = Array.from({ length: PACK_SIZE }, (_, i) => {
    const k = draft.cans[i];
    return `<div class="slot${k ? '' : ' is-empty'}">${k ? `<img src="${IMG[k]}" alt="${NAME[k]}"${draft.mode === 'custom' ? ` data-slot="${i}" title="Tap to take it out"` : ''}>` : '<span>+</span>'}</div>`;
  }).join('');
  $('#picks').hidden = draft.mode === 'random';
  $$('[data-pick]').forEach(b => b.classList.toggle('is-on', draft.mode === 'same' && b.dataset.pick === draft.flav));
  $('#packHint').textContent = {
    random: 'A surprise mix of Strength, Recovery and Glow.',
    same: 'Pick one flavour for all 8 cans.',
    custom: `Tap a flavour to fill a slot · ${draft.cans.length} / 8`,
  }[draft.mode];
  $('#packAlt').textContent = draft.mode === 'random' ? 'Shuffle' : draft.mode === 'custom' ? 'Clear' : '';
  $('#packAlt').hidden = draft.mode === 'same';
  $('#packAdd').disabled = draft.cans.length < PACK_SIZE;

  // basket: one compact line per item
  const lines = [];
  FLAVS.forEach(k => cart.singles[k] && lines.push(`<li><img src="${IMG[k]}" alt=""><p>${NAME[k]}<small>Single can</small></p>
    <div class="qty qty--sm"><button data-single-dec="${k}" aria-label="One less">−</button><b>${cart.singles[k]}</b><button data-single-inc="${k}" aria-label="One more">+</button></div>
    <span class="ln-price">${peso(cart.singles[k] * SINGLE)}</span></li>`));
  const groups = new Map();
  cart.packs.forEach(p => { const key = packKey(p); groups.set(key, [...(groups.get(key) || []), p]); });
  groups.forEach((ps, key) => {
    const [title, sub] = packLabel(ps[0]);
    const img = ps[0].mode === 'random' ? 'assets/can-strength-front.webp' : IMG[ps[0].cans[0]];
    lines.push(`<li><img src="${img}" alt=""><p>${title}<small>${sub}</small></p>
      <div class="qty qty--sm"><button data-pack-dec="${key}" aria-label="One less">−</button><b>${ps.length}</b><button data-pack-inc="${key}" aria-label="One more">+</button></div>
      <span class="ln-price">${peso(ps.length * PACK)}</span></li>`);
  });
  $('#basket').innerHTML = lines.join('') || '<li class="basket__empty">Nothing in your fridge yet.</li>';
}

function bump() { const c = $('#cartCount'); c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 300); }
function openFridge(tab, mode) {
  $('#cheers').hidden = true;
  if (tab) setTab(tab);
  if (mode) setMode(mode); else render();
  drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); lenis.stop();
}
function closeFridge() { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); lenis.start(); }

document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-slot], [data-close-fridge]');
  if (!t) return;
  const d = t.dataset;
  if (d.openFridge !== undefined) openFridge(d.tab, d.mode);
  else if (d.closeFridge !== undefined) closeFridge();
  else if (d.add) { cart.packs.push({ mode: 'same', cans: Array(PACK_SIZE).fill(d.add) }); draft.flav = d.add; bump(); openFridge('pack', 'same'); }
  else if (d.addSingle) { cart.singles[d.addSingle]++; bump(); openFridge('single'); }
  else if (d.shoptab) setTab(d.shoptab);
  else if (d.packmode) setMode(d.packmode);
  else if (d.singleInc) { cart.singles[d.singleInc]++; bump(); render(); }
  else if (d.singleDec) { cart.singles[d.singleDec] = Math.max(0, cart.singles[d.singleDec] - 1); render(); }
  else if (d.pick) {
    if (draft.mode === 'same') setMode('same', d.pick);
    else if (draft.cans.length < PACK_SIZE) { draft.cans.push(d.pick); render(); }
  }
  else if (d.slot !== undefined) { draft.cans.splice(+d.slot, 1); render(); }
  else if (d.packInc) {
    const p = cart.packs.find(x => packKey(x) === d.packInc);
    cart.packs.push(p.mode === 'random' ? { mode: 'random', cans: randomCans() } : { mode: p.mode, cans: [...p.cans] }); bump(); render();
  }
  else if (d.packDec) { const i = cart.packs.map(packKey).lastIndexOf(d.packDec); if (i > -1) cart.packs.splice(i, 1); render(); }
});
$('#packAlt').addEventListener('click', () => setMode(draft.mode));
$('#packAdd').addEventListener('click', () => {
  cart.packs.push({ mode: draft.mode, cans: [...draft.cans] }); bump();
  if (draft.mode !== 'same') setMode(draft.mode); else render();
});
$('#checkout').addEventListener('click', () => {
  const singles = FLAVS.reduce((n, k) => n + cart.singles[k], 0);
  const cans = singles + cart.packs.length * PACK_SIZE, total = singles * SINGLE + cart.packs.length * PACK;
  const id = 'VC-' + new Date().getFullYear().toString().slice(2) + '12-' + (1000 + Math.random() * 9000 | 0);
  $('#cheersText').textContent = `Order ${id} is in. ${cans} ${cans === 1 ? 'can' : 'cans'} · ${peso(total)}.`;
  FLAVS.forEach(k => (cart.singles[k] = 0)); cart.packs = []; render();
  $('#cheers').hidden = false;
  gsap.from('.cheers > *', { y: 30, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out' });
  gsap.from('.cheers__cans img', { y: 120, rotation: i => (i - 1) * 25, stagger: 0.08, duration: 0.9, ease: 'back.out(1.6)' });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeFridge(); });
setMode('random');

/* =========================================================
   BOOT
   ========================================================= */
Promise.all([document.fonts.ready, ...$$('.can__img').map(i => i.decode().catch(() => {}))]).then(() => {
  compactLayout(); fitAll();
  ScrollTrigger.refresh();
  intro();
  // headline sizes change once the web fonts arrive: measure the layout again then
  document.fonts.ready.then(() => ScrollTrigger.refresh());
});
window.addEventListener('load', () => ScrollTrigger.refresh());
// after any resize or rotation (e.g. desktop -> phone), wait for the new layout to settle,
// then re-measure the can's free space and rebuild the scroll animation from it
let relayoutT;
const relayout = () => { clearTimeout(relayoutT); relayoutT = setTimeout(() => { compactLayout(); fitAll(); ScrollTrigger.refresh(); }, 250); };
window.addEventListener('resize', relayout);
window.addEventListener('orientationchange', relayout);
window.addEventListener('resize', () => { initBubbles(); });


/* =========================================================
   CONTENT SECTIONS (about, line-up, product info, reviews, buy, FAQ)
   ========================================================= */
// product information: one label, switched per flavour
const INFO = {
  strength: { kcal: '110', sugar: '26 g', sodium: '120 mg', potassium: '80 mg', extraName: 'Electrolytes', extra: 'Sodium + potassium', b6b7: '100% · 50%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavour, caramel colour, citric acid, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
    usage: '30–45 minutes before you train. Best served chilled.',
    warn: 'No major allergens. Contains sugar, so enjoy as part of a balanced diet. Not recommended for children under 12. If you are pregnant, nursing or on medication, ask your doctor first. Up to 2 cans a day.' },
  recovery: { kcal: '100', sugar: '23 g', sodium: '140 mg', potassium: '110 mg', extraName: 'Magnesium glycinate', extra: '100 mg', b6b7: '100% · 50%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavour, caramel colour, citric acid, magnesium glycinate, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
    usage: 'Within an hour after training, or with dinner on heavy days. Best served chilled.',
    warn: 'No major allergens. Contains sugar, so enjoy as part of a balanced diet. Not recommended for children under 12. If you are pregnant, nursing, on medication or have kidney problems, ask your doctor first. Up to 2 cans a day.' },
  glow: { kcal: '95', sugar: '21 g', sodium: '100 mg', potassium: '70 mg', extraName: 'Collagen peptides', extra: '2,000 mg', b6b7: '100% · 100%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavour, caramel colour, citric acid, collagen peptides, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
    usage: 'Any time of day, even at night: there is no caffeine. Best served chilled.',
    warn: 'Contains collagen peptides: check the label if you avoid fish or bovine products. Contains sugar, so enjoy as part of a balanced diet. Not recommended for children under 12. If you are pregnant, nursing or on medication, ask your doctor first. Up to 2 cans a day.' },
};
function showInfo(key) {
  $$('.info__tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.info === key)));
  $('#info').dataset.flav = key;
  Object.entries(INFO[key]).forEach(([k, v]) => $$(`#info [data-n="${k}"]`).forEach(el => (el.textContent = v)));
}
$$('.info__tabs button').forEach(b => b.addEventListener('click', () => {
  showInfo(b.dataset.info);
  if (!reduced) gsap.fromTo('#info [data-n]', { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, stagger: 0.03, duration: 0.35, ease: 'power2.out' });
}));
showInfo('strength');

// =========================================================
// SCROLL ANIMATIONS FOR THE SECTIONS AFTER ATHLETES
// each section gets its own move, so the page stays fun all the way down
// =========================================================
if (!reduced) {
  const st = (trigger, start = 'top 82%') => ({ trigger, start, toggleActions: 'play none none reverse' });

  // section headlines: kicker slides in, headline rises out of a skew
  $$('.sec-head, .contact .sec-head').forEach(h => {
    const tl2 = gsap.timeline({ scrollTrigger: st(h, 'top 86%') });
    tl2.from(h.querySelector('.kicker'), { x: -40, autoAlpha: 0, duration: 0.6, ease: 'power3.out' })
      .from(h.querySelector('.attract'), { yPercent: 45, skewY: 7, autoAlpha: 0, duration: 1, ease: 'power4.out' }, 0.1);
  });

  // numbers: the big figures tilt up as they count
  gsap.from('.num b', { rotationX: -80, transformOrigin: '50% 100%', transformPerspective: 600, stagger: 0.1, duration: 1, ease: 'back.out(1.6)', scrollTrigger: st('.numbers__grid', 'top 80%') });

  // about: story fades up, the 3 differences slide in, numbers spin
  gsap.from('.about .copy--lg', { y: 40, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: st('.about__body') });
  gsap.from('.diff li', { x: -70, autoAlpha: 0, stagger: 0.14, duration: 0.8, ease: 'power3.out', scrollTrigger: st('.diff') });
  gsap.from('.diff b', { rotation: -90, scale: 0.4, autoAlpha: 0, stagger: 0.14, duration: 0.7, ease: 'back.out(2)', scrollTrigger: st('.diff') });
  // team: cards pop, initials spin in
  gsap.from('.team__grid li', { y: 40, scale: 0.9, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'back.out(1.6)', scrollTrigger: st('.team', 'top 88%') });
  gsap.from('.team__av', { rotation: -200, scale: 0, stagger: 0.08, duration: 0.9, ease: 'back.out(1.8)', scrollTrigger: st('.team', 'top 88%') });

  // line-up: cards deal in like cards; each can floats and turns with the scroll
  gsap.from('.prod', { y: 140, rotation: i => [-7, 0, 7][i], autoAlpha: 0, stagger: 0.12, duration: 1, ease: 'power3.out', scrollTrigger: st('.lineup__grid', 'top 88%') });
  $$('.prod img').forEach((img, i) => gsap.fromTo(img, { y: 50, rotation: [-12, 8, -6][i] }, { y: -40, rotation: [8, -10, 12][i], ease: 'none', scrollTrigger: { trigger: img.closest('.prod'), start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.from('.spec div', { x: 30, autoAlpha: 0, stagger: 0.04, duration: 0.5, ease: 'power2.out', scrollTrigger: st('.lineup__grid', 'top 60%') });
  // packaging: the 8 cans drop into the box one by one as you scroll
  gsap.fromTo('.pack__cans img', { y: -160, autoAlpha: 0, rotation: () => gsap.utils.random(-35, 35) },
    { y: 0, autoAlpha: 1, rotation: 0, stagger: 0.1, ease: 'bounce.out', scrollTrigger: { trigger: '.pack', start: 'top 85%', end: 'center 60%', scrub: 0.6 } });
  gsap.from('.pack__text > *', { x: 50, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out', scrollTrigger: st('.pack', 'top 75%') });
  gsap.from('.pack__price b', { scale: 0, rotation: -20, stagger: 0.12, duration: 0.6, ease: 'back.out(2.5)', scrollTrigger: st('.pack', 'top 70%') });

  // product info: the label swings in, its rows tick in one by one
  gsap.from('.info__tabs', { y: 30, autoAlpha: 0, duration: 0.6, ease: 'power3.out', scrollTrigger: st('.info__tabs', 'top 90%') });
  gsap.from('.label', { rotationY: -35, x: -90, autoAlpha: 0, transformPerspective: 900, transformOrigin: '0% 50%', duration: 1.1, ease: 'power3.out', scrollTrigger: st('.info__grid') });
  gsap.from('.label tr', { x: -24, autoAlpha: 0, stagger: 0.045, duration: 0.4, ease: 'power2.out', scrollTrigger: st('.label', 'top 70%') });
  gsap.from('.info__list > div', { y: 60, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: st('.info__list') });

  // reviews: fan in like a hand of cards, stars pop
  gsap.from('.review', { y: 180, x: i => [140, 0, -140][i], rotation: i => [-16, 0, 16][i], autoAlpha: 0, stagger: 0.1, duration: 1.1, ease: 'power3.out', scrollTrigger: st('.proof__grid', 'top 88%') });
  gsap.from('.review__stars', { scale: 0, autoAlpha: 0, stagger: 0.1, duration: 0.6, ease: 'back.out(3)', delay: 0.4, scrollTrigger: st('.proof__grid', 'top 88%') });
  gsap.fromTo('.proof__tag b', { letterSpacing: '0.4em', autoAlpha: 0.2 }, { letterSpacing: '0em', autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: '.proof__tag', start: 'top 95%', end: 'top 65%', scrub: true } });

  // where to buy: cards rise, store logos pop onto their tiles
  gsap.from('.buy__card', { y: 90, autoAlpha: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out', scrollTrigger: st('.buy__grid', 'top 88%') });
  gsap.from('.stores li', { scale: 0, rotation: i => (i % 2 ? 12 : -12), stagger: 0.08, duration: 0.6, ease: 'back.out(2.2)', scrollTrigger: st('.stores', 'top 90%') });

  // FAQ: questions slide in from the right
  gsap.from('.faq__list details', { x: 90, autoAlpha: 0, stagger: 0.07, duration: 0.7, ease: 'power3.out', scrollTrigger: st('.faq__list', 'top 85%') });

  // contact: services slide in, the form lifts up, fields follow
  gsap.from('.contact .copy--lg, .contact__info', { y: 40, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: st('.contact__side', 'top 70%') });
  gsap.from('.service', { x: -70, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: st('.services', 'top 88%') });
  gsap.from('.oform', { y: 100, rotation: 2, autoAlpha: 0, duration: 1, ease: 'power3.out', scrollTrigger: st('.oform', 'top 90%') });
  gsap.from('.oform .field, .oform fieldset label', { y: 24, autoAlpha: 0, stagger: 0.035, duration: 0.5, ease: 'power2.out', scrollTrigger: st('.oform', 'top 75%') });

  // footer: columns rise in
  gsap.from('.footer__brand, .footer__cols > div', { y: 50, autoAlpha: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: st('.footer', 'top 92%') });

  // hover tilt on cards (mouse only): they lean toward the pointer
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('.prod, .review, .buy__card, .service, .team__grid li').forEach(el => {
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      gsap.set(el, { transformPerspective: 900 });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 12);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }
}

// =========================================================
// CONTACT FORM (design demo: validates and confirms, sends nothing)
// =========================================================
const oform = $('#orderForm');
const TYPE_TEXT = {
  retail:  { org: 'Store / company', date: 'Start date', label: 'retail order' },
  events:  { org: 'Event name', date: 'Event date', label: 'event order' },
  premium: { org: 'Company / team', date: 'First delivery', label: 'premium delivery' },
  teams:   { org: 'Team / gym', date: 'Start date', label: 'team order' },
};
function setType(type) {
  const t = TYPE_TEXT[type];
  oform.querySelector(`input[name="type"][value="${type}"]`).checked = true;
  $('[data-org-label]').textContent = t.org;
  $('[data-date-label]').textContent = t.date;
  $$('.service').forEach(b => b.classList.toggle('is-active', b.dataset.service === type));
}
oform.addEventListener('change', e => { if (e.target.name === 'type') setType(e.target.value); });
$$('.service').forEach(b => b.addEventListener('click', () => {
  setType(b.dataset.service);
  lenis.scrollTo(oform, { offset: -110, duration: 1.2 });
  setTimeout(() => oform.querySelector('[name="name"]').focus({ preventScroll: true }), 900);
}));
setType('retail');

oform.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(oform), err = $('#formError');
  const name = (f.get('name') || '').trim(), email = (f.get('email') || '').trim();
  const problems = [];
  if (!name) problems.push('your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('a valid email');
  if (!f.getAll('flav').length) problems.push('at least one flavour');
  oform.querySelectorAll('[name="name"],[name="email"]').forEach(i => i.classList.toggle('is-bad', (i.name === 'name' && !name) || (i.name === 'email' && problems.includes('a valid email'))));
  if (problems.length) {
    err.textContent = 'Please add ' + problems.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.';
    err.hidden = false;
    if (!reduced) gsap.fromTo(oform, { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
    return;
  }
  err.hidden = true;
  const t = TYPE_TEXT[f.get('type')];
  $('#formDoneText').textContent = `Thanks, ${name.split(' ')[0]}. Your ${t.label} inquiry (${f.get('qty')}, ${f.getAll('flav').join(', ')}) is noted. We'll reply to ${email} within one business day.`;
  oform.classList.add('is-done');
  $('#formDone').hidden = false;
  if (!reduced) gsap.from('#formDone > *', { y: 30, scale: 0.9, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: 'back.out(2)' });
});
$('#formAgain').addEventListener('click', () => {
  oform.reset(); setType('retail');
  oform.classList.remove('is-done'); $('#formDone').hidden = true;
});

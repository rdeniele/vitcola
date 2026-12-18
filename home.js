/* =========================================================
   Vi+Cola — home page scroll engine (loads after common.js)
   liquid canvas, the can, the pinned stage, product posters
   ========================================================= */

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
    if (window.__glLiquid) continue;   // drawn by stage3d.js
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
  const gl = !!window.__glLiquid;   // the WebGL cola (stage3d.js) draws instead; physics stays here
  const lvl = liq.level * (0.15 + 0.85 * liq.intro);
  const cover = gsap.utils.clamp(0, 1, (lvl - 0.82) / 0.25);
  const a = liq.alpha + (1 - liq.alpha) * cover;
  const step = 16;

  if (!gl) {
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
  }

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
    if (gl) continue;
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
    const step = Math.max(h / 4, ...chips.map(chip => chip.offsetHeight + 4)); // never let chips stack on each other
    return { x: col ? colR : colL, y: cy + (row - 1.5) * step, cx, cy };
  }
  const cx = vw() / 2 + X.bx(), cy = vh() * 0.5;
  const x = cx + canW() / 2 + GAP() + chipW() / 2 + col * (chipW() + GAP());
  return { x, y: cy + (row - 1.5) * Math.max(Math.min(vh() * 0.16, 130), ...chips.map(chip => chip.offsetHeight + 6)), cx, cy };
}

/* tablet & phone: the can gets exactly the free space between the top text and the bottom buttons,
   and the vitamin chips fit in the columns beside it, so nothing ever covers the product */
const compact = { cy: 0, h: 0, colL: 0, colR: 0 };
function compactLayout() {
  chips.forEach(c => (c.style.width = ''));
  if (!isMobile()) { can.style.setProperty('--can-h', ''); can.style.setProperty('--can-top', ''); return; }
  const gap = 16, boxes = sel => $$(sel).map(layoutBox).filter(Boolean);
  const T = Math.max(...boxes('#sceneHero h1, .bx__head, #sceneBx .kicker, .flv__head').map(b => b.bottom)) + gap;
  const B = Math.min(...boxes('#heroCta, .flv__copy, .flv .cta-block, #switcher').map(b => b.top)) - gap;
  // never taller than the free gap, so the can can't reach the CTA or the switcher
  const h = Math.max(90, Math.min(vh() * 0.52, B - T));
  const cy = (T + B) / 2;
  can.style.setProperty('--can-h', h + 'px');
  can.style.setProperty('--can-top', cy + 'px');
  const cw = h * 0.3796, pad = padPx();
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

tl.addLabel('hero', 0)
  // hero out
  // the headline leaves as one block after its three scroll reveals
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
  .fromTo('#bxEight', { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'power2.out' }, 1.15)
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
tl.to(chips, { scale: 0.6, duration: 0.35, ease: 'power2.in' }, 3.0);
flood(3.0, 'strength', { out: bxOut, bg: '#0e0e10', can: 's-front', ghost: '#ghostS', panel: '#flvS', decorOff: '#decorHero', decorOn: '#decorStrength', ink: '#f5f5f2', needle: -54 });
tl.to(['#gauge', '#switcher', '#hint'], { autoAlpha: 1, duration: 0.3 }, 3.8)
  .addLabel('strength', 4.3);

flood(5.0, 'recovery', { out: '#flvS', bg: '#08403d', can: 'r-front', ghost: '#ghostR', panel: '#flvR', decorOff: '#decorStrength', decorOn: '#decorRecovery', ink: '#f5f5f2', needle: -55 });
tl.addLabel('recovery', 6.3);

flood(7.0, 'glow', { out: '#flvR', bg: '#f9d3da', can: 'g-front', ghost: '#ghostG', panel: '#flvG', decorOff: '#decorRecovery', decorOn: '#decorGlow', ink: '#3d0f1f', needle: -50 });
tl.to('#hint', { color: '#3d0f1f', duration: 0.01 }, 7.6)
  .addLabel('glow', 8.3)
  .to(['#switcher', '#hint'], { autoAlpha: 0, duration: 0.28 }, 9.45)
  .addLabel('end');

const openingDuration = reduced ? 0.8 : 4;
tl.shiftChildren(openingDuration, true, 0);
tl.addLabel('intro', 0);
if (reduced) {
  tl.set(can, { x: X.hero }, 0).set(liq, { level: () => LV.hero() }, 0);
} else {
  const restingCanY = () => isMobile() ? compact.cy : vh() / 2;
  const revealLine = { yPercent: 0, duration: 0.45, ease: 'power3.out' };
  tl.fromTo(can, {
    scale: () => Math.min(1.7, vh() * 0.84 / (can.offsetHeight || 1)),
    x: 0,
    y: () => vh() / 2 - restingCanY(),
  }, { scale: 1, x: X.hero, y: 0, duration: 0.75 }, 0)
    .fromTo(liq, { level: -0.08 }, { level: () => LV.hero(), duration: 0.7, ease: 'power2.out' }, 0.08)
    .add(() => splash(vw() / 2 + X.hero(), 0.8, 80), 0.55)
    .fromTo('.nav > *', { autoAlpha: 0, y: -24 }, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.4, ease: 'power3.out' }, 0.1)
    .fromTo('#sceneHero .kicker', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.25)
    .fromTo(heroLines[0], { yPercent: 115 }, revealLine, 0.3)
    .fromTo(heroLines[1], { yPercent: 115 }, revealLine, 1.0)
    .fromTo(heroLines[2], { yPercent: 115 }, revealLine, 1.8)
    .fromTo('#scrollCue', { autoAlpha: 0.75 }, { autoAlpha: 0, duration: 0.2 }, 0)
    .fromTo('#sceneHero .copy', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 2.6)
    .fromTo('#heroCta', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 3.4)
    .addLabel('hero', 0.8)
    .addLabel('heroThrough', 1.6)
    .addLabel('heroRep', 2.4)
    .addLabel('heroCopy', 3.2)
    .addLabel('heroCta', openingDuration);
}

let jumping = false;
const stageST = ScrollTrigger.create({
  trigger: '#stage',
  pin: '.stage__pin',
  start: 'top top',
  end: () => '+=' + vh() * (vw() <= 600 ? (reduced ? 5.5 : 7.9) : (reduced ? 8.6 : 11.8)),
  scrub: reduced ? true : 0.8,
  animation: tl,
  invalidateOnRefresh: true,
  onUpdate: self => {
    const time = self.progress * tl.duration() - openingDuration;
    const active = time < 5.6 ? 'strength' : time < 7.6 ? 'recovery' : 'glow';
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
  const labels = ['intro', 'bcomplex', 'strength', 'recovery', 'glow'];
  if (labels.includes(label)) {
    const p = tl.labels[label] / tl.duration();
    jumping = true;
    lenis.scrollTo(stageST.start + (stageST.end - stageST.start) * p, { immediate: reduced, duration: 1.3, onComplete: () => setTimeout(() => (jumping = false), 300) });
  }
}
$$('[data-jump]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); jumpTo(el.dataset.jump); }));

const posterStrip = $('#campaign');
const posterViewer = $('#posterViewer');
const posterViewerImage = $('.poster-viewer__image', posterViewer);
let posterTrigger;

posterStrip.addEventListener('click', event => {
  const trigger = event.target.closest('.campaign-poster__art');
  if (!trigger) return;
  const image = $('img', trigger).cloneNode();
  image.loading = 'eager';
  posterViewerImage.replaceChildren(image);
  posterTrigger = trigger;
  clearTimeout(snapTimer);
  posterViewer.showModal();
  lenis.stop();
});

$('.poster-viewer__close', posterViewer).addEventListener('click', () => posterViewer.close());
let backdropPressed = false;
posterViewer.addEventListener('pointerdown', event => { backdropPressed = event.target === posterViewer; });
posterViewer.addEventListener('click', event => {
  if (backdropPressed && event.target === posterViewer) posterViewer.close();
  backdropPressed = false;
});
posterViewer.addEventListener('close', () => {
  lenis.start();
  posterTrigger.focus({ preventScroll: true });
  posterTrigger = null;
});

// Keep neighboring artwork visible and give each poster a short reading pause.
gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (min-height: 310px)', () => {
  const rail = $('.poster-rail', posterStrip);
  const cards = $$('.campaign-poster__art', rail);
  const progress = $('.poster-progress', posterStrip);
  const steps = $$('button', progress);
  posterStrip.classList.add('poster-strip--pinned');
  progress.hidden = false;
  const last = cards.length - 1;
  function render({ progress: fraction }) {
    const raw = fraction * last;
    const start = Math.floor(raw);
    const t = gsap.utils.clamp(0, 1, (raw - start - .16) / .68);
    const position = start + t * t * (3 - 2 * t);
    // Three quarters of each settled poster remain visible.
    const spread = Math.max(0, position - 1);
    rail.style.setProperty('--size', 2.5 / (1 + .75 * spread));
    cards.forEach((card, i) => {
      if (i > 0) {
        const arrival = i === 1 ? 1 : gsap.utils.clamp(0, 1, position - i + 1);
        const shift = (i - 1 - spread / 2) * 75 + (1 - arrival) * 110;
        card.style.setProperty('--shift', shift + '%');
        card.style.setProperty('--visibility', Math.min(1, arrival * 3));
        card.style.setProperty('--scale', i === 1 ? .88 + .12 * Math.min(1, position) : 1);
        card.style.pointerEvents = arrival ? '' : 'none';
      }
      steps[i].style.setProperty('--fill', gsap.utils.clamp(0, 1, position + 1 - i) * 100 + '%');
      if (i === Math.round(position)) steps[i].setAttribute('aria-current', 'step');
      else steps[i].removeAttribute('aria-current');
    });
  }
  const scroll = ScrollTrigger.create({
    trigger: posterStrip, start: 'top top', end: 'bottom bottom',
    onRefresh: render, onUpdate: render
  });
  render(scroll);
  function goTo(index, immediate) {
    lenis.scrollTo(scroll.start + (scroll.end - scroll.start) * index / last, { immediate, duration: .65 });
  }
  const select = event => {
    const index = steps.indexOf(event.target.closest('button'));
    if (index >= 0) goTo(index, false);
  };
  const reveal = event => {
    const index = cards.indexOf(event.target);
    if (index >= 0 && event.target.matches(':focus-visible') && event.target !== posterTrigger) goTo(index, true);
  };
  progress.addEventListener('click', select);
  rail.addEventListener('focusin', reveal);
  return () => {
    progress.removeEventListener('click', select);
    rail.removeEventListener('focusin', reveal);
    cards.forEach(card => card.style.removeProperty('pointer-events'));
    progress.hidden = true;
    posterStrip.classList.remove('poster-strip--pinned');
  };
});

const film = $('.campaign-film__video');
const playFilm = $('.campaign-film__play');
const filmLabels = { ready: 'Play film', playing: 'Pause film', paused: 'Resume film', ended: 'Replay film' };
function syncFilm() {
  const state = film.ended ? 'ended' : !film.paused ? 'playing' : film.currentTime ? 'paused' : 'ready';
  playFilm.dataset.state = state;
  playFilm.setAttribute('aria-label', filmLabels[state]);
  film.controls = state === 'playing' || document.fullscreenElement === film || film.webkitDisplayingFullscreen;
}
playFilm.hidden = false;
syncFilm();
playFilm.addEventListener('click', () => {
  if (film.paused || film.ended) film.play().catch(syncFilm);
  else film.pause();
});
['play', 'pause', 'ended', 'webkitendfullscreen'].forEach(event => film.addEventListener(event, syncFilm));
document.addEventListener('fullscreenchange', syncFilm);

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  gsap.timeline({
    scrollTrigger: { trigger: '.campaign-film__inner', start: 'top 88%', toggleActions: 'play none none reset' },
    defaults: { ease: 'power3.out', clearProps: 'transform,opacity' }
  })
    .from('#film-title', { x: -36, opacity: 0, duration: .65 })
    .from('.campaign-film__player', { y: 52, scale: .94, opacity: 0, duration: .9 }, .12)
    .from('.campaign-film__prompt', { scale: .8, opacity: 0, duration: .45, ease: 'back.out(1.5)' }, .55);
});

/* =========================================================
   BOOT
   ========================================================= */
Promise.all([document.fonts.ready, ...$$('.can__img').map(i => i.decode().catch(() => {}))]).then(() => {
  compactLayout(); fitAll();
  ScrollTrigger.refresh();
  if (!reduced && stageST.progress < 0.01) {
    gsap.fromTo(canTilt, { autoAlpha: 0, y: vh() * 0.12, rotation: 8 },
      { autoAlpha: 1, y: 0, rotation: 0, duration: 2, ease: 'power3.out' });
  }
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



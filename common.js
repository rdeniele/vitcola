/* =========================================================
   Vi+Cola — shared code for every page
   smooth scroll, the fridge (cart), content animations, forms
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

$$('a[href^="#"]:not([data-jump])').forEach(a => a.addEventListener('click', e => {
  const href = a.getAttribute('href'); if (href.length < 2) { e.preventDefault(); return; }   // placeholder links (#)
  const target = $(href); if (!target) return;
  e.preventDefault(); lenis.scrollTo(target, { duration: 1.6 });
}));

/* =========================================================
   SHOP — single cans or 8-packs (random · 8 of one · choose your 8)
   Everything fits in the drawer; nothing needs scrolling.
   ========================================================= */
const SINGLE = 55, PACK = 399, PACK_SIZE = 8;
const FLAVS = ['strength', 'recovery', 'glow'];
const IMG = { strength: 'assets/can-strength-front.webp', recovery: 'assets/can-recovery-front.webp', glow: 'assets/can-glow-front.webp' };
const NAME = { strength: 'Strength', recovery: 'Recovery', glow: 'Glow' };
const cart = { singles: { strength: 0, recovery: 0, glow: 0 }, packs: [] };
// the fridge is remembered between pages
try {
  const saved = JSON.parse(localStorage.getItem('vicola-cart') || 'null');
  if (saved && saved.singles && Array.isArray(saved.packs)) Object.assign(cart, saved);
} catch (e) {}
const saveCart = () => { try { localStorage.setItem('vicola-cart', JSON.stringify(cart)); } catch (e) {} };
const draft = { mode: 'random', flav: 'strength', cans: [] };
const drawer = $('#drawer');
const inlineShop = drawer.classList.contains('drawer--page');   // shop.html shows the fridge on the page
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
  saveCart();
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
  if (inlineShop) { lenis.scrollTo(drawer, { offset: -90, duration: 1.2 }); return; }
  drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); lenis.stop();
}
function closeFridge() {
  if (inlineShop) { $('#cheers').hidden = true; return; }
  drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); lenis.start();
}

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
if ($('#info')) {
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
}

// =========================================================
// SCROLL ANIMATIONS FOR THE CONTENT SECTIONS (every page)
// each runs only if its section is on the current page
// =========================================================
if (!reduced) {
  const ok = s => !!document.querySelector(s);
  const st = (trigger, start = 'top 82%') => ({ trigger, start, toggleActions: 'play none none reverse' });
  const from = (targets, vars, trigger = targets, start) => {
    if (!ok(targets) || !ok(trigger)) return;
    gsap.from(targets, { ...vars, scrollTrigger: st(trigger, start) });
  };

  // section headlines: kicker slides in, headline rises out of a skew
  $$('.sec-head, .page-head').forEach(h => {
    const k = h.querySelector('.kicker'), a = h.querySelector('.attract');
    const t = gsap.timeline({ scrollTrigger: st(h, 'top 88%') });
    if (k) t.from(k, { x: -40, autoAlpha: 0, duration: 0.6, ease: 'power3.out' });
    if (a) t.from(a, { yPercent: 45, skewY: 7, autoAlpha: 0, duration: 1, ease: 'power4.out' }, 0.1);
  });
  from('.page-head .copy', { y: 30, autoAlpha: 0, duration: 0.8, delay: 0.3, ease: 'power3.out' }, '.page-head', 'top 90%');

  // numbers: the big figures tilt up as they count
  from('.num b', { rotationX: -80, transformOrigin: '50% 100%', transformPerspective: 600, stagger: 0.1, duration: 1, ease: 'back.out(1.6)' }, '.numbers__grid', 'top 80%');

  // home: campaign video and posters
  from('.ad-video', { y: 80, scale: 0.94, autoAlpha: 0, duration: 1, ease: 'power3.out' }, '.ad-video', 'top 88%');
  from('.ad-intro', { y: 100, rotation: -3, autoAlpha: 0, duration: 1.1, ease: 'power3.out' }, '.ad-intro', 'top 88%');
  from('.ad-intro__text > *', { x: 60, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, '.ad-intro', 'top 75%');
  from('.ad-poster', { y: 160, rotation: i => [-8, 0, 8][i % 3], autoAlpha: 0, stagger: 0.12, duration: 1.1, ease: 'power3.out' }, '.ad-grid', 'top 88%');

  // about: story, mission and vision, values, team
  from('.story__body > *', { y: 40, autoAlpha: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out' }, '.story__body');
  from('.story__year', { scale: 0.5, rotation: -10, autoAlpha: 0, duration: 1, ease: 'back.out(1.8)' }, '.story');
  from('.timeline li', { x: -60, autoAlpha: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out' }, '.timeline');
  from('.mv__card', { y: 90, rotation: i => (i ? 3 : -3), autoAlpha: 0, stagger: 0.15, duration: 1, ease: 'power3.out' }, '.mv');
  from('.diff li', { x: -70, autoAlpha: 0, stagger: 0.14, duration: 0.8, ease: 'power3.out' }, '.diff');
  from('.diff b', { rotation: -90, scale: 0.4, autoAlpha: 0, stagger: 0.14, duration: 0.7, ease: 'back.out(2)' }, '.diff');
  from('.member', { y: 80, scale: 0.92, autoAlpha: 0, stagger: 0.09, duration: 0.8, ease: 'back.out(1.5)' }, '.members', 'top 88%');

  // line-up: cards deal in like cards; each can floats and turns with the scroll
  from('.prod', { y: 140, rotation: i => [-7, 0, 7][i % 3], autoAlpha: 0, stagger: 0.12, duration: 1, ease: 'power3.out' }, '.lineup__grid', 'top 88%');
  $$('.prod img').forEach((img, i) => gsap.fromTo(img, { y: 50, rotation: [-12, 8, -6][i % 3] }, { y: -40, rotation: [8, -10, 12][i % 3], ease: 'none', scrollTrigger: { trigger: img.closest('.prod'), start: 'top bottom', end: 'bottom top', scrub: true } }));
  from('.spec div', { x: 30, autoAlpha: 0, stagger: 0.03, duration: 0.5, ease: 'power2.out' }, '.lineup__grid', 'top 60%');
  // packaging: the 8 cans drop into the box one by one as you scroll
  if (ok('.pack__cans')) gsap.fromTo('.pack__cans img', { y: -160, autoAlpha: 0, rotation: () => gsap.utils.random(-35, 35) },
    { y: 0, autoAlpha: 1, rotation: 0, stagger: 0.1, ease: 'bounce.out', scrollTrigger: { trigger: '.pack', start: 'top 85%', end: 'center 60%', scrub: 0.6 } });
  from('.pack__text > *', { x: 50, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out' }, '.pack', 'top 75%');

  // product strips: the mockup cans fly in from the side, copy slides from the other
  $$('.strip').forEach((s, i) => {
    const dir = i % 2 ? -1 : 1;
    const t = gsap.timeline({ scrollTrigger: st(s, 'top 75%') });
    t.from(s.querySelectorAll('.strip__cans img'), { x: -120 * dir, y: 60, rotation: -20 * dir, autoAlpha: 0, stagger: 0.1, duration: 1, ease: 'power3.out' })
      .from(s.querySelectorAll('.strip__text > *'), { x: 60 * dir, autoAlpha: 0, stagger: 0.07, duration: 0.7, ease: 'power3.out' }, 0.15);
    const word = s.querySelector('.strip__word');
    if (word) gsap.fromTo(word, { xPercent: -10 * dir }, { xPercent: 10 * dir, ease: 'none', scrollTrigger: { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // product info: the label swings in, its rows tick in one by one
  from('.info__tabs', { y: 30, autoAlpha: 0, duration: 0.6, ease: 'power3.out' }, '.info__tabs', 'top 90%');
  from('.label', { rotationY: -35, x: -90, autoAlpha: 0, transformPerspective: 900, transformOrigin: '0% 50%', duration: 1.1, ease: 'power3.out' }, '.info__grid');
  from('.label tr', { x: -24, autoAlpha: 0, stagger: 0.045, duration: 0.4, ease: 'power2.out' }, '.label', 'top 70%');
  from('.info__list > div', { y: 60, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, '.info__list');

  // reviews: fan in like a hand of cards, stars pop
  from('.review', { y: 180, x: i => [140, 0, -140][i % 3], rotation: i => [-16, 0, 16][i % 3], autoAlpha: 0, stagger: 0.1, duration: 1.1, ease: 'power3.out' }, '.proof__grid', 'top 88%');
  from('.review__stars', { scale: 0, autoAlpha: 0, stagger: 0.1, duration: 0.6, ease: 'back.out(3)', delay: 0.4 }, '.proof__grid', 'top 88%');
  if (ok('.proof__tag')) gsap.fromTo('.proof__tag b', { letterSpacing: '0.4em', autoAlpha: 0.2 }, { letterSpacing: '0em', autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: '.proof__tag', start: 'top 95%', end: 'top 65%', scrub: true } });

  // shop: the order panel and cards rise in
  from('.shop-grid .prod-mini', { y: 70, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, '.shop-grid', 'top 88%');
  from('.drawer--page .drawer__panel', { y: 80, autoAlpha: 0, duration: 1, ease: 'power3.out' }, '.drawer--page', 'top 90%');

  // where to buy: cards rise, store logos pop onto their tiles
  from('.buy__card', { y: 90, autoAlpha: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out' }, '.buy__grid', 'top 88%');
  from('.stores li', { scale: 0, rotation: i => (i % 2 ? 12 : -12), stagger: 0.08, duration: 0.6, ease: 'back.out(2.2)' }, '.stores', 'top 90%');

  // FAQ: questions slide in from the right
  from('.faq__list details', { x: 90, autoAlpha: 0, stagger: 0.07, duration: 0.7, ease: 'power3.out' }, '.faq__list', 'top 85%');

  // contact: the form lifts up, fields follow
  from('.contact .copy--lg, .contact__info', { y: 40, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, '.contact__side', 'top 70%');
  from('.oform', { y: 100, rotation: 2, autoAlpha: 0, duration: 1, ease: 'power3.out' }, '.oform', 'top 90%');
  from('.oform .field, .oform fieldset label', { y: 24, autoAlpha: 0, stagger: 0.035, duration: 0.5, ease: 'power2.out' }, '.oform', 'top 75%');

  // footer: columns rise in
  from('.footer__brand, .footer__cols > div', { y: 50, autoAlpha: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out' }, '.footer', 'top 92%');

  // hover tilt on cards (mouse only): they lean toward the pointer
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('.prod, .review, .buy__card, .member, .ad-poster, .mv__card, .prod-mini').forEach(el => {
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      gsap.set(el, { transformPerspective: 900 });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 10);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }
}

// =========================================================
// CONTACT FORM (design demo: validates and confirms, sends nothing)
// =========================================================
const oform = $('#orderForm');
if (oform) {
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
}
oform.addEventListener('change', e => { if (e.target.name === 'type') setType(e.target.value); });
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
}

// page-level refresh once fonts and images settle (pages without the scroll stage)
if (!document.getElementById('stage')) {
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh());
}

// mobile menu: the burger opens the page links as a dropdown
const navMenu = $('#navMenu');
if (navMenu) {
  const navEl = $('.nav');
  const setMenu = open => {
    navEl.classList.toggle('is-menu', open);
    navMenu.setAttribute('aria-expanded', String(open));
    navMenu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  navMenu.addEventListener('click', () => setMenu(!navEl.classList.contains('is-menu')));
  $$('#navLinks a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
}

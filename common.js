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

$$('a[href^="#"]:not([data-jump], [data-native-scroll])').forEach(a => a.addEventListener('click', e => {
  const href = a.getAttribute('href'); if (href.length < 2) { e.preventDefault(); return; }   // placeholder links (#)
  const target = $(href); if (!target) return;
  e.preventDefault(); lenis.scrollTo(target, { offset: -100, duration: 1.6 });
}));

/* =========================================================
   SHOP — single cans, 8-packs, and merchandise
   ========================================================= */
const SINGLE = 35, PACK_SIZE = 8;
const PACK = 260;
const FLAVS = ['strength', 'recovery', 'glow'];
const IMG = { strength: 'assets/can-strength-front.webp?v=3', recovery: 'assets/can-recovery-front.webp?v=3', glow: 'assets/can-glow-front.webp?v=3' };
const NAME = { strength: 'Strength', recovery: 'Recovery', glow: 'Glow' };
const MERCH = {
  'training-cap': { name: 'Training cap', price: 349, description: 'Black performance cap with perforated sides and a curved brim.', sizes: ['Adjustable fit'] },
  'gym-tee': { name: 'Gym tee', price: 599, description: 'Black crewneck performance tee for lifting and everyday training.', sizes: ['S', 'M', 'L', 'XL'] },
  'running-shorts': { name: 'Running shorts', price: 649, description: 'Black split-hem shorts with an elastic waistband and orange trim.', sizes: ['S', 'M', 'L', 'XL'] },
  'womens-training-set': { name: 'Women’s training set', price: 1099, description: 'Matching black racerback sports bra and high-waisted leggings.', sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  'drinking-flask': { name: 'Drinking flask', price: 699, description: 'Matte black stainless steel flask with a screw cap and carry loop.', sizes: ['650 mL'] },
  'gym-towel': { name: 'Gym towel', price: 299, description: 'Black terry gym towel with orange trim and an embroidered wordmark.', sizes: ['One size'] },
};
const MERCH_VIEWS = ['product', 'idle', 'action'];
const MERCH_PHOTO_ALT = {
  'training-cap': { idle: 'Runner standing beside a track in the black training cap', action: 'Runner jogging in the black training cap' },
  'gym-tee': { idle: 'Athlete standing in the black gym tee', action: 'Athlete doing a dumbbell curl in the black gym tee' },
  'running-shorts': { idle: 'Runner standing on a track in the black running shorts', action: 'Runner mid-stride in the black running shorts' },
  'womens-training-set': { idle: 'Athlete standing in the black two-piece training set', action: 'Athlete doing a reverse lunge in the black two-piece training set' },
  'drinking-flask': { idle: 'Runner taking a seated hydration break with the black flask', action: 'Runner walking beside the track with the black flask' },
  'gym-towel': { idle: 'Athlete sitting on a bench with the black gym towel', action: 'Athlete wiping his temple with the black gym towel while walking' },
};
const merchImage = (sku, view = 'product') => `assets/merch-${sku}${view === 'product' ? '' : '-' + view}.webp`;
const validMerch = (sku, size) => Object.hasOwn(MERCH, sku) && MERCH[sku].sizes.includes(size);
const cart = { singles: { strength: 0, recovery: 0, glow: 0 }, packs: [], merch: [] };
// the fridge is remembered between pages
try {
  const saved = JSON.parse(localStorage.getItem('vicola-cart') || 'null');
  if (saved?.singles && Array.isArray(saved.packs)) {
    cart.singles = saved.singles;
    cart.packs = saved.packs;
    if (Array.isArray(saved.merch)) {
      cart.merch = saved.merch.filter(item => item && validMerch(item.sku, item.size)
        && Number.isSafeInteger(item.quantity) && item.quantity > 0);
    }
  }
} catch (e) {}
const saveCart = () => { try { localStorage.setItem('vicola-cart', JSON.stringify(cart)); } catch (e) {} };
const draft = { mode: 'random', flav: 'strength', cans: [] };
const drawer = $('#drawer');
const cartDialog = drawer instanceof HTMLDialogElement ? drawer : null;
const shopCartBar = $('#shopCartBar');
const shelfEl = $('#fridgeShelf');
let shopCartScroll = null;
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

function cartSummary() {
  const singles = FLAVS.reduce((n, k) => n + cart.singles[k], 0);
  const cans = singles + cart.packs.length * PACK_SIZE;
  const merchandise = cart.merch.reduce((n, item) => n + item.quantity, 0);
  const total = singles * SINGLE + cart.packs.length * PACK
    + cart.merch.reduce((n, item) => n + item.quantity * MERCH[item.sku].price, 0);
  const parts = [];
  if (cans || !merchandise) parts.push(`${cans} ${cans === 1 ? 'can' : 'cans'}`);
  if (merchandise) parts.push(`${merchandise} merch ${merchandise === 1 ? 'item' : 'items'}`);
  return { count: cans + merchandise, description: parts.join(' · '), total };
}

function changeMerch(sku, size, delta) {
  if (!validMerch(sku, size)) return 0;
  const line = cart.merch.find(item => item.sku === sku && item.size === size);
  const quantity = (line?.quantity || 0) + delta;
  if (quantity > 0) {
    if (line) line.quantity = quantity;
    else cart.merch.push({ sku, size, quantity });
  } else if (line) {
    cart.merch.splice(cart.merch.indexOf(line), 1);
  }
  render();
  return Math.max(0, quantity);
}

function setTab(tab) {
  $$('[data-shoptab]').forEach(b => {
    const active = b.dataset.shoptab === tab;
    b.classList.toggle('is-on', active);
    if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(active));
  });
  $$('[data-pane]').forEach(p => p.classList.toggle('is-on', p.dataset.pane === tab));
}
function setMode(mode, flav) {
  draft.mode = mode;
  if (flav) draft.flav = flav;
  draft.cans = mode === 'random' ? randomCans() : mode === 'same' ? Array(PACK_SIZE).fill(draft.flav) : [];
  render();
}

function render() {
  const { count, description, total } = cartSummary();
  saveCart();
  $('#cartCount').textContent = count;
  $('#fridgeCount').textContent = description;
  $('#total').textContent = peso(total);
  $('#checkout').disabled = count === 0;
  if (shopCartBar) {
    shopCartBar.hidden = count === 0;
    $('#shopCartCount').textContent = description;
    $('#shopCartTotal').textContent = peso(total);
  }

  // fridge shelf
  if (shelfEl) {
    const shelf = [];
    FLAVS.forEach(k => { for (let i = 0; i < cart.singles[k]; i++) shelf.push(k); });
    cart.packs.forEach(p => shelf.push(...p.cans));
    shelfEl.innerHTML = shelf.slice(0, 34).map(k => `<img src="${IMG[k]}" alt="">`).join('');
  }

  // single cans
  FLAVS.forEach(k => {
    const quantity = $(`[data-single-qty="${k}"]`);
    const status = $(`[data-shop-single-count="${k}"]`);
    if (quantity) quantity.textContent = cart.singles[k];
    if (status) status.textContent = cart.singles[k] ? `${cart.singles[k]} in your fridge` : '';
  });

  // 8-pack builder
  $$('[data-packmode]').forEach(b => {
    const active = b.dataset.packmode === draft.mode;
    b.classList.toggle('is-on', active);
    if (shopCartBar) b.setAttribute('aria-pressed', String(active));
  });
  $('#slots').innerHTML = Array.from({ length: PACK_SIZE }, (_, i) => {
    const k = draft.cans[i];
    return `<div class="slot${k ? '' : ' is-empty'}">${k ? `<img src="${IMG[k]}" alt="${NAME[k]}"${draft.mode === 'custom' ? ` data-slot="${i}" title="Remove this can"` : ''}>` : '<span>+</span>'}</div>`;
  }).join('');
  $('#picks').hidden = draft.mode === 'random';
  $$('[data-pick]').forEach(b => b.classList.toggle('is-on', draft.mode === 'same' && b.dataset.pick === draft.flav));
  $('#packHint').textContent = {
    random: 'A surprise mix of Strength, Recovery and Glow.',
    same: 'Choose one flavor for all eight cans.',
    custom: `Choose a flavor to add a can. ${draft.cans.length} of ${PACK_SIZE} selected.`,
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
    const img = ps[0].mode === 'random' ? 'assets/can-strength-front.webp?v=3' : IMG[ps[0].cans[0]];
    lines.push(`<li><img src="${img}" alt=""><p>${title}<small>${sub}</small></p>
      <div class="qty qty--sm"><button data-pack-dec="${key}" aria-label="One less">−</button><b>${ps.length}</b><button data-pack-inc="${key}" aria-label="One more">+</button></div>
      <span class="ln-price">${peso(ps.length * PACK)}</span></li>`);
  });
  cart.merch.forEach(({ sku, size, quantity }) => {
    const { name, price } = MERCH[sku];
    lines.push(`<li class="basket__merch"><img src="${merchImage(sku)}" alt=""><p>${name}<small>${size}</small></p>
      <div class="qty qty--sm">
        <button type="button" data-merch-delta="-1" data-merch-sku="${sku}" data-merch-size="${size}" aria-label="One less ${name}, ${size}">−</button>
        <b>${quantity}</b>
        <button type="button" data-merch-delta="1" data-merch-sku="${sku}" data-merch-size="${size}" aria-label="One more ${name}, ${size}">+</button>
      </div>
      <span class="ln-price">${peso(quantity * price)}</span></li>`);
  });
  $('#basket').innerHTML = lines.join('') || '<li class="basket__empty">Your fridge is empty.</li>';
}

function bump() { const c = $('#cartCount'); c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 300); }
function openFridge(tab, mode) {
  if (cartDialog && !cartDialog.open) shopCartScroll = window.scrollY;
  $('#cheers').hidden = true;
  if (tab) setTab(tab);
  if (mode) setMode(mode); else render();
  drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); lenis.stop();
  if (cartDialog && !cartDialog.open) cartDialog.showModal();
}
function resetDrawer() {
  drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); lenis.start();
  if (shopCartScroll !== null) {
    lenis.scrollTo(shopCartScroll, { immediate: true });
    shopCartScroll = null;
    if (document.activeElement === document.body) $('.nav__fridge').focus({ preventScroll: true });
  }
}
function closeFridge() {
  if (cartDialog?.open) cartDialog.close();
  else resetDrawer();
}
cartDialog?.addEventListener('close', resetDrawer);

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
  else if (d.merchDelta) changeMerch(d.merchSku, d.merchSize, Number(d.merchDelta));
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
  $('#shopPackStatus')?.replaceChildren('8-pack added to your fridge.');
});
$('#checkout').addEventListener('click', () => {
  const { description, total } = cartSummary();
  const id = 'VC-' + new Date().getFullYear().toString().slice(2) + '12-' + (1000 + Math.random() * 9000 | 0);
  $('#cheersText').textContent = `Demo checkout complete. Reference ${id}. ${description} · ${peso(total)}.`;
  FLAVS.forEach(k => (cart.singles[k] = 0)); cart.packs = []; cart.merch = []; render();
  $('#cheers').hidden = false;
  if (cartDialog) {
    $('#cheers [data-close-fridge]').focus();
  } else {
    gsap.from('.cheers > *', { y: 30, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out' });
    gsap.from('.cheers__cans img', { y: 120, rotation: i => (i - 1) * 25, stagger: 0.08, duration: 0.9, ease: 'back.out(1.6)' });
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cartDialog) closeFridge(); });
setMode('random');

const merchCatalog = $('#merchCatalog');
if (merchCatalog) {
  merchCatalog.innerHTML = Object.entries(MERCH).map(([sku, item]) => `
    <li class="merch-card">
      <div class="merch-card__gallery" data-merch-gallery="${sku}">
        <div class="merch-card__track" tabindex="0" role="group" aria-roledescription="carousel" aria-label="${item.name} photos" data-lenis-prevent-touch>
          ${MERCH_VIEWS.map(view => `<img class="merch-card__image" src="${merchImage(sku, view)}" alt="${MERCH_PHOTO_ALT[sku][view] ?? `${item.name} with the Vitcola logo`}" width="900" height="900" loading="lazy" decoding="async" draggable="false">`).join('')}
        </div>
        <button class="merch-card__arrow merch-card__arrow--prev" type="button" data-gallery-step="-1" aria-label="Previous ${item.name} photo"><span aria-hidden="true">‹</span></button>
        <button class="merch-card__arrow merch-card__arrow--next" type="button" data-gallery-step="1" aria-label="Next ${item.name} photo"><span aria-hidden="true">›</span></button>
        <div class="merch-card__playback">
          <span class="merch-card__position" aria-hidden="true">1 / ${MERCH_VIEWS.length}</span>
          <button class="merch-card__pause" type="button" aria-label="Pause slideshow"><span aria-hidden="true">Ⅱ</span></button>
        </div>
      </div>
      <div class="merch-card__title"><h3>${item.name}</h3><p>${peso(item.price)}</p></div>
      <p class="merch-card__description">${item.description}</p>
      <form class="merch-card__form" data-merch-product="${sku}">
        <div class="merch-card__actions">
          ${item.sizes.length > 1 ? `<label class="merch-card__size">
            <span class="merch-card__sr-only">${item.name} size</span>
            <select name="size" required aria-describedby="size-error-${sku}">
              <option value="" selected disabled>Size</option>
              ${item.sizes.map(size => `<option value="${size}">${size}</option>`).join('')}
            </select>
          </label>` : `<span class="merch-card__fit">${item.sizes[0]}</span>`}
          <button class="cta cta--sm" type="submit" aria-label="Add ${item.name} to fridge">Add to fridge <span class="cta__arrow" aria-hidden="true">+</span></button>
        </div>
        ${item.sizes.length > 1 ? `<p class="merch-card__error" id="size-error-${sku}" role="alert" hidden>Choose a size first.</p>` : ''}
        <p class="merch-card__status" role="status"></p>
      </form>
    </li>`).join('');

  const galleries = new Map();
  const interval = 5000;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const gallery = galleries.get(entry.target);
      gallery.visible = entry.intersectionRatio >= 0.55;
      gallery.nextAt = performance.now() + interval;
    });
  }, { threshold: 0.55 });

  $$('[data-merch-gallery]', merchCatalog).forEach(gallery => {
    const track = $('.merch-card__track', gallery);
    const position = $('.merch-card__position', gallery);
    const pause = $('.merch-card__pause', gallery);
    const slideCount = track.children.length;
    const state = { visible: false, hovered: false, paused: reduced, playWhileFocused: false, nextAt: 0 };
    const currentSlide = () => Math.min(slideCount - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
    const delay = () => { state.nextAt = performance.now() + interval; };
    const step = direction => {
      const current = currentSlide();
      const next = (current + direction + slideCount) % slideCount;
      track.scrollTo({ left: next * track.clientWidth, behavior: reduced || Math.abs(next - current) > 1 ? 'auto' : 'smooth' });
      delay();
    };
    const updatePause = () => {
      $('span', pause).textContent = state.paused ? '▶' : 'Ⅱ';
      pause.setAttribute('aria-label', state.paused ? 'Play slideshow' : 'Pause slideshow');
    };
    pause.addEventListener('click', () => {
      state.paused = !state.paused;
      state.playWhileFocused = !state.paused;
      updatePause();
      delay();
    });
    $$('[data-gallery-step]', gallery).forEach(button => {
      button.addEventListener('click', () => step(Number(button.dataset.galleryStep)));
    });
    track.addEventListener('scroll', () => { position.textContent = `${currentSlide() + 1} / ${slideCount}`; }, { passive: true });
    track.addEventListener('pointerdown', delay, { passive: true });
    track.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) delay();
    }, { passive: true });
    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
    });
    gallery.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') state.hovered = true; });
    gallery.addEventListener('pointerleave', () => { state.hovered = false; delay(); });
    gallery.addEventListener('focusout', () => {
      state.playWhileFocused = false;
      delay();
    });
    updatePause();
    state.step = step;
    galleries.set(gallery, state);
    observer.observe(gallery);
  });
  window.setInterval(() => {
    if (document.hidden || drawer.classList.contains('is-open')) return;
    const now = performance.now();
    galleries.forEach((state, gallery) => {
      const canPlayWithFocus = state.playWhileFocused || !gallery.contains(document.activeElement);
      if (state.visible && !state.hovered && !state.paused && canPlayWithFocus && now >= state.nextAt) {
        state.step(1);
      }
    });
  }, 250);

  merchCatalog.addEventListener('invalid', event => {
    const size = event.target;
    event.preventDefault();
    size.setAttribute('aria-invalid', 'true');
    $(`#${size.getAttribute('aria-describedby')}`).hidden = false;
    size.focus();
  }, true);
  merchCatalog.addEventListener('change', event => {
    if (event.target.name !== 'size') return;
    event.target.removeAttribute('aria-invalid');
    $(`#${event.target.getAttribute('aria-describedby')}`).hidden = true;
  });
  merchCatalog.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    const sku = form.dataset.merchProduct;
    const size = new FormData(form).get('size') ?? MERCH[sku].sizes[0];
    const quantity = changeMerch(sku, size, 1);
    if (!quantity) return;
    bump();
    $('.merch-card__status', form).replaceChildren('Added to your fridge.');
  });
}


/* =========================================================
   CONTENT SECTIONS (about, line-up, product info, reviews, buy, FAQ)
   ========================================================= */
// product information: one label, switched per flavor
const INFO = {
  strength: { kcal: '110', sugar: '26 g', sodium: '120 mg', potassium: '80 mg', extraName: 'Electrolytes', extra: 'Sodium + potassium', b6b7: '100% · 50%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavor, caramel color, citric acid, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
    usage: '30–45 minutes before you train. Best served chilled.',
    warn: 'No major allergens. Contains sugar, so enjoy as part of a balanced diet. Not recommended for children under 12. If you are pregnant, nursing or on medication, ask your doctor first. Up to 2 cans a day.' },
  recovery: { kcal: '100', sugar: '23 g', sodium: '140 mg', potassium: '110 mg', extraName: 'Magnesium glycinate', extra: '100 mg', b6b7: '100% · 50%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavor, caramel color, citric acid, magnesium glycinate, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
    usage: 'Within an hour after training, or with dinner on heavy days. Best served chilled.',
    warn: 'No major allergens. Contains sugar, so enjoy as part of a balanced diet. Not recommended for children under 12. If you are pregnant, nursing, on medication or have kidney problems, ask your doctor first. Up to 2 cans a day.' },
  glow: { kcal: '95', sugar: '21 g', sodium: '100 mg', potassium: '70 mg', extraName: 'Collagen peptides', extra: '2,000 mg', b6b7: '100% · 100%',
    ingredients: 'Carbonated water, cane sugar, natural cola flavor, caramel color, citric acid, collagen peptides, electrolytes (sodium citrate, potassium chloride), vitamin B-complex (B1, B2, B3, B5, B6, B7, B9, B12).',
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
  if (!reduced) gsap.fromTo('.label table, .info__list', { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.3, ease: 'none' });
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

  // about: story, mission and vision, values, team
  from('.story__body > *', { y: 40, autoAlpha: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out' }, '.story__body');
  from('.timeline li', { x: -60, autoAlpha: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out' }, '.timeline');
  from('.mv__card', { y: 90, rotation: i => (i ? 3 : -3), autoAlpha: 0, stagger: 0.15, duration: 1, ease: 'power3.out' }, '.mv');
  from('.diff li', { x: -70, autoAlpha: 0, stagger: 0.14, duration: 0.8, ease: 'power3.out' }, '.diff');
  from('.diff b', { rotation: -90, scale: 0.4, autoAlpha: 0, stagger: 0.14, duration: 0.7, ease: 'back.out(2)' }, '.diff');
  from('.member', { y: 18, stagger: 0.07, duration: 0.55, ease: 'power3.out' }, '.members', 'top 88%');

  // line-up: cards deal in like cards; each can floats and turns with the scroll
  from('.prod', { y: 140, rotation: i => [-7, 0, 7][i % 3], autoAlpha: 0, stagger: 0.12, duration: 1, ease: 'power3.out' }, '.lineup__grid', 'top 88%');
  $$('.prod img').forEach((img, i) => gsap.fromTo(img, { yPercent: 4, rotation: [-9, -5, -8][i % 3] }, { yPercent: -4, rotation: [-4, -9, -5][i % 3], ease: 'none', scrollTrigger: { trigger: img.closest('.prod'), start: 'top bottom', end: 'bottom top', scrub: true } }));
  from('.spec div', { x: 8, autoAlpha: 0, stagger: 0.03, duration: 0.5, ease: 'power2.out' }, '.lineup__grid', 'top 60%');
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
  from('.label', { y: 40, autoAlpha: 0, duration: 0.8, ease: 'power2.out' }, '.info__grid');
  from('.info__list > div', { y: 60, autoAlpha: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, '.info__list');

  // reviews: fan in like a hand of cards, stars pop
  from('.review', { y: 180, x: i => [140, 0, -140][i % 3], rotation: i => [-16, 0, 16][i % 3], autoAlpha: 0, stagger: 0.1, duration: 1.1, ease: 'power3.out' }, '.proof__grid', 'top 88%');
  from('.review__stars', { scale: 0, autoAlpha: 0, stagger: 0.1, duration: 0.6, ease: 'back.out(3)', delay: 0.4 }, '.proof__grid', 'top 88%');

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
// BULK ORDER INQUIRY PREVIEW
// =========================================================
const oform = $('#orderForm');
if (oform) {
const TYPE_TEXT = {
  retail:  { org: 'Store or company name', date: 'Preferred delivery date', label: 'Retail or wholesale' },
  events:  { org: 'Event name', date: 'Event date', label: 'Event' },
  premium: { org: 'Company or team name', date: 'First delivery date', label: 'Scheduled delivery' },
  teams:   { org: 'Team or gym name', date: 'Preferred delivery date', label: 'Team or gym' },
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
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const chosen = f.getAll('flav');
  const messages = [
    [oform.elements.name, $('#nameError'), name ? '' : 'Enter your full name.'],
    [oform.elements.email, $('#emailError'), validEmail ? '' : 'Enter a valid email address.'],
  ];
  for (const [input, error, message] of messages) {
    input.classList.toggle('is-bad', Boolean(message));
    input.setAttribute('aria-invalid', String(Boolean(message)));
    error.textContent = message;
    error.hidden = !message;
  }
  err.textContent = chosen.length ? '' : 'Select at least one flavor.';
  err.hidden = Boolean(chosen.length);
  if (!name || !validEmail || !chosen.length) {
    const invalidField = messages.find(([, , message]) => message)?.[0];
    (invalidField || oform.querySelector('[name="flav"]')).focus();
    if (!reduced) gsap.fromTo(oform, { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
    return;
  }
  const t = TYPE_TEXT[f.get('type')];
  $('#formDoneText').textContent = `${t.label} · ${f.get('qty')} · ${chosen.join(', ')}`;
  const emailBody = [
    ['Order type', t.label], ['Quantity', f.get('qty')], ['Flavors', chosen.join(', ')],
    ['Name', name], ['Email', email], ['Phone', f.get('phone').trim()],
    [t.org, f.get('org').trim()], [t.date, f.get('date')], ['Additional details', f.get('msg').trim()],
  ].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\r\n');
  const emailAddress = $('.contact__mail').getAttribute('href');
  const send = $('#sendOrderEmail');
  send.href = `${emailAddress}?subject=${encodeURIComponent('Bulk order inquiry')}&body=${encodeURIComponent(emailBody)}`;
  oform.classList.add('is-done');
  $('#formDone').hidden = false;
  send.focus();
  if (!reduced) gsap.from('#formDone > *', { y: 30, scale: 0.9, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: 'back.out(2)' });
});
$('#formAgain').addEventListener('click', () => {
  oform.reset(); setType('retail');
  oform.classList.remove('is-done'); $('#formDone').hidden = true;
  oform.elements.name.focus();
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

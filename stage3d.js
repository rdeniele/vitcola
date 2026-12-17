/* =========================================================
   Vi+Cola — Three.js stage (home page only, loads after home.js)
   1) a real 3D slim can wrapped in the flat label artwork
   2) the cola rendered in WebGL (depth, light, fizz, glassy bubbles)
   The scroll logic stays in home.js: this file only reads its state
   (liq, surfaceY, bubbles, drops, which can image is "on") and draws it.
   If WebGL is missing, nothing here runs and the 2D version stays.
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (hasGL) { startCan(); startLiquid(); }

/* ---------------------------------------------------------
   1. THE CAN
   --------------------------------------------------------- */
function startCan() {
  const host = document.querySelector('#can .can__bob');
  const shakeEl = document.getElementById('canShake');
  const canEl = document.getElementById('can');
  if (!host || !shakeEl) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'can__gl';
  canvas.setAttribute('aria-hidden', 'true');
  host.insertBefore(canvas, shakeEl);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // canvas is 190% x 124% of the can's box, so tilts and spins never clip
  const BOX_W = 1.9, BOX_H = 1.24, FOV = 16;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20);
  const dist = (BOX_H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  camera.position.set(0, 0.42, dist);
  camera.lookAt(0, 0.012, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-2, 2.5, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9b0, 2.2); rim.position.set(3, 1, -2); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xb8d4ff, 0.6); fill.position.set(2, -1, 2); scene.add(fill);

  // ---- geometry: slim 330 mL can, height 1, body radius 0.19 (the mockup's proportions)
  const R = 0.19, Y0 = -0.455, Y1 = 0.405;
  const profile = [
    [0.000, -0.488], [0.120, -0.486], [0.140, -0.494], [0.152, -0.500], [0.163, -0.497],
    [0.176, -0.486], [0.186, -0.472], [R, -0.458], [R, Y0], [R, Y1],
    [0.188, 0.418], [0.181, 0.432], [0.172, 0.448], [0.165, 0.462], [0.163, 0.470],
    [0.165, 0.478], [0.167, 0.486], [0.165, 0.493], [0.158, 0.496], [0.153, 0.490],
    [0.152, 0.482], [0.000, 0.480],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const alu = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.22 });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 160), alu);

  // label wraps the body; u = 0.5 (the logo panel) faces the camera
  const labelGeo = new THREE.CylinderGeometry(R + 0.0006, R + 0.0006, Y1 - Y0, 160, 1, true, -Math.PI, Math.PI * 2);
  const labelMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.08, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.14 });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.y = (Y0 + Y1) / 2;

  // pull tab + rivet on the lid
  const tabMat = new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 1, roughness: 0.3 });
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 12, 48), tabMat);
  tab.rotation.x = Math.PI / 2; tab.scale.set(1, 1.35, 0.6); tab.position.set(0, 0.486, 0.045);
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 24), tabMat);
  rivet.position.set(0, 0.484, 0);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.036, 32), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.45 }));
  mouth.rotation.x = -Math.PI / 2; mouth.scale.set(1, 1.4, 1); mouth.position.set(0, 0.4815, 0.098);

  const spin = new THREE.Group(); spin.add(shell, label, tab, rivet, mouth);
  const lean = new THREE.Group(); lean.add(spin); scene.add(lean);

  // ---- label textures: the flat artwork plus painted condensation drops
  const loader = new THREE.ImageLoader();
  const tex = {};
  const flavors = ['strength', 'recovery', 'glow'];
  const ready = Promise.all(flavors.map(flavor => new Promise(resolve => {
    loader.load(`assets/label-${flavor}.webp?v=1`, img => {
      tex[flavor] = withDew(img, renderer, flavor);
      resolve();
    }, undefined, resolve);
  })));

  // ---- state read from home.js each frame
  const imgs = {
    's-front': shakeEl.querySelector('[data-can="s-front"]'),
    's-side': shakeEl.querySelector('[data-can="s-side"]'),
    'r-front': shakeEl.querySelector('[data-can="r-front"]'),
    'g-front': shakeEl.querySelector('[data-can="g-front"]'),
  };
  const FLAV = { s: 'strength', r: 'recovery', g: 'glow' };
  const VIEW = { front: 0, side: (2 * Math.PI) / 3, back: (-2 * Math.PI) / 3 };
  let flav = 'strength', view = 'front';
  function readState() {
    let best = 's-front', bo = -1;
    for (const k in imgs) { const o = imgs[k] ? parseFloat(getComputedStyle(imgs[k]).opacity) : 0; if (o > bo) { bo = o; best = k; } }
    return { flav: FLAV[best[0]], view: best.endsWith('side') ? 'side' : 'front' };
  }

  // ---- motion: a spring towards the view angle, plus life (sway, scroll, mouse, taps)
  let ang = 0, angV = 0, extra = 0, leanX = 0, leanZ = 0, mx = 0, my = 0, kick = 0;
  const mobile = () => window.matchMedia('(max-width: 900px)').matches;
  window.addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  shakeEl.addEventListener('click', () => { extra += Math.PI * 2; kick = 1; });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function size() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, r.width * BOX_W), h = Math.max(1, r.height * BOX_H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile() ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(host); size();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canEl);

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!visible || document.hidden) return;
    const st = readState();
    if (st.flav !== flav) {   // new flavour: swap the wrap while it is under the cola, and spin it as it rises
      flav = st.flav; if (tex[flav]) { labelMat.map = tex[flav]; labelMat.needsUpdate = true; }
      extra += Math.PI * 2;
    }
    view = st.view;
    const t = now / 1000;
    const vel = (typeof lenis !== 'undefined' && lenis.velocity) || 0;
    const sway = reducedMotion ? 0 : Math.sin(t * 0.55) * 0.32 + Math.sin(t * 0.21) * 0.12;
    const scrollYaw = THREE.MathUtils.clamp(vel * 0.012, -0.9, 0.9);
    const target = VIEW[view] + sway + scrollYaw + extra + (mobile() ? 0 : mx * 0.6);
    // critically damped-ish spring
    angV += ((target - ang) * 38 - angV * 9) * dt;
    ang += angV * dt;
    // keep the numbers small once a full turn has finished
    if (Math.abs(target - ang) < 0.02 && Math.abs(extra) >= Math.PI * 2) { const n = Math.round(extra / (Math.PI * 2)) * Math.PI * 2; extra -= n; ang -= n; }
    kick *= Math.exp(-dt * 3.2);
    const lx = (mobile() ? 0 : my * 0.35) + THREE.MathUtils.clamp(vel * 0.004, -0.25, 0.25) + Math.sin(t * 9) * 0.18 * kick;
    const lz = (reducedMotion ? 0 : Math.sin(t * 0.7) * 0.05) + Math.sin(t * 11) * 0.22 * kick;
    leanX += (lx - leanX) * Math.min(1, dt * 5); leanZ += (lz - leanZ) * Math.min(1, dt * 5);
    spin.rotation.y = ang;
    lean.rotation.set(leanX, 0, leanZ);
    renderer.render(scene, camera);
  }

  ready.then(() => {
    if (!tex.strength) return;   // artwork failed to load: keep the 2D can
    labelMat.map = tex[readState().flav] || tex.strength; labelMat.needsUpdate = true;
    document.documentElement.classList.add('has-can3d');
    requestAnimationFrame(frame);
  });
}

// Typeset the label from the same values as the Products page.
function drawLabelDetails(ctx, flavor) {
  const facts = INFO[flavor];
  ctx.fillStyle = '#100f10';
  ctx.fillRect(1838, 673, 73, 140);
  ctx.fillRect(278, 467, 105, 35);
  if (flavor === 'recovery') ctx.fillRect(278, 634, 220, 38);

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('CANE SUGAR', 282, 490);
  if (flavor === 'recovery') {
    ctx.fillText('WITH ADDED', 282, 649);
    ctx.fillText('MAGNESIUM GLYCINATE', 282, 666);
  }

  ctx.fillRect(1525, 94, 372, 535);
  const left = 1548;
  const right = 1875;
  ctx.fillStyle = '#101012';
  ctx.font = '900 37px Arial';
  ctx.fillText('NUTRITION FACTS', left, 140, right - left);
  ctx.font = '20px Arial';
  ctx.fillText('1 serving per can (330 mL)', left, 175);
  ctx.fillRect(left, 195, right - left, 8);
  const rows = [
    ['Calories', facts.kcal], ['Total sugars', facts.sugar], ['Sodium', facts.sodium],
    ['Potassium', facts.potassium], [facts.extraName, facts.extra],
  ];
  for (const [index, [name, value]] of rows.entries()) {
    const y = 235 + index * 36;
    ctx.font = index === 0 ? 'bold 22px Arial' : '18px Arial';
    ctx.fillText(name, left, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, right, y);
    ctx.textAlign = 'left';
    ctx.fillRect(left, y + 11, right - left, index === rows.length - 1 ? 4 : 1);
  }
  ctx.font = 'bold 17px Arial';
  ctx.fillText('INGREDIENTS', left, 415);
  ctx.font = '16px Arial';
  let line = '';
  let y = 439;
  for (const word of facts.ingredients.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > right - left) {
      ctx.fillText(line, left, y);
      y += 21;
      line = word;
    } else {
      line = next;
    }
  }
  ctx.fillText(line, left, y);
  ctx.font = 'bold 16px Arial';
  ctx.fillText('STUDENT BRAND CONCEPT', left, 602);
}

// Paint small condensation drops onto the label so they turn with the can.
function withDew(img, renderer, flavor) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  drawLabelDetails(g, flavor);
  const band = c.height * 0.07, squash = 0.61;   // the wrap stretches the art vertically on the can
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const x = rnd() * c.width, y = band + 8 + rnd() * (c.height - band - 16);
    const w = 2.5 + rnd() ** 2.4 * 13, h = w * squash * (1 + rnd() * 0.25);
    const grd = g.createRadialGradient(x - w * 0.25, y - h * 0.3, 0, x, y, w);
    grd.addColorStop(0, 'rgba(255,255,255,.7)');
    grd.addColorStop(0.16, 'rgba(255,255,255,.14)');
    grd.addColorStop(0.6, 'rgba(255,255,255,.03)');
    grd.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

/* ---------------------------------------------------------
   2. THE COLA
   --------------------------------------------------------- */
function startLiquid() {
  const old = document.getElementById('liquid');
  if (!old || typeof liq === 'undefined' || typeof surfaceY !== 'function') return;
  const canvas = document.createElement('canvas');
  canvas.className = 'liquid liquid--gl';
  canvas.setAttribute('aria-hidden', 'true');
  old.after(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);   // CSS pixels, y down (set in size())

  // surface heights (front, back) sampled across the width, uploaded each frame
  const N = 256;
  const hData = new Float32Array(N * 4);
  const hTex = new THREE.DataTexture(hData, N, 1, THREE.RGBAFormat, THREE.FloatType);
  hTex.minFilter = hTex.magFilter = THREE.NearestFilter; hTex.needsUpdate = true;

  const U = {
    uH: { value: hTex }, uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uTime: { value: 0 },
    uCola: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3() }, uW: { value: 1 },
    uAlpha: { value: 0.7 }, uTop: { value: 0 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uH; uniform vec2 uRes; uniform float uDpr, uTime, uW, uAlpha, uTop;
      uniform vec3 uCola, uTint;
      const float N = ${N}.0;
      vec2 heights(float x){                     // linear sample of the uploaded surface (css px)
        float f = clamp(x / uRes.x, 0., 1.) * (N - 1.);
        float i = floor(f);
        vec4 a = texelFetch(uH, ivec2(int(i), 0), 0), b = texelFetch(uH, ivec2(int(min(i + 1., N - 1.)), 0), 0);
        return mix(a.xy, b.xy, f - i);
      }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int k = 0; k < 4; k++){ v += a * noise(p); p *= 2.03; a *= .5; } return v; }
      vec3 mixT(vec3 base, float k, float amt){ amt = min(.92, amt * uW); return clamp(base * k + (uTint - base * k) * amt, 0., 1.); }
      void main(){
        vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;   // css px, y down
        vec2 h = heights(px.x);
        float sF = h.x, sB = h.y;
        vec4 outc = vec4(0.);
        // back wave: a thinner, tinted layer behind the surface
        if (px.y > sB && px.y < sF) {
          vec3 c = mixT(uCola, .75, .5);
          float a = uAlpha * .55;
          outc = vec4(c * a, a);
        }
        if (px.y >= sF) {
          float d = px.y - sF;                                   // depth below the surface, px
          // light absorption: amber and glowing near the top, near-black deep down
          vec3 top = mixT(vec3(.70, .33, .09), 1.1, .5);
          vec3 mid = mixT(uCola * .85, 1., .18);
          vec3 deep = mixT(uCola * .16, 1., .02);
          vec3 c = mix(top, mid, 1. - exp(-d / 45.));
          c = mix(c, deep, 1. - exp(-d / 230.));
          // light scattering through the cola from behind the can's side of the screen
          c += mixT(vec3(.55, .22, .05), 1., .35) * exp(-d / 120.) * (.35 + .35 * fbm(vec2(px.x * .003, uTime * .05)));
          // wavy caustic light bands just below the surface
          vec2 q = vec2(px.x * .006, d * .010 - uTime * .25);
          float caus = pow(fbm(q + fbm(q * 1.7 + uTime * .1)), 3.) * 2.2;
          c += vec3(1., .6, .28) * caus * exp(-d / 130.) * .7;
          // soft light shafts from above
          float shaft = smoothstep(.55, 1., noise(vec2(px.x * .004 + uTime * .03, 0.)));
          c += vec3(.9, .5, .2) * shaft * exp(-d / 420.) * .12;
          // surface: bright meniscus line, then a darker lip, then a fresnel sheen
          float slope = (heights(px.x + 3.).x - heights(px.x - 3.).x) / 6.;
          float spec = pow(clamp(.5 - slope * 2.2, 0., 1.), 6.);
          c += vec3(1.) * smoothstep(2.6, 0., d) * (.55 + spec * .6);
          c *= 1. - .25 * smoothstep(2., 4., d) * smoothstep(9., 4., d);
          c += mixT(vec3(1.), 1., .3) * exp(-d / 14.) * .10;
          // fizz: tiny sparkling bubbles crowding the top layer
          vec2 g = vec2(px.x, px.y + uTime * 22.) / 3.;
          float sp = step(.985, hash(floor(g))) * exp(-d / 26.);
          c += vec3(1.) * sp * .55;
          float a = uAlpha + (1. - uAlpha) * clamp(d / (uRes.y * .5), 0., 1.) * .4;
          a = max(a, uTop);
          outc = vec4(c * a, a);
        }
        gl_FragColor = outc;
      }`,
  }));
  quad.frustumCulled = false;
  scene.add(quad);

  // bubbles and thrown drops as glassy sprites
  const MAXP = 600;
  const pPos = new Float32Array(MAXP * 3), pInfo = new Float32Array(MAXP * 2);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('info', new THREE.BufferAttribute(pInfo, 2).setUsage(THREE.DynamicDrawUsage));
  const PU = { uDpr: { value: 1 }, uDrop: { value: new THREE.Vector3(.6, .3, .1) } };
  const points = new THREE.Points(pGeo, new THREE.ShaderMaterial({
    uniforms: PU, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute vec2 info; varying float vKind; uniform float uDpr;
      void main(){ vKind = info.y; gl_PointSize = info.x * 2. * uDpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      varying float vKind; uniform vec3 uDrop;
      void main(){
        vec2 p = gl_PointCoord * 2. - 1.; float r = length(p);
        if (r > 1.) discard;
        vec4 c;
        if (vKind < .5) {   // carbonation bubble: clear centre, bright rim, a highlight
          float rimA = smoothstep(.62, .95, r) * .55;
          float hi = smoothstep(.35, .0, length(p - vec2(-.35, -.4))) * .9;
          float a = clamp(rimA + hi + .05, 0., 1.) * smoothstep(1., .9, r);
          c = vec4(vec3(1.) * a, a);
        } else {            // cola drop in the air: amber body, dark edge, highlight
          vec3 col = mix(uDrop * 1.25, uDrop * .45, smoothstep(.2, 1., r));
          col += vec3(1.) * smoothstep(.32, .0, length(p - vec2(-.3, -.35))) * .8;
          float a = smoothstep(1., .85, r) * .96;
          c = vec4(col * a, a);
        }
        gl_FragColor = c;
      }`,
  }));
  points.frustumCulled = false;
  scene.add(points);

  let W = 1, H = 1;
  function size() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = H; cam.updateProjectionMatrix();
    U.uRes.value.set(W, H); U.uDpr.value = dpr; PU.uDpr.value = dpr;
  }
  new ResizeObserver(size).observe(canvas); size();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  window.__glLiquid = true;            // home.js keeps the physics but stops drawing in 2D
  document.documentElement.classList.add('has-liquid3d');

  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const t = typeof nowS !== 'undefined' ? nowS : (now - t0) / 1000;
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * W;
      hData[i * 4] = surfaceY(x, t);
      hData[i * 4 + 1] = surfaceY(x, t * 0.8, 2.1) - 14;
    }
    hTex.needsUpdate = true;
    const lvl = liq.level * (0.15 + 0.85 * liq.intro);
    U.uTop.value = Math.min(1, Math.max(0, (lvl - 0.82) / 0.25));
    U.uTime.value = t;
    U.uAlpha.value = liq.alpha + (1 - liq.alpha) * U.uTop.value;
    U.uCola.value.set(liq.r / 255, liq.g / 255, liq.b / 255);
    U.uTint.value.set(liq.tr / 255, liq.tg / 255, liq.tb / 255);
    U.uW.value = liq.w ?? 1;
    // sprites
    let n = 0;
    const bs = typeof bubbles !== 'undefined' ? bubbles : [], ds = typeof drops !== 'undefined' ? drops : [];
    for (const b of bs) { if (n >= MAXP) break; pPos[n * 3] = b.x; pPos[n * 3 + 1] = b.y; pInfo[n * 2] = b.r * 1.15; pInfo[n * 2 + 1] = 0; n++; }
    for (const d of ds) { if (n >= MAXP) break; pPos[n * 3] = d.x; pPos[n * 3 + 1] = d.y; pInfo[n * 2] = d.r * 1.25; pInfo[n * 2 + 1] = 1; n++; }
    pGeo.setDrawRange(0, n);
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.info.needsUpdate = true;
    const k = Math.min(0.92, 0.22 * (liq.w ?? 1));
    PU.uDrop.value.set((liq.r + (liq.tr - liq.r) * k) / 255, (liq.g + (liq.tg - liq.g) * k) / 255, (liq.b + (liq.tb - liq.b) * k) / 255);
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
}

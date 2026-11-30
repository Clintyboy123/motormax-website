import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { SITE, STATIONS, SERVICES } from './content.js';

const QA = new URLSearchParams(location.search).has('qa');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- house curve: cubic-bezier(0.16, 1, 0.3, 1) ---------- */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t;
  const sy = t => ((ay * t + by) * t + cy) * t;
  const dx = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; if (Math.abs(e) < 1e-5) break; const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
    return sy(t);
  };
}
const ease = bezier(0.16, 1, 0.3, 1);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- content ---------- */
function noWidow(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let last = null; while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) last = walker.currentNode;
  if (last) last.nodeValue = last.nodeValue.replace(/\s+(\S+)\s*$/, ' $1');
}

function renderContent() {
  $$('[data-phone]').forEach(el => (el.textContent = SITE.phone));
  $$('[data-phone-href]').forEach(el => (el.href = SITE.phoneHref));
  $$('[data-email]').forEach(el => (el.textContent = SITE.email));
  $$('[data-email-href]').forEach(el => (el.href = SITE.emailHref));
  $$('[data-facebook]').forEach(el => (el.href = SITE.facebook));
  $('[data-address]').innerHTML = SITE.address.join('<br>');
  $('[data-hours]').textContent = SITE.hours;
  $('[data-year]').textContent = `© ${new Date().getFullYear()}`;
  $('[data-map]').src = `https://maps.google.com/maps?q=${encodeURIComponent(SITE.mapQuery)}&z=16&output=embed`;

  $('[data-stations]').outerHTML = STATIONS.map((s, i) => `
    <div class="panel ${i % 2 ? 'panel--right' : ''}" data-panel="${i + 1}">
      <p class="eyebrow"><span class="eyebrow__rule"></span>Angle 0${i + 1} · ${s.label}</p>
      <h2 class="h2">${s.title}</h2>
      <ul class="station__list">${s.items.map(t => `<li>${t}</li>`).join('')}</ul>
    </div>`).join('');

  $('[data-services]').innerHTML = SERVICES.map((t, i) => `
    <li class="service reveal"><span class="service__n">${String(i + 1).padStart(2, '0')}</span><span class="service__t">${t}</span></li>`).join('');

  $$('p, li, dd, .h2').forEach(el => { if (!el.closest('.eyebrow')) noWidow(el); });
}

/* ---------- smooth scroll ---------- */
let lenis = null;
function initScroll() {
  if (REDUCED || !window.Lenis) return;
  lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
  const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
function scrollToY(y) {
  if (lenis) lenis.scrollTo(y, { duration: 2.4, easing: ease });
  else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
}

/* ---------- the walk-around ---------- */
// Car yaw keeps increasing, so the car turns the whole way down.
// az = camera azimuth around the car (0 = looking at the nose), el = elevation, r = distance, x = horizontal frame offset.
const KEYS = {
  desktop: [
    { yaw: -38, el: 7,  r: 9.4,  x:  0.25, ty: 0.55 }, // 0 hero 3/4 front
    { yaw:  -8, el: 3,  r: 7.8,  x:  0.22, ty: 0.55 }, // 1 front
    { yaw:  90, el: 5,  r: 11.8, x: -0.19, ty: 0.55 }, // 2 side
    { yaw: 152, el: 11, r: 9.0,  x:  0.22, ty: 0.55 }, // 3 rear 3/4
    { yaw: 232, el: 58, r: 11.8, x: -0.19, ty: 0.30 }, // 4 above
    { yaw: 322, el: 9,  r: 10.4, x:  0.00, ty: 1.45 }, // 5 close, car low under the headline
  ],
  // tuned at 390×844; y lifts the car into the top half above the copy
  phone: [
    { yaw: -38, el: 9,  r: 16.5, x: 0, y: 0.25, ty: 0.55 },
    { yaw:  -8, el: 5,  r: 11.5, x: 0, y: 0.22, ty: 0.55 },
    { yaw:  90, el: 6,  r: 20.0, x: 0, y: 0.20, ty: 0.55 },
    { yaw: 152, el: 12, r: 14.5, x: 0, y: 0.22, ty: 0.55 },
    { yaw: 232, el: 60, r: 22.0, x: 0, y: 0.21, ty: 0.30 },
    { yaw: 322, el: 9,  r: 16.5, x: 0, y: 0.24, ty: 0.55 },
  ],
};

/* ---------- materials: the GLB came out of Blender with procedural shaders, so paint it here ---------- */
const MATS = {
  'Carpaint':            { color: '#f1f1ee', metalness: 0.0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 },
  'Chrome':              { color: '#ffffff', metalness: 1, roughness: 0.04 },
  'Chrome 2':            { color: '#ffffff', metalness: 1, roughness: 0.04 },
  'Aluminum':            { color: '#cfcfcf', metalness: 1, roughness: 0.28 },
  'Satin Metallic':      { color: '#3a3a3d', metalness: 1, roughness: 0.35 },
  'Satin Metallic Dark': { color: '#222224', metalness: 1, roughness: 0.4 },
  'Satin Metallic Black':{ color: '#141416', metalness: 1, roughness: 0.4 },
  'Satin Metallic Red':  { color: '#b3121a', metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 },
  'Satin Metallic Blue': { color: '#1d3a6b', metalness: 0.6, roughness: 0.35 },
  'Rims':                { color: '#141416', metalness: 0.85, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 },
  'Rims 2':              { color: '#141416', metalness: 0.85, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 },
  'Brake Disc':          { color: '#8c8c8c', metalness: 1, roughness: 0.42 },
  'Matte Plastic':       { color: '#101012', metalness: 0, roughness: 0.6 },
  'Glossy Plastic':      { color: '#060606', metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 },
  'Black gloss':         { color: '#060606', metalness: 0.2, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 },
  'Carbon Fiber Glossy': { color: '#18181a', metalness: 0.3, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 },
  'Metal hex':           { color: '#0c0c0d', metalness: 0.8, roughness: 0.4 },
  'Rubber':              { color: '#0c0c0c', metalness: 0, roughness: 0.85 },
  'Matte Plastic Interior': { color: '#1a1a1b', metalness: 0, roughness: 0.75 },
  'Satin Interior':      { color: '#7a7a7d', metalness: 0.9, roughness: 0.4 },
  'Satin Interior Dark': { color: '#2a2a2c', metalness: 0.9, roughness: 0.45 },
  'Carbon Fiber Interior': { color: '#1a1a1b', metalness: 0.3, roughness: 0.3, clearcoat: 1 },
  'Alcantara Black':     { color: '#151515', metalness: 0, roughness: 1 },
  'Alcantara White':     { color: '#e4ded3', metalness: 0, roughness: 1 },
  'Glass':               { color: '#0b0d10', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.62, depthWrite: false },
  'Headlight glass':     { color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.12, depthWrite: false },
  'Tail glass':          { color: '#3a0508', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.35, depthWrite: false },
  'Red glass':           { color: '#7a0006', metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.9, emissive: '#5a0003', emissiveIntensity: 0.6 },
  'Taillight Ridges':    { color: '#7a0006', metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.85 },
  'Tail lights':         { color: '#2a0003', emissive: '#ff1a1a', emissiveIntensity: 0.9, roughness: 0.3, metalness: 0 },
  'Front DRL':           { color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.6, roughness: 0.3, metalness: 0 },
};
const KEEP = ['map', 'normalMap', 'alphaMap', 'emissiveMap', 'aoMap', 'side', 'alphaTest', 'normalScale'];
function paint(o) {
  const old = o.material; if (!old) return;
  if (old.name === 'Ghost') { o.visible = false; return; }
  const spec = MATS[old.name]; if (!spec) return;
  const m = new THREE.MeshPhysicalMaterial({ name: old.name });
  KEEP.forEach(k => { if (old[k] !== undefined && old[k] !== null) m[k] = old[k]; });
  if (old.transparent && !('transparent' in spec)) { m.transparent = true; m.opacity = old.opacity; }
  for (const [k, val] of Object.entries(spec)) {
    if (k === 'color' || k === 'emissive') m[k] = new THREE.Color(val); else m[k] = val;
  }
  o.material = m; old.dispose();
}

/* ---------- studio: dark room, strip softboxes (what makes paint look like paint) ---------- */
function studioEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050505);
  const box = (w, h, x, y, z, rx, ry, k) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
  };
  box(10, 3, 0, 7, 0, Math.PI / 2, 0, 8);           // overhead softbox
  box(0.7, 7, -7, 2.5, 0, 0, Math.PI / 2, 12);       // left strip
  box(0.7, 7, 7, 2.5, 0, 0, -Math.PI / 2, 12);       // right strip
  box(8, 0.5, 0, 1.6, -8, 0, 0, 6);                 // back horizon strip
  box(8, 0.5, 0, 1.6, 8, 0, Math.PI, 5);            // front horizon strip
  box(3, 3, 6, 5, 6, -Math.PI / 4, -Math.PI / 4, 3); // fill card
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.02).texture; pmrem.dispose();
  return tex;
}

const STATION_NAMES = ['Scroll to turn', ...STATIONS.map(s => s.label), 'Free quote'];

function initWalkaround() {
  const hero = $('.hero');
  const stage = $('[data-stage]');
  const canvas = $('[data-canvas]');
  const panels = $$('[data-panel]').sort((a, b) => a.dataset.panel - b.dataset.panel);
  const degEl = $('[data-deg]'), barEl = $('[data-bar]'), nameEl = $('[data-stationname]');
  const N = panels.length - 1; // 5 segments
  let fit = 1, cur = 0, dirty = true, last = performance.now(), visible = true;

  /* renderer */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // studio light: soft key from above-front, cool rims behind
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
  key.shadow.radius = 6; key.shadow.bias = -0.0004;
  scene.add(key);
  const rimL = new THREE.DirectionalLight(0xdfe6ff, 0.6); rimL.position.set(-8, 4, -6); scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0xffffff, 0.4); rimR.position.set(8, 3, -4); scene.add(rimR);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x0a0a0b, 0.2));

  // floor: pool of light + contact shadow
  const pool = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    grd.addColorStop(0, 'rgba(255,255,255,0.16)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.05)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const floorLight = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false }));
  floorLight.rotation.x = -Math.PI / 2; floorLight.position.y = 0.001; scene.add(floorLight);
  const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.55 }));
  shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = 0.002; shadowFloor.receiveShadow = true; scene.add(shadowFloor);

  const pivot = new THREE.Group(); scene.add(pivot);

  /* load the car */
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  loader.load('assets/car.glb?v=2', gltf => {
    const car = gltf.scene;
    const box = new THREE.Box3().setFromObject(car);
    const size = box.getSize(new THREE.Vector3());
    const s = 5.2 / Math.max(size.x, size.z); // real W223 length ≈ 5.2 m
    car.scale.setScalar(s);
    const b2 = new THREE.Box3().setFromObject(car); const c2 = b2.getCenter(new THREE.Vector3());
    car.position.set(-c2.x, -b2.min.y, -c2.z);
    car.traverse(o => { if (o.isMesh) { paint(o); o.castShadow = true; o.receiveShadow = true; } });
    pivot.add(car);
    renderer.compile(scene, camera);
    dirty = true;
    requestAnimationFrame(() => document.documentElement.classList.add('is-ready'));
  }, undefined, err => { console.error('Car failed to load', err); });

  /* sizing */
  let W = 0, H = 0, layout = 'desktop';
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    layout = W < 768 || W / H < 1.05 ? 'phone' : 'desktop';
    document.documentElement.dataset.layout = layout;
    // keep the car the same share of the frame on narrower screens
    fit = layout === 'phone' ? clamp(0.46 / (W / H), 0.55, 1.4) : Math.max(1, 1.78 / (W / H));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, layout === 'phone' ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = layout === 'phone' ? 34 : 28;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  addEventListener('resize', resize); resize();

  /* scroll → target progress (0..N) with an eased settle at each angle */
  function targetProgress() {
    const top = hero.offsetTop, len = hero.offsetHeight - innerHeight;
    const p = clamp((scrollY - top) / len); // 0..1
    const s = p * N; const i = Math.min(N - 1, Math.floor(s)); const f = s - i;
    // hold briefly at each angle, then move on the house curve
    const moved = ease(clamp((f - 0.12) / 0.76));
    return { raw: p, s: i + moved };
  }

  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(stage);

  const v = new THREE.Vector3();
  function pose(s) {
    const K = KEYS[layout];
    const i = Math.min(K.length - 2, Math.floor(s)); const f = s - i;
    const a = K[i], b = K[i + 1];
    const yaw = lerp(a.yaw, b.yaw, f), el = lerp(a.el, b.el, f), r = lerp(a.r, b.r, f) * fit, x = lerp(a.x, b.x, f), y = lerp(a.y || 0, b.y || 0, f), ty = lerp(a.ty, b.ty, f);
    pivot.rotation.y = THREE.MathUtils.degToRad(yaw);
    const e = THREE.MathUtils.degToRad(el);
    camera.position.set(0, Math.sin(e) * r + 0.2, Math.cos(e) * r);
    v.set(0, ty + 0.35, 0); camera.lookAt(v);
    // shift the frame so the car sits beside the copy
    camera.setViewOffset(W, H, -x * W, y * H, W, H);
    return yaw;
  }

  function panelsAt(s) {
    panels.forEach((el, i) => {
      const d = Math.abs(s - i);
      const o = i === 0 ? clamp(1 - d / 0.35) : clamp(1 - (d - 0.12) / 0.3);
      const blur = (1 - o) * 14, y = (s - i) * -60;
      el.style.opacity = o.toFixed(3);
      el.style.filter = o > 0.995 ? 'none' : `blur(${blur.toFixed(1)}px)`;
      const base = el.classList.contains('panel--close') && layout !== 'phone' ? 'translateX(-50%)' : (layout === 'phone' ? '' : 'translateY(-50%)');
      el.style.transform = `${base} translateY(${y.toFixed(1)}px)`;
      el.classList.toggle('is-on', o > 0.6);
      if (i === 0 && o > 0.995 && !document.documentElement.classList.contains('is-loaded')) el.style.filter = '';
    });
  }

  function frame(now) {
    const dt = Math.min(64, now - last); last = now;
    const t = targetProgress();
    const k = REDUCED ? 1 : 1 - Math.pow(1 - 0.075, dt / 16.67); // frame-rate independent damping
    const next = cur + (t.s - cur) * k;
    if (Math.abs(next - cur) > 1e-5) { cur = next; dirty = true; }
    if (dirty && visible) {
      const yaw = pose(cur);
      renderer.render(scene, camera);
      panelsAt(cur);
      const deg = ((Math.round(yaw - KEYS[layout][0].yaw) % 360) + 360) % 360;
      degEl.textContent = String(deg).padStart(3, '0') + '°';
      barEl.style.transform = `scaleX(${(cur / N).toFixed(4)})`;
      nameEl.textContent = STATION_NAMES[Math.round(cur)];
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // "Take the walk-around" lands on the first angle
  $$('a[href="#walkaround"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const len = hero.offsetHeight - innerHeight;
    scrollToY(hero.offsetTop + len * ((1 + 0.12) / N));
  }));
}

/* ---------- chrome ---------- */
function initChrome() {
  const nav = $('[data-nav]'), toTop = $('[data-totop]'), hero = $('.hero');
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY, heroEnd = hero.offsetTop + hero.offsetHeight - innerHeight;
    nav.classList.toggle('is-solid', y > heroEnd - 10);
    nav.classList.toggle('is-hidden', y > 200 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    toTop.classList.toggle('is-on', y > heroEnd);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  $$('a[href^="#"]').forEach(a => {
    const id = a.getAttribute('href');
    if (id === '#walkaround' || id.length < 2) return;
    a.addEventListener('click', e => {
      const t = $(id); if (!t) return; e.preventDefault();
      scrollToY(id === '#top' ? 0 : t.getBoundingClientRect().top + scrollY - (id === '#top' ? 0 : 0));
    });
  });

  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.reveal').forEach((el, i) => {
    // siblings in a list stagger gently
    const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
    el.style.transitionDelay = `${Math.min(sib, 8) * 0.12}s`;
    io.observe(el);
  });
}

/* ---------- boot ---------- */
if (history.scrollRestoration) history.scrollRestoration = 'manual';
const nav = performance.getEntriesByType('navigation')[0];
if (nav && nav.type === 'reload' && !location.hash) scrollTo(0, 0);

renderContent();
initScroll();
initChrome();
try { initWalkaround(); } catch (e) { console.error(e); }
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-loaded')));
if (QA) document.documentElement.classList.add('is-qa');

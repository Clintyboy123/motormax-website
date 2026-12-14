import { SITE, STATIONS, SERVICES, MAKES, TEAM } from './content.js?v=6';
import { initMusic } from './music.js?v=3';
import { initHalftone } from './halftone.js?v=4';

const QA = new URLSearchParams(location.search).has('qa');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Data Saver or a 2G/3G connection: load only a third of the car frames (the turn still reads, just less silky)
const CONN = navigator.connection || {};
const LITE = !!CONN.saveData || /(^|-)(2g|3g)$/.test(CONN.effectiveType || '');
// resolves on the visitor's first sign of scrolling (or a link click), which is when the full film is worth fetching
const scrollIntent = new Promise(res => {
  const go = () => { ['wheel', 'touchstart', 'keydown', 'scroll', 'pointerdown'].forEach(t => removeEventListener(t, go)); res(); };
  ['wheel', 'touchstart', 'keydown', 'scroll', 'pointerdown'].forEach(t => addEventListener(t, go, { passive: true }));
});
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
  // quote buttons: WhatsApp when the client's number is set, otherwise email
  const wa = SITE.whatsapp && `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(SITE.whatsappText)}`;
  $$('[data-quote-href]').forEach(el => {
    el.href = wa || SITE.emailHref;
    if (wa) { el.target = '_blank'; el.rel = 'noopener'; el.setAttribute('aria-label', 'Get a free quote on WhatsApp'); }
  });
  if (wa) {
    $$('[data-whatsapp-href]').forEach(el => (el.href = wa));
    $$('[data-whatsapp]').forEach(el => (el.textContent = SITE.whatsapp.replace(/^27/, '0').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')));
    $$('[data-whatsapp-row]').forEach(el => (el.hidden = false));
  }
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

  $('[data-makes]').innerHTML = MAKES.map(([file, name], i) => `
    <li class="make" style="--i:${i}"><img src="assets/makes/${file}.png?v=2" alt="${name}" width="400" height="240" loading="lazy" decoding="async"></li>`).join('');

  // team: the set is drawn twice so the track can loop without a seam; the copy is hidden from screen readers
  const card = (m, i, copy) => `
    <li class="member"${copy ? ' aria-hidden="true"' : ''}>
      <button class="member__btn" type="button" data-person-open="${i}"${copy ? ' tabindex="-1"' : ''} aria-label="${m.name}, ${m.role}. View profile">
        <figure>
          <div class="member__photo"><img src="${m.photo}?v=2" alt="" width="400" height="500" loading="lazy" decoding="async" draggable="false"></div>
          <figcaption><span class="member__name">${m.name}</span><span class="member__role">${m.role}</span></figcaption>
        </figure>
      </button>
    </li>`;
  $('[data-team-track]').innerHTML = TEAM.map((m, i) => card(m, i, false)).join('') + TEAM.map((m, i) => card(m, i, true)).join('');

  $$('p, li:not(.make):not(.member), dd, .h2, .member__name, .member__role').forEach(el => { if (!el.closest('.eyebrow')) noWidow(el); });

  // "every angle." lights up letter by letter (screen readers get the words, not the letters)
  $$('[data-lit]').forEach(el => {
    const text = el.textContent.replace(/\s+/g, ' ').trim(); // no-widow may already have made the space non-breaking
    let i = 0;
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${[...text].map(ch =>
      ch === ' ' ? '\u00A0' : `<span class="lit__c" style="--i:${i++}">${ch}</span>`).join('')}</span>`;
  });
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
// The car is a Cycles turntable rendered from the Blender file (render/setup_turntable.py):
// 433 transparent frames, 0.83° apart; the car keeps turning while the camera changes height between six stops.
// Each frame is cropped to the car + shadow; frames.json holds every crop box in full-frame (1600×1000) pixels.
const FRAMES = { count: 433, stops: [0, 36, 153, 228, 324, 432], version: 7, full: [1600, 1000], crops: null };
// Scroll feel: the car turns at one even speed per degree, and eases (never stops) around each stop so the copy can be read.
// SLOW = how much slower it turns at a stop (4 → 5× slower), SPREAD = how many frames the slow-down takes to blend in and out.
const FEEL = { SLOW: 4, SPREAD: 13.5, SHOW: 7.5, FADE: 10.5, DAMP: 0.1 };
// Where the frame sits on screen at each stop. x = centre offset (share of width), y = centre (share of height), s = size.
const PLACE = {
  desktop: [
    { x:  0.235, y: 0.53, s: 1.00 }, // hero 3/4 front
    { x:  0.22, y: 0.52, s: 1.00 },  // front
    { x: -0.215, y: 0.53, s: 0.80 }, // side
    { x:  0.22, y: 0.52, s: 1.00 },  // rear 3/4
    { x: -0.215, y: 0.52, s: 0.80 }, // above
    { x:  0.00, y: 0.66, s: 0.92 },  // close, under the headline
  ],
  phone: [
    { x: 0, y: 0.27, s: 1.0 },  // hero
    { x: 0, y: 0.25, s: 1.0 },  // front
    { x: 0, y: 0.25, s: 0.78 }, // side
    { x: 0, y: 0.25, s: 1.0 },  // rear
    { x: 0, y: 0.25, s: 0.80 }, // above
    { x: 0, y: 0.27, s: 1.0 },  // close
  ],
};
const STATION_NAMES = ['Scroll to turn', ...STATIONS.map(s => s.label), 'Free quote'];
const STOP_YAW = [0, 30, 128, 190, 270, 360];
const smooth = t => t * t * (3 - 2 * t);

// Scroll ↔ frame table. Scroll needed per frame = 1 + SLOW·Σ gaussian(stop), so the car's speed changes
// continuously: no lurch when it leaves a stop, no jolt when it reaches one.
function buildMap() {
  const step = 0.25, n = Math.round((FRAMES.count - 1) / step) + 1;
  const F = new Float32Array(n), C = new Float32Array(n);
  let acc = 0;
  for (let j = 0; j < n; j++) {
    const f = j * step; F[j] = f;
    let rho = 1;
    for (const s of FRAMES.stops) rho += FEEL.SLOW * Math.exp(-(((f - s) / FEEL.SPREAD) ** 2));
    if (j) acc += rho * step;
    C[j] = acc;
  }
  for (let j = 0; j < n; j++) C[j] /= acc;
  return {
    toFrame(p) { // scroll progress 0..1 → frame position
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; (C[m] <= p ? (lo = m) : (hi = m)); }
      const t = C[hi] > C[lo] ? (p - C[lo]) / (C[hi] - C[lo]) : 0;
      return F[lo] + (F[hi] - F[lo]) * clamp(t);
    },
    toScroll(f) { const x = clamp(f / step, 0, n - 1), j = Math.floor(x), k = Math.min(n - 1, j + 1); return C[j] + (C[k] - C[j]) * (x - j); },
  };
}

function initWalkaround() {
  const hero = $('.hero');
  const stage = $('[data-stage]');
  const canvas = $('[data-canvas]');
  const ctx = canvas.getContext('2d');
  const panels = $$('[data-panel]').sort((a, b) => a.dataset.panel - b.dataset.panel);
  const degEl = $('[data-deg]'), barEl = $('[data-bar]'), nameEl = $('[data-stationname]');
  const S = FRAMES.stops, N = S.length - 1;
  const map = buildMap();
  if (QA) window.__stopP = S.map(f => map.toScroll(f));
  let W = 0, H = 0, dpr = 1, layout = 'desktop', set = '';
  let lastF = null; // last drawn frame position, for motion blur
  let driving = false; // a snap glide is steering the car frame by frame: show it as is, no smoothing lag
  let p = 0, fd = 0, still = 0, dirty = true, last = performance.now(), visible = true, gen = 0;

  /* real-time car (three.js). Until it's ready the hero frame shows as a poster; if WebGL or the model
     isn't available (or ?frames is in the URL), the Cycles frame sequence below takes over as before. */
  const canvas3d = $('[data-canvas3d]');
  let car3d = null;
  const threeOutcome = (async () => {
    // only Data Saver or 2G skip it (3G is often just high-latency Wi-Fi, and the frames weigh more than the model)
    if (!canvas3d || CONN.saveData || /2g$/.test(CONN.effectiveType || '') || new URLSearchParams(location.search).has('frames')) return false;
    try {
      const { createCar3D } = await import('./car3d.js?v=1');
      const phone = matchMedia('(max-width: 767px), (pointer: coarse)').matches;
      const c = await createCar3D(canvas3d, { phone, reduced: REDUCED });
      c.resize(W, H, window.devicePixelRatio || 1);
      car3d = c; dirty = true;
      if (QA) window.__car3d = c;
      stage.classList.add('is-3d');
      car3d.scan(); // the first look: one inspection sweep as the car appears
      return true;
    } catch (e) {
      console.warn('Real-time car unavailable, using the rendered frames.', e);
      return false;
    }
  })();

  /* frames: hero frame first, then the stops, then coarse-to-fine so the turn gets smoother as it loads */
  let imgs = new Array(FRAMES.count);
  let loaded = new Uint8Array(FRAMES.count);
  const src = i => `assets/frames/${set}/${String(i).padStart(4, '0')}.webp?v=${FRAMES.version}`;
  function load(i, g) {
    return new Promise(res => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => {
        // decode off the main thread before the first draw, so scrolling never waits on it
        const done = () => { if (g === gen) { imgs[i] = im; loaded[i] = 1; dirty = true; } res(); };
        (im.decode ? im.decode() : Promise.resolve()).then(done, done);
      };
      im.onerror = () => res();
      im.src = src(i);
    });
  }
  async function loadAll() {
    const g = ++gen;
    imgs = new Array(FRAMES.count); loaded = new Uint8Array(FRAMES.count);
    // crop boxes and the hero frame download side by side (both are also preloaded in <head>)
    const crops = FRAMES.crops ? Promise.resolve() : fetch(`assets/frames/frames.json?v=${FRAMES.version}`)
      .then(r => r.json()).then(j => { FRAMES.crops = j.crops; }).catch(() => { FRAMES.crops = []; });
    await Promise.all([crops, load(0, g)]);
    document.documentElement.classList.add('is-ready');
    if (await threeOutcome) return; // the real-time car is running: the frames aren't needed
    const all = Array.from({ length: FRAMES.count }, (_, i) => i);
    const uniq = list => list.filter((v, i, a) => a.indexOf(v) === i && v !== 0);
    // Phase 1: the stops and every 3rd frame (a third of the data), enough for a smooth turn with the frame dissolve.
    // Phase 2: the in-between frames, only once the visitor starts scrolling, and never on Data Saver or a slow
    // connection, so someone who just wants the phone number doesn't pay for the whole film.
    const coarse = uniq([...S, ...[12, 6, 3].flatMap(m => all.filter(i => i % m === 0))]);
    const fine = all.filter(i => i % 3 !== 0 && !S.includes(i));
    const run = async order => {
      let k = 0;
      const worker = async () => { while (k < order.length && g === gen) { const i = order[k++]; await load(i, g); } };
      // 16 at a time: on a distant CDN each request waits on latency, so parallel requests are what make it fast
      await Promise.all(Array.from({ length: 16 }, worker));
    };
    await run(coarse);
    if (g !== gen || LITE) return;
    await scrollIntent;
    if (g === gen) await run(fine);
  }
  function nearestLoaded(i) {
    for (let d = 0; d < FRAMES.count; d++) {
      if (i - d >= 0 && loaded[i - d]) return i - d;
      if (i + d < FRAMES.count && loaded[i + d]) return i + d;
    }
    return -1;
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    if (w === W && h === H && d === dpr && set) return; // phone URL bar show/hide: nothing to do
    W = w; H = h;
    layout = W < 768 || W / H < 1.05 ? 'phone' : 'desktop';
    document.documentElement.dataset.layout = layout;
    dpr = d;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const want = (layout === 'phone' ? W * 1.3 : Math.min(W * 0.8, H * 1.3)) * dpr;
    const nextSet = want > 1200 ? 'lg' : 'sm'; // phones (even at 2–3× DPR) stay on the light set
    const forced = QA && new URLSearchParams(location.search).get('set');
    if ((forced || nextSet) !== set) { set = forced || nextSet; loadAll(); }
    if (car3d) car3d.resize(W, H, window.devicePixelRatio || 1);
    dirty = true;
  }

  const scrollProgress = () => clamp((scrollY - hero.offsetTop) / (hero.offsetHeight - innerHeight));
  const segOf = f => { let i = 0; while (i < N - 1 && f >= S[i + 1]) i++; return i; };

  function draw(f) {
    const i = segOf(f), u = smooth(clamp((f - S[i]) / (S[i + 1] - S[i])));
    const P = PLACE[layout], a = P[i], b = P[i + 1];
    const x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u), sc = lerp(a.s, b.s, u);
    // the render is 16:10 and the car fills about two thirds of its width
    let w = layout === 'phone' ? W * 1.3 : Math.min(W * 0.8, H * 1.3);
    w *= sc; const h = w / 1.6;
    const left = W * (0.5 + x) - w / 2, top = H * y - h / 2, k = w / FRAMES.full[0];
    if (car3d) {
      car3d.render(f, { cx: left + w / 2, cy: top + h / 2, w, h });
      return lerp(STOP_YAW[i], STOP_YAW[i + 1], clamp((f - S[i]) / (S[i + 1] - S[i])));
    }
    const f0 = Math.floor(f), t = f - f0;
    const A = nearestLoaded(f0), B = Math.min(FRAMES.count - 1, f0 + 1);
    const put = n => {
      const c = FRAMES.crops && FRAMES.crops[n];
      if (c) ctx.drawImage(imgs[n], left + c[0] * k, top + c[1] * k, c[2] * k, c[3] * k);
      else ctx.drawImage(imgs[n], left, top, w, h);
    };
    ctx.clearRect(0, 0, W, H);
    const df = lastF === null ? 0 : f - lastF; lastF = f;
    if (A >= 0 && Math.abs(df) > 1.1 && !REDUCED) {
      // the car moved more than one frame since the last refresh: blend the frames it passed, like a camera's motion blur
      const n = Math.min(6, Math.ceil(Math.abs(df))); // up to 6 samples keeps the smear continuous on fast jumps
      for (let s = 0; s < n; s++) {
        const idx = nearestLoaded(Math.round(f - df * s / n));
        if (idx < 0) continue;
        ctx.globalAlpha = 1 / (s + 1); put(idx); // running average: every sample gets equal weight
      }
      ctx.globalAlpha = 1;
    } else if (A >= 0) {
      ctx.globalAlpha = 1; put(A);
      // short dissolve into the next frame (0.83° away): crisp frames most of the time, never a hard jump
      const tt = smooth(clamp((t - 0.25) / 0.5));
      if (tt > 0.005 && A === f0 && loaded[B] && B !== A) { ctx.globalAlpha = tt; put(B); ctx.globalAlpha = 1; }
    }
    const fi = clamp((f - S[i]) / (S[i + 1] - S[i]));
    return lerp(STOP_YAW[i], STOP_YAW[i + 1], fi);
  }

  // copy for each stop is fully shown within SHOW frames of it and fades out over the next FADE frames
  function panelsAt(f) {
    panels.forEach((el, i) => {
      const d = f - S[i];
      const o = 1 - smooth(clamp((Math.abs(d) - FEEL.SHOW) / FEEL.FADE));
      const blur = (1 - o) * 14, y = clamp(d / (FEEL.SHOW + FEEL.FADE), -1, 1) * -48;
      el.style.opacity = o.toFixed(3);
      el.style.filter = o > 0.995 ? 'none' : `blur(${blur.toFixed(1)}px)`;
      const base = el.classList.contains('panel--close') && layout !== 'phone' ? 'translateX(-50%)' : (layout === 'phone' ? '' : 'translateY(-50%)');
      el.style.transform = `${base} translateY(${y.toFixed(1)}px)`;
      el.classList.toggle('is-on', o > 0.6);
      // lit headings play once the slide has arrived, and reset once it has gone, so they replay on every visit
      if (o > 0.97) {
        if (!el.classList.contains('is-lit') && car3d) car3d.scan(); // each angle gets its inspection sweep
        el.classList.add('is-lit');
      } else if (o < 0.2) el.classList.remove('is-lit');
    });
  }

  function frame(now) {
    const dt = Math.min(64, now - last); last = now;
    const target = scrollProgress();
    const k = REDUCED || driving ? 1 : 1 - Math.pow(1 - FEEL.DAMP, dt / 16.67); // frame-rate independent damping
    const next = p + (target - p) * k;
    if (Math.abs(next - p) > 1e-6) { p = next; dirty = true; still = 0; } else still += dt;
    // once scrolling has stopped for a moment, settle on the nearest whole frame so the car never rests on a blend
    const fT = still > 120 && !car3d ? Math.round(map.toFrame(p)) : map.toFrame(p); // whole frames only matter for the image sequence
    if (car3d && car3d.busy()) dirty = true;
    const nf = fd + (fT - fd) * (REDUCED || driving ? 1 : 1 - Math.pow(1 - 0.22, dt / 16.67));
    if (Math.abs(nf - fd) > 1e-4) { fd = nf; dirty = true; } else if (fd !== fT) { fd = fT; dirty = true; }
    if (dirty && visible) {
      const f = fd;
      const t0 = performance.now();
      const yaw = draw(f);
      if (QA) (window.__trace = window.__trace || []).push([+now.toFixed(1), +p.toFixed(5), +f.toFixed(4), scrollY, +(performance.now() - t0).toFixed(2)]);
      panelsAt(f);
      degEl.textContent = String(Math.round(yaw) % 360).padStart(3, '0') + '°';
      barEl.style.transform = `scaleX(${p.toFixed(4)})`;
      let near = 0; S.forEach((s, i) => { if (Math.abs(f - s) < Math.abs(f - S[near])) near = i; });
      nameEl.textContent = STATION_NAMES[near];
      dirty = false;
    }
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; dirty = true; }).observe(stage);
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  /* ---------- slide snapping: one gesture = one angle, so no copy is ever scrolled past ---------- */
  const SNAP = { DURATION: 4, UNLOCK: 0.9, QUIET: 200, SWIPE: 24, IDLE: 220 };
  // the car's turn per swipe: quicker on touch screens, where people swipe through slides in quick succession
  const CAR_TIME = matchMedia('(pointer: coarse)').matches ? 2.4 : SNAP.DURATION;
  const stopY = i => hero.offsetTop + (hero.offsetHeight - innerHeight) * map.toScroll(S[i]);
  const heroEnd = () => hero.offsetTop + hero.offsetHeight - innerHeight;
  const inHero = () => scrollY >= hero.offsetTop - 1 && scrollY <= heroEnd() + 1;
  let slide = 0, moving = false, startedAt = 0, lastWheel = 0, idleTimer = 0, glideId = 0;
  const nearestSlide = () => { let b = 0; S.forEach((_, i) => { if (Math.abs(scrollY - stopY(i)) < Math.abs(scrollY - stopY(b))) b = i; }); return b; };

  function glide(y, onDone) {
    driving = false; moving = true; startedAt = performance.now();
    const done = () => { moving = false; onDone && onDone(); };
    if (lenis) { lenis.scrollTo(y, { duration: REDUCED ? 0 : SNAP.DURATION, easing: ease, force: true, onComplete: done }); return; }
    // no Lenis (reduced motion): jump; otherwise run the same 4 s house curve by hand
    if (REDUCED) { window.scrollTo(0, y); done(); return; }
    const from = scrollY, t0 = performance.now(), id = ++glideId;
    (function tick(t) {
      if (id !== glideId) return;
      const k = Math.min(1, (t - t0) / (SNAP.DURATION * 1000));
      window.scrollTo(0, from + (y - from) * ease(k));
      k < 1 ? requestAnimationFrame(tick) : done();
    })(t0);
  }
  // The car's turn follows CAR_EASE in frame space: noticeable start, 80% there at half time, long gentle settle,
  // with a peak speed only ~1.9x the average (the house curve peaks at 6x, which skips frames on long turns).
  const CAR_EASE = bezier(0.25, 0.4, 0.4, 1);
  function glideCar(i, onDone) {
    moving = true; startedAt = performance.now();
    const len = () => hero.offsetHeight - innerHeight;
    const fFrom = map.toFrame(scrollProgress()), fTo = S[i], t0 = performance.now(), id = ++glideId;
    const to = y => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); };
    if (REDUCED || Math.abs(fTo - fFrom) < 0.01) { to(stopY(i)); moving = false; onDone && onDone(); return; }
    driving = true;
    (function tick(now) {
      if (id !== glideId) return;
      const k = Math.min(1, (now - t0) / (CAR_TIME * 1000));
      to(hero.offsetTop + len() * map.toScroll(fFrom + (fTo - fFrom) * CAR_EASE(k)));
      if (k < 1) requestAnimationFrame(tick); else { moving = false; driving = false; onDone && onDone(); }
    })(t0);
  }
  function goTo(i) {
    if (i < 0) return;
    if (i > N) { glideId++; glide($('#specialists').getBoundingClientRect().top + scrollY); slide = N; return; } // past the last slide: on to the page
    slide = i;
    if (inHero()) glideCar(i); else { glideId++; glide(stopY(i)); } // coming back up from below: scroll in first
  }
  // can the next step start? (lets the turn mostly finish, and waits out trackpad momentum)
  const ready = now => !moving || (now - startedAt) / 1000 > SNAP.UNLOCK;
  // between the last slide and the next section, the first scroll up glides straight back to the last slide
  const specTop = () => $('#specialists').getBoundingClientRect().top + scrollY;
  const inReentry = () => scrollY > heroEnd() + 1 && scrollY <= specTop() + 1;
  // the menu overlay is open: gestures belong to it, not to the walk-around
  const menuOpen = () => document.documentElement.classList.contains('menu-open');
  const owns = dir => !menuOpen() && (inHero() || (dir < 0 && inReentry()));
  function step(dir) {
    if (inReentry()) { goTo(N); return; }
    if (!moving) slide = nearestSlide();
    goTo(slide + dir);
  }
  document.addEventListener('wheel', e => {
    if (e.ctrlKey) return; // ctrl = pinch zoom
    const dir = Math.sign(e.deltaY); if (!dir || !owns(dir)) return;
    e.preventDefault(); e.stopPropagation(); // keep Lenis and the browser out of it
    const now = performance.now(), quiet = now - lastWheel > SNAP.QUIET;
    lastWheel = now;
    if (quiet && ready(now)) step(dir);
  }, { capture: true, passive: false });

  // Touch: Lenis cancels any running scroll animation on every touch event, so while a swipe belongs to the
  // walk-around it is stopped here (capture phase) and never reaches Lenis.
  let touchY = null, touched = false;
  document.addEventListener('touchstart', e => {
    touchY = !menuOpen() && (inHero() || inReentry()) ? e.touches[0].clientY : null; touched = false;
    if (touchY !== null) e.stopPropagation();
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', e => {
    if (touchY === null) return;
    const dy = touchY - e.touches[0].clientY;
    // below the hero, a fresh swipe on down the page is plain native scroll (a swipe that already started a glide stays ours)
    if (!touched && !inHero() && dy > 0) { touchY = null; return; }
    e.preventDefault(); e.stopPropagation(); // the swipe is ours
    if (!touched && Math.abs(dy) > SNAP.SWIPE && ready(performance.now())) { touched = true; step(Math.sign(dy)); }
  }, { capture: true, passive: false });
  document.addEventListener('touchend', e => { if (touchY !== null) e.stopPropagation(); touchY = null; }, { capture: true, passive: true });

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir || !owns(dir)) return;
    e.preventDefault();
    if (ready(performance.now())) step(dir);
  });

  // scrollbar drag, reload or find-in-page left us between slides: settle on the nearest one
  addEventListener('scroll', () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (moving || !inHero()) return;
      const i = nearestSlide();
      if (Math.abs(scrollY - stopY(i)) > 2) { slide = i; glideCar(i); }
    }, SNAP.IDLE);
  }, { passive: true });

  // "Take the walk-around" lands on the first angle
  $$('a[href="#walkaround"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); goTo(1); }));
  if (QA) window.__snap = { goTo, stopY, get slide() { return slide; }, get moving() { return moving; } };
}

/* ---------- chrome ---------- */
/* ---------- phone + tablet menu ---------- */
function initMenu() {
  const btn = $('[data-menu-btn]'), menu = $('[data-menu]'), root = document.documentElement, nav = $('[data-nav]');
  if (!btn || !menu) return;
  const isOpen = () => root.classList.contains('menu-open');
  const set = open => {
    root.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    // keep keyboard focus inside the menu while it's open
    ['main', 'footer', '.music', '.to-top'].forEach(s => { const el = $(s); if (el) el.inert = open; });
    if (open) { nav.classList.remove('is-hidden'); if (lenis) lenis.stop(); menu.querySelector('a').focus({ preventScroll: true }); }
    else if (lenis) lenis.start();
  };
  btn.addEventListener('click', () => set(!isOpen()));
  // a menu link closes the menu first, then its normal scroll runs
  $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); } });
  matchMedia('(min-width: 1024px)').addEventListener('change', e => { if (e.matches && isOpen()) set(false); });
}

function initChrome() {
  initMenu();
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

/* ---------- team carousel: drifts left to right at one steady speed, whatever the screen size ---------- */
/* Team carousel: drifts left to right at one steady speed (the marquee exception to the house curve), and can
   be dragged or swiped, scrolled sideways on a trackpad (or shift + wheel), or stepped with the arrow buttons.
   A drag hands its speed back on release and the drift returns smoothly. The set is drawn twice so x wraps
   without a seam. Clicking a card opens that person's profile (initPeople). */
function initTeam() {
  const team = $('[data-team]'), track = $('[data-team-track]'); if (!team || !track) return null;
  const SPEED = REDUCED ? 0 : 36; // px per second: slow enough to read every name as it passes
  let setW = 1, x = 0, v = SPEED, onScreen = false, hover = false, paused = false, focusIn = false, held = false;
  let glide = null, raf = 0, last = 0;
  const measure = () => { setW = track.scrollWidth / 2 || 1; x = ((x % setW) + setW) % setW; apply(); };
  const apply = () => { track.style.transform = `translate3d(${(x - setW).toFixed(2)}px, 0, 0)`; };
  const cardW = () => { const m = track.querySelector('.member'); return m ? m.getBoundingClientRect().width + parseFloat(getComputedStyle(m).marginRight) : 300; };
  const glideBy = (d, dur = 1000) => { glide = { from: x, to: x + d, t0: performance.now(), dur }; v = 0; wake(); };

  // drag / swipe
  let pid = null, sx = 0, sy = 0, lx = 0, lt = 0, vel = 0, dragging = false, swallowClick = false;
  team.addEventListener('pointerdown', (e) => {
    if (e.button || pid !== null) return;
    pid = e.pointerId; sx = lx = e.clientX; sy = e.clientY; lt = e.timeStamp; vel = 0;
  });
  team.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!dragging) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { dragging = true; glide = null; team.setPointerCapture(pid); team.classList.add('is-dragging'); }
      else if (Math.abs(dy) > 10) { pid = null; return; } // a vertical swipe: leave it to the page
      else return;
    }
    const dt = Math.max(1, e.timeStamp - lt) / 1000, step = e.clientX - lx;
    vel = vel * 0.6 + (step / dt) * 0.4;
    x += step; lx = e.clientX; lt = e.timeStamp; apply();
  });
  const release = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false; team.classList.remove('is-dragging');
    v = e.timeStamp - lt > 90 ? 0 : Math.max(-2400, Math.min(2400, vel)); // a flick carries on, a held stop doesn't
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);
    wake();
  };
  team.addEventListener('pointerup', release);
  team.addEventListener('pointercancel', release);
  team.addEventListener('click', (e) => { if (swallowClick) { e.preventDefault(); e.stopPropagation(); swallowClick = false; } }, true);
  // sideways trackpad scroll or shift + wheel
  team.addEventListener('wheel', (e) => {
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    glide = null; v = 0; x -= d; apply(); wake();
  }, { passive: false });
  team.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
  team.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hover = false; });
  // keyboard: a focused card stops the drift and is brought fully into view
  team.addEventListener('focusin', (e) => {
    focusIn = true;
    const r = e.target.getBoundingClientRect(), box = team.getBoundingClientRect(), pad = box.width * 0.1;
    if (r.left < box.left + pad) glideBy(box.left + pad - r.left);
    else if (r.right > box.right - pad) glideBy(box.right - pad - r.right);
  });
  team.addEventListener('focusout', (e) => { if (!team.contains(e.relatedTarget)) focusIn = false; });

  const frame = (t) => {
    raf = 0;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (!dragging) {
      if (glide) {
        const k = Math.min(1, (t - glide.t0) / glide.dur);
        x = glide.from + (glide.to - glide.from) * ease(k);
        if (k >= 1) glide = null;
      } else {
        const target = paused || hover || focusIn || held ? 0 : SPEED;
        v += (target - v) * (1 - Math.exp(-dt * 3)); // drift returns (and flicks settle) smoothly
        x += v * dt;
      }
      x = ((x % setW) + setW) % setW;
      apply();
    }
    if (onScreen) raf = requestAnimationFrame(frame); else last = 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  measure();
  new ResizeObserver(measure).observe(track);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(team);

  const btn = $('[data-team-toggle]');
  if (btn) btn.addEventListener('click', () => {
    paused = !paused;
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', paused ? 'Play the team carousel' : 'Pause the team carousel');
  });
  $$('[data-team-step]').forEach(b => b.addEventListener('click', () => glideBy(-Number(b.dataset.teamStep) * cardW())));
  return { hold(on) { held = on; wake(); } };
}

/* Profile viewer: the full photo with the person's name, role and bio, on a solid backdrop. Arrows, swipe and
   the arrow keys go to the next person; Esc, the close button or a click outside closes it and focus returns. */
function initPeople(carousel) {
  const dlg = $('[data-person]'); if (!dlg || !TEAM.length) return;
  const img = $('[data-person-img]', dlg), name = $('[data-person-name]', dlg), role = $('[data-person-role]', dlg),
    bio = $('[data-person-bio]', dlg), count = $('[data-person-count]', dlg), body = $('[data-person-body]', dlg);
  const pad = n => String(n).padStart(2, '0');
  let idx = 0, opener = null, busy = false;
  const fill = (i) => {
    idx = (i + TEAM.length) % TEAM.length;
    const m = TEAM[idx];
    img.src = `${m.photo}?v=2`; img.alt = `Photo of ${m.name}`;
    name.textContent = m.name; role.textContent = m.role; bio.textContent = m.bio || '';
    count.textContent = `${pad(idx + 1)} / ${pad(TEAM.length)}`;
    noWidow(bio);
  };
  const open = (i, from) => {
    opener = from; fill(i);
    dlg.showModal();
    if (lenis) lenis.stop();
    if (carousel) carousel.hold(true);
    requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-in')));
  };
  const close = () => {
    if (!dlg.open || dlg.classList.contains('is-closing')) return;
    dlg.classList.add('is-closing'); dlg.classList.remove('is-in');
    setTimeout(() => {
      dlg.classList.remove('is-closing'); dlg.close();
      if (lenis) lenis.start();
      if (carousel) carousel.hold(false);
      if (opener) opener.focus({ preventScroll: true });
    }, REDUCED ? 0 : 600);
  };
  const go = (d) => {
    if (busy) return; busy = true;
    body.classList.add('is-swapping');
    setTimeout(() => { fill(idx + d); body.classList.remove('is-swapping'); setTimeout(() => { busy = false; }, 300); }, REDUCED ? 0 : 450);
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-person-open]');
    if (!b) return;
    // a copy card returns focus to its real twin, so focus never lands in hidden content
    const real = $(`[data-team-track] li:not([aria-hidden]) [data-person-open="${b.dataset.personOpen}"]`) || b;
    open(Number(b.dataset.personOpen), real);
  });
  $('[data-person-close]', dlg).addEventListener('click', close);
  $('[data-person-prev]', dlg).addEventListener('click', () => go(-1));
  $('[data-person-next]', dlg).addEventListener('click', () => go(1));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.hasAttribute('data-person-scrim')) close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // swipe on the photo
  let sx = null, sy = 0;
  const photo = $('.person__photo', dlg);
  photo.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  photo.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  });
}

/* ---------- boot ---------- */
if (history.scrollRestoration) history.scrollRestoration = 'manual';
const nav = performance.getEntriesByType('navigation')[0];
if (nav && nav.type === 'reload' && !location.hash) scrollTo(0, 0);

renderContent();
initScroll();
initChrome();
try { initMusic(); } catch (e) { console.error(e); }
try { initHalftone(document.getElementById('specialists'), 'assets/grille-map.webp?v=1', { reduced: REDUCED }); } catch (e) { console.error(e); }
try { initWalkaround(); } catch (e) { console.error(e); }
try { initPeople(initTeam()); } catch (e) { console.error(e); }
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-loaded')));
if (QA) document.documentElement.classList.add('is-qa');

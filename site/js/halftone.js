// Dot-matrix halftone background (the grille-and-star photo), after Clint's reference recording:
// the image is rebuilt from rows of dots sized by brightness; they assemble out of scattered rows when the
// section scrolls in (4 s, house curve), then drift and shimmer, with the odd row glitching sideways.
// Dots fade right down behind text so copy stays readable. Draws only while the section is on screen.

const STAR = [0.433, 0.525]; // the star's centre in the photo (share of width / height)
const PHOTO_ASPECT = 1.5;    // 3000 × 2000
const ease = t => 1 - Math.pow(1 - t, 4); // close to cubic-bezier(0.16, 1, 0.3, 1) for a per-frame value
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function initHalftone(section, src, { reduced = false } = {}) {
  if (!section) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'halftone';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  // a marker on the star itself: the assembly plays when the star (not just the section top) is on screen
  const sentinel = document.createElement('span');
  sentinel.setAttribute('aria-hidden', 'true');
  sentinel.style.cssText = 'position:absolute;left:50%;width:1px;height:1px;pointer-events:none;';
  section.append(sentinel);
  const ctx = canvas.getContext('2d');

  // ---------- brightness map ----------
  let map = null, mw = 0, mh = 0;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    mw = img.naturalWidth; mh = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = mw; c.height = mh;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, mw, mh).data;
    map = new Float32Array(mw * mh);
    for (let i = 0; i < map.length; i++) map[i] = d[i * 4] / 255;
    build(); kick();
  };
  img.src = src;
  const lum = (u, v) => { // u, v in 0..1 of the photo
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
    return map[Math.floor(v * mh) * mw + Math.floor(u * mw)];
  };

  // ---------- grid ----------
  let W = 0, H = 0, dpr = 1, dots = [], rows = 0, gap = 9, masks = [];
  function layout() {
    const phone = W < 768, stacked = W < 1024;
    gap = phone ? 7 : stacked ? 9 : 10; // bold, readable rows like the reference
    // the star sits centred on a stage below the content (the section's extra bottom padding in CSS makes the room)
    const imgW = phone ? W * 2.3 : stacked ? W * 1.5 : W * 0.95;
    const imgH = imgW / PHOTO_ASPECT;
    const starX = 0.5;
    const starY = H - imgW * 0.19; // star centre this far above the section's bottom edge
    return { imgW, imgH, starY, ox: starX * W - STAR[0] * imgW, oy: starY - STAR[1] * imgH };
  }
  function measureMasks() {
    const r0 = section.getBoundingClientRect();
    masks = [...section.querySelectorAll('[data-halftone-clear]')].map(el => {
      const r = el.getBoundingClientRect(), pad = 20;
      return [r.left - r0.left - pad, r.top - r0.top - pad, r.right - r0.left + pad, r.bottom - r0.top + pad];
    });
  }
  const clearAt = (x, y) => masks.some(m => x > m[0] && x < m[2] && y > m[1] && y < m[3]);
  function build() {
    if (!map) return;
    W = section.clientWidth; H = section.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    measureMasks();
    const L = layout();
    dots = []; rows = Math.ceil(H / gap);
    const maxR = gap * 0.48;
    const fadeB = Math.min(H * 0.18, L.imgW * 0.09), fadeS = Math.min(W * 0.08, 120); // dissolve towards the edges instead of a hard cut
    const sstep = (e0, e1, v) => { const k = clamp((v - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
    for (let r = 0; r < rows; r++) {
      const y = r * gap + gap / 2;
      for (let x = gap / 2; x < W; x += gap) {
        const l = lum((x - L.ox) / L.imgW, (y - L.oy) / L.imgH);
        if (l < 0.05) continue;
        const edge = sstep(0, fadeB, H - y) * sstep(0, fadeS, x) * sstep(0, fadeS, W - x);
        if (edge < 0.02) continue;
        const size = maxR * Math.pow(l, 0.75) * (0.55 + 0.45 * edge);
        dots.push({ x, r, size, a: (clearAt(x, y) ? 0.1 : 0.55 + 0.45 * l) * edge, ph: Math.random() * 6.283, sc: (Math.random() - 0.5) * 160 });
      }
    }
    rowShift = new Float32Array(rows);
    sentinel.style.top = `${Math.round(L.starY)}px`;
    dirty = true;
  }

  // ---------- animation ----------
  let visible = false, startedAt = 0, entered = false, raf = 0, dirty = true, rowShift = new Float32Array(0);
  let glitches = [], nextGlitch = 0, measured = false;
  function frame(now) {
    raf = 0;
    if (!visible || !map) return;
    const t = now / 1000;
    const intro = entered ? ease(clamp((now - startedAt) / 4000)) : 0;
    // glitches: a band of rows slides sideways and eases back, every 1–2.8 s (like the reference)
    if (!reduced && intro > 0.6 && now > nextGlitch && glitches.length < 2) {
      glitches.push({ row: Math.floor(Math.random() * rows), span: 2 + Math.floor(Math.random() * 6), amp: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 22), t0: now });
      nextGlitch = now + 1000 + Math.random() * 1800;
    }
    // a visible wave drifts through the rows
    for (let r = 0; r < rows; r++) rowShift[r] = reduced ? 0 : Math.sin(t * 1.5 + r * 0.45) * 3.2;
    glitches = glitches.filter(g => {
      const k = (now - g.t0) / 900;
      if (k >= 1) return false;
      const off = g.amp * Math.sin(Math.PI * Math.min(1, k * 1.8)) * (1 - k);
      for (let r = g.row; r < Math.min(rows, g.row + g.span); r++) rowShift[r] += off;
      return true;
    });

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#F2F2F0';
    // batch dots into a few alpha buckets: one path + one fill per bucket keeps thousands of dots cheap
    const buckets = [[], [], [], []];
    for (const d of dots) {
      const scatter = (1 - intro) * d.sc;                       // rows start scattered sideways…
      const grow = intro * (reduced ? 1 : 0.72 + 0.28 * Math.sin(t * 2.6 + d.ph)); // …dots grow in, then twinkle
      const s = d.size * grow;
      if (s < 0.25) continue;
      const a = d.a * (0.35 + 0.65 * intro);
      buckets[Math.min(3, Math.floor(a * 4))].push(d.x + scatter + rowShift[d.r], d.r * gap + gap / 2, s);
    }
    buckets.forEach((b, i) => {
      if (!b.length) return;
      ctx.globalAlpha = (i + 0.75) / 4;
      ctx.beginPath();
      for (let j = 0; j < b.length; j += 3) { ctx.moveTo(b[j] + b[j + 2], b[j + 1]); ctx.arc(b[j], b[j + 1], b[j + 2], 0, 6.2832); }
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!reduced || intro < 1) kick();
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !measured) { measured = true; setTimeout(() => { measureMasks(); build(); kick(); }, 4300); } // text has floated into place
    kick();
  }).observe(section);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !entered) { entered = true; startedAt = performance.now(); nextGlitch = startedAt + 2500; }
    else if (!e.isIntersecting && entered && performance.now() - startedAt > 4000) entered = false; // off screen: replay next time
    kick();
  }, { rootMargin: '0px 0px -12% 0px' }).observe(sentinel);

  let resizeTimer = 0;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { build(); kick(); }, 150); });
}

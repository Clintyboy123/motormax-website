// Music dock: bottom-left, always visible. Plays "Sport Race" on load where the browser allows it;
// otherwise shows "Tap for music" and starts on the first tap/click/key. Volume is remembered.
// Volume runs through Web Audio (a GainNode) once the visitor has interacted, because iOS Safari ignores audio.volume.

const KEY_VOL = 'mm-music-volume';
const KEY_PAUSED = 'mm-music-paused';
const FADE_IN = 1.2, FADE_OUT = 0.6; // seconds, UI-feedback timing on the house curve
const easeOut = t => 1 - Math.pow(1 - t, 3);

const store = {
  get(k, d, s = localStorage) { try { const v = s.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v, s = localStorage) { try { s.setItem(k, v); } catch (e) {} },
};

export function initMusic() {
  const dock = document.querySelector('[data-music]');
  const audio = document.querySelector('[data-music-audio]');
  if (!dock || !audio) return;
  const toggle = dock.querySelector('[data-music-toggle]');
  const volBtn = dock.querySelector('[data-music-volbtn]');
  const slider = dock.querySelector('[data-music-volume]');

  let volume = Math.min(1, Math.max(0, parseFloat(store.get(KEY_VOL, '0.6'))));
  let userPaused = store.get(KEY_PAUSED, '0', sessionStorage) === '1';
  let ctx = null, gain = null, level = 0, rampId = 0, playing = false;

  // ---------- output level (Web Audio when available, element volume before that) ----------
  function applyLevel(v) {
    level = v;
    if (gain) gain.gain.value = v; else audio.volume = v;
  }
  function ensureGraph() {
    if (gain) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      gain = ctx.createGain();
      src.connect(gain).connect(ctx.destination);
      audio.volume = 1;
      gain.gain.value = level;
    } catch (e) { ctx = null; gain = null; }
  }
  function ramp(to, seconds, done) {
    const id = ++rampId, from = level, t0 = performance.now();
    if (seconds <= 0) { applyLevel(to); done && done(); return; }
    (function tick(now) {
      if (id !== rampId) return;
      const k = Math.min(1, (now - t0) / (seconds * 1000));
      applyLevel(from + (to - from) * easeOut(k));
      k < 1 ? requestAnimationFrame(tick) : done && done();
    })(t0);
  }

  // ---------- play / pause ----------
  function render() {
    dock.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    slider.value = Math.round(volume * 100);
    slider.style.setProperty('--fill', `${Math.round(volume * 100)}%`);
    dock.dataset.level = volume === 0 ? 'mute' : volume < 0.5 ? 'low' : 'high';
  }
  async function play(fromGesture) {
    if (fromGesture) {
      ensureGraph();
      // resume() can stay pending until the browser allows sound, so never wait on it for long
      if (ctx && ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 250))]); } catch (e) {} }
    }
    applyLevel(0);
    try { await audio.play(); } catch (e) { dock.classList.add('needs-tap'); return false; }
    playing = true; dock.classList.remove('needs-tap'); render();
    ramp(volume, FADE_IN);
    return true;
  }
  function pause() {
    playing = false; render();
    ramp(0, FADE_OUT, () => { if (!playing) audio.pause(); });
  }

  toggle.addEventListener('click', () => {
    if (playing) { userPaused = true; store.set(KEY_PAUSED, '1', sessionStorage); pause(); }
    else { userPaused = false; store.set(KEY_PAUSED, '0', sessionStorage); play(true); }
  });

  // ---------- volume ----------
  volBtn.addEventListener('click', () => {
    const open = !dock.classList.contains('is-open');
    dock.classList.toggle('is-open', open);
    volBtn.setAttribute('aria-expanded', String(open));
    if (open) slider.focus({ preventScroll: true });
  });
  slider.addEventListener('input', () => {
    volume = slider.value / 100;
    store.set(KEY_VOL, String(volume));
    ensureGraph(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    rampId++; // cancel any fade, follow the slider directly
    if (playing) applyLevel(volume);
    render();
  });
  // close the volume pop-out when tapping elsewhere
  document.addEventListener('pointerdown', e => {
    if (!dock.contains(e.target) && dock.classList.contains('is-open')) { dock.classList.remove('is-open'); volBtn.setAttribute('aria-expanded', 'false'); }
  });

  // ---------- autoplay: try now; if blocked, start on the first scroll / tap / click / key the browser accepts ----------
  // Browsers only allow sound after a tap, click or key press: on phones the first swipe counts (its touchend),
  // on desktop wheel/trackpad scrolling does not, so a wheel scroll tries (it works where the browser already allows sound)
  // and the first click or key starts it otherwise. Keep trying on each interaction until it actually plays.
  let starting = false, lastTry = 0;
  const firstGesture = e => {
    if (dock.contains(e.target) || userPaused || playing) return; // the dock's own buttons handle themselves
    const now = performance.now();
    if (e.type === 'wheel' && (starting || now - lastTry < 800)) return; // taps, clicks and keys always get their own try
    lastTry = now; starting = true;
    play(true).then(ok => { starting = false; if (ok) detach(); });
  };
  const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown', 'wheel'];
  // the cue says what will actually work on this device
  const cue = dock.querySelector('.music__cue');
  if (cue && matchMedia('(hover: hover) and (pointer: fine)').matches) cue.textContent = 'Click for music';
  const detach = () => events.forEach(ev => document.removeEventListener(ev, firstGesture, { capture: true }));

  // the hero's degree counter starts just right of the dock, whatever width it is (cue showing, volume open)
  const root = document.documentElement;
  const track = () => root.style.setProperty('--dock-w', `${Math.ceil(dock.getBoundingClientRect().width)}px`);
  if ('ResizeObserver' in window) new ResizeObserver(track).observe(dock);
  track();

  render();
  if (userPaused) { dock.classList.add('is-ready'); return; }
  audio.load();
  play(false).then(ok => {
    dock.classList.add('is-ready');
    if (!ok) events.forEach(ev => document.addEventListener(ev, firstGesture, { capture: true, passive: true }));
  });
}

'use strict';

/* ---------- tiny helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const rand = (min, max) => Math.random() * (max - min) + min;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && 'ontouchend' in document);

/* the hand-drawn rabbit mark, shared by the poster and the reply postcard */
const drawRabbitMark = (g, { stroke = '#3A2D55', fill = '#F5EFFF', nose = '#E88BB0', lineWidth = 4 } = {}) => {
  g.save();
  g.lineWidth = lineWidth;
  g.strokeStyle = stroke;
  g.fillStyle = fill;
  g.beginPath(); g.ellipse(-24, -44, 12, 30, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(24, -44, 12, 30, 0.15, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0, 0, 42, 36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = stroke;
  g.beginPath(); g.arc(-14, -6, 4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(14, -6, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = nose;
  g.beginPath(); g.moveTo(0, 6); g.lineTo(-6, 14); g.lineTo(6, 14); g.closePath(); g.fill();
  g.restore();
};

const typeTokens = new WeakMap();

const announce = text => {
  const status = document.getElementById('sr-status');
  if (status) status.textContent = text;
};

const typeText = (el, text, speed = 16) => {
  if (!el) return;
  if (prefersReducedMotion()) { el.textContent = text; announce(text); return; }
  const token = (typeTokens.get(el) || 0) + 1;
  typeTokens.set(el, token);
  el.textContent = '';
  let i = 0;
  const step = () => {
    if (token !== typeTokens.get(el)) return;
    el.textContent = text.slice(0, ++i);
    if (i < text.length) window.setTimeout(step, speed);
    else announce(text);
  };
  step();
};

const cancelType = el => {
  if (el) typeTokens.set(el, (typeTokens.get(el) || 0) + 1);
};

const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  },
};

/* optional haptics: a short tap on a commit, a triple buzz on a refusal */
const buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* no haptics */ } };


/* the shelf is "revealed" once the gate and opening-night curtain are out of the way */
const onShelfRevealed = fn => {
  if (document.body.dataset.shelf === '1') { fn(); return; }
  window.addEventListener('shelf:revealed', fn, { once: true });
};
const revealShelf = () => {
  if (document.body.dataset.shelf === '1') return;
  document.body.dataset.shelf = '1';
  window.dispatchEvent(new Event('shelf:revealed'));
};

/* ---------- tiny synth (no audio files, no budget) ---------- */
const sfx = (() => {
  let ctx = null;
  let muted = store.get('kashvi-muted') === '1';

  const audio = () => {
    if (muted) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch { return null; }
  };

  const tone = (freq, dur, type = 'sine', gain = .05, slide = 0) => {
    const ac = audio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  };

  const MELODY = [523.25, 659.25, 783.99, 659.25, 440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 440, 392, 493.88, 587.33, 493.88];
  const CHORDS = [
    [130.81, 164.81, 196],
    [110, 130.81, 164.81],
    [87.31, 110, 130.81],
    [98, 123.47, 146.83],
  ];

  let musicTimer = 0;
  let musicGain = null;
  let musicNodes = [];
  let musicPaused = false;

  const stopMusic = () => {
    window.clearTimeout(musicTimer);
    musicTimer = 0;
    for (const node of musicNodes) {
      try { node.stop(); } catch { /* already finished */ }
    }
    musicNodes = [];
  };

  const startMusic = () => {
    const ac = audio();
    if (!ac || musicTimer) return;
    if (!musicGain) {
      musicGain = ac.createGain();
      musicGain.gain.setValueAtTime(.0001, ac.currentTime);
      musicGain.gain.exponentialRampToValueAtTime(.55, ac.currentTime + 1.2);
      musicGain.connect(ac.destination);
    }
    scheduleMusic(ac);
  };

  const scheduleMusic = ac => {
    const step = .4;
    const t0 = ac.currentTime + .08;
    musicNodes = [];

    MELODY.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      const t = t0 + i * step;
      osc.type = 'triangle';
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(.0001, t);
      amp.gain.exponentialRampToValueAtTime(.05, t + .02);
      amp.gain.exponentialRampToValueAtTime(.0001, t + .55);
      osc.connect(amp).connect(musicGain);
      osc.start(t);
      osc.stop(t + .6);
      musicNodes.push(osc);
    });

    CHORDS.forEach((chord, c) => {
      chord.forEach(freq => {
        const osc = ac.createOscillator();
        const amp = ac.createGain();
        const t = t0 + c * 4 * step;
        osc.type = 'sine';
        osc.frequency.value = freq;
        amp.gain.setValueAtTime(.0001, t);
        amp.gain.linearRampToValueAtTime(.016, t + .5);
        amp.gain.linearRampToValueAtTime(.0001, t + 1.7);
        osc.connect(amp).connect(musicGain);
        osc.start(t);
        osc.stop(t + 1.8);
        musicNodes.push(osc);
      });
    });

    for (let i = 0; i < 16; i += 4) {
      const t = t0 + i * step;
      const kick = ac.createOscillator();
      const amp = ac.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(130, t);
      kick.frequency.exponentialRampToValueAtTime(46, t + .12);
      amp.gain.setValueAtTime(.045, t);
      amp.gain.exponentialRampToValueAtTime(.0001, t + .18);
      kick.connect(amp).connect(musicGain);
      kick.start(t);
      kick.stop(t + .2);
      musicNodes.push(kick);
    }

    for (let i = 2; i < 16; i += 4) {
      const t = t0 + i * step;
      const noise = ac.createBufferSource();
      const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * .06), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length);
      noise.buffer = buffer;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5000;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(.018, t);
      amp.gain.exponentialRampToValueAtTime(.0001, t + .06);
      noise.connect(hp).connect(amp).connect(musicGain);
      noise.start(t);
      musicNodes.push(noise);
    }

    musicTimer = window.setTimeout(() => scheduleMusic(ac), MELODY.length * step * 1000 - 120);
  };

  return {
    pop() { tone(rand(480, 560), .09, 'triangle', .05, 160); },
    blip() { tone(rand(300, 340), .06, 'square', .022, -60); },
    unwrap() {
      tone(300, .07, 'square', .03, -80);
      window.setTimeout(() => tone(560, .12, 'triangle', .05, 180), 110);
    },
    catch(points) {
      tone(points > 0 ? 620 + points * 60 : 180, .1, 'triangle', .05, points > 0 ? 220 : -80);
    },
    sizzle() {
      const ac = audio();
      if (!ac) return;
      const duration = .6;
      const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2600;
      const amp = ac.createGain();
      amp.gain.value = .025;
      src.connect(filter).connect(amp).connect(ac.destination);
      src.start();
    },
    chomp() {
      const ac = audio();
      if (!ac) return;
      const t = ac.currentTime;

      const thump = ac.createOscillator();
      const thumpGain = ac.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(rand(110, 150), t);
      thump.frequency.exponentialRampToValueAtTime(52, t + .08);
      thumpGain.gain.setValueAtTime(.06, t);
      thumpGain.gain.exponentialRampToValueAtTime(.0001, t + .11);
      thump.connect(thumpGain).connect(ac.destination);
      thump.start(t);
      thump.stop(t + .12);

      for (let i = 0; i < 3; i++) {
        const start = t + i * .035;
        const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * .05), ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length) ** 2;
        const src = ac.createBufferSource();
        src.buffer = buffer;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = rand(1800, 3200);
        bp.Q.value = .8;
        const grain = ac.createGain();
        grain.gain.setValueAtTime(.05, start);
        src.connect(bp).connect(grain).connect(ac.destination);
        src.start(start);
      }
    },
    hop() { tone(rand(280, 320), .12, 'sine', .04, 160); },
    gulp() { tone(160, .14, 'sine', .05, -70); },
    stamp() { tone(170, .12, 'square', .05, -60); },
    musicStart() { startMusic(); },
    // unlock the audio context inside the gesture, but leave the note graph for idle
    musicPrime() { audio(); },
    musicStop() {
      musicPaused = false;
      stopMusic();
    },
    // a hidden tab must not keep the melody scheduling in the background:
    // remember that it was playing, tear the loop down, and rebuild it on return
    musicHide() {
      if (!musicTimer) return;
      musicPaused = true;
      stopMusic();
    },
    musicShow() {
      if (!musicPaused) return;
      musicPaused = false;
      if (!muted) startMusic();
    },
    musicDuck(on) {
      if (!musicGain) return;
      const ac = audio();
      if (!ac) return;
      musicGain.gain.cancelScheduledValues(ac.currentTime);
      musicGain.gain.linearRampToValueAtTime(on ? .16 : .55, ac.currentTime + .45);
    },
    // a hidden tab has no reason to keep the audio context running
    hide() {
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    },
    show() {
      if (ctx && ctx.state === 'suspended' && !muted) ctx.resume().catch(() => {});
    },
    blow() {
      const ac = audio();
      if (!ac) return;
      const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * .22), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const amp = ac.createGain();
      amp.gain.value = .06;
      src.connect(filter).connect(amp).connect(ac.destination);
      src.start();
    },
    sparkle() {
      tone(880, .12, 'sine', .04, 300);
      window.setTimeout(() => tone(1320, .16, 'sine', .035, 200), 90);
    },
    chime() {
      [523, 659, 784].forEach((f, i) => window.setTimeout(() => tone(f, .3, 'sine', .04), i * 140));
    },
    isMuted() { return muted; },
    toggle() {
      muted = !muted;
      store.set('kashvi-muted', muted ? '1' : '0');
      return muted;
    },
  };
})();

/* the first real gesture starts the music, even when the intro was skipped or never shown.
   the context is primed inside the gesture; the note graph is built when the main thread
   is free, so the tap that opens a gift is not paying for the whole melody */
document.addEventListener('pointerdown', () => {
  sfx.musicPrime();
  whenIdle(() => sfx.musicStart(), { timeout: 1200 });
}, { once: true });

/* backgrounded tab: pause the music (it schedules itself with timers, so a
   suspended audio context alone would pile every note up for the return) and
   suspend the context itself so a hidden tab is not holding the audio pipeline */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sfx.musicHide(); sfx.hide(); }
  else { sfx.show(); sfx.musicShow(); }
});

/* a blocked control never answers with silence */
const refuse = el => {
  if (!el) return;
  el.classList.remove('is-refusing');
  void el.offsetWidth;
  el.classList.add('is-refusing');
  window.setTimeout(() => el.classList.remove('is-refusing'), 420);
  sfx.blip();
  buzz([30, 40, 30]);
};


/* ---------- sound toggle ---------- */
(() => {
  const btn = $('#sound-toggle');
  if (!btn) return;
  const icon = $('#sound-icon');
  const label = $('#sound-text');

  const sync = () => {
    const muted = sfx.isMuted();
    if (icon) icon.setAttribute('href', muted ? '#i-sound-off' : '#i-sound');
    label.textContent = muted ? 'sound off' : 'sound on';
    // the name stays "Sound"; aria-pressed is the on/off state
    btn.setAttribute('aria-label', 'Sound');
    btn.setAttribute('aria-pressed', String(!muted));
  };

  btn.addEventListener('click', () => {
    sfx.toggle();
    sync();
    if (sfx.isMuted()) {
      sfx.blip();
      sfx.musicStop();
    } else {
      sfx.musicStart();
      sfx.musicDuck(openDialogStack().length > 0);
      sfx.pop();
    }
  });
  sync();
})();

/* ---------- theme: defaults to 2 AM mode because she's awake anyway ---------- */
(() => {
  const body = document.body;
  const toggle = $('#theme-toggle');
  if (!toggle) return;
  const icon = $('.theme-toggle__icon use', toggle);
  const label = $('.theme-toggle__text', toggle);
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  const syncThemeColor = on => {
    if (themeMeta) themeMeta.setAttribute('content', on ? '#140F22' : '#F7F1FA');
  };

  const setNight = on => {
    const root = document.documentElement;
    // one frame with every transition off: the palette swaps in a single step,
    // so no half-swapped state (light text on the old light background) shows
    root.classList.add('theme-switching');
    body.classList.toggle('night', on);
    toggle.setAttribute('aria-pressed', String(on));
    if (icon) icon.setAttribute('href', on ? '#i-moon' : '#i-sun');
    label.textContent = on ? '2 AM mode' : 'day mode';
    // the name stays "2 AM mode"; aria-pressed is the on/off state
    toggle.setAttribute('aria-label', '2 AM mode');
    syncThemeColor(on);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  };

  // with no saved choice the theme follows the clock, so re-check it at the next
  // 07:00/21:00 boundary: a tab left open must not keep yesterday's theme
  let autoTimer = 0;
  const autoTheme = () => {
    window.clearTimeout(autoTimer);
    if (store.get('kashvi-theme')) return; // she picked one; the clock doesn't get a vote
    const now = new Date();
    const night = now.getHours() >= 21 || now.getHours() < 7;
    if (body.classList.contains('night') !== night) setNight(night);
    const next = new Date(now);
    next.setHours(night ? 7 : 21, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    autoTimer = window.setTimeout(autoTheme, next - now);
  };

  const saved = store.get('kashvi-theme');
  const hour = new Date().getHours();
  setNight(saved ? saved === 'night' : (hour >= 21 || hour < 7));
  if (!saved) autoTheme();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !store.get('kashvi-theme')) autoTheme(); });

  toggle.addEventListener('click', () => {
    const on = !body.classList.contains('night');
    setNight(on);
    store.set('kashvi-theme', on ? 'night' : 'day');
    window.clearTimeout(autoTimer);
    sfx.blip();
  });
})();

/* ---------- the very serious lock ---------- */
const gateLock = (() => {
  const gate = $('#gate');
  if (!gate) return { arm() {} };

  if (!document.documentElement.classList.contains('is-gated')) {
    gate.remove();
    return { arm() {} };
  }

  const form = $('#gate-form');
  const input = $('#gate-input');
  const hint = $('#gate-hint');
  if (!form || !input) return { arm() {} };

  let armed = false;
  let accepted = false;

  // the countdown calls this at midnight; after midnight the gate arms straight away
  const arm = () => {
    if (armed || accepted) return;
    armed = true;
    for (const el of document.querySelectorAll('body > *:not(#gate)')) el.inert = true;
    gate.inert = false;
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    const gateTitle = gate.querySelector('.gate__title');
    if (gateTitle) {
      gateTitle.id = gateTitle.id || 'gate-title';
      gate.setAttribute('aria-labelledby', gateTitle.id);
    }
    input.focus();
  };

  // keep Tab inside the gate while it is the only thing on screen
  gate.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = [...gate.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])')]
      .filter(el => el instanceof HTMLElement && !el.disabled && el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!gate.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
    else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  const IDLE_NOTE = 'the lock is a joke. the birthday is not.';
  let attempts = 0;

  const reject = message => {
    hint.textContent = message;
    hint.classList.add('is-error');
    input.value = '';
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    gate.classList.remove('is-shaking');
    void gate.offsetWidth;
    gate.classList.add('is-shaking');
    sfx.blip();
    buzz([30, 40, 30]);
  };

  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    hint.classList.remove('is-error');
    if (attempts && !accepted) hint.textContent = IDLE_NOTE;
  });

  // the input is `required` for the mobile keyboard benefits, but the native
  // bubble must not pre-empt the site's own hint and shake
  input.addEventListener('invalid', event => {
    event.preventDefault();
    reject('the lock needs a name first.');
  });

  // the seal breaks in place: no reload, the show is already under the gate
  const accept = () => {
    if (accepted) return;
    accepted = true;
    input.removeAttribute('aria-invalid');
    input.disabled = true;
    hint.textContent = 'the seal gives way…';
    gate.classList.add('is-accepted');
    sfx.unwrap();
    for (const el of document.querySelectorAll('body > *')) el.inert = false;

    // reduced motion: the seal fades and the gate is gone almost at once
    const reduced = prefersReducedMotion();
    window.setTimeout(() => gate.classList.add('is-cracked'), reduced ? 60 : 150);
    window.setTimeout(() => openingNight.start({ focus: false }), reduced ? 120 : 400);
    window.setTimeout(() => gate.classList.add('is-leaving'), reduced ? 260 : 980);
    window.setTimeout(() => {
      gate.remove();
      // the page stays scroll-locked until the gate is actually gone
      document.documentElement.classList.remove('is-gated');
      openingNight.focusStart();
    }, reduced ? 500 : 1480);
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (accepted) return;
    const answer = input.value.trim().toLowerCase();
    if (/kash|kaif/.test(answer)) {
      // the gate stays a joke, not privacy: any kash/kaif answer passes
      store.set('kashvi-unlocked', '1');
      accept();
      return;
    }
    attempts++;
    reject(attempts === 1 ? 'not you. try again.' : "psst. it's the birthday girl's name.");
  });

  // while the countdown holds the screen the gate waits for midnight
  if (!document.documentElement.classList.contains('is-soon')) arm();

  return { arm };
})();

/* ---------- opening night ---------- */
const openingNight = (() => {
  const intro = $('#intro');
  if (!intro) return { start: () => revealShelf(), focusStart: () => {} };

  let seen = null;
  try { seen = sessionStorage.getItem('kashvi-intro'); } catch { seen = null; }

  const reduced = prefersReducedMotion();
  const gated = document.documentElement.classList.contains('is-gated');

  // this session already had the beat (or cannot have motion): never show it again
  if (seen || reduced) {
    if (!gated) intro.remove();
    return {
      start() { intro.remove(); revealShelf(); },
      focusStart() {},
    };
  }

  const startBtn = $('#intro-start');
  const skipBtn = $('#intro-skip');

  let done = false;
  let opened = false;
  let running = false;
  let autoTimer = 0;
  let finalTimer = 0;
  let others = [];

  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(autoTimer);
    window.clearTimeout(finalTimer);
    document.removeEventListener('keydown', onKeydown);
    try { sessionStorage.setItem('kashvi-intro', '1'); } catch { /* fine */ }
    others.forEach(el => { el.inert = false; });
    intro.classList.add('is-done');
    document.body.classList.remove('is-intro');
    // reveal only once the curtain is gone: the intro sits above the confetti layer,
    // so a burst fired while it fades would spend its first frames invisible
    window.setTimeout(() => {
      intro.remove();
      revealShelf();
      document.querySelector('main')?.focus({ preventScroll: true });
      if (opened && !document.body.classList.contains('is-birthday')) burstConfetti(40);
    }, 650);
  };

  const openCurtain = () => {
    if (done || opened) return;
    opened = true;
    window.clearTimeout(autoTimer);
    intro.classList.add('is-open');
    sfx.musicStart();
    // curtain sweep 1.1 s, then a beat on the settled playbill, then the fade
    finalTimer = window.setTimeout(finish, 1750);
  };

  const onKeydown = e => {
    if (e.key === 'Escape' && !done) {
      e.preventDefault();
      finish();
    }
  };

  const start = ({ focus = true } = {}) => {
    if (done || running) return;
    running = true;
    document.body.classList.add('is-intro');
    document.addEventListener('keydown', onKeydown);

    others = [...document.querySelectorAll('body > *')].filter(el => el !== intro);
    others.forEach(el => { el.inert = true; });
    intro.inert = false;

    intro.setAttribute('role', 'dialog');
    intro.setAttribute('aria-modal', 'true');
    intro.setAttribute('aria-label', 'Opening night');
    intro.classList.add('is-running');

    if (focus) startBtn?.focus();
    autoTimer = window.setTimeout(openCurtain, 6000);
    const cue = document.getElementById('playbill-cue');
    if (cue) {
      // fill from the next frame: a width set before the browser's first style change
      // event skips the transition, which left the cue already full on arrival
      cue.style.width = '0%';
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (!done && !opened) cue.style.width = '100%';
        });
      });
    }
  };

  // with the countdown up, opening night waits for midnight (the countdown starts it)
  if (!gated && !document.documentElement.classList.contains('is-soon')) start();

  if (startBtn) startBtn.addEventListener('click', openCurtain);
  if (skipBtn) skipBtn.addEventListener('click', event => { event.stopPropagation(); sfx.blip(); finish(); });
  intro.addEventListener('click', event => {
    if (event.target.closest('button')) return;
    if (opened) finish();
    else openCurtain();
  });

  return {
    start,
    focusStart() { if (!done && running) startBtn?.focus(); },
  };
})();

/* ---------- the countdown: nothing opens before 26.12, 12:00 am ---------- */
(() => {
  const html = document.documentElement;
  const soon = $('#soon');
  const locked = html.classList.contains('is-soon');
  // the static <title> is the countdown message for chat cards; an open tab gets the birthday back
  if (!locked) document.title = 'Happy 15th, Kashvi';
  if (!soon) return;
  if (!locked) { soon.remove(); return; }

  const unlockAt = new Date(2026, 11, 26, 0, 0, 0, 0).getTime();
  const digits = { h: $('#soon-h'), m: $('#soon-m'), s: $('#soon-s'), sr: $('#soon-sr') };
  const pad = n => String(n).padStart(2, '0');
  let unlocked = false;
  let timer = 0;
  let spokenLast = '';

  // the lock owns the screen: everything else is inert until midnight
  for (const el of document.querySelectorAll('body > *:not(#soon)')) el.inert = true;
  soon.inert = false;
  soon.focus({ preventScroll: true });

  const paint = left => {
    const total = Math.max(0, Math.ceil(left / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (digits.h) digits.h.textContent = pad(h);
    if (digits.m) digits.m.textContent = pad(m);
    if (digits.s) digits.s.textContent = pad(s);
    const spoken = h
      ? `${h} hour${h === 1 ? '' : 's'} and ${m} minute${m === 1 ? '' : 's'} until midnight`
      : (m ? `${m} minute${m === 1 ? '' : 's'} until midnight` : 'any second now');
    if (digits.sr && spoken !== spokenLast) { digits.sr.textContent = spoken; spokenLast = spoken; }
  };

  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('focus', wake);
    window.removeEventListener('pageshow', wake);

    html.classList.remove('is-soon');
    document.title = 'Happy 15th, Kashvi';
    soon.inert = true;
    soon.classList.add('is-unlocked');
    const leave = () => soon.remove();
    if (prefersReducedMotion()) leave();
    else window.setTimeout(leave, 340);

    // hand the stage over with no reload: the gate, or opening night if she already holds the key
    if (html.classList.contains('is-gated')) gateLock.arm();
    else openingNight.start();
  };

  // one chain of timers, re-armed on every wake so a throttled background tab snaps back at once
  const tick = () => {
    if (unlocked) return;
    window.clearTimeout(timer);
    const left = unlockAt - Date.now();
    if (left <= 0) { unlock(); return; }
    paint(left);
    timer = window.setTimeout(tick, left < 1000 ? left : (left % 1000) || 1000);
  };

  function wake() { if (!document.hidden) tick(); }

  document.addEventListener('visibilitychange', wake);
  window.addEventListener('focus', wake);
  window.addEventListener('pageshow', wake);
  tick();
})();

/* ---------- is it the day? (re-checked at midnight, so an open tab keeps up) ---------- */
(() => {
  const forced = new URLSearchParams(window.location.search).has('birthday');
  const ribbon = $('#bday-ribbon');
  let wasBirthday = false;
  let timer = 0;

  const syncBirthday = () => {
    const now = new Date();
    const birthday = forced || (now.getMonth() === 11 && now.getDate() === 26);
    document.body.classList.toggle('is-birthday', birthday);
    if (ribbon) ribbon.hidden = !birthday;
    // confetti once per switch into the day, and only after the shelf is on screen
    if (birthday && !wasBirthday) onShelfRevealed(() => window.setTimeout(() => burstConfetti(60), 300));
    wasBirthday = birthday;

    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    window.clearTimeout(timer);
    timer = window.setTimeout(syncBirthday, next - now);
  };

  syncBirthday();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncBirthday(); });
})();

/* ---------- star field ---------- */
(() => {
  const layer = $('.stars');
  if (!layer) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 70; i++) {
    const star = document.createElement('i');
    star.style.left = rand(0, 100).toFixed(2) + '%';
    star.style.top = rand(0, 100).toFixed(2) + '%';
    star.style.setProperty('--size', rand(1, 2.6).toFixed(1) + 'px');
    star.style.setProperty('--delay', rand(0, 6).toFixed(2) + 's');
    star.style.setProperty('--dur', rand(3, 7).toFixed(2) + 's');
    frag.append(star);
  }
  layer.append(frag);
})();

/* ---------- confetti ---------- */
const CONFETTI_BITS = ['💜', '🥔', '⭐', '🌸', '🐰', '✨'];

/* dialogs can stack (the rickroll opens on top of the letter), so "the open one" means the top of the stack */
const openDialogStack = () => [...document.querySelectorAll('dialog[open]')];

function burstConfetti(count = 30) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.innerWidth < 680) count = Math.min(count, 20);
  const openDialog = openDialogStack().at(-1);
  let layer = openDialog ? openDialog.querySelector('.confetti-layer') : null;
  if (openDialog && !layer) {
    layer = document.createElement('div');
    layer.className = 'confetti-layer';
    layer.setAttribute('aria-hidden', 'true');
    openDialog.append(layer);
  }
  layer = layer || $('#confetti-layer');
  if (!layer) return;
  layer.textContent = '';

  for (let i = 0; i < count; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.textContent = pick(CONFETTI_BITS);
    bit.style.left = rand(0, 100).toFixed(1) + 'vw';
    bit.style.setProperty('--x', rand(-70, 70).toFixed(0) + 'px');
    bit.style.setProperty('--r', rand(-360, 360).toFixed(0) + 'deg');
    bit.style.animationDelay = rand(0, .35).toFixed(2) + 's';
    bit.style.animationDuration = rand(2.2, 3.4).toFixed(2) + 's';
    bit.style.fontSize = rand(.8, 1.5).toFixed(2) + 'rem';
    layer.append(bit);
    bit.addEventListener('animationend', () => bit.remove(), { once: true });
  }
}

/* a small pop of confetti out of one gift card, on its first open */
const GIFT_CONFETTI_BITS = ['💜', '⭐', '✨', '🌸', '🐰'];

function burstFromCard(card, count = 12, rect = null) {
  if (prefersReducedMotion() || !card) return;
  const openDialog = openDialogStack().at(-1);
  let layer = openDialog ? openDialog.querySelector('.confetti-layer') : null;
  if (openDialog && !layer) {
    layer = document.createElement('div');
    layer.className = 'confetti-layer';
    layer.setAttribute('aria-hidden', 'true');
    openDialog.append(layer);
  }
  layer = layer || $('#confetti-layer');
  if (!layer) return;
  rect = rect || card.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height * .38;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti confetti--pop';
    bit.textContent = pick(GIFT_CONFETTI_BITS);
    bit.style.left = x.toFixed(0) + 'px';
    bit.style.top = y.toFixed(0) + 'px';
    const angle = rand(-Math.PI * .9, -Math.PI * .1);
    const dist = rand(50, 120);
    bit.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(0) + 'px');
    bit.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(0) + 'px');
    bit.style.setProperty('--r', rand(-220, 220).toFixed(0) + 'deg');
    bit.style.animationDelay = rand(0, .08).toFixed(2) + 's';
    bit.style.animationDuration = rand(.75, 1.05).toFixed(2) + 's';
    bit.style.fontSize = rand(.7, 1.15).toFixed(2) + 'rem';
    layer.append(bit);
    bit.addEventListener('animationend', () => bit.remove(), { once: true });
  }
}

/* ---------- the rabbit says things ---------- */
(() => {
  const btn = $('#rabbit-tap');
  const bubble = $('#rabbit-bubble');
  const cake = $('.rabbit__cake', btn);
  if (!btn || !bubble) return;

  const lines = [
    'i am taller than her. i am a drawing.',
    'she stays up late. i respect it.',
    "chilly potato? don't mind if i do.",
    'this is a lot of lavender. perfect.',
    'ten gifts. i wrapped all of them. badly.',
    'delhi traffic could never catch me. i hop.',
    'i was told there would be carrots.',
    'katrina would love this shelf.',
    'psst. the cake. blow the candle.',
  ];
  const wishes = [
    "wish made. the rabbit won't tell.",
    'wish received. processing…',
    'the candle is out. the wish is safe.',
  ];
  let i = 0;
  let w = 0;
  let taps = 0;

  btn.addEventListener('click', () => {
    taps++;
    if (taps === 11) {
      typeText(bubble, 'okay. you found the secret. there is no secret. happy birthday.');
      burstConfetti(20);
      sfx.sparkle();
      return;
    }
    typeText(bubble, lines[i % lines.length]);
    i++;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    sfx.pop();
  });

  if (cake) {
    cake.addEventListener('click', event => {
      event.stopPropagation();
      if (cake.classList.contains('is-blown')) return;
      cake.classList.add('is-blown');
      typeText(bubble, wishes[w % wishes.length]);
      w++;
      bubble.classList.remove('pop');
      void bubble.offsetWidth;
      bubble.classList.add('pop');
      sfx.blow();
      buzz(10);
      window.setTimeout(() => cake.classList.remove('is-blown'), 6000);
    });

    // the button promises the candle can be blown from the keyboard too
    btn.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (cake.classList.contains('is-blown')) return;
      event.preventDefault();
      cake.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
})();

/* ---------- gift shelf: one thing at a time ---------- */
(() => {
  const gifts = $$('.gift');
  const finalGift = $('.gift--final');
  const finalHint = $('#final-hint');
  const finalRing = $('#final-ring');
  const finalRingText = $('#final-ring-text');
  const progress = $('#shelf-progress');
  const fill = $('#shelf-fill');
  if (!gifts.length || !finalGift) return;

  const KEY = 'kashvi-opened';
  let opened = new Set();
  try { opened = new Set(JSON.parse(store.get(KEY) || '[]')); } catch { opened = new Set(); }

  const regular = gifts.filter(g => !g.classList.contains('gift--final') && !g.classList.contains('gift--mystery'));
  const total = regular.length;
  const dialogFor = id => document.getElementById('gift-' + id);

  const playSceneWipe = dialog => {
    if (prefersReducedMotion()) return;
    const wipe = document.createElement('div');
    wipe.className = 'scene-wipe';
    wipe.setAttribute('aria-hidden', 'true');
    wipe.innerHTML = '<span></span><span></span>';
    dialog.append(wipe);
    window.setTimeout(() => wipe.remove(), 760);
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      let step = 0;
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--i', step++);
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: .25 });
    gifts.forEach(gift => io.observe(gift));
  } else {
    gifts.forEach(gift => gift.classList.add('is-in'));
  }

  const drawer = $('#drawer');
  let drawerBuilt = false;

  const buildDrawer = () => {
    if (drawerBuilt || !drawer) return;
    drawerBuilt = true;
    drawer.hidden = false;
    const shelfNote = document.getElementById('shelf-note');
    if (shelfNote) shelfNote.textContent = 'the drawer is open below ↓';
    announce("the drawer is open below — your kit, photos and next year's note are down there.");

    const moveKit = () => {
      const tools = $('#drawer-tools');
      const kit = $('#kit-content');
      if (tools && kit) tools.append(kit);

      const kitBody = document.querySelector('#gift-kit .gift-dialog__body');
      if (kitBody) kitBody.innerHTML = '<p class="card__hint">The kit moved downstairs. It lives in your drawer now, always open.</p>';
    };

    const kitDialog = document.querySelector('#gift-kit');
    if (kitDialog && kitDialog.open) kitDialog.addEventListener('close', moveKit, { once: true });
    else moveKit();

    const shortcuts = $('#drawer-shortcuts');
    if (shortcuts) {
      gifts
        .filter(g => g.dataset.gift && g.dataset.gift !== 'kit' && !g.classList.contains('gift--final'))
        .forEach(g => {
          const label = g.querySelector('.gift__label').textContent.replace('The ', '');
          const giftOpened = opened.has(g.dataset.gift);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'shortcut';
          btn.textContent = label;
          btn.classList.toggle('is-opened', giftOpened);
          btn.setAttribute('aria-label', `${label}, ${giftOpened ? 'opened' : 'not opened'}`);
          btn.addEventListener('click', () => openGift(g.dataset.gift));
          shortcuts.append(btn);
        });

      const stickerLink = document.createElement('a');
      stickerLink.className = 'shortcut shortcut--external';
      stickerLink.href = 'stickers/';
      stickerLink.target = '_blank';
      stickerLink.rel = 'noopener';
      stickerLink.textContent = 'rabbit stickers ';
      const ext = document.createElement('span');
      ext.setAttribute('aria-hidden', 'true');
      ext.textContent = '↗';
      stickerLink.append(ext);
      shortcuts.append(stickerLink);
    }

    // her 16th, on the viewer's own calendar (every other date on the page is viewer-local too)
    const unlockAt = new Date(2027, 11, 26);
    const capsuleText = $('#capsule-text');
    let capsuleTimer = 0;
    const renderCapsule = () => {
      if (!capsuleText) return;
      const now = new Date();
      window.clearTimeout(capsuleTimer);
      if (now >= unlockAt) {
        capsuleText.textContent = "hi. it's a year later. you survived 15. i hope you still stay up too late, still love chilly potato, and still argue about height. you're still short. - the taller one";
        return;
      }
      const days = Math.ceil((unlockAt - now) / 86400000);
      capsuleText.textContent = `locked until 26.12.2027 · ${days} day${days === 1 ? '' : 's'} to go. come back when you're 16.`;
      // re-render exactly when the number drops; that is under a day away, so the
      // timeout stays well inside the browser limit even on a tab left open for days
      const nextDrop = unlockAt - (days - 1) * 86400000;
      capsuleTimer = window.setTimeout(renderCapsule, Math.max(1000, nextDrop - now + 100));
    };
    renderCapsule();
    // the count must not go stale while the tab sits open past midnight
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renderCapsule(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) renderCapsule();
      }).observe(drawer);
    }
  };

  // is there any gift left to go to at all? (the next button must not promise one when there isn't)
  const hasUnopenedGift = () => gifts.some(g => {
    const id = g.dataset.gift;
    if (!id || opened.has(id)) return false;
    if (id === 'letter') return finalGift.getAttribute('aria-disabled') !== 'true';
    return true;
  });

  const update = () => {
    const regularCount = regular.filter(g => opened.has(g.dataset.gift)).length;
    const count = regularCount + (opened.has('letter') ? 1 : 0);
    const allGifts = total + 1;
    progress.textContent = count >= allGifts
      ? 'all ten open - happy birthday, kashvi'
      : regularCount >= total
        ? 'nine open - the last gift is unlocked'
        : `${count} of ${allGifts} gifts open`;
    fill.style.transform = `scaleX(${count / allGifts})`;
    gifts.forEach(g => {
      const isOpened = opened.has(g.dataset.gift);
      g.classList.toggle('is-opened', isOpened);
      const state = g.querySelector('[data-state]');
      if (state) state.textContent = isOpened ? 'opened' : 'not opened yet';
    });

    const unlocked = regularCount >= total;
    finalGift.setAttribute('aria-disabled', String(!unlocked));
    finalGift.classList.toggle('is-locked', !unlocked);
    finalGift.classList.toggle('is-unlocked', unlocked);
    finalHint.textContent = unlocked ? 'read it again.' : `unlocks when the rest are open · ${total - regularCount} to go`;
    if (finalRing) finalRing.style.setProperty('--pct', String(Math.round((regularCount / total) * 100)));
    if (finalRingText) finalRingText.dataset.count = `${regularCount}/${total}`;
    if (unlocked) buildDrawer();

    $$('.gift-dialog[open] [data-next]').forEach(next => {
      const label = hasUnopenedGift() ? 'next gift' : 'back to the shelf';
      next.textContent = hasUnopenedGift() ? 'next gift →' : 'back to the shelf';
      next.setAttribute('aria-label', label);
    });

    const eyebrow = $('#drawer-eyebrow');
    if (eyebrow) eyebrow.textContent = opened.has('letter') ? "everything's open" : 'nine of ten gifts open';
  };

  const persist = () => {
    let stored = [];
    try { stored = JSON.parse(store.get(KEY) || '[]'); } catch { stored = []; }
    const merged = new Set([...(Array.isArray(stored) ? stored : []), ...opened]);
    opened = merged;
    store.set(KEY, JSON.stringify([...merged]));
  };

  let opening = false;
  let pendingShow = 0;
  let pendingCard = null;
  let preOpenFocus = null;
  const openGift = async (id, options = {}) => {
    if (opening) return;
    if (id === 'letter' && finalGift.getAttribute('aria-disabled') === 'true') { refuse(finalGift); return; }
    const dialog = dialogFor(id);
    if (!dialog || dialog.open) return;

    preOpenFocus = document.activeElement;
    const card = gifts.find(g => g.dataset.gift === id);

    if (id === 'kitchen') {
      const tease = card ? card.querySelector('.gift__tease') : null;
      const teaseText = tease ? tease.textContent : '';
      opening = true;
      if (card) { card.classList.add('is-unwrapping'); card.setAttribute('aria-busy', 'true'); }
      if (tease) tease.textContent = 'prepping the kitchen…';
      await loadKitchen();
      opening = false;
      if (card) { card.classList.remove('is-unwrapping'); card.removeAttribute('aria-busy'); }
      if (tease) tease.textContent = teaseText;
      if (!dialog.querySelector('.kitchen')) {
        // the bundle did not arrive: keep the gift unopened so the next tap retries
        if (tease) {
          tease.textContent = 'the kitchen did not open. tap to retry.';
          window.setTimeout(() => {
            if (tease.textContent === 'the kitchen did not open. tap to retry.') tease.textContent = teaseText;
          }, 2600);
        }
        announce('the kitchen did not load. open the gift again to retry.');
        return;
      }
    }

    const cardRect = card && !prefersReducedMotion() && !opened.has(id) ? card.getBoundingClientRect() : null;

    const show = () => {
      opening = false;
      if (card) { card.classList.remove('is-unwrapping'); card.removeAttribute('aria-busy'); }
      dialog.showModal();
      sfx.musicDuck(true);
      if (options.scene) playSceneWipe(dialog);
      const isNew = !opened.has(id);
      if (isNew) {
        opened.add(id);
        persist();
      }
      // the dialog's own first paint is the expensive part; everything below is
      // visual sugar that can wait until after that paint (a nested rAF runs in a
      // later frame, unlike the one right after showModal)
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (dialog.open) {
          if (cardRect) burstFromCard(card, 12, cardRect);
          if (isNew) { sfx.unwrap(); buzz(10); }
          window.dispatchEvent(new Event('resize')); // the game canvas sizes itself when visible
        }
        update();
      }));
    };

    if (card && !prefersReducedMotion()) {
      opening = true;
      pendingCard = card;
      card.classList.add('is-unwrapping');
      card.setAttribute('aria-busy', 'true');
      sfx.blip();
      pendingShow = window.setTimeout(() => { pendingShow = 0; pendingCard = null; show(); }, 280);
    } else {
      show();
    }
  };

  // Escape during the 280 ms unwrap cancels the open: the dialog is not open yet,
  // so its own cancel handler never sees the key. Leave nothing half-open and put
  // focus back where it was.
  const cancelPendingShow = () => {
    if (!pendingShow) return;
    window.clearTimeout(pendingShow);
    pendingShow = 0;
    opening = false;
    if (pendingCard) {
      pendingCard.classList.remove('is-unwrapping');
      pendingCard.removeAttribute('aria-busy');
    }
    pendingCard = null;
    const focus = preOpenFocus && preOpenFocus.isConnected ? preOpenFocus : null;
    focus?.focus?.({ preventScroll: true });
    preOpenFocus = null;
    sfx.blip();
  };
  document.addEventListener('keydown', event => { if (event.key === 'Escape') cancelPendingShow(); });

  gifts.forEach(gift => gift.addEventListener('click', () => openGift(gift.dataset.gift)));

  // closing waits for the dialog-out animation; the timer is only a fallback
  const pendingClose = new WeakMap();

  const finishClose = dialog => {
    const pending = pendingClose.get(dialog);
    if (!pending) return;
    window.clearTimeout(pending.timer);
    pendingClose.delete(dialog);
    dialog.classList.remove('is-closing');
    if (dialog.open) dialog.close();
    if (pending.after) pending.after();
  };

  const closeDialog = (dialog, after) => {
    if (!dialog.open || pendingClose.has(dialog)) return;
    sfx.blip();
    dialog.dispatchEvent(new CustomEvent('closing'));
    if (prefersReducedMotion()) {
      dialog.close();
      if (after) after();
      return;
    }
    dialog.classList.add('is-closing');
    const timer = window.setTimeout(() => finishClose(dialog), 400);
    pendingClose.set(dialog, { timer, after });
  };

  $$('.gift-dialog').forEach(dialog => {
    dialog.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeDialog(dialog));
    });

    dialog.addEventListener('cancel', event => {
      if (prefersReducedMotion()) return;
      event.preventDefault();
      closeDialog(dialog);
    });

    // click the backdrop to close - only when the press also started out there
    let pressedBackdrop = false;
    dialog.addEventListener('pointerdown', event => { pressedBackdrop = event.target === dialog; });
    dialog.addEventListener('click', event => {
      if (event.target === dialog && pressedBackdrop) closeDialog(dialog);
      pressedBackdrop = false;
    });

    dialog.addEventListener('close', () => {
      sfx.musicDuck(openDialogStack().length > 0);
      const pending = pendingClose.get(dialog);
      if (pending) {
        window.clearTimeout(pending.timer);
        pendingClose.delete(dialog);
        dialog.classList.remove('is-closing');
      }
    });

    dialog.addEventListener('animationend', event => {
      if (event.target === dialog && event.animationName === 'dialog-out') finishClose(dialog);
    });
    const next = dialog.querySelector('[data-next]');
    if (next) {
      next.addEventListener('click', () => {
        const current = dialog.id.replace('gift-', '');
        const ids = gifts.map(g => g.dataset.gift).filter(Boolean);
        const start = ids.indexOf(current);
        const ordered = [...ids.slice(start + 1), ...ids.slice(0, start + 1)];
        const nextId = ordered.find(id => {
          if (id === 'letter') return finalGift.getAttribute('aria-disabled') !== 'true' && !opened.has('letter');
          return !opened.has(id);
        });
        if (!nextId) { next.textContent = 'back to the shelf'; next.setAttribute('aria-label', 'back to the shelf'); }
        closeDialog(dialog, () => { if (nextId) openGift(nextId, { scene: true }); });
      });
    }
  });

  window.addEventListener('storage', event => {
    if (event.key !== KEY || !event.newValue) return;
    try { opened = new Set(JSON.parse(event.newValue)); } catch { return; }
    update();
  });

  update();
})();

/* ---------- the rabbit follows you (cached rect, no per-frame layout) ---------- */
(() => {
  const rabbit = $('.rabbit.rig');
  const eyes = $$('.rabbit__eye');
  if (!rabbit || !eyes.length) return;

  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rect = null;
  let frame = 0;
  let px = 0;
  let py = 0;
  let idleTimer = 0;

  const center = () => {
    window.clearTimeout(idleTimer);
    for (const eye of eyes) {
      eye.style.transition = 'transform 240ms var(--e-spring-soft)';
      eye.style.transform = 'translate(0px, 0px)';
    }
  };

  const apply = () => {
    frame = 0;
    if (rm.matches || document.querySelector('dialog[open]')) return;
    if (!rect) rect = rabbit.getBoundingClientRect();
    if (!rect.width) return;
    if (rect.bottom < -80 || rect.top > window.innerHeight + 80) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * .62;
    const dx = Math.max(-1, Math.min(1, (px - cx) / 140));
    const dy = Math.max(-1, Math.min(1, (py - cy) / 140));
    for (const eye of eyes) {
      eye.style.transition = 'transform 120ms var(--ease-out)';
      eye.style.transform = `translate(${(dx * 2.4).toFixed(2)}px, ${(dy * 1.8).toFixed(2)}px)`;
    }
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(center, 600);
  };

  window.addEventListener('pointermove', event => {
    px = event.clientX;
    py = event.clientY;
    if (!frame) frame = window.requestAnimationFrame(apply);
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', center);
  window.addEventListener('scroll', () => { rect = null; center(); }, { passive: true });
  window.addEventListener('resize', () => { rect = null; }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(() => { rect = null; }).observe(rabbit);
  rm.addEventListener('change', () => { if (rm.matches) center(); });
})();

/* ---------- ambient life · one scheduler for every rig ---------- */
const ambient = (() => {
  const root = document.documentElement;
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const subs = new Set();
  let timer = 0;
  let paused; // undefined on purpose: the first sync must apply its state even when it is "paused"

  const schedule = () => {
    if (timer) { window.clearTimeout(timer); timer = 0; }
    if (paused || !subs.size) return;
    timer = window.setTimeout(tick, 16);
  };

  const tick = () => {
    timer = 0;
    if (paused) return;
    const now = performance.now();
    let next = Infinity;
    for (const sub of subs) {
      if (sub.active === false) continue;
      const t = sub.tick(now);
      if (t < next) next = t;
    }
    if (Number.isFinite(next)) timer = window.setTimeout(tick, Math.max(16, next - performance.now()));
  };

  const setPaused = value => {
    value = Boolean(value);
    if (paused === value) return;
    paused = value;
    // class the rigs themselves, not the root: a class on <html> invalidates the
    // whole document (the selector's descendant combinator), and this flips on
    // every dialog open/close
    for (const el of document.querySelectorAll('.rig[data-rig="hero"], .ar')) el.classList.toggle('is-paused', paused);
    if (paused) {
      if (timer) window.clearTimeout(timer);
      timer = 0;
      for (const sub of subs) sub.pause?.();
    } else {
      for (const sub of subs) sub.resume?.();
      schedule();
    }
  };

  let blocked = false;
  const sync = () => {
    blocked = document.hidden || Boolean(document.querySelector('dialog[open]')) ||
      document.body.classList.contains('is-intro') || root.classList.contains('is-gated');
    setPaused(blocked || rm.matches);
  };

  const mo = new MutationObserver(sync);
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('toggle', () => queueMicrotask(sync), true);
  document.addEventListener('visibilitychange', sync);
  rm.addEventListener('change', sync);
  sync();

  return {
    add(sub) { subs.add(sub); schedule(); },
    rm,
    isPaused: () => paused,
    isBlocked: () => blocked,
  };
})();

/* ---------- the hero rabbit acts ---------- */
(() => {
  const rig = $('.rabbit.rig');
  if (!rig || ambient.rm.matches) return;

  // every character breathes on its own clock, out of phase with the others
  rig.style.setProperty('--breath-dur', rand(5.6, 7.4).toFixed(2) + 's');
  rig.style.setProperty('--breath-delay', (-rand(0, 6)).toFixed(2) + 's');

  const weights = [['hop', 12], ['look', 22], ['ear', 16], ['nose', 12], ['blink', 18], ['shift', 10], ['nap', 4], ['play', 5], ['sigh', 4], ['rest', 10]];
  const timers = new Set();
  let nextAt = performance.now() + rand(500, 1400);
  let busyUntil = 0;
  let last = [];
  let hops = 0;
  let lastInput = performance.now();
  let pointerX = 0;
  let pointerAt = 0;
  let lastLookAt = 0;
  let napCooldown = 0;
  let playCooldown = 0;

  const later = (fn, ms) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const oneShot = (cls, ms) => { rig.classList.add(cls); later(() => rig.classList.remove(cls), ms); };

  const choose = now => {
    const pool = weights.filter(([action]) => {
      if (last[0] === action && last[1] === action) return false;
      if (action === 'nap' && (napCooldown > now || now - lastInput < 15000)) return false;
      if (action === 'play' && playCooldown > now) return false;
      if (action === 'hop' && hops >= 6) return false;
      return true;
    });
    const total = pool.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [action, weight] of pool) { roll -= weight; if (roll <= 0) return action; }
    return 'rest';
  };

  const act = now => {
    if (now < busyUntil) return busyUntil;
    if (now < nextAt) return nextAt;
    const action = choose(now);
    last = [action, last[0]];
    let busy = 0;
    if (action === 'hop') {
      hops++;
      const hopDur = Math.round(rand(700, 820));
      const doubleHop = Math.random() < .2;
      rig.classList.remove('is-hopping');
      rig.style.setProperty('--rig-hop-h', rand(22, 34).toFixed(0) + 'px');
      rig.style.setProperty('--rig-hop', hopDur + 'ms');
      void rig.offsetWidth;
      rig.classList.add('is-hopping');
      sfx.hop();
      busy = hopDur + (doubleHop ? 640 : 0);
      later(() => rig.classList.remove('is-hopping'), hopDur + 20);
      // a lighter second hop after the landing, like a real rabbit
      if (doubleHop) later(() => {
        rig.classList.remove('is-hopping');
        rig.style.setProperty('--rig-hop-h', rand(10, 16).toFixed(0) + 'px');
        rig.style.setProperty('--rig-hop', '520ms');
        void rig.offsetWidth;
        rig.classList.add('is-hopping');
        sfx.hop();
        later(() => rig.classList.remove('is-hopping'), 540);
      }, hopDur + 120);
      // a matching blink after the landing, not on top of it
      if (Math.random() < .45) later(() => oneShot('is-blinking', 180), 640);
      if (hops >= 6) { busy = 6000; later(() => { hops = 0; }, 6000); }
    } else if (action === 'look') {
      let aim = rand(-8, 8);
      // if she just moved the pointer, look at it once in a while - eyes lead, head follows
      if (now - pointerAt < 5000 && now - lastLookAt > 9000) {
        const rect = rig.getBoundingClientRect();
        if (rect.width) {
          aim = Math.max(-10, Math.min(10, (pointerX - (rect.left + rect.width / 2)) / 12));
          lastLookAt = now;
        }
      }
      rig.style.setProperty('--look-x', aim.toFixed(1) + 'deg');
      rig.style.setProperty('--look-dur', rand(420, 900).toFixed(0) + 'ms');
      oneShot('is-looking', 900);
      busy = 900;
      // follow-through: the far ear lags the turn, then a settle blink
      if (Math.random() < .6) later(() => oneShot(aim < 0 ? 'is-ear-both' : 'is-ear', 260), 160);
      if (Math.random() < .25) later(() => oneShot('is-blinking', 170), 460);
    } else if (action === 'ear') {
      oneShot('is-ear', 300);
      busy = 300;
      if (Math.random() < .3) { later(() => oneShot('is-ear-both', 300), 40); busy = 360; }
    } else if (action === 'nose') {
      oneShot('is-nose', 300);
      busy = 300;
      if (Math.random() < .3) later(() => oneShot('is-looking', 320), 180);
    } else if (action === 'blink') {
      oneShot('is-blinking', 180);
      busy = 180;
      if (Math.random() < .15) later(() => oneShot('is-blinking', 180), 260);
    } else if (action === 'shift') {
      rig.style.setProperty('--shift', rand(-1.4, 1.4).toFixed(1) + 'deg');
      oneShot('is-shifting', 720);
      busy = 720;
      later(() => oneShot('is-ear', 240), 120);
    } else if (action === 'sigh') {
      oneShot('is-sighing', 920);
      busy = 920;
    } else if (action === 'nap') {
      napCooldown = now + 25000;
      rig.classList.add('is-napping');
      busy = rand(6000, 14000);
      later(() => { rig.classList.remove('is-napping'); oneShot('is-blinking', 200); }, busy);
    } else if (action === 'play') {
      playCooldown = now + 8000;
      rig.classList.add('is-playing');
      busy = rand(1800, 3000);
      later(() => rig.classList.remove('is-playing'), busy);
    } else {
      busy = rand(1200, 4200);
    }
    busyUntil = now + busy;
    nextAt = busyUntil + rand(200, 900);
    return nextAt;
  };

  const hero = $('.hero');
  let active = true;
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { active = entry.isIntersecting; }, { rootMargin: '80px' }).observe(hero);
  }

  /* offscreen loops (final gift glow, cake flame, peek tag sway) rest while out of view (M-06) */
  if ('IntersectionObserver' in window) {
    const loops = $$('.gift--final, .cake, .peek');
    if (loops.length) {
      const loopIo = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.classList.toggle('is-paused', !entry.isIntersecting);
      }, { rootMargin: '120px' });
      loops.forEach(el => loopIo.observe(el));
    }
  }
  document.addEventListener('pointerdown', event => { lastInput = performance.now(); pointerX = event.clientX; pointerAt = lastInput; }, { passive: true });
  document.addEventListener('pointermove', event => { pointerX = event.clientX; pointerAt = performance.now(); }, { passive: true });

  ambient.add({
    get active() { return active; },
    tick: act,
    pause() {
      timers.forEach(window.clearTimeout);
      timers.clear();
      rig.classList.remove('is-hopping', 'is-napping', 'is-playing', 'is-looking', 'is-ear', 'is-ear-both', 'is-nose', 'is-blinking', 'is-shifting', 'is-sighing');
      busyUntil = 0;
    },
    resume() { nextAt = performance.now() + rand(300, 1200); },
  });
})();

/* ---------- ambient rabbits: personality, pokes, mischief ---------- */
/* built on idle: the cast costs real layout reads and hit-testing at boot, and
   nothing here is needed for the first paint */
const startAmbientRabbits = () => {
  const zones = $$('[data-rabbit-zone]');
  if (!zones.length) return;
  if (navigator.connection?.saveData) return;

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const rm = ambient.rm;
  const now = () => performance.now();
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const RABBITS = [
    { persona: 'pip', size: [26, 32], prop: 'glasses' },
    { persona: 'mochi', size: [24, 30], prop: 'leaf' },
    { persona: 'bun', size: [28, 34], prop: 'hat' },
  ];
  const PROFILES = {
    pip: { curious: 1.2, startled: 1, smug: 1, sleepy: .7, mischievous: 1 },
    mochi: { curious: .8, startled: 1.2, smug: .7, sleepy: 1.8, mischievous: .5 },
    bun: { curious: 1, startled: .8, smug: 1.3, sleepy: .5, mischievous: 1.8 },
  };
  const STATES = {
    curious: { min: 2000, max: 6000, next: [['mischievous', 30], ['sleepy', 10], ['curious', 60]] },
    startled: { min: 1200, max: 1600, next: [['smug', 45], ['curious', 55]] },
    smug: { min: 1500, max: 2500, next: [['curious', 100]] },
    sleepy: { min: 6000, max: 14000, next: [['curious', 100]] },
    mischievous: { min: 1000, max: 2000, next: [['curious', 100]] },
  };
  const COOLDOWN = { startled: 2500, smug: 6000, sleepy: 25000, mischievous: 12000 };
  const MISCHIEF = [['peek', 22], ['edge', 18], ['corner', 16], ['prop', 12], ['double-hop', 10], ['nap-try', 10]];
  const MICRO = [['hop', 30], ['ear', 22], ['nose', 18], ['blink', 30]];
  const PROP_ART = {
    glasses: '<path class="prop prop--glasses" d="M10.5 20 a3.1 3.1 0 1 0 6.2 0 a3.1 3.1 0 1 0 -6.2 0 M19.3 20 a3.1 3.1 0 1 0 6.2 0 a3.1 3.1 0 1 0 -6.2 0 M16.7 20 h2.6" />',
    leaf: '<path class="prop prop--leaf" d="M23 31 q6 -5 9 1 q-7 5 -9 -1 z" />',
    hat: '<path class="prop prop--hat" d="M12.5 11 L18 1.5 L23.5 11 Z M18 .5 a1.5 1.5 0 1 0 .01 0" />',
  };
  // one wrapper per motion owner + a flat svg: 12 nodes per rabbit, shadow as ::after
  const ART = '<span class="ar__hop"><span class="ar__squash">' +
    '<svg class="ar__svg" viewBox="0 0 36 40" focusable="false" aria-hidden="true">' +
    '<ellipse class="ar__body" cx="18" cy="28" rx="9.6" ry="10" />' +
    '<g class="ar__head">' +
    '<path class="ar__ear ar__ear--l" d="M13 22 C11 15 11.4 8.6 13.2 8.4 C15 8.2 15.4 15 15 21" />' +
    '<path class="ar__ear ar__ear--r" d="M23 22 C25 15 24.6 8.6 22.8 8.4 C21 8.2 20.6 15 21 21" />' +
    '<path class="ar__eye" d="M13.1 25 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0 M19.9 25 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0" />' +
    '<path class="ar__nose" d="M18 27 l-1.5 1.5 h3 z" />' +
    '<path class="ar__huff" d="M15 27 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M19.1 26 a1.4 1.4 0 1 0 2.8 0 a1.4 1.4 0 1 0 -2.8 0" />' +
    '</g></svg></span></span>';

  const weighted = list => {
    const total = list.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [value, weight] of list) { roll -= weight; if (roll <= 0) return value; }
    return list[0][0];
  };

  const cast = [];
  let built = false;

  const laterFor = (a, fn, ms) => {
    const id = window.setTimeout(() => { a.timers.delete(id); fn(); }, ms);
    a.timers.add(id);
    return id;
  };
  const clearFor = a => { a.timers.forEach(window.clearTimeout); a.timers.clear(); };
  const oneShot = (a, cls, ms) => { a.el.classList.add(cls); laterFor(a, () => a.el.classList.remove(cls), ms); };

  const make = (zone, index) => {
    const data = RABBITS[index];
    const el = document.createElement('span');
    el.className = 'ar is-curious';
    el.dataset.persona = data.persona;
    el.style.setProperty('--ar-size', rand(data.size[0], data.size[1]).toFixed(0) + 'px');
    el.style.setProperty('--breath-dur', rand(5.2, 7.2).toFixed(2) + 's');
    el.style.setProperty('--breath-delay', (-rand(0, 6)).toFixed(2) + 's');
    el.innerHTML = ART;
    const svg = el.querySelector('.ar__svg');
    if (svg && PROP_ART[data.prop]) svg.insertAdjacentHTML('beforeend', PROP_ART[data.prop]);
    zone.append(el);
    zone.classList.add('is-active');
    if (ambient.isPaused()) el.classList.add('is-paused');
    // no width read here: layout() measures once after the whole cast exists,
    // instead of forcing a layout after every append
    return {
      el, zone,
      persona: data.persona,
      x: 0,
      placed: false,
      state: 'curious',
      until: now() + rand(1200, 3200),
      microAt: now() + rand(800, 2600),
      cooldown: {},
      pokes: [],
      timers: new Set(),
      hiddenUntil: 0,
      rect: null,
      pointerAt: 0,
      noticeAt: 0,
      followUntil: 0,
      dwellSince: 0,
      lastMischief: 0,
      tap: null,
      active: true,
    };
  };

  const hop = a => {
    const width = Math.max(80, a.zone.clientWidth);
    const dir = Math.random() < .6 ? (a.x < width / 2 ? 1 : -1) : (Math.random() < .5 ? -1 : 1);
    const nx = clamp(a.x + dir * rand(16, Math.min(48, width * .22)), 12, width - 12);
    const dx = nx - a.x;
    if (Math.abs(dx) < 8) return;
    const dur = Math.round(rand(560, 700));
    a.el.style.setProperty('--hop-dx', dx.toFixed(1) + 'px');
    a.el.style.setProperty('--hop-up', rand(16, 28).toFixed(0) + 'px');
    a.el.style.setProperty('--hop-dur', dur + 'ms');
    a.el.classList.toggle('ar--flip', dx < 0);
    a.el.classList.remove('is-hopping');
    void a.el.offsetWidth; // one layout read per hop, to restart the one-shots
    a.el.classList.add('is-hopping');
    a.x = nx;
    const hopEl = a.el.querySelector('.ar__hop');
    hopEl.addEventListener('animationend', event => {
      if (event.animationName !== 'ar-hop') return;
      a.el.classList.remove('is-hopping');
      a.el.style.setProperty('--ar-x', a.x.toFixed(1) + 'px');
      a.until = now() + rand(1200, 4000);
    }, { once: true });
  };

  const setState = (a, next) => {
    if (now() < a.hiddenUntil || a.state === next) return;
    a.el.classList.remove('is-' + a.state);
    a.state = next;
    a.el.classList.add('is-' + next);
    const s = STATES[next];
    a.until = now() + rand(s.min, s.max);
    if (COOLDOWN[next]) a.cooldown[next] = now() + COOLDOWN[next];
    if (next === 'startled') {
      a.el.classList.remove('is-poked');
      void a.el.offsetWidth;
      a.el.classList.add('is-poked');
      oneShot(a, 'is-poked', 1400);
    }
  };

  const nextState = a => {
    const profile = PROFILES[a.persona];
    const options = STATES[a.state].next.map(([state, weight]) => {
      let w = weight * (profile[state] ?? 1);
      if ((a.cooldown[state] || 0) > now()) w = 0;
      if (state === 'sleepy' && now() - a.pointerAt < 8000) w *= .2;
      if (state === 'mischievous' && (ambient.isPaused() || now() - a.lastMischief < 12000 || now() - (a.pokes.at(-1) || 0) < 4000)) w = 0;
      return [state, w];
    }).filter(([, w]) => w > 0);
    setState(a, weighted(options.length ? options : [['curious', 1]]));
  };

  const shoo = a => {
    if (a.el.classList.contains('is-shooing')) return;
    a.el.classList.remove('is-poked');
    a.el.classList.add('is-shooing');
    a.hiddenUntil = now() + rand(8000, 20000);
    a.pokes = [];
    a.dwellSince = 0;
    a.el.style.setProperty('--shoo-x', ((a.x < a.zone.clientWidth / 2 ? -1 : 1) * 64).toFixed(0) + 'px');
    laterFor(a, () => {
      a.el.style.visibility = 'hidden';
      a.el.classList.remove('is-shooing', 'is-' + a.state);
      a.state = 'curious';
      a.el.classList.add('is-curious');
      const back = Math.max(0, a.hiddenUntil - now());
      laterFor(a, () => {
        a.hiddenUntil = 0;
        a.until = now() + rand(800, 2000);
        a.el.style.visibility = '';
        const width = Math.max(80, a.zone.clientWidth);
        a.x = rand(20, width - 20);
        a.el.style.setProperty('--ar-x', a.x.toFixed(0) + 'px');
      }, back);
    }, rm.matches ? 140 : 640);
  };

  const mischief = a => {
    if (rm.matches || ambient.isPaused() || now() < a.hiddenUntil) return;
    a.lastMischief = now();
    const kind = weighted(MISCHIEF);
    a.el.dataset.mischief = kind;
    a.el.classList.add('is-mischief');
    a.el.style.setProperty('--peek-x', (a.x < a.zone.clientWidth / 2 ? 18 : -18) + 'px');
    a.el.style.setProperty('--nudge-x', (a.x < a.zone.clientWidth / 2 ? 6 : -6) + 'px');
    const dur = kind === 'corner' ? 3200 : kind === 'nap-try' ? 3000 : 1600;
    laterFor(a, () => {
      a.el.classList.remove('is-mischief', 'is-noticing');
      delete a.el.dataset.mischief;
      if (kind === 'peek' && (a.cooldown.smug || 0) < now()) setState(a, 'smug');
    }, dur);
  };

  const poke = (a, clientX = 0) => {
    if (now() < a.hiddenUntil || document.hidden || document.querySelector('dialog[open]')) return;
    const t = now();
    a.pokes = a.pokes.filter(at => t - at < 5000);
    a.pokes.push(t);
    if (a.pokes.length >= 3) { shoo(a); return; }
    if ((a.cooldown.startled || 0) > t) return;
    if (!a.rect) a.rect = a.el.getBoundingClientRect();
    const cx = a.rect.left + a.rect.width / 2;
    a.el.style.setProperty('--look-at-user', clamp((clientX - cx) / 10, -10, 10).toFixed(1) + 'deg');
    setState(a, 'startled');
    sfx.pop();
  };

  const setup = () => {
    if (built) return;
    built = true;
    const wide = window.matchMedia('(min-width: 900px)').matches;
    zones.slice(0, wide ? 3 : 2).forEach((zone, i) => {
      if (i < RABBITS.length) cast.push(make(zone, i));
    });
    layout();
    // hit-testing is the last, least urgent bit: give idle a chance to breathe
    (window.requestIdleCallback || (fn => window.setTimeout(fn, 400)))(() => collisions(), { timeout: 4000 });
  };

  const layout = () => {
    for (const a of cast) {
      const width = Math.max(80, a.zone.clientWidth);
      if (!a.placed) { a.placed = true; a.x = rand(24, width - 24); }
      a.x = clamp(a.x, 20, width - 20);
      a.el.style.setProperty('--ar-x', a.x.toFixed(0) + 'px');
      a.rect = null;
    }
  };

  const collisions = () => {
    for (const a of cast) {
      a.rect = a.el.getBoundingClientRect();
      if (!a.rect.width) continue;
      const cx = a.rect.left + a.rect.width / 2;
      const cy = a.rect.top + a.rect.height / 2;
      const blocked = document.elementsFromPoint(cx, cy).some(el =>
        !a.el.contains(el) && el.matches('a, button, input, textarea, select, label, [role="button"], [tabindex]'));
      a.el.style.visibility = blocked ? 'hidden' : '';
    }
  };

  setup();

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const a = cast.find(r => r.zone === entry.target);
        if (a) a.active = entry.isIntersecting;
      }
    }, { rootMargin: '80px' });
    zones.forEach(zone => io.observe(zone));
  }

  /* taps: down/up within 8px and 500ms; never preventDefault, never block a scroll */
  for (const a of cast) {
    a.el.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return;
      a.tap = { x: event.clientX, y: event.clientY, t: now() };
    });
    a.el.addEventListener('pointerup', event => {
      if (!a.tap || !event.isPrimary) return;
      const moved = Math.hypot(event.clientX - a.tap.x, event.clientY - a.tap.y);
      const held = now() - a.tap.t;
      a.tap = null;
      if (moved <= 8 && held <= 500) poke(a, event.clientX);
    });
    a.el.addEventListener('pointercancel', () => { a.tap = null; });
  }

  /* proximity: cached rect, invalidated on scroll/resize, rAF-throttled */
  let queued = false;
  let px = 0;
  let py = 0;
  const invalidate = () => cast.forEach(a => { a.rect = null; });
  window.addEventListener('scroll', invalidate, { passive: true });
  // a dialog opening dispatches a synthetic resize to size canvases; that is not a
  // viewport change, and re-measuring the cast then forced a full layout of the
  // document right after the dialog opened. only react to a real size change.
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  window.addEventListener('resize', () => {
    if (window.innerWidth === viewW && window.innerHeight === viewH) return;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    invalidate();
    layout();
    collisions();
  }, { passive: true });

  // crossing the phone/desktop breakpoint rebuilds the cast, as the zones change
  const wide = window.matchMedia('(min-width: 900px)');
  wide.addEventListener('change', () => {
    for (const a of cast) { clearFor(a); a.el.remove(); }
    cast.length = 0;
    for (const zone of zones) zone.classList.remove('is-active');
    built = false;
    setup();
  });

  window.addEventListener('pointermove', event => {
    px = event.clientX;
    py = event.clientY;
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      if (!fine.matches || ambient.isPaused() || rm.matches) return;
      for (const a of cast) {
        if (!a.active || now() < a.hiddenUntil) continue;
        if (!a.rect) a.rect = a.el.getBoundingClientRect();
        const cx = a.rect.left + a.rect.width / 2;
        const cy = a.rect.top + a.rect.height / 2;
        const dx = px - cx;
        const dist = Math.hypot(dx, py - cy);
        if (dist > 120) continue;
        a.pointerAt = now();
        a.el.style.setProperty('--notice-x', clamp(dx / 12, -8, 8).toFixed(1) + 'deg');
        if (dist < 20) {
          a.dwellSince = a.dwellSince || now();
          if (now() - a.dwellSince > 4000) { shoo(a); continue; }
        } else a.dwellSince = 0;
        if (dist < 60) {
          if (now() < a.followUntil) a.el.style.setProperty('--look-x', clamp(dx / 30, -2, 2).toFixed(1) + 'px');
          if (now() > a.noticeAt && a.state === 'curious') {
            a.noticeAt = now() + 2500;
            a.followUntil = now() + 1200;
            a.el.classList.add('is-noticing');
            laterFor(a, () => {
              a.el.classList.remove('is-noticing');
              a.el.classList.add('is-bored');
              a.el.style.setProperty('--look-x', '0px');
              laterFor(a, () => a.el.classList.remove('is-bored'), 400);
            }, 2100);
          }
        }
      }
    });
  }, { passive: true });

  const tick = () => {
    if (ambient.isPaused()) return Infinity;
    const t = now();
    let next = Infinity;
    for (const a of cast) {
      if (!a.active) continue;
      if (t < a.hiddenUntil) { next = Math.min(next, a.hiddenUntil); continue; }
      if (t >= a.until) {
        if (a.state === 'mischievous') mischief(a);
        nextState(a);
      }
      next = Math.min(next, a.until);
      if (a.state === 'curious' && t >= a.microAt && !a.el.classList.contains('is-hopping')) {
        const action = weighted(MICRO);
        if (action === 'hop') hop(a);
        else if (action === 'ear') oneShot(a, 'is-ear', 160);
        else if (action === 'nose') oneShot(a, 'is-nose', 300);
        else oneShot(a, 'is-blinking', 170);
        a.microAt = t + rand(1400, 4200);
        next = Math.min(next, a.microAt);
      }
    }
    return next;
  };

  ambient.add({
    tick,
    pause() {
      for (const a of cast) {
        a.tap = null;
        clearFor(a);
        a.el.classList.remove('is-poked', 'is-noticing', 'is-bored', 'is-mischief');
        delete a.el.dataset.mischief;
      }
    },
    resume() {
      for (const a of cast) {
        a.until = now() + rand(300, 1200);
        a.microAt = now() + rand(400, 1400);
      }
    },
  });
};
const whenIdle = window.requestIdleCallback || (fn => window.setTimeout(fn, 400));
whenIdle(startAmbientRabbits, { timeout: 3000 });


/* ---------- keep the page still behind an open dialog ---------- */
(() => {
  const root = document.documentElement;

  // measure the scrollbar gap when nothing is dirty (load / resize), never while a
  // dialog is opening: a layout read there forces the whole document to restyle
  let gap = 0;
  let locked = false;
  const measure = () => { gap = Math.max(0, window.innerWidth - root.clientWidth); };
  measure();
  window.addEventListener('resize', () => { if (!locked) measure(); }, { passive: true });

  const sync = () => {
    const open = Boolean(document.querySelector('dialog[open]'));
    if (open === locked) return;
    locked = open;
    if (open) {
      // reserve the scrollbar width so locking cannot shift the page sideways
      if (gap > 0) document.body.style.paddingRight = `${gap}px`;
      // inline, not a class on <html>: a root class invalidates every element in
      // the document through the descendant selector, on every open and close
      root.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      root.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }
  };

  // `toggle` does not bubble, but it still travels the capture phase
  document.addEventListener('toggle', sync, true);
  sync();
})();

/* ---------- the tab misses you ---------- */
(() => {
  // the base title depends on the lock state, and the lock can lift long after
  // this listener is installed (midnight unlock on an open tab), so read the
  // state instead of caching a string at load
  const baseTitle = () => document.documentElement.classList.contains('is-soon')
    ? 'This shelf opens at midnight'
    : 'Happy 15th, Kashvi';
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? 'wait, where did you go?' : baseTitle();
  });
})();

/* ---------- it's late, isn't it ---------- */
(() => {
  const note = $('#late-note');
  if (!note) return;
  let timer = 0;
  const syncLate = () => {
    const now = new Date();
    const hour = now.getHours();
    note.hidden = !(hour >= 0 && hour < 5);
    const next = new Date(now);
    next.setHours(hour < 5 ? 5 : 24, 0, 0, 0);
    window.clearTimeout(timer);
    timer = window.setTimeout(syncLate, next - now);
  };
  syncLate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncLate(); });
})();

/* ---------- roast dispenser ---------- */
const ROASTS = [
  { text: "You say you're from Delhi but still check your phone for which metro line to take." },
  { text: "You're not short. You're just… concentrated." },
  { text: "You're being roasted by a drawing of a rabbit. Take a moment with that." },
  { text: 'Your phone is at 8% and you are still watching reels. i can see you.' },
  { text: 'You at 2 AM: “one more reel”. You at 9 AM: a documentary about regret.' },
  { text: 'Your sleep schedule is a horror movie with a laugh track.' },
  { text: 'Your blood type is chilly potato.' },
  { text: "You'd fight a crowd for chilly potato. And lose. Because you're small." },
  { text: "You're from Delhi, so i know you honk before the light even turns green." },
  { text: 'Delhi traffic moves faster than you in the morning.' },
  { text: 'You type “hmm” and it means fourteen different things. i\'ve learned three.' },
  { text: 'You say “i\'ll sleep early tonight” like it\'s a magic spell. It is not working.' },
  { text: 'Your camera roll is 90% memes and 10% screenshots of memes.' },
  { text: 'You have two moods: “everything is fine” and “i need chilly potato immediately”.' },
  { text: 'You laugh at your own jokes before finishing them. Honestly? Respect.' },
  { text: "You argue about height like you're not standing on a chair to do it." },
  { text: "You're 15 and already tired. Welcome to the club. The snacks are over there." },
  { text: 'You make a normal Tuesday feel like a plan. That is rare.', sweet: true },
  { text: "i asked the rabbit to roast you. The rabbit said it likes you best. Traitor." },
  { text: 'Your Spotify Wrapped is one song looping and you call it a personality.' },
  { text: "You guard your favourite chilly potato stall like a state secret." },
  { text: "You're the human version of a chatpata song stuck in my head. In a good way.", sweet: true },
  { text: "You're the friend who remembers the tiny things. That's the real superpower.", sweet: true },
  { text: "You're 15 today. Officially. The Christmas leftovers are still in the fridge, but the birthday is now.", birthday: true },
  { text: "Happy birthday. You share the date with a lot of people. But this shelf is yours.", birthday: true },
  { text: "It's the 26th. You're 15. The rabbit has been waiting all night.", birthday: true },
];

(() => {
  const btn = $('#roast-btn');
  const line = $('#roast-line');
  const count = $('#roast-count');
  if (!btn || !line) return;

  /* each mood swaps the eye, brow and mouth paths of the hand-drawn face */
  const MOODS = [
    { name: 'neutral', eyeL: 'M21.4 38.4 q2.6 -3.6 5.2 0 q-2.6 3.6 -5.2 0', eyeR: 'M37.4 38.4 q2.6 -3.6 5.2 0 q-2.6 3.6 -5.2 0', mouth: 'M32 46 v2 M32 48 q-3 2.4 -5.4 0 M32 48 q3 2.4 5.4 0' },
    { name: 'smug', eyeL: 'M21.4 38.8 q2.6 -1.4 5.2 0', eyeR: 'M37.4 38.8 q2.6 -1.4 5.2 0', mouth: 'M32 46 v1.6 M32 47.6 q3.6 2 6 -.6' },
    { name: 'huffy', browL: 'M20.6 33.4 l5.6 .6', browR: 'M43.4 33.4 l-5.6 .6', eyeL: 'M21.4 38.6 q2.6 2 5.2 0', eyeR: 'M37.4 38.6 q2.6 2 5.2 0', mouth: 'M32 46 v2 M28.8 48.4 h6.4' },
    { name: 'touched', eyeL: 'M21.4 38.8 q2.6 -3.2 5.2 0', eyeR: 'M37.4 38.8 q2.6 -3.2 5.2 0', mouth: 'M32 46 v1.6 M28.8 47.8 q3.2 3 6.4 0' },
    { name: 'bored', eyeL: 'M21.4 38.8 h5.2', eyeR: 'M37.4 38.8 h5.2', mouth: 'M32 46 v1.6 M29 47.8 h6' },
    { name: 'sobbing', eyeL: 'M21.4 38.2 q2.6 2.6 5.2 0', eyeR: 'M37.4 38.2 q2.6 2.6 5.2 0', mouth: 'M28.6 46.6 a3.4 2.6 0 0 0 6.8 0 a3.4 2.6 0 0 0 -6.8 0', mouthFill: 'currentColor' },
    { name: 'suspicious', browL: 'M20.8 33.6 l5.4 -.6', eyeL: 'M21.4 38.4 q2.6 -3.6 5.2 0 q-2.6 3.6 -5.2 0', eyeR: 'M37.4 38.8 h5.2', mouth: 'M32 46 v1.2 M28.8 47.4 q1.6 -1.8 3.2 0 q1.6 1.8 3.2 0' },
  ];

  const applyMood = (face, mood) => {
    face.dataset.mood = mood.name;
    const parts = { 'brow-l': mood.browL, 'brow-r': mood.browR, 'eye-l': mood.eyeL, 'eye-r': mood.eyeR, mouth: mood.mouth };
    for (const [part, d] of Object.entries(parts)) {
      const path = face.querySelector(`[data-part="${part}"]`);
      if (path) path.setAttribute('d', d || '');
    }
    const mouth = face.querySelector('[data-part="mouth"]');
    if (mouth) mouth.style.fill = mood.mouthFill || 'none';
  };

  let served = 0;
  let last = -1;

  btn.addEventListener('click', () => {
    const pool = ROASTS.filter(roast => !roast.birthday || document.body.classList.contains('is-birthday'));
    let idx;
    do { idx = Math.floor(Math.random() * pool.length); } while (idx === last && pool.length > 1);
    last = idx;

    const roast = pool[idx];
    typeText(line, roast.text);
    line.classList.toggle('roast-line--sweet', Boolean(roast.sweet));
    line.classList.remove('pop');
    void line.offsetWidth;
    line.classList.add('pop');

    const face = $('.rabbit-face');
    if (face) {
      const mood = roast.sweet ? MOODS.find(m => m.name === 'touched')
        : roast.birthday ? MOODS.find(m => m.name === 'smug')
        : pick(MOODS);
      applyMood(face, mood);
    }
    const stage = line.closest('.roast-stage');
    if (stage) {
      stage.classList.remove('shake');
      void stage.offsetWidth;
      stage.classList.add('shake');
    }

    served++;
    if (count) count.textContent = served;
    sfx.pop();
  });
})();

/* ---------- height court ---------- */
(() => {
  const stage = $('#court-stage');
  const btn = $('#tall-btn');
  const log = $('#court-log');
  const cert = $('#certificate');
  const appealBtn = $('#appeal-btn');
  const appealLog = $('#appeal-log');
  if (!stage || !btn || !log || !cert) return;

  const MAX = 8;
  const lines = [
    'the button has seen the footage.',
    "you're fast. not tall, but fast.",
    'attempt logged. height unchanged.',
    "the rabbit is laughing. it has no bones.",
    'may we suggest a chair?',
    'this is getting embarrassing (for you).',
    'one more try and we call it.',
  ];

  let attempts = 0;
  let lastMove = 0;
  let done = false;
  let verdictTimer = 0;
  const courtDialog = $('#gift-court');

  const place = () => {
    const pad = 14; // keeps the focus ring clear of the stage edge
    const stageRect = stage.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const w = btn.offsetWidth;
    const h = btn.offsetHeight;
    // rest position is 50% / 42%; travel is measured from there so layout stays put
    const restX = stageRect.width / 2;
    const restY = stageRect.height * .42;
    const maxX = Math.max(0, restX - w / 2 - pad);
    const maxY = Math.max(0, Math.min(restY, stageRect.height - restY - 48) - h / 2 - pad);
    poof(btnRect.left - stageRect.left + btnRect.width / 2, btnRect.top - stageRect.top + btnRect.height / 2);
    btn.style.setProperty('--court-x', rand(-maxX, maxX).toFixed(0) + 'px');
    btn.style.setProperty('--court-y', rand(-maxY, maxY).toFixed(0) + 'px');
  };

  const poof = (x, y) => {
    if (prefersReducedMotion()) return;
    const puff = document.createElement('span');
    puff.className = 'court-poof';
    puff.textContent = '✦';
    puff.style.left = x + 'px';
    puff.style.top = y + 'px';
    stage.append(puff);
    window.setTimeout(() => puff.remove(), 600);
  };

  const verdict = () => {
    btn.hidden = true;
    log.hidden = true;
    stage.classList.add('is-verdict');
    cert.hidden = false;
    cert.classList.add('pop');
    cert.focus();
    burstConfetti(24);
    sfx.sparkle();
  };

  // a round left mid-verdict when the dialog closes would come back stuck:
  // the verdict timer is gone, the button never resolves and evade() stays locked out
  const resetRound = () => {
    window.clearTimeout(verdictTimer);
    verdictTimer = 0;
    done = false;
    attempts = 0;
    lastMove = 0;
    log.hidden = false;
    log.textContent = 'press it. i dare you.';
    btn.hidden = false;
    btn.style.removeProperty('--court-x');
    btn.style.removeProperty('--court-y');
    stage.classList.remove('is-verdict');
    cert.hidden = true;
    cert.classList.remove('pop');
  };

  const evade = event => {
    if (done) return;
    if (event && event.cancelable) event.preventDefault();

    const now = performance.now();
    if (now - lastMove < 320) return;
    lastMove = now;

    attempts++;
    if (attempts >= MAX) {
      done = true;
      log.textContent = 'verdict incoming…';
      verdictTimer = window.setTimeout(() => {
        if (!courtDialog || !courtDialog.open) return;
        verdict();
      }, 420);
      return;
    }

    log.textContent = lines[attempts - 1] || lines[lines.length - 1];
    place();
    sfx.blip();
  };

  // pointer users get the chase; tabbing to the button keeps it in place
  let keyboard = false;
  window.addEventListener('keydown', () => { keyboard = true; }, true);
  window.addEventListener('pointerdown', () => { keyboard = false; }, true);

  btn.addEventListener('mouseenter', evade);
  btn.addEventListener('click', evade);
  btn.addEventListener('touchstart', evade, { passive: false });
  btn.addEventListener('focus', () => { if (!keyboard) evade(); });

  if (courtDialog) {
    const endRound = () => {
      window.clearTimeout(verdictTimer);
      verdictTimer = 0;
      if (done) resetRound();
    };
    // closing covers the site's own close path; close also catches Escape (and reduced motion)
    courtDialog.addEventListener('closing', endRound);
    courtDialog.addEventListener('close', endRound);
  }

  const appeals = [
    'appeal received. reviewed by the rabbit. denied.',
    'you appealed the appeal. the rabbit is tired. denied.',
    'new evidence submitted: you are still short. denied.',
    'the stamp is final. the rabbit has left the building. denied.',
  ];
  let appealCount = 0;
  if (appealBtn) {
    appealBtn.addEventListener('click', () => {
      if (appealLog) {
        appealLog.textContent = appeals[Math.min(appealCount, appeals.length - 1)];
        appealLog.classList.remove('pop');
        void appealLog.offsetWidth;
        appealLog.classList.add('pop');
      }
      appealCount++;
      appealBtn.textContent = 'appeal again';
      sfx.stamp();
    });
  }
})();

/* ---------- chilly potato catch ---------- */
(() => {
  const canvas = $('#game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const hudScore = $('#game-score');
  const hudTime = $('#game-time');
  const bestEl = $('#game-best');
  const overlay = $('#game-overlay');
  const overlayTitle = $('#game-overlay-title');
  const overlayText = $('#game-overlay-text');
  const startBtn = $('#game-start');
  const endlessBtn = $('#game-endless');
  const timeWrap = hudTime ? hudTime.parentElement : null;

  const DURATION = 30;
  const RABBIT_BEST = 24;
  const GROUND_Y = 74;
  const CATCH_ZONE = 44;

  /* item art in the same ink-and-flat-fill language as the inline SVG sprite */
  const INK = '#3A2D55';

  const spriteArt = id => {
    const sym = document.querySelector(`#i-${id}`);
    if (!sym) return null;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${sym.innerHTML}</svg>`);
    return img;
  };
  const potatoArt = spriteArt('potato');

  const ART = {
    potato() {
      if (potatoArt && potatoArt.complete && potatoArt.naturalWidth) {
        ctx.drawImage(potatoArt, -36, -36, 72, 72);
        return;
      }
      ctx.fillStyle = '#D9B98A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 22, 17, -.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A9824F';
      for (const [x, y, r] of [[-7, -3, 2.2], [7, 4, 2.2], [0, 9, 1.8]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    carrot() {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6E9A5B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(-4, -22, -12, -25);
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(0, -24, 1, -29);
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(4, -22, 12, -25);
      ctx.stroke();
      ctx.fillStyle = '#E08A3C';
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, 29);
      ctx.quadraticCurveTo(-12, 14, -10, -6);
      ctx.quadraticCurveTo(-8, -14, 0, -14);
      ctx.quadraticCurveTo(8, -14, 10, -6);
      ctx.quadraticCurveTo(12, 14, 0, 29);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#B96A28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -2); ctx.lineTo(-2, -2);
      ctx.moveTo(-8, 8); ctx.lineTo(-3, 8);
      ctx.moveTo(2, 16); ctx.lineTo(5, 16);
      ctx.stroke();
    },
    star() {
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#F6D365';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 12 : 27;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFF3D6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.lineTo(-1, -6);
      ctx.stroke();
    },
    broccoli() {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.fillStyle = '#C9E0A8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.quadraticCurveTo(-9, 18, -4, 26);
      ctx.quadraticCurveTo(0, 29, 4, 26);
      ctx.quadraticCurveTo(9, 18, 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6E9A5B';
      ctx.beginPath();
      ctx.moveTo(-19, 8);
      ctx.quadraticCurveTo(-26, -6, -13, -13);
      ctx.quadraticCurveTo(-8, -24, 3, -19);
      ctx.quadraticCurveTo(15, -22, 20, -9);
      ctx.quadraticCurveTo(27, 3, 16, 9);
      ctx.quadraticCurveTo(8, 15, 0, 10);
      ctx.quadraticCurveTo(-10, 15, -19, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8FBF6F';
      for (const [x, y, r] of [[-10, -5, 3], [0, -9, 3.4], [10, -3, 3], [4, 4, 2.6], [-6, 4, 2.4]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };

  const TYPES = [
    { art: 'potato', points: 1, weight: 60, size: 30, color: '#8C6AC4' },
    { art: 'carrot', points: 2, weight: 17, size: 26, color: '#E08A3C' },
    { art: 'star', points: 5, weight: 8, size: 24, color: '#D9A21B' },
    { art: 'broccoli', points: -2, weight: 15, size: 28, color: '#5E8C4A' },
  ];
  const TOTAL_WEIGHT = TYPES.reduce((sum, t) => sum + t.weight, 0);

  let W = 0;
  let H = 0;
  let rabbitX = 0;
  let targetX = 0;
  let items = [];
  let floats = [];
  let particles = [];
  let combo = 0;
  let lastCatch = 0;
  let shake = 0;
  let hitstop = 0;
  let flash = 0;
  let score = 0;
  let timeLeft = DURATION;
  let elapsed = 0;
  let spawnIn = 0;
  let playing = false;
  let endless = false;
  let lives = 3;
  let rafId = 0;
  let lastTs = 0;
  const storedBest = Number(store.get('kashvi-best'));
  let best = Number.isFinite(storedBest) ? storedBest : 0;

  if (bestEl) bestEl.textContent = best;

  const pickType = () => {
    let r = Math.random() * TOTAL_WEIGHT;
    for (const t of TYPES) {
      r -= t.weight;
      if (r <= 0) return t;
    }
    return TYPES[0];
  };

  const drawRabbit = x => {
    const y = H - 10;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(43,33,64,.14)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 36, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const fur = '#EFE7FB';
    const ink = '#3A2D55';

    const ear = (dx, tilt) => {
      ctx.save();
      ctx.translate(dx, -78);
      ctx.rotate(tilt);
      ctx.fillStyle = fur;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F7C8DC';
      ctx.beginPath();
      ctx.ellipse(0, 3, 4.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    ear(-14, -0.12);
    ear(14, 0.12);

    ctx.fillStyle = fur;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -30, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    for (const ex of [-10, 10]) {
      ctx.beginPath();
      ctx.arc(ex, -34, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#E88BB0';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-4.5, -18);
    ctx.lineTo(4.5, -18);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(0, -11, -6, -10);
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(0, -11, 6, -10);
    ctx.stroke();

    ctx.restore();
  };

  function render() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate(rand(-1, 1) * shake * 9, rand(-1, 1) * shake * 9);

    ctx.fillStyle = 'rgba(201,178,234,.35)';
    ctx.beginPath();
    ctx.ellipse(W * .5, H + 48, W * .75, 100, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,217,199,.35)';
    ctx.beginPath();
    ctx.ellipse(W * .18, H + 70, W * .45, 110, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const item of items) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rot);
      ctx.scale(item.type.size / 64, item.type.size / 64);
      ART[item.type.art]();
      ctx.restore();
    }

    drawRabbit(rabbitX);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = '800 17px Nunito, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }

    if (endless) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#C25B5B';
      ctx.font = '800 18px Nunito, sans-serif';
      ctx.fillText('♥'.repeat(Math.max(0, lives)), 16, 26);
      ctx.textAlign = 'center';
    }

    if (combo >= 2 && performance.now() - lastCatch < 1000) {
      ctx.fillStyle = '#7A57B4';
      ctx.font = '800 16px Nunito, sans-serif';
      ctx.fillText(`combo x${combo >= 5 ? 3 : combo >= 3 ? 2 : 1}`, W / 2, 26);
    }

    if (flash > 0) {
      ctx.fillStyle = `rgba(194, 91, 91, ${(flash * .35).toFixed(3)})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }

    ctx.restore();
  }

  function resize() {
    if (gameDialog && !gameDialog.open) return;
    const rect = canvas.getBoundingClientRect();
    const wasHidden = W < 10;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = rect.width;
    H = rect.height;
    if (wasHidden) {
      rabbitX = W / 2;
      targetX = W / 2;
    } else {
      rabbitX = Math.min(Math.max(rabbitX, 30), Math.max(30, W - 30));
      targetX = Math.min(Math.max(targetX, 30), Math.max(30, W - 30));
    }
    render();
  }

  const addFloat = (x, y, type) => {
    floats.push({
      x,
      y,
      text: (type.points > 0 ? '+' : '') + type.points,
      color: type.points > 0 ? type.color : '#C25B5B',
      life: 1,
    });
  };

  const spawnParticles = (x, y, color, count = 6) => {
    for (let i = 0; i < count; i++) {
      particles.push({ x, y, vx: rand(-90, 90), vy: rand(-140, -20), life: 1, color });
    }
  };

  function loop(ts) {
    const dt = Math.min((ts - lastTs) / 1000, .05);
    lastTs = ts;

    if (hitstop > 0) {
      hitstop -= dt;
      render();
      rafId = requestAnimationFrame(loop);
      return;
    }

    elapsed += dt;
    if (!endless) {
      timeLeft -= dt;
      if (hudTime) hudTime.textContent = Math.max(0, Math.ceil(timeLeft));
    }

    spawnIn -= dt;
    if (spawnIn <= 0) {
      items.push({
        x: rand(26, W - 26),
        y: -20,
        vy: rand(110, 165) + elapsed * 5,
        rot: rand(-.4, .4),
        type: pickType(),
      });
      spawnIn = Math.max(.28, .62 - elapsed * .012);
    }

    targetX = Math.min(Math.max(targetX, 28), W - 28);
    rabbitX += (targetX - rabbitX) * Math.min(1, dt * 14);

    const catchTop = H - GROUND_Y - 18;
    items = items.filter(item => {
      item.y += item.vy * dt;
      item.rot += dt * .6;

      const inCatchY = item.y > catchTop && item.y < H - 18;
      if (inCatchY && Math.abs(item.x - rabbitX) < CATCH_ZONE) {
        const now = performance.now();
        if (item.type.points > 0) {
          combo = now - lastCatch < 1200 ? combo + 1 : 1;
          lastCatch = now;
        } else {
          combo = 0;
        }
        const multiplier = combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
        const gained = item.type.points > 0 ? item.type.points * multiplier : item.type.points;
        score = Math.max(0, score + gained);
        if (hudScore) {
          hudScore.textContent = score;
          if (!prefersReducedMotion()) hudScore.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
        }
        addFloat(item.x, item.y - 14, { points: gained, color: item.type.color });
        spawnParticles(item.x, item.y, item.type.color, item.type.points >= 5 ? 12 : 6);
        shake = item.type.points >= 5 ? .6 : item.type.points < 0 ? .3 : .12;
        if (item.type.points >= 5) hitstop = .07;
        if (item.type.points < 0) flash = .4;
        if (endless && item.type.points < 0) lives--;
        sfx.catch(gained);
        return false;
      }
      return item.y < H + 34;
    });

    if (endless && lives <= 0) {
      endEndless();
      return;
    }

    particles = particles.filter(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
      p.life -= dt * 2;
      return p.life > 0;
    });

    floats = floats.filter(f => {
      f.y -= dt * 36;
      f.life -= dt * 1.4;
      return f.life > 0;
    });

    shake = Math.max(0, shake - dt * 2.2);
    flash = Math.max(0, flash - dt * 2);

    render();

    if (!endless && timeLeft <= 0) {
      end();
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  const titleFor = s => {
    if (s >= 30) return 'certified chilly potato royalty 🥔👑';
    if (s >= 18) return 'potato overlord';
    if (s >= 10) return 'snack goblin, level 2';
    if (s >= 4) return 'chilly potato intern';
    return 'the broccoli won';
  };

  const start = () => {
    if (playing) return;
    playing = true;
    endless = false;
    lives = 3;
    if (timeWrap) timeWrap.style.display = '';
    if (endlessBtn) endlessBtn.hidden = true;
    score = 0;
    timeLeft = DURATION;
    elapsed = 0;
    spawnIn = 0;
    items = [];
    floats = [];
    particles = [];
    combo = 0;
    shake = 0;
    hitstop = 0;
    flash = 0;
    lastCatch = 0;
    if (hudScore) hudScore.textContent = '0';
    if (hudTime) hudTime.textContent = String(DURATION);
    overlay.hidden = true;
    canvas.focus();
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const saveBest = () => {
    if (score > best) {
      best = score;
      store.set('kashvi-best', String(best));
      if (bestEl) bestEl.textContent = best;
    }
  };

  const end = () => {
    playing = false;
    saveBest();
    if (endlessBtn) endlessBtn.hidden = false;
    overlayTitle.textContent = titleFor(score);
    overlayText.textContent = `You scored ${score} point${score === 1 ? '' : 's'} of chaos. Your best: ${best}. ${score > RABBIT_BEST ? 'You beat the rabbit. He is sulking.' : `The rabbit's record: ${RABBIT_BEST}.`}`;
    startBtn.textContent = 'play again';
    overlay.hidden = false;
    startBtn.focus();
    render();
    announce(`game over. ${score} points. best ${best}.`);
    sfx.chime();
  };

  const endEndless = () => {
    playing = false;
    endless = false;
    saveBest();
    overlayTitle.textContent = score >= 25 ? 'endless legend' : score >= 12 ? 'endless snack goblin' : 'the broccoli won';
    overlayText.textContent = `Endless run: ${score} points. Your best: ${best}.`;
    startBtn.textContent = 'play again';
    if (endlessBtn) endlessBtn.hidden = false;
    overlay.hidden = false;
    if (timeWrap) timeWrap.style.display = '';
    if (hudTime) hudTime.textContent = String(DURATION);
    startBtn.focus();
    render();
    sfx.chime();
  };

  const startEndless = () => {
    if (playing) return;
    endless = true;
    playing = true;
    lives = 3;
    score = 0;
    elapsed = 0;
    spawnIn = 0;
    items = [];
    floats = [];
    particles = [];
    combo = 0;
    shake = 0;
    hitstop = 0;
    flash = 0;
    lastCatch = 0;
    if (hudScore) hudScore.textContent = '0';
    if (timeWrap) timeWrap.style.display = 'none';
    overlay.hidden = true;
    canvas.focus();
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const moveTo = clientX => {
    const rect = canvas.getBoundingClientRect();
    targetX = clientX - rect.left;
  };

  canvas.addEventListener('pointermove', e => moveTo(e.clientX));
  canvas.addEventListener('pointerdown', e => moveTo(e.clientX));

  window.addEventListener('keydown', e => {
    if (!playing || !canvas.closest('dialog')?.open) return;
    if (e.key === 'ArrowLeft') { targetX -= 48; e.preventDefault(); }
    if (e.key === 'ArrowRight') { targetX += 48; e.preventDefault(); }
  });

  window.addEventListener('resize', resize);
  startBtn.addEventListener('click', start);
  if (endlessBtn) endlessBtn.addEventListener('click', startEndless);

  const gameDialog = canvas.closest('dialog');
  const resetRound = () => {
    if (playing) saveBest();
    playing = false;
    endless = false;
    lives = 3;
    if (timeWrap) timeWrap.style.display = '';
    if (endlessBtn) endlessBtn.hidden = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    items = [];
    floats = [];
    particles = [];
    combo = 0;
    shake = 0;
    hitstop = 0;
    flash = 0;
    lastCatch = 0;
    score = 0;
    timeLeft = DURATION;
    if (hudScore) hudScore.textContent = '0';
    if (hudTime) hudTime.textContent = String(DURATION);
    overlayTitle.textContent = 'ready?';
    overlayText.textContent = 'tap start. the rabbit is hungry.';
    startBtn.textContent = 'start catching';
    overlay.hidden = false;
    render();
  };
  if (gameDialog) gameDialog.addEventListener('close', resetRound);

  resize();
})();

/* ---------- playlist ---------- */
const SONGS = [
  { title: 'Kala Chashma', movie: 'Baar Baar Dekho', spice: 5, note: 'the one that makes you forget you were tired.' },
  { title: 'Badtameez Dil', movie: 'Yeh Jawaani Hai Deewani', spice: 5, note: 'for when you are being dramatic in the mirror.' },
  { title: 'Nachde Ne Saare', movie: 'Baar Baar Dekho', spice: 5, note: 'wedding energy with no wedding.' },
  { title: 'Chikni Chameli', movie: 'Agneepath', spice: 5, note: "Sheila's chaotic cousin." },
  { title: 'Gallan Goodiyaan', movie: 'Dil Dhadakne Do', spice: 4, note: 'family function, but you are having fun.' },
  { title: 'London Thumakda', movie: 'Queen', spice: 4, note: 'the only valid alarm tone.' },
  { title: 'Chammak Challo', movie: 'Ra.One', spice: 4, note: "villain entrance. you'd kill it." },
  { title: 'Sadi Gali', movie: 'Tanu Weds Manu', spice: 4, note: 'walking into a room like you own it.' },
  { title: 'Tum Se Hi', movie: 'Jab We Met', spice: 2, note: 'for the 2 AM part of the night.' },
];

(() => {
  const lists = $$('.song-list');
  if (!lists.length) return;

  let target = 0;
  let used = 0;

  for (const song of SONGS) {
    const capacity = Number(lists[target].dataset.take || 99);
    if (used >= capacity && target < lists.length - 1) {
      target++;
      used = 0;
    }

    const li = document.createElement('li');
    li.className = 'song';

    const meta = document.createElement('div');
    meta.className = 'song__meta';
    const title = document.createElement('span');
    title.className = 'song__title';
    title.textContent = song.title;
    const movie = document.createElement('span');
    movie.className = 'song__movie';
    movie.textContent = song.movie;
    meta.append(title, movie);

    let note = null;
    if (song.note) {
      note = document.createElement('span');
      note.className = 'song__note';
      note.textContent = song.note;
    }

    // hand-drawn chilli marks: five slots, the missing ones dimmed - the same
    // read as the kitchen's star rating, and no OS emoji glyph
    const chilli = () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-chilli');
      svg.append(use);
      return svg;
    };
    const spice = document.createElement('span');
    spice.className = 'spice';
    spice.setAttribute('role', 'img');
    spice.setAttribute('aria-label', `spice level ${song.spice} out of 5`);
    for (let i = 0; i < song.spice; i += 1) spice.append(chilli());
    const dim = document.createElement('span');
    dim.className = 'spice__dim';
    for (let i = song.spice; i < 5; i += 1) dim.append(chilli());
    spice.append(dim);

    const link = document.createElement('a');
    link.className = 'song__link';
    link.href = 'https://www.youtube.com/results?search_query=' +
      encodeURIComponent(`${song.title} ${song.movie} song`);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.innerHTML = 'find it <span aria-hidden="true">↗</span>';
    link.setAttribute('aria-label', `Find it: ${song.title} (${song.movie}) on YouTube`);

    const eq = document.createElement('span');
    eq.className = 'eq';
    eq.setAttribute('aria-hidden', 'true');
    eq.innerHTML = '<i></i><i></i><i></i>';

    li.append(meta);
    if (note) li.append(note);
    li.append(spice, eq, link);
    lists[target].append(li);
    used++;
  }
})();

/* ---------- katrina booth ---------- */
(() => {
  const btn = $('#katrina-btn');
  const stage = $('#katrina-stage');
  const film = $('#katrina-film');
  const caption = $('#katrina-caption');
  const petals = $('#katrina-petals');
  const posterBtn = $('#poster-btn');
  const photoInput = $('#poster-photo');
  const photoPreview = $('#poster-photo-preview');
  const photoRemove = $('#poster-photo-remove');
  if (!btn || !stage) return;

  const FILMS = [
    'Chilly Potato Ki Jawaani',
    'Namastey Delhi',
    '2 AM: Ek Chilly Potato Kahani',
    'Tiger Zinda Hai (But Sleepy)',
    'Mere Brother Ki Rabbit',
    'Kala Chashma, Uski Height Nahi',
    'Dhoom 4: Chilly Potato Drift',
    'Ajab Entrance Ki Ghazab Kahani',
    'Sheila Ki Chilly Potato',
    'Race 4: Running Late Again',
  ];

  const SCENES = [
    'you step out of the Delhi metro at 2 AM, wind machine on, chilly potato in hand. the crowd gasps.',
    'slow motion. rose petals. one rabbit holding your dupatta. cinema.',
    'you enter the party and the DJ immediately switches to Kala Chashma. as he should.',
    'a dramatic close-up. one tear. it is actually a chilli flake.',
    'you walk in, trip slightly, recover like a professional. the camera loves you.',
    'background dancers appear from nowhere. they were waiting behind the sofa.',
    'the spotlight finds you. the rabbit faints. the credits start early.',
  ];

  let lastFilm = -1;
  let currentFilm = FILMS[0];
  let posterPhoto = null;
  let posterPhotoUrl = null;
  let photoRequest = 0;

  const readPhoto = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const resetPhoto = () => {
    photoRequest++; // a read still in flight must not bring the removed photo back
    posterPhoto = null;
    if (posterPhotoUrl) { URL.revokeObjectURL(posterPhotoUrl); posterPhotoUrl = null; }
    if (photoInput) photoInput.value = '';
    if (photoPreview) { photoPreview.hidden = true; photoPreview.removeAttribute('src'); }
    if (photoRemove) photoRemove.hidden = true;
  };

  if (photoInput) {
    photoInput.addEventListener('change', async () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        caption.textContent = 'that is not a picture. the red carpet has standards.';
        resetPhoto();
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        caption.textContent = 'that photo is huge. under 8 MB, please.';
        resetPhoto();
        return;
      }
      const request = ++photoRequest;
      try {
        const photo = await readPhoto(file);
        if (request !== photoRequest) return; // a newer pick (or a remove) won
        posterPhoto = photo;
        if (posterPhotoUrl) URL.revokeObjectURL(posterPhotoUrl);
        posterPhotoUrl = URL.createObjectURL(file);
        if (photoPreview) { photoPreview.src = posterPhotoUrl; photoPreview.hidden = false; }
        if (photoRemove) photoRemove.hidden = false;
        sfx.pop();
      } catch {
        if (request !== photoRequest) return;
        resetPhoto();
        caption.textContent = 'that photo did not survive the red carpet. try a jpg.';
      }
    });
  }

  if (photoRemove) {
    photoRemove.addEventListener('click', resetPhoto);
  }

  btn.addEventListener('click', () => {
    let idx;
    do { idx = Math.floor(Math.random() * FILMS.length); } while (idx === lastFilm && FILMS.length > 1);
    lastFilm = idx;

    currentFilm = FILMS[idx];
    film.textContent = `in “${currentFilm}”`;
    caption.textContent = pick(SCENES);
    if (posterBtn) posterBtn.hidden = false;

    stage.classList.remove('is-rolling');
    void stage.offsetWidth;
    stage.classList.add('is-rolling');

    petals.textContent = '';
    for (let i = 0; i < 14; i++) {
      const petal = document.createElement('span');
      petal.className = `petal petal--${pick(['rose', 'blossom', 'sparkle', 'heart', 'star'])}`;
      petal.style.left = rand(2, 96).toFixed(1) + '%';
      petal.style.animationDelay = rand(0, .9).toFixed(2) + 's';
      petal.style.animationDuration = rand(2.2, 4).toFixed(2) + 's';
      const size = rand(9, 15).toFixed(0);
      petal.style.width = `${size}px`;
      petal.style.height = `${size}px`;
      petals.append(petal);
    }

    sfx.sparkle();
  });

  const makePoster = async title => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const g = canvas.getContext('2d');

    const bg = g.createRadialGradient(540, 240, 60, 540, 720, 920);
    bg.addColorStop(0, '#4A2A67');
    bg.addColorStop(.55, '#241635');
    bg.addColorStop(1, '#150D23');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1080, 1350);

    g.fillStyle = 'rgba(255,240,200,.07)';
    g.beginPath();
    g.moveTo(540, 0);
    g.lineTo(230, 1350);
    g.lineTo(850, 1350);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(255,233,168,.55)';
    g.lineWidth = 3;
    g.strokeRect(48, 48, 984, 1254);

    g.textAlign = 'center';
    g.fillStyle = '#FFF6EC';
    g.font = '500 38px Caveat, cursive';
    g.fillText('shri shri productions presents', 540, 260);

    let offset = 0;
    if (posterPhoto) {
      offset = 90;
      g.save();
      g.beginPath();
      g.arc(540, 380, 140, 0, Math.PI * 2);
      g.clip();
      const scale = Math.max(280 / posterPhoto.width, 280 / posterPhoto.height);
      const dw = posterPhoto.width * scale;
      const dh = posterPhoto.height * scale;
      g.drawImage(posterPhoto, 540 - dw / 2, 380 - dh / 2, dw, dh);
      g.restore();
      g.beginPath();
      g.arc(540, 380, 140, 0, Math.PI * 2);
      g.strokeStyle = '#FFE9A8';
      g.lineWidth = 5;
      g.stroke();
    }

    g.fillStyle = '#FFE9A8';
    g.font = '900 128px Fraunces, Georgia, serif';
    g.fillText('KASHVI', 540, 560 + offset);
    g.fillText('KAIF', 540, 700 + offset);

    g.fillStyle = '#FFF6EC';
    g.font = 'italic 500 46px Fraunces, Georgia, serif';
    g.fillText('in', 540, 790 + offset);

    g.fillStyle = '#F7C8DC';
    g.font = '700 54px Fraunces, Georgia, serif';
    const words = `“${title}”`.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > 860 && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => g.fillText(l, 540, 880 + offset + i * 70));

    g.fillStyle = '#C9BBE6';
    g.font = '500 42px Caveat, cursive';
    g.fillText('a birthday picture · 26.12', 540, 1180);

    g.font = '54px serif';
    g.save();
    g.translate(540, 1237);
    g.scale(.64, .64);
    drawRabbitMark(g, { stroke: '#FFE9A8', fill: 'rgba(255,246,236,.07)', nose: '#F7C8DC', lineWidth: 6 });
    g.restore();

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    sfx.sparkle();
    return blob;
  };

  if (posterBtn) {
    const posterLabel = posterBtn.innerHTML; // the real label, captured before any status text can overwrite it

    // iOS can only save an image through the share sheet or a long-press, and
    // neither can be confirmed from script: keep the poster on screen as an
    // image so "long-press to save" is always a real option.
    const posterStage = document.createElement('div');
    posterStage.className = 'poster-stage';
    posterStage.hidden = true;
    const posterImg = document.createElement('img');
    posterImg.className = 'poster-stage__img';
    posterImg.alt = 'Your birthday film poster. Long-press it to save.';
    posterStage.append(posterImg);
    posterBtn.after(posterStage);
    let posterUrl = null;
    const showPoster = blob => {
      if (posterUrl) URL.revokeObjectURL(posterUrl);
      posterUrl = URL.createObjectURL(blob);
      posterImg.src = posterUrl;
      posterStage.hidden = false;
    };

    posterBtn.addEventListener('click', async () => {
      if (posterBtn.disabled) return;
      posterBtn.disabled = true;
      posterBtn.textContent = 'developing…';
      try {
        const blob = await makePoster(currentFilm);
        if (!blob) {
          posterBtn.textContent = 'the poster failed. try again';
          return;
        }
        const file = new File([blob], 'kashvi-kaif-poster.png', { type: 'image/png' });
        const canShareFile = isIOS() && navigator.canShare && navigator.canShare({ files: [file] });
        if (canShareFile) {
          showPoster(blob);
          try {
            await navigator.share({ files: [file], title: 'kashvi kaif poster' });
            posterBtn.innerHTML = 'shared <span aria-hidden="true">✓</span>';
          } catch {
            // cancelled, or no user activation left after the canvas work:
            // never claim it was saved when the share did not happen
            posterBtn.textContent = 'not shared - long-press the poster';
          }
        } else if (isIOS()) {
          // no file share: iOS has no download attribute, so the inline
          // poster above is the save path (long-press -> Save Image)
          showPoster(blob);
          posterBtn.textContent = 'long-press the poster to save';
        } else {
          // Android and desktop: a real download
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.rel = 'noopener';
          link.download = 'kashvi-kaif-poster.png';
          document.body.append(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 2000);
          posterBtn.innerHTML = 'saved <span aria-hidden="true">↓</span>';
        }
      } finally {
        posterBtn.disabled = false;
        window.setTimeout(() => { posterBtn.innerHTML = posterLabel; }, 2600);
      }
    });
  }
})();

/* ---------- 2 AM kit: the list ---------- */
(() => {
  const form = $('#todo-form');
  const input = $('#todo-input');
  const list = $('#todo-list');
  const empty = $('#todo-empty');
  if (!form || !list) return;

  const KEY = 'kashvi-todos';
  let todos = [];
  try { todos = JSON.parse(store.get(KEY) || '[]'); } catch { todos = []; }
  if (!Array.isArray(todos)) todos = [];
  todos = todos
    .filter(todo => todo && typeof todo.text === 'string')
    .map(todo => ({ text: todo.text, done: Boolean(todo.done) }));

  const save = () => store.set(KEY, JSON.stringify(todos));

  let freshTodo = null;

  const render = () => {
    list.textContent = '';
    todos.forEach((todo, index) => {
      const li = document.createElement('li');
      li.className = 'todo' + (todo.done ? ' is-done' : '') + (todo === freshTodo ? ' is-new' : '');

      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'todo__label';
      label.textContent = todo.text;
      label.setAttribute('aria-pressed', String(todo.done));
      label.addEventListener('click', () => {
        todos[index].done = !todos[index].done;
        save();
        render();
        list.children[index]?.querySelector('.todo__label')?.focus();
        announce(`${todo.text}: ${todos[index].done ? 'done' : 'not done'}`);
        sfx.pop();
        buzz(6);
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'todo__delete';
      del.setAttribute('aria-label', `Delete ${todo.text}`);
      del.textContent = '✕';
      del.addEventListener('click', () => {
        const target = todos[index];
        sfx.blip();
        li.classList.add('is-leaving');
        window.setTimeout(() => {
          const at = todos.indexOf(target);
          if (at === -1) return;
          todos.splice(at, 1);
          save();
          render();
          announce(`deleted ${target.text}`);
          const nextItem = list.children[Math.min(at, list.children.length - 1)];
          (nextItem ? nextItem.querySelector('.todo__label') : input)?.focus();
        }, 180);
      });

      li.append(label, del);
      list.append(li);
    });
    empty.hidden = todos.length > 0;
    freshTodo = null;
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.classList.add('is-error');
      input.focus();
      sfx.blip();
      window.setTimeout(() => input.classList.remove('is-error'), 600);
      return;
    }
    todos.push({ text, done: false });
    freshTodo = todos[todos.length - 1];
    input.value = '';
    save();
    render();
    announce(`added: ${text}`);
    sfx.pop();
  });

  render();
})();

/* ---------- 2 AM kit: breathe ---------- */
(() => {
  const btn = $('#breathe-btn');
  const demo = $('#breathe-demo');
  const circle = $('#breathe-circle');
  const text = $('#breathe-text');
  if (!btn || !demo) return;

  const PHASES = [
    ['breathe in…', 4000, 1.25],
    ['hold…', 4000, 1.25],
    ['breathe out…', 4000, .8],
    ['hold…', 4000, .8],
  ];

  let timers = [];
  let running = false;
  btn.setAttribute('aria-pressed', 'false');

  const clearTimers = () => {
    timers.forEach(window.clearTimeout);
    timers = [];
  };

  const stop = () => {
    running = false;
    clearTimers();
    demo.hidden = true;
    circle.style.transform = 'scale(.8)';
    text.textContent = 'breathe in…';
    btn.textContent = 'stressed? breathe with the rabbit';
    btn.setAttribute('aria-pressed', 'false');
  };

  const run = rounds => {
    let t = 0;
    for (let round = 0; round < rounds; round++) {
      for (const [label, duration, scale] of PHASES) {
        timers.push(window.setTimeout(() => {
          if (!running) return;
          text.textContent = label;
          circle.style.transform = `scale(${scale})`;
        }, t));
        t += duration;
      }
    }
    timers.push(window.setTimeout(stop, t));
  };

  btn.addEventListener('click', () => {
    if (running) { stop(); sfx.blip(); return; }
    running = true;
    demo.hidden = false;
    btn.textContent = 'stop the exercise';
    btn.setAttribute('aria-pressed', 'true');
    run(2);
    sfx.blip();
  });

  const kitDialog = $('#gift-kit');
  if (kitDialog) {
    kitDialog.addEventListener('closing', stop);
    kitDialog.addEventListener('close', stop);
  }
})();

/* ---------- open-when notes ---------- */
(() => {
  const notes = $$('.note');

  const closeNote = note => {
    note.classList.remove('is-open');
    const toggle = note.querySelector('.note__toggle');
    const body = note.querySelector('.note__body');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    if (body) body.inert = true;
  };

  notes.forEach((note, index) => {
    const toggle = note.querySelector('.note__toggle');
    const body = note.querySelector('.note__body');
    if (!toggle || !body) return;

    body.id = body.id || `note-body-${index + 1}`;
    toggle.setAttribute('aria-controls', body.id);
    body.inert = true;

    toggle.addEventListener('click', () => {
      const willOpen = !note.classList.contains('is-open');
      if (willOpen && window.matchMedia('(max-width: 680px)').matches) {
        notes.forEach(other => { if (other !== note) closeNote(other); });
      }
      const open = note.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      body.inert = !open;
      // on phones the other notes tuck into slim rows while one is open, so the text never gets cut
      const grid = note.closest('.notes-grid');
      if (grid) grid.classList.toggle('has-open', notes.some(n => n.classList.contains('is-open')));
      sfx.blip();
    });
  });
})();

/* ---------- the last button ---------- */
(() => {
  const btn = $('#confetti-btn');
  const line = $('#final-line');
  if (!btn || !line) return;

  btn.addEventListener('click', () => {
    burstConfetti(36);
    sfx.sparkle();
    line.hidden = false;
    line.classList.remove('pop');
    void line.offsetWidth;
    line.classList.add('pop');
    btn.textContent = 'again? okay 🐰';
    window.setTimeout(() => {
      const wrap = $('#rickroll-link-wrap');
      if (wrap) wrap.hidden = false;
    }, 1200);
  });
})();

/* ---------- delhi, your version ---------- */
(() => {
  const lists = $$('.delhi__list');
  const vibesRow = $('#delhi-vibes');
  const btn = $('#delhi-btn');
  const result = $('#delhi-result');
  if (!lists.length || !btn) return;

  const PLACES = [
    { id: 'india-gate', name: 'India Gate & Kartavya Path', area: 'Central Delhi', tags: ['iconic', 'green', 'photo'], note: 'the classic evening walk. bring a chilly potato.' },
    { id: 'lodhi', name: 'Lodhi Garden', area: 'Lodhi Road', tags: ['green', 'quiet', 'photo'], note: 'trees, ruins, dogs. the Delhi reset button.' },
    { id: 'sunder', name: 'Sunder Nursery', area: 'Nizamuddin', tags: ['green', 'quiet', 'photo'], note: 'the prettiest quiet in Delhi. bring the rabbit (me).' },
    { id: 'humayun', name: "Humayun's Tomb", area: 'Nizamuddin', tags: ['iconic', 'green', 'photo'], note: 'red sandstone and perfect light. your film poster location.' },
    { id: 'chandni', name: 'Chandni Chowk', area: 'Old Delhi', tags: ['food', 'chaos', 'shopping'], note: 'go hungry, leave changed. paranthe wali gali is a personality test.' },
    { id: 'dilli-haat', name: 'Dilli Haat', area: 'INA', tags: ['food', 'shopping', 'photo'], note: 'handicrafts, momos, and a lot of things you will want to buy.' },
    { id: 'hauz-khas', name: 'Hauz Khas Village & Deer Park', area: 'South Delhi', tags: ['food', 'green', 'photo'], note: 'lake, deer, and cafés that charge for the vibe.' },
    { id: 'cp', name: 'Connaught Place', area: 'Central Delhi', tags: ['shopping', 'food', 'iconic'], note: 'the default Delhi plan. still undefeated.' },
    { id: 'sarojini', name: 'Sarojini Nagar Market', area: 'South Delhi', tags: ['shopping', 'chaos', 'cheap'], note: "bring cash and a strong opinion. leave with three things you didn't need." },
    { id: 'khan', name: 'Khan Market', area: 'Central Delhi', tags: ['food', 'shopping', 'quiet'], note: 'cafés, bookshop energy, and the most expensive potato you will ever see.' },
    { id: 'hudson', name: 'Hudson Lane', area: 'North Campus', tags: ['food', 'cheap', 'chaos'], note: 'student food territory. everything is fried, everything is fine.' },
    { id: 'majnu', name: 'Majnu ka Tila', area: 'North Delhi', tags: ['food', 'quiet', 'photo'], note: 'a little universe of cafés and lanes. very photogenic, very chill.' },
    { id: 'garden-five', name: 'Garden of Five Senses', area: 'South Delhi', tags: ['green', 'quiet', 'photo'], note: 'a proper park for walking around and saying "wow" softly.' },
    { id: 'agrasen', name: 'Agrasen ki Baoli', area: 'Central Delhi', tags: ['quiet', 'photo', 'iconic'], note: 'an ancient stepwell in the middle of the city. spooky in the best way.' },
    { id: 'champa-gali', name: 'Champa Gali', area: 'Saidulajab, Saket', tags: ['shopping', 'photo', 'food', 'quiet'], note: 'fairy lights, pottery and iced coffee in one lane. your shoes will be in every photo.' },
    { id: 'lajpat', name: 'Lajpat Nagar Central Market', area: 'Lajpat Nagar', tags: ['shopping', 'chaos', 'cheap', 'food'], note: "bargaining is a personality here. act like you'll walk away and the price halves." },
    { id: 'qutub', name: 'Qutub Minar', area: 'Mehrauli', tags: ['iconic', 'photo', 'green'], note: 'the tallest brick tower on earth, plus a very good lawn to lie on afterwards.' },
    { id: 'sanjay-van', name: 'Sanjay Van', area: 'Mehrauli', tags: ['green', 'quiet', 'photo'], note: 'an actual forest inside the city where birds out-volume traffic. daylight only, real shoes.' },
    { id: 'nizamuddin', name: 'Nizamuddin Dargah', area: 'Nizamuddin West', tags: ['iconic', 'quiet', 'food', 'photo'], note: 'sit on the floor, let the thursday qawwali do the rest. biryani after, obviously.' },
    { id: 'crafts', name: 'National Crafts Museum + Cafe Lota', area: 'Pragati Maidan', tags: ['quiet', 'photo', 'food', 'green'], note: 'handmade everything, then palak patta chaat in a garden. the good kind of slow.' },
    { id: 'bangla-sahib', name: 'Gurudwara Bangla Sahib', area: 'near Connaught Place', tags: ['quiet', 'iconic', 'cheap', 'food'], note: 'the pond glows at night and the langar is free. washing dishes is weirdly calming, try it.' },
    { id: 'cathedral', name: 'Sacred Heart Cathedral', area: 'Ashok Place', tags: ['quiet', 'photo', 'iconic'], note: 'in december it is candles, carols and tinsel. quiet in the best way.' },
    { id: 'lodhi-art', name: 'Lodhi Art District', area: 'Lodhi Colony', tags: ['photo', 'quiet'], note: 'whole building walls turned into giant paintings. walk slow, look up a lot.' },
    { id: 'daulat', name: 'Daulat ki Chaat carts', area: 'Old Delhi', tags: ['food', 'cheap', 'chaos'], note: 'it looks like a cloud and tastes like one. winter only, so december is your window.' },
  ];

  const VIBES = {
    food: 'Chandni Chowk main character',
    green: 'Sunder Nursery slow-walker',
    shopping: 'Sarojini survivor',
    chaos: 'metro-rush gremlin',
    quiet: 'Lodhi Garden hermit',
  };

  const KEY = 'kashvi-delhi';
  let saved = {};
  try { saved = JSON.parse(store.get(KEY) || '{}') || {}; } catch { saved = {}; }

  const been = new Set(Array.isArray(saved.been) ? saved.been : []);
  const vibes = new Set(Array.isArray(saved.vibes) ? saved.vibes : []);

  const save = () => store.set(KEY, JSON.stringify({ been: [...been], vibes: [...vibes] }));

  const renderList = () => {
    lists.forEach(l => { l.textContent = ''; });
    let target = 0;
    let used = 0;

    PLACES.forEach(place => {
      const capacity = Number(lists[target].dataset.take || 99);
      if (used >= capacity && target < lists.length - 1) {
        target++;
        used = 0;
      }

      const li = document.createElement('li');
      li.className = 'delhi__item';

      const name = document.createElement('span');
      name.className = 'delhi__name';
      name.textContent = place.name;
      const area = document.createElement('span');
      area.className = 'delhi__area';
      area.textContent = place.area;
      name.append(area);

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'delhi__been';
      toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-rabbit" /></svg>';
      toggle.setAttribute('aria-pressed', String(been.has(place.id)));
      toggle.setAttribute('aria-label', `I have been to ${place.name}`);
      toggle.addEventListener('click', () => {
        if (been.has(place.id)) been.delete(place.id);
        else been.add(place.id);
        toggle.setAttribute('aria-pressed', String(been.has(place.id)));
        save();
        updateMarked();
        announce(`${been.size} marked`);
        sfx.pop();
      });

      li.append(name, toggle);
      lists[target].append(li);
      used++;
    });
  };

  const renderVibes = () => {
    if (!vibesRow) return;
    for (const chip of $$('.chip', vibesRow)) {
      chip.classList.toggle('is-active', vibes.has(chip.dataset.vibe));
      chip.setAttribute('aria-pressed', String(vibes.has(chip.dataset.vibe)));
      chip.addEventListener('click', () => {
        const vibe = chip.dataset.vibe;
        if (vibes.has(vibe)) vibes.delete(vibe);
        else vibes.add(vibe);
        chip.classList.toggle('is-active', vibes.has(vibe));
        chip.setAttribute('aria-pressed', String(vibes.has(vibe)));
        save();
        sfx.blip();
      });
    }
  };

  const typeLine = () => {
    const names = [...vibes].map(v => VIBES[v]).filter(Boolean);
    return names.length ? names.join(' × ') : 'a Delhi person with no notes. mysterious.';
  };

  const recommend = () => {
    const unvisited = PLACES.filter(place => !been.has(place.id));
    const source = unvisited.length >= 3 ? unvisited : PLACES;
    return source
      .map(place => ({
        place,
        score: place.tags.filter(tag => vibes.has(tag)).length * 2 + (been.has(place.id) ? 0 : 1.5),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(entry => entry.place);
  };

  const renderResult = () => {
    result.textContent = '';
    result.hidden = false;

    const type = document.createElement('p');
    type.className = 'delhi__type';
    type.textContent = typeLine();
    result.append(type);

    recommend().forEach((place, index) => {
      const card = document.createElement('div');
      card.className = 'delhi__rec';
      card.style.animationDelay = `${index * 80 + 60}ms`;
      const name = document.createElement('p');
      name.className = 'delhi__rec-name';
      name.textContent = place.name;
      const note = document.createElement('p');
      note.className = 'delhi__rec-note';
      note.textContent = place.note;
      card.append(name, note);
      result.append(card);
    });
  };

  for (const skipBtn of $$('.delhi__skip')) {
    skipBtn.addEventListener('click', () => {
      document.getElementById('gift-delhi')?.dispatchEvent(new CustomEvent('scene', { detail: { name: 'vibes' } }));
      sfx.blip();
    });
  }

  const markedEls = $$('.delhi__marked');
  const updateMarked = () => {
    // one count at the end of every list page's skip row; the active scene shows its own
    for (const el of markedEls) {
      el.innerHTML = `<b>${been.size}</b><span class="delhi__marked-w"> marked</span>`;
    }
  };

  btn.addEventListener('click', () => { renderResult(); sfx.sparkle(); });

  renderList();
  renderVibes();
  updateMarked();
})();

/* ---------- the actual last thing ---------- */
(() => {
  const link = $('#rickroll-link');
  const dialog = $('#gift-rickroll');
  if (!link || !dialog) return;

  const loading = $('#rickroll-loading');
  const progress = $('#rickroll-progress');
  const fill = $('#rickroll-fill');
  const video = $('#rickroll-video');
  const frame = $('#rickroll-frame');
  const steps = [3, 17, 34, 52, 71, 89, 97, 100];

  let timers = [];

  link.addEventListener('click', () => {
    dialog.showModal();
    loading.hidden = false;
    video.hidden = true;
    progress.textContent = 'locating your final gift… 3%';
    fill.style.transform = 'scaleX(.03)';

    timers.forEach(window.clearTimeout);
    timers = steps.map((value, index) => window.setTimeout(() => {
      if (!dialog.open) return;
      progress.textContent = value < 100 ? `locating your final gift… ${value}%` : 'downloading 1 (one) song… 100%';
      fill.style.transform = 'scaleX(' + value / 100 + ')';
      if (value === 100) {
        timers.push(window.setTimeout(() => {
          if (!dialog.open) return;
          loading.hidden = true;
          video.hidden = false;
          frame.src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0';
          sfx.sparkle();
        }, 500));
      }
    }, 220 + index * 300));
  });

  const cleanup = () => {
    timers.forEach(window.clearTimeout);
    timers = [];
    frame.src = 'about:blank';
  };

  dialog.addEventListener('closing', cleanup);
  dialog.addEventListener('close', cleanup);
})();

/* ---------- the scene pager (phones only) ---------- */
const initScenePagers = () => {
  const isPhone = () => window.matchMedia('(max-width: 680px)').matches;

  for (const host of $$('[data-scenes]')) {
    if (host.dataset.pagerReady) continue;
    const dialog = host.closest('dialog');
    if (!dialog) continue;
    const scenes = $$(':scope > .scene', host);
    if (scenes.length < 2) continue;
    host.dataset.pagerReady = '1';

    const pager = document.createElement('div');
    pager.className = 'pager';
    pager.hidden = true;
    pager.innerHTML = `
      <button class="pager__btn" type="button" data-dir="-1" aria-label="Previous page"><span aria-hidden="true">‹</span></button>
      <span class="pager__count" aria-live="polite">1 / ${scenes.length}</span>
      <button class="pager__btn" type="button" data-dir="1" aria-label="Next page"><span aria-hidden="true">›</span></button>
    `;

    const foot = dialog.querySelector('.gift-dialog__foot');
    if (foot) foot.prepend(pager);
    else dialog.querySelector('.gift-dialog__panel')?.append(pager);

    const count = pager.querySelector('.pager__count');
    const buttons = $$('.pager__btn', pager);
    let index = 0;

    const update = () => {
      const atStart = index === 0;
      const atEnd = index === scenes.length - 1;
      scenes.forEach((scene, i) => scene.classList.toggle('is-active', i === index));
      count.textContent = `${index + 1} / ${scenes.length}`;
      // aria-disabled keeps the buttons focusable, so keyboard focus never vanishes mid-paging
      buttons[0].setAttribute('aria-disabled', String(atStart));
      buttons[1].setAttribute('aria-disabled', String(atEnd));
      buttons[1].firstElementChild.textContent = atEnd ? '✓' : '›';
      buttons[1].setAttribute('aria-label', atEnd ? 'Last page' : 'Next page');
      pager.hidden = !isPhone();
      // let each gift react to the page that is actually on screen
      const active = scenes[index];
      if (active) dialog.dispatchEvent(new CustomEvent('scene', { detail: { index, name: active.dataset.scene || '' } }));
    };

    const go = next => {
      const target = Math.max(0, Math.min(scenes.length - 1, next));
      if (target === index) return;
      host.classList.toggle('is-back', target < index);
      index = target;
      update();
      sfx.blip();
    };

    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') === 'true') { refuse(button); return; }
        go(index + Number(button.dataset.dir));
      });
    }

    /* swipe between scenes - the natural gesture on a phone */
    let startX = 0;
    let startY = 0;
    let swipeId = null;
    host.addEventListener('pointerdown', event => {
      if (!isPhone() || !event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (event.target.closest('input, textarea, select, [contenteditable]')) return;
      swipeId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
    });
    window.addEventListener('pointerup', event => {
      if (swipeId === null || event.pointerId !== swipeId) return;
      swipeId = null;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      go(index + (dx < 0 ? 1 : -1));
    });
    window.addEventListener('pointercancel', event => {
      if (event.pointerId === swipeId) swipeId = null;
    });

    dialog.addEventListener('scene', event => {
      const detail = event.detail || {};
      const at = typeof detail.index === 'number'
        ? detail.index
        : scenes.findIndex(scene => scene.dataset.scene === detail.name);
      if (at < 0) return;
      const target = Math.max(0, Math.min(scenes.length - 1, at));
      if (target === index) return;
      host.classList.toggle('is-back', target < index);
      index = target;
      update();
    });

    dialog.addEventListener('close', () => { index = 0; host.classList.remove('is-back'); update(); });
    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(() => { resizeFrame = 0; update(); });
    });
    update();
  }
};

initScenePagers();

/* ---------- the signature draws only when its page is on screen ---------- */
(() => {
  const letter = $('#gift-letter');
  if (!letter) return;
  const path = $('.signoff__stroke path', letter);
  if (!path) return;

  letter.addEventListener('scene', event => {
    if ((event.detail || {}).name !== 'signoff') return;
    path.classList.add('draw');
  });

  letter.addEventListener('close', () => path.classList.remove('draw'));
})();

/* ---------- the rabbit hunt ---------- */
(() => {
  const TOTAL = 10;
  const KEY = 'kashvi-rabbits';
  const RABBIT_IDS = ['roast', 'court', 'game', 'katrina', 'kit', 'playlist', 'notes', 'kitchen', 'delhi', 'hero'];
  let stored = [];
  try { stored = JSON.parse(store.get(KEY) || '[]'); } catch { stored = []; }
  if (!Array.isArray(stored)) stored = [];
  let found = new Set(stored.filter(id => RABBIT_IDS.includes(id)).slice(0, TOTAL));
  store.set(KEY, JSON.stringify([...found]));

  const counter = $('#rabbit-count');
  const counterText = $('#rabbit-count-text');

  const sync = () => {
    if (!counter) return;
    if (counterText) counterText.textContent = `${found.size}/${TOTAL}`;
    const done = found.size >= TOTAL;
    counter.classList.toggle('is-complete', done);
    counter.setAttribute('aria-label', done
      ? `${found.size}/${TOTAL} hidden rabbits found. Open your secret.`
      : `${found.size}/${TOTAL} hidden rabbits found`);
  };

  const addRabbit = (host, id, posClass) => {
    if (!host) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hidden-rabbit ${posClass}`;
    btn.dataset.rabbit = id;
    btn.setAttribute('aria-label', 'A hidden rabbit');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-rabbit" /></svg>';
    const markFound = () => {
      // never strand focus on a button that is about to become aria-hidden
      if (document.activeElement === btn) {
        const hostDialog = btn.closest('dialog');
        const fallback = hostDialog ? hostDialog.querySelector('.gift-dialog__close') : counter;
        if (fallback) fallback.focus();
        else btn.blur();
      }
      btn.classList.add('is-found');
      btn.tabIndex = -1;
      btn.setAttribute('aria-hidden', 'true');
    };
    if (found.has(id)) markFound();
    btn.addEventListener('click', () => {
      if (found.has(id)) return;
      found.add(id);
      store.set(KEY, JSON.stringify([...found]));
      markFound();
      sfx.sparkle();
      buzz(12);
      burstConfetti(10);
      sync();
      announce(found.size >= TOTAL ? 'all ten rabbits found. the shelf has a secret for you.' : `${found.size} of ${TOTAL} rabbits found.`);
    });
    host.insertBefore(btn, host.classList.contains('gift-dialog__bar') ? host.querySelector('.gift-dialog__close') : null);
  };

  ['roast', 'court', 'game', 'katrina', 'kit', 'playlist', 'notes', 'kitchen', 'delhi'].forEach(id => {
    addRabbit(document.querySelector(`#gift-${id} .gift-dialog__bar`), id, 'pos-bar');
  });
  addRabbit(document.querySelector('.hero__scribble'), 'hero', 'pos-inline');

  if (counter) {
    counter.addEventListener('click', () => {
      if (found.size < TOTAL) {
        refuse(counter);
        announce('not yet. the rabbits are shy. try inside the gifts.');
        return;
      }
      document.getElementById('gift-secret')?.showModal();
    });
  }

  sync();
})();

/* ---------- print the real recipe ---------- */
(() => {
  const btn = $('#print-recipe');
  if (btn) btn.addEventListener('click', () => window.print());
})();

/* ---------- the gift that does not open ---------- */
(() => {
  const card = $('#mystery-gift');
  if (!card) return;

  const label = $('#mystery-label');
  const hint = $('#mystery-hint');
  const beats = [
    ['no.', "i said don't."],
    ['i said don\'t.', 'why are you like this.'],
    ['you are not going to stop.', 'are you.'],
    ['okay. FINE.', 'you opened it. rude.'],
  ];

  let count = 0;
  let teaseTimer = 0;
  const tease = document.getElementById('gift-tease');

  const openTease = () => {
    if (teaseTimer) { window.clearTimeout(teaseTimer); teaseTimer = 0; }
    if (tease && !tease.open) {
      card.setAttribute('aria-expanded', 'true');
      document.getElementById('tease-open')?.click();
    }
  };

  card.addEventListener('click', () => {
    if (card.classList.contains('is-revealed')) {
      card.setAttribute('aria-expanded', 'true');
      openTease();
      return;
    }

    count++;
    if (count <= beats.length) {
      const [nextLabel, nextHint] = beats[count - 1];
      if (label) label.textContent = nextLabel;
      if (hint) hint.textContent = nextHint;
      card.classList.remove('is-shaking');
      void card.offsetWidth;
      card.classList.add('is-shaking');
      sfx.blip();
      if (count === beats.length) {
        card.classList.add('is-revealed');
        teaseTimer = window.setTimeout(openTease, 500);
      }
    }
  });

  // a queued auto-open must never reopen the tease after it was closed
  tease?.addEventListener('close', () => {
    if (teaseTimer) { window.clearTimeout(teaseTimer); teaseTimer = 0; }
    card.setAttribute('aria-expanded', 'false');
  });
})();

/* ---------- photos fade in ---------- */
(() => {
  for (const img of $$('.snap img, .polaroid img')) {
    const done = () => img.classList.add('is-loaded');
    if (img.complete) { done(); continue; }
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  }
})();

/* ---------- the evidence, full size ---------- */
(() => {
  // the polaroids in the letter + photos, and the little hero snap: tap it to see the whole picture
  const polaroids = $$('.polaroid, .snap--hero');
  if (!polaroids.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'photo-dialog';
  dialog.setAttribute('aria-label', 'Photo, full size');
  dialog.innerHTML = `
    <div class="photo-dialog__panel">
      <button class="photo-dialog__close" type="button" aria-label="Close photo">✕</button>
      <img class="photo-dialog__img" alt="" />
      <p class="photo-dialog__caption"></p>
    </div>`;
  document.body.append(dialog);

  const imgEl = $('.photo-dialog__img', dialog);
  const capEl = $('.photo-dialog__caption', dialog);
  const close = () => { sfx.blip(); dialog.close(); };

  $('.photo-dialog__close', dialog).addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

  for (const figure of polaroids) {
    const img = $('img', figure);
    if (!img) continue;
    const caption = $('figcaption', figure)?.textContent.trim() || img.alt || 'the evidence';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'polaroid__open';
    btn.setAttribute('aria-label', `Open photo: ${caption}`);
    img.replaceWith(btn);
    btn.append(img);

    btn.addEventListener('click', () => {
      imgEl.src = img.currentSrc || img.src;
      imgEl.alt = img.alt || caption;
      capEl.textContent = caption;
      dialog.showModal();
    });
  }
})();

/* ---------- the cake ---------- */
(() => {
  const stage = $('#cake-stage');
  const cake = $('#cake');
  const rabbit = $('#cake-rabbit');
  const plate = $('#cake-plate');
  const line = $('#cake-line');
  const blowBtn = $('#cake-blow');
  const replayBtn = $('#cake-replay');
  const nextBtn = $('#cake-next');
  if (!stage || !cake || !rabbit || !blowBtn) return;

  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layers = $$('.cake__layer', cake);
  // this rabbit breathes on its own clock too
  rabbit.style.setProperty('--breath-dur', rand(5.8, 7).toFixed(2) + 's');
  rabbit.style.setProperty('--breath-delay', (-rand(0, 6)).toFixed(2) + 's');
  let state = 'idle';
  let blows = 0;
  let layer = 0;
  let timers = [];

  const later = (fn, ms) => { timers.push(window.setTimeout(fn, ms)); };
  const clear = () => { timers.forEach(window.clearTimeout); timers = []; };
  const say = text => { if (line) line.textContent = text; };
  const emit = (name, detail = {}) => rabbit.dispatchEvent(new CustomEvent('rig:' + name, { detail }));

  const setLayer = n => {
    layer = Math.max(0, Math.min(layers.length - 1, n));
    layers.forEach((el, i) => el.classList.toggle('is-current', i === layer));
  };

  const crumbs = (count = 10) => {
    if (rm.matches) return;
    const colors = ['#FFD9C7', '#F7C8DC', '#D9A24A', '#FFF6E8'];
    for (let i = 0; i < count; i++) {
      const crumb = document.createElement('span');
      crumb.className = 'crumb cake__crumb';
      crumb.style.setProperty('--cx', rand(-52, 52).toFixed(0) + 'px');
      crumb.style.setProperty('--cy', rand(-36, 14).toFixed(0) + 'px');
      crumb.style.setProperty('--cr', rand(-160, 160).toFixed(0) + 'deg');
      crumb.style.setProperty('--cd', rand(420, 700).toFixed(0) + 'ms');
      crumb.style.background = pick(colors);
      stage.append(crumb);
      crumb.addEventListener('animationend', () => crumb.remove(), { once: true });
    }
  };

  const bite = () => {
    if (layer >= layers.length - 1) return;
    setLayer(layer + 1);
    cake.style.setProperty('--mx', (layer > 1 ? 30 : 42) + 'px');
    cake.style.setProperty('--my', (layer > 1 ? -30 : -22) + 'px');
    cake.classList.remove('is-biting');
    void cake.offsetWidth;
    cake.classList.add('is-biting');
    later(() => cake.classList.remove('is-biting'), 260);
    rabbit.classList.add('has-cream');
    crumbs(10);
    sfx.chomp();
    emit('bite', { layer });
  };

  const chew = (phase, ms) => {
    rabbit.classList.remove('is-chewing-1', 'is-chewing-2', 'is-chewing-3');
    void rabbit.offsetWidth;
    rabbit.classList.add('is-chewing-' + phase);
    sfx.blip();
    later(() => rabbit.classList.remove('is-chewing-' + phase), ms + 120);
    emit('chew', { phase });
  };

  const finish = () => {
    if (state === 'done') return;
    state = 'done';
    rabbit.classList.add('has-slice');
    plate.classList.add('is-shown');
    cake.classList.add('is-eaten');
    say('happy birthday. do not tell the rabbit.');
    if (replayBtn) replayBtn.hidden = false;
    if (nextBtn) nextBtn.hidden = false;
    // the blow button that held focus just disappeared; hand the keyboard user the next step
    if (nextBtn && document.activeElement === document.body) nextBtn.focus({ preventScroll: true });
    sfx.sparkle();
    burstConfetti(26);
    emit('end');
  };

  const eat = () => {
    state = 'eating';
    say('the rabbit is eating your cake.');

    if (rm.matches) {
      rabbit.classList.add('is-in');
      later(bite, 400);
      later(() => rabbit.classList.remove('has-cream'), 1000);
      later(finish, 1300);
      return;
    }

    rabbit.classList.add('is-eating');
    emit('eat');
    // one continuous performance: approach, two bites, three chews, a swallow,
    // a satisfied beat, then the exit hop. Matches the 3000 ms eat-* tracks.
    later(() => rabbit.classList.add('is-mouth-open'), 320);
    later(() => {
      rabbit.classList.remove('is-mouth-open');
      rabbit.classList.add('is-biting');
      bite();
    }, 620);
    later(() => { rabbit.classList.remove('is-biting'); chew(1, 480); }, 720);
    later(() => chew(2, 560), 1200);
    later(() => { rabbit.classList.remove('is-chewing-2'); rabbit.classList.add('is-biting'); bite(); }, 1760);
    later(() => { rabbit.classList.remove('is-biting'); chew(3, 600); }, 1850);
    later(() => {
      rabbit.classList.remove('is-chewing-3');
      rabbit.classList.add('is-swallowing');
      rabbit.classList.remove('has-cream');
      sfx.gulp();
    }, 2450);
    later(() => { rabbit.classList.add('is-satisfied'); sfx.sparkle(); }, 2700);
    later(() => {
      rabbit.classList.remove('is-eating', 'is-swallowing', 'is-satisfied');
      rabbit.classList.add('is-hopping');
      sfx.hop();
    }, 3000);
    later(() => {
      rabbit.classList.remove('is-hopping');
      rabbit.classList.add('is-landing');
      sfx.stamp();
    }, 3720);
    later(() => rabbit.classList.remove('is-landing'), 3920);
    later(finish, 3920);
  };

  const wish = () => {
    state = 'wishing';
    cake.classList.add('is-out');
    say('wish saved. the rabbit will not tell.');
    sfx.sparkle();

    if (rm.matches) {
      rabbit.classList.add('is-in');
      later(eat, 300);
      return;
    }

    later(() => {
      rabbit.classList.add('is-in');
      sfx.hop();
      say('wait. what is that.');
    }, 700);
    later(() => rabbit.classList.add('is-hopping'), 1420);
    later(() => { rabbit.classList.remove('is-hopping'); eat(); }, 2160);
  };

  const reset = () => {
    clear();
    state = 'idle';
    blows = 0;
    setLayer(0);
    cake.classList.remove('is-puffed', 'is-out', 'is-biting', 'is-eaten');
    rabbit.classList.remove('is-in', 'is-hopping', 'is-eating', 'is-chewing-1', 'is-chewing-2', 'is-chewing-3',
      'is-mouth-open', 'is-biting', 'is-swallowing', 'is-satisfied', 'has-slice', 'has-cream', 'is-landing');
    plate.classList.remove('is-shown');
    blowBtn.hidden = false;
    blowBtn.disabled = false;
    blowBtn.textContent = 'blow the candle';
    if (replayBtn) replayBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    say('make a wish. then blow the candle. it takes three.');
  };

  const puff = () => {
    if (state !== 'idle') return;
    blows++;
    cake.classList.remove('is-puffed');
    void cake.offsetWidth;
    cake.classList.add('is-puffed');
    sfx.blow();
    if (blows === 1) {
      blowBtn.textContent = 'again';
      say('hmm. not quite.');
    } else if (blows === 2) {
      blowBtn.textContent = 'one more';
      say('almost.');
    } else {
      blowBtn.hidden = true;
      wish();
    }
  };

  blowBtn.addEventListener('click', puff);
  // the cake itself is a second, pointer-only way into the same ritual
  cake.addEventListener('click', puff);

  // public hook: let automation / other scenes ask the rig to act
  rabbit.addEventListener('rig:act', event => {
    if (event.detail?.state !== 'eat' || state !== 'idle') return;
    clear();
    state = 'wishing';
    cake.classList.add('is-out');
    blowBtn.hidden = true;
    rabbit.classList.add('is-in');
    later(eat, rm.matches ? 50 : 500);
  });

  if (replayBtn) replayBtn.addEventListener('click', reset);

  if (nextBtn) nextBtn.addEventListener('click', () => {
    const shelf = $('#gifts');
    if (shelf) shelf.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  });

  setLayer(0);
})();

/* ---------- the reply postcard ---------- */
(() => {
  const textEl = $('#reply-text');
  const makeBtn = $('#reply-make');
  const status = $('#reply-status');
  const canvasEl = $('#reply-canvas');
  const afterEl = $('#reply-after');
  const downloadEl = $('#reply-download');
  const shareBtn = $('#reply-share');
  const againBtn = $('#reply-again');
  const hint = $('#reply-hint');
  const countEl = $('#reply-count');
  const moodsEl = $('#reply-moods');
  if (!textEl || !makeBtn || !canvasEl) return;

  const KEY = 'kashvi-reply';
  let draft = { text: '', mood: 'happy' };
  try { draft = { ...draft, ...JSON.parse(store.get(KEY) || '{}') }; } catch { /* ignore */ }

  let replyUrl = null;
  textEl.value = draft.text || '';

  const maxLen = textEl.maxLength > 0 ? textEl.maxLength : 240;
  const renderCount = () => {
    if (!countEl) return;
    const n = textEl.value.length;
    countEl.hidden = maxLen - n > 40;
    countEl.textContent = `${n} / ${maxLen}`;
    countEl.classList.toggle('is-full', n >= maxLen);
  };

  const moodButtons = moodsEl ? $$('.chip', moodsEl) : [];
  const setMood = mood => moodButtons.forEach(chip => {
    const on = chip.dataset.mood === mood;
    chip.setAttribute('aria-pressed', String(on));
    chip.classList.toggle('is-active', on);
  });
  setMood(draft.mood);

  const saveDraft = () => {
    const mood = moodButtons.find(chip => chip.getAttribute('aria-pressed') === 'true')?.dataset.mood || 'happy';
    store.set(KEY, JSON.stringify({ text: textEl.value, mood }));
  };

  textEl.addEventListener('input', saveDraft);
  textEl.addEventListener('input', renderCount);
  textEl.addEventListener('input', () => status.classList.remove('is-error'));
  renderCount();
  for (const chip of moodButtons) {
    chip.addEventListener('click', () => { setMood(chip.dataset.mood); saveDraft(); sfx.blip(); });
  }

  const wrap = (g, text, maxW) => {
    const lines = [];
    let line = '';
    const flush = () => { if (line) { lines.push(line); line = ''; } };
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width <= maxW) { line = test; continue; }
      flush();
      if (g.measureText(word).width <= maxW) { line = word; continue; }
      // one token wider than the line: fall back to breaking it by character
      for (const char of word) {
        if (line && g.measureText(line + char).width > maxW) flush();
        line += char;
      }
    }
    flush();
    return lines;
  };

  const generate = async () => {
    const note = textEl.value.trim();
    if (!note) {
      status.textContent = 'write something first, genius.';
      status.classList.add('is-error');
      textEl.focus();
      sfx.blip();
      return;
    }
    status.classList.remove('is-error');

    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const g = canvasEl.getContext('2d');
    const W = canvasEl.width;
    const H = canvasEl.height;
    const mood = moodButtons.find(chip => chip.getAttribute('aria-pressed') === 'true')?.dataset.mood || 'happy';

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F7F1FA');
    bg.addColorStop(1, '#EFE3F8');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    g.setLineDash([16, 14]);
    g.strokeStyle = '#B9A7E0';
    g.lineWidth = 4;
    g.strokeRect(36, 36, W - 72, H - 72);
    g.setLineDash([]);

    g.textAlign = 'left';
    g.fillStyle = '#2B2140';
    g.font = '700 46px Caveat, cursive';
    g.fillText('to: the taller one,', 72, 138);

    // the postmark sits at x = W - 396 ± 66: keep the note column clear of it
    const noteW = W - 480;
    const noteTop = 236;
    const noteBottom = H - 260;
    let noteSize = 40;
    let noteGap = 58;
    let noteLines = [];
    for (;;) {
      g.font = `700 ${noteSize}px Fraunces, Georgia, serif`;
      noteLines = wrap(g, note, noteW);
      noteGap = Math.round(noteSize * 1.45);
      const fits = noteLines.length <= 15 && noteLines.length * noteGap <= noteBottom - noteTop;
      if (fits || noteSize <= 24) break;
      noteSize -= 2;
    }
    g.fillStyle = '#3A2D55';
    noteLines.forEach((line, i) => g.fillText(line, 72, noteTop + i * noteGap));

    g.font = '700 42px Caveat, cursive';
    g.fillStyle = '#7A57B4';
    g.fillText('from: kashvi · 15 · 26.12', 72, H - 200);

    g.font = '600 30px Nunito, sans-serif';
    g.fillStyle = '#5B4E75';
    g.fillText('mood: ' + mood, 72, H - 140);

    g.strokeStyle = '#B9A7E0';
    g.lineWidth = 3;
    g.strokeRect(W - 268, 80, 190, 230);

    g.beginPath();
    g.arc(W - 330, 340, 66, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(122,87,180,.55)';
    g.lineWidth = 3;
    g.stroke();
    g.save();
    g.translate(W - 330, 340);
    g.rotate(-0.18);
    g.fillStyle = 'rgba(122,87,180,.75)';
    g.textAlign = 'center';
    g.font = '700 22px Nunito, sans-serif';
    g.fillText('26 DEC', 0, -4);
    g.fillText('2026', 0, 24);
    g.restore();

    g.save();
    g.translate(W - 173, 200);
    drawRabbitMark(g, { lineWidth: 4 });
    g.restore();

    g.textAlign = 'center';
    g.fillStyle = '#5B4E75';
    g.font = '600 24px Nunito, sans-serif';
    g.fillText('DELHI · ₹0', W - 173, 336);

    g.fillStyle = '#8C6AC4';
    g.font = '700 36px Caveat, cursive';
    g.fillText('made with lavender, chilly potato and 0 rupees', W / 2, H - 62);
    g.textAlign = 'left';

    const blob = await new Promise(r => canvasEl.toBlob(r, 'image/png'));
    if (!blob) {
      status.textContent = 'the postcard failed. try again?';
      status.classList.add('is-error');
      return;
    }

    if (replyUrl) URL.revokeObjectURL(replyUrl);
    replyUrl = URL.createObjectURL(blob);

    if (downloadEl) {
      downloadEl.href = replyUrl;
      if (isIOS()) downloadEl.setAttribute('target', '_blank');
      else downloadEl.removeAttribute('target');
    }

    if (shareBtn) {
      shareBtn.hidden = true;
      if (navigator.canShare) {
        const file = new File([blob], 'my-reply.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          shareBtn.hidden = false;
          shareBtn.onclick = () => navigator.share({ files: [file], title: 'a reply for you' }).catch(() => {});
        }
      }
    }

    canvasEl.hidden = false;
    canvasEl.setAttribute('aria-label', `Your postcard, mood ${mood}`);
    afterEl.hidden = false;
    textEl.hidden = true;
    if (moodsEl) moodsEl.hidden = true;
    makeBtn.hidden = true;
    if (hint) hint.hidden = true;
    if (countEl) countEl.hidden = true;
    status.textContent = '';
    sfx.sparkle();
  };

  makeBtn.addEventListener('click', async () => {
    if (makeBtn.disabled) return;
    makeBtn.disabled = true;
    makeBtn.setAttribute('aria-busy', 'true');
    makeBtn.textContent = 'drawing…';
    try {
      await generate();
    } finally {
      makeBtn.disabled = false;
      makeBtn.removeAttribute('aria-busy');
      makeBtn.textContent = 'make my postcard';
    }
  });
  if (downloadEl) downloadEl.addEventListener('click', () => sfx.blip());
  if (shareBtn) shareBtn.addEventListener('click', () => sfx.blip());

  if (againBtn) {
    againBtn.addEventListener('click', () => {
      canvasEl.hidden = true;
      afterEl.hidden = true;
      textEl.hidden = false;
      if (moodsEl) moodsEl.hidden = false;
      makeBtn.hidden = false;
      if (hint) hint.hidden = false;
      renderCount();
      textEl.focus();
      sfx.blip();
    });
  }
})();

/* ---------- the thing i wasn't going to tell you ---------- */
(() => {
  const opener = $('#tease-open');
  const dialog = $('#gift-tease');
  const text = $('#tease-text');
  const btn = $('#tease-btn');
  const reveal = $('#tease-reveal');
  if (!opener || !dialog || !text || !btn || !reveal) return;

  const steps = [
    { text: 'i have something to tell you.', btn: 'tell me' },
    { text: 'actually no. never mind.', btn: 'wait, what' },
    { text: 'you are going to make that face.', btn: 'what face' },
    { text: 'that one. right there. i can see it from here.', btn: 'PLEASE' },
    { text: 'okay. one hint: it is about you.', btn: 'okay fine' },
    { text: 'no. it is too much. forget i said anything.', btn: 'i will not forget' },
    { text: 'fine. FINE.', btn: 'finally' },
  ];

  let index = 0;
  let revealed = false;

  const render = () => {
    typeText(text, steps[index].text, 18);
    btn.textContent = steps[index].btn;
  };

  opener.addEventListener('click', () => {
    if (dialog.open) return; // already open: a second click must not reset the steps
    index = 0;
    revealed = false;
    text.hidden = false;
    reveal.hidden = true;
    dialog.showModal();
    render();
    sfx.blip();
  });

  btn.addEventListener('click', () => {
    if (revealed) { dialog.close(); return; }
    if (index < steps.length - 1) {
      index++;
      render();
      sfx.blip();
      return;
    }
    revealed = true;
    cancelType(text);
    text.hidden = true;
    reveal.hidden = false;
    reveal.setAttribute('tabindex', '-1');
    reveal.focus();
    reveal.classList.remove('pop');
    void reveal.offsetWidth;
    reveal.classList.add('pop');
    btn.textContent = 'close';
    burstConfetti(20);
    sfx.sparkle();
  });

  dialog.addEventListener('close', () => cancelType(text));
})();

/* ---------- the kitchen bundle arrives only when it is needed ---------- */
const loadKitchen = (() => {
  let promise = null;
  let cssAdded = false;
  return () => {
    if (promise) return promise;
    if (!cssAdded) {
      cssAdded = true;
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'kitchen.css';
      document.head.append(css);
    }
    promise = new Promise(resolve => {
      const js = document.createElement('script');
      js.src = 'kitchen.js';
      js.onload = () => resolve(true);
      js.onerror = () => {
        // a transient failure must not be cached: drop the script and the promise
        // so the next open asks the server again
        js.remove();
        promise = null;
        resolve(false);
      };
      document.head.append(js);
    });
    return promise;
  };
})();

const warmKitchen = () => {
  const idle = window.requestIdleCallback || (fn => window.setTimeout(fn, 2000));
  idle(() => loadKitchen(), { timeout: 2500 });
};

// warming before the load event would put kitchen.js in the critical path of the page
const warmWhenLoaded = () => {
  if (document.readyState === 'complete') warmKitchen();
  else window.addEventListener('load', warmKitchen, { once: true });
};

onShelfRevealed(warmWhenLoaded);

/* offline support: register only over http(s) so opening the files directly still works */
if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
  // A new worker can take over mid-session while the page runs old HTML with
  // new (or the reverse) cached CSS/JS. Reload once when that happens - but
  // only if a controller already existed: on the very first install there is
  // no stale mix and a reload would be pure disruption.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  const registerSW = () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  };
  if (document.readyState === 'complete') registerSW();
  else window.addEventListener('load', registerSW, { once: true });
}

/* if nothing is covering the shelf at boot, it is already revealed */
if (!document.documentElement.classList.contains('is-gated')
  && !document.documentElement.classList.contains('is-soon')
  && !document.body.classList.contains('is-intro')
  && !document.getElementById('intro')) {
  revealShelf();
}

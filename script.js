'use strict';

/* ---------- tiny helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const rand = (min, max) => Math.random() * (max - min) + min;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    stamp() { tone(170, .12, 'square', .05, -60); },
    musicStart() {
      const ac = audio();
      if (!ac || musicTimer) return;
      if (!musicGain) {
        musicGain = ac.createGain();
        musicGain.gain.value = .55;
        musicGain.connect(ac.destination);
      }
      scheduleMusic(ac);
    },
    musicStop() {
      window.clearTimeout(musicTimer);
      musicTimer = 0;
      for (const node of musicNodes) {
        try { node.stop(); } catch { /* already finished */ }
      }
      musicNodes = [];
    },
    musicDuck(on) {
      if (!musicGain) return;
      const ac = audio();
      if (!ac) return;
      musicGain.gain.cancelScheduledValues(ac.currentTime);
      musicGain.gain.linearRampToValueAtTime(on ? .16 : .55, ac.currentTime + .45);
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

/* ---------- sound toggle ---------- */
(() => {
  const btn = $('#sound-toggle');
  if (!btn) return;
  const icon = $('#sound-icon');
  const label = $('#sound-text');

  const sync = () => {
    const muted = sfx.isMuted();
    icon.textContent = muted ? '🔇' : '🔊';
    label.textContent = muted ? 'sound off' : 'sound on';
    btn.setAttribute('aria-pressed', String(!muted));
  };

  btn.addEventListener('click', () => {
    sfx.toggle();
    sync();
    if (sfx.isMuted()) sfx.musicStop();
    else sfx.pop();
  });
  sync();
})();

/* ---------- theme: defaults to 2 AM mode because she's awake anyway ---------- */
(() => {
  const body = document.body;
  const toggle = $('#theme-toggle');
  if (!toggle) return;
  const icon = $('.theme-toggle__icon', toggle);
  const label = $('.theme-toggle__text', toggle);

  const setNight = on => {
    body.classList.toggle('night', on);
    toggle.setAttribute('aria-pressed', String(on));
    icon.textContent = on ? '🌙' : '☀️';
    label.textContent = on ? '2 AM mode' : 'day mode';
    toggle.setAttribute('aria-label', on ? '2 AM mode' : 'day mode');
  };

  const saved = store.get('kashvi-theme');
  const hour = new Date().getHours();
  setNight(saved ? saved === 'night' : (hour >= 21 || hour < 7));

  toggle.addEventListener('click', () => {
    const on = !body.classList.contains('night');
    setNight(on);
    store.set('kashvi-theme', on ? 'night' : 'day');
  });
})();

/* ---------- the very serious lock ---------- */
(() => {
  const gate = $('#gate');
  if (!gate) return;

  if (!document.documentElement.classList.contains('is-gated')) {
    gate.remove();
    return;
  }

  const form = $('#gate-form');
  const input = $('#gate-input');
  const hint = $('#gate-hint');
  if (!form || !input) return;

  for (const el of document.querySelectorAll('body > *:not(#gate)')) el.inert = true;
  gate.setAttribute('role', 'dialog');
  gate.setAttribute('aria-modal', 'true');
  const gateTitle = gate.querySelector('.gate__title');
  if (gateTitle) {
    gateTitle.id = gateTitle.id || 'gate-title';
    gate.setAttribute('aria-labelledby', gateTitle.id);
  }
  input.focus();

  let attempts = 0;

  form.addEventListener('submit', event => {
    event.preventDefault();
    const answer = input.value.trim().toLowerCase();
    if (/kash|kaif/.test(answer)) {
      if (store.set('kashvi-unlocked', '1')) { location.reload(); return; }
      document.documentElement.classList.remove('is-gated');
      for (const el of document.querySelectorAll('body > *')) el.inert = false;
      gate.remove();
      return;
    }
    attempts++;
    hint.textContent = attempts === 1 ? 'not you. try again.' : "psst. it's the birthday girl's name.";
    input.value = '';
    input.focus();
    gate.classList.remove('is-shaking');
    void gate.offsetWidth;
    gate.classList.add('is-shaking');
    sfx.blip();
  });
})();

/* ---------- opening night ---------- */
(() => {
  const intro = $('#intro');
  if (!intro) return;

  let seen = null;
  try { seen = sessionStorage.getItem('kashvi-intro'); } catch { seen = null; }

  if (seen || prefersReducedMotion() || document.documentElement.classList.contains('is-gated')) { intro.remove(); return; }

  const others = [...document.querySelectorAll('body > *')].filter(el => el !== intro);
  others.forEach(el => { el.inert = true; });

  intro.setAttribute('role', 'dialog');
  intro.setAttribute('aria-modal', 'true');
  intro.setAttribute('aria-label', 'Opening night');

  let done = false;
  let opened = false;
  let autoTimer = 0;

  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(autoTimer);
    try { sessionStorage.setItem('kashvi-intro', '1'); } catch { /* fine */ }
    others.forEach(el => { el.inert = false; });
    intro.classList.add('is-done');
    document.body.classList.remove('is-intro');
    if (opened) burstConfetti(40);
    window.setTimeout(() => intro.remove(), 650);
  };

  document.body.classList.add('is-intro');
  const startBtn = $('#intro-start');
  if (startBtn) startBtn.focus();

  intro.addEventListener('click', () => {
    if (opened) { finish(); return; }
    opened = true;
    intro.classList.add('is-open');
    sfx.musicStart();
    autoTimer = window.setTimeout(finish, 4200);
  });
})();

/* ---------- is it the day? ---------- */
(() => {
  const now = new Date();
  const forced = new URLSearchParams(window.location.search).has('birthday');
  const birthday = forced || (now.getMonth() === 11 && now.getDate() === 26);
  if (!birthday) return;

  document.body.classList.add('is-birthday');
  const ribbon = $('#bday-ribbon');
  if (ribbon) ribbon.hidden = false;

  window.setTimeout(() => burstConfetti(60), 2800);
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

function burstConfetti(count = 30) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.innerWidth < 680) count = Math.min(count, 20);
  const openDialog = document.querySelector('dialog[open]');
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
      window.setTimeout(() => cake.classList.remove('is-blown'), 6000);
    });
  }
})();

/* ---------- gift shelf: one thing at a time ---------- */
(() => {
  const gifts = $$('.gift');
  const finalGift = $('.gift--final');
  const finalHint = $('#final-hint');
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

  gifts.forEach((gift, index) => gift.style.setProperty('--i', index));

  const drawer = $('#drawer');
  let drawerBuilt = false;

  const buildDrawer = () => {
    if (drawerBuilt || !drawer) return;
    drawerBuilt = true;
    drawer.hidden = false;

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
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'shortcut';
          btn.textContent = g.querySelector('.gift__label').textContent.replace('The ', '');
          btn.addEventListener('click', () => openGift(g.dataset.gift));
          shortcuts.append(btn);
        });

      const stickerLink = document.createElement('a');
      stickerLink.className = 'shortcut';
      stickerLink.href = 'stickers/';
      stickerLink.target = '_blank';
      stickerLink.rel = 'noopener';
      stickerLink.textContent = 'rabbit stickers ↗';
      shortcuts.append(stickerLink);
    }

    const capsuleText = $('#capsule-text');
    if (capsuleText) {
      const unlock = new Date('2027-12-26T00:00:00+05:30');
      const now = new Date();
      if (now >= unlock) {
        capsuleText.textContent = "hi. it's a year later. you survived 15. i hope you still stay up too late, still love chilly potato, and still argue about height. you're still short. - the taller one";
      } else {
        const days = Math.ceil((unlock - now) / 86400000);
        capsuleText.textContent = `locked until 26.12.2027 · ${days} day${days === 1 ? '' : 's'} to go. come back when you're 16.`;
      }
    }
  };

  let wasUnlocked = null;
  const update = () => {
    const count = regular.filter(g => opened.has(g.dataset.gift)).length;
    progress.textContent = `${count} of ${total} opened`;
    fill.style.width = `${(count / total) * 100}%`;
    gifts.forEach(g => {
      const isOpened = opened.has(g.dataset.gift);
      g.classList.toggle('is-opened', isOpened);
      const badge = g.querySelector('.gift__done');
      if (badge) badge.toggleAttribute('aria-hidden', !isOpened);
    });

    const unlocked = count >= total;
    finalGift.setAttribute('aria-disabled', String(!unlocked));
    finalGift.classList.toggle('is-locked', !unlocked);
    finalHint.textContent = unlocked ? 'unlocked. open it.' : `unlocks when the rest are open · ${total - count} to go`;
    if (unlocked) buildDrawer();

    const eyebrow = $('#drawer-eyebrow');
    if (eyebrow) eyebrow.textContent = opened.has('letter') ? "everything's open" : 'nine gifts open';

    if (unlocked && wasUnlocked === false) announce('the last gift is unlocked');
    wasUnlocked = unlocked;
  };

  const persist = () => {
    let stored = [];
    try { stored = JSON.parse(store.get(KEY) || '[]'); } catch { stored = []; }
    const merged = new Set([...(Array.isArray(stored) ? stored : []), ...opened]);
    opened = merged;
    store.set(KEY, JSON.stringify([...merged]));
  };

  let opening = false;
  let nextTimer = 0;
  const openGift = (id, options = {}) => {
    window.clearTimeout(nextTimer);
    if (opening) return;
    if (id === 'letter' && finalGift.getAttribute('aria-disabled') === 'true') return;
    const dialog = dialogFor(id);
    if (!dialog || dialog.open) return;

    const card = gifts.find(g => g.dataset.gift === id);

    const show = () => {
      opening = false;
      if (card) card.classList.remove('is-unwrapping');
      dialog.showModal();
      sfx.musicDuck(true);
      if (options.scene) playSceneWipe(dialog);
      if (!opened.has(id)) {
        opened.add(id);
        persist();
        sfx.unwrap();
      }
      update();
      window.dispatchEvent(new Event('resize')); // the game canvas sizes itself when visible
    };

    if (card && !prefersReducedMotion()) {
      opening = true;
      card.classList.add('is-unwrapping');
      sfx.blip();
      window.setTimeout(show, 280);
    } else {
      show();
    }
  };

  gifts.forEach(gift => gift.addEventListener('click', () => openGift(gift.dataset.gift)));

  const closeDialog = dialog => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (prefersReducedMotion()) { dialog.close(); return; }
    dialog.classList.add('is-closing');
    window.setTimeout(() => {
      dialog.classList.remove('is-closing');
      dialog.close();
    }, 180);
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

    // click the backdrop to close
    dialog.addEventListener('click', event => {
      if (event.target === dialog) closeDialog(dialog);
    });

    dialog.addEventListener('close', () => sfx.musicDuck(false));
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
        dialog.classList.add('is-closing');
        window.clearTimeout(nextTimer);
        nextTimer = window.setTimeout(() => {
          dialog.classList.remove('is-closing');
          dialog.close();
          if (nextId) openGift(nextId, { scene: true });
        }, 180);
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

/* ---------- the rabbit follows you ---------- */
(() => {
  const rabbit = $('.rabbit');
  const eyes = $$('.rabbit__eye');
  if (!rabbit || !eyes.length) return;

  let frame = 0;
  let px = 0;
  let py = 0;

  window.addEventListener('pointermove', event => {
    px = event.clientX;
    py = event.clientY;
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      if (document.querySelector('dialog[open]')) return;
      const rect = rabbit.getBoundingClientRect();
      if (!rect.width) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * .62;
      const dx = Math.max(-1, Math.min(1, (px - cx) / 140));
      const dy = Math.max(-1, Math.min(1, (py - cy) / 140));
      for (const eye of eyes) {
        eye.style.transform = `translate(${(dx * 2.4).toFixed(2)}px, ${(dy * 1.8).toFixed(2)}px)`;
      }
    });
  }, { passive: true });
})();

/* ---------- a little parallax ---------- */
(() => {
  const art = $('.hero__art');
  if (!art || prefersReducedMotion()) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = Math.min(window.scrollY || 0, 700);
    art.style.transform = `translateY(${(y * .12).toFixed(1)}px)`;
  };

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }, { passive: true });
})();

/* ---------- the tab misses you ---------- */
(() => {
  const original = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? 'wait, where did you go? 🐰' : original;
  });
})();

/* ---------- it's late, isn't it ---------- */
(() => {
  const note = $('#late-note');
  if (!note) return;
  const hour = new Date().getHours();
  if (hour >= 0 && hour < 5) note.hidden = false;
})();

/* ---------- roast dispenser ---------- */
const ROASTS = [
  { text: "You say you're from Delhi but still check your phone for which metro line to take." },
  { text: "You're not short. You're just… concentrated." },
  { text: "The rabbit on this page is a drawing and it's still taller than you." },
  { text: 'Your phone is at 8% and you are still watching reels. I can see you.' },
  { text: 'You at 2 AM: "one more reel". You at 9 AM: a documentary about regret.' },
  { text: 'Your sleep schedule is a horror movie with a laugh track.' },
  { text: 'Your blood type is chilly potato.' },
  { text: "You'd fight a crowd for chilly potato. And lose. Because you're small." },
  { text: "You're from Delhi, so I know you honk before the light even turns green." },
  { text: 'Delhi traffic moves faster than you in the morning.' },
  { text: 'You type "hmm" and it means fourteen different things. I\'ve learned three.' },
  { text: 'You say "I\'ll sleep early tonight" like it\'s a magic spell. It is not working.' },
  { text: 'Your camera roll is 90% memes and 10% screenshots of memes.' },
  { text: 'You have two moods: "everything is fine" and "I need chilly potato immediately".' },
  { text: 'You laugh at your own jokes before finishing them. Honestly? Respect.' },
  { text: "You argue about height like you're not standing on a chair to do it." },
  { text: "You're 15 and already tired. Welcome to the club, the snacks are over there." },
  { text: 'You make a normal Tuesday feel like a plan. That is rare.', sweet: true },
  { text: "I asked the rabbit to roast you. The rabbit said it likes you best. Traitor." },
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

  const FACES = ['🐰', '😏', '😤', '🥹', '🙄', '😭', '🤨'];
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
    if (face) face.textContent = pick(FACES);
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
    "the rabbit is laughing. it's a drawing.",
    'may we suggest a chair?',
    'this is getting embarrassing (for you).',
    'one more try and we call it.',
  ];

  let attempts = 0;
  let lastMove = 0;
  let done = false;

  const place = () => {
    const pad = 10;
    const stageRect = stage.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const maxX = Math.max(pad, stageRect.width - btnRect.width - pad);
    const maxY = Math.max(pad, stageRect.height - btnRect.height - pad - 40);
    poof(btn.offsetLeft + btn.offsetWidth / 2, btn.offsetTop + btn.offsetHeight / 2);
    btn.style.left = rand(pad, maxX).toFixed(0) + 'px';
    btn.style.top = rand(pad, maxY).toFixed(0) + 'px';
    btn.style.transform = 'none';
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
      window.setTimeout(verdict, 420);
      return;
    }

    log.textContent = lines[attempts - 1] || lines[lines.length - 1];
    place();
    sfx.blip();
  };

  btn.addEventListener('mouseenter', evade);
  btn.addEventListener('click', evade);
  btn.addEventListener('touchstart', evade, { passive: false });
  btn.addEventListener('focus', evade);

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

  const TYPES = [
    { emoji: '🥔', points: 1, weight: 60, size: 30, color: '#8C6AC4' },
    { emoji: '🥕', points: 2, weight: 17, size: 26, color: '#E08A3C' },
    { emoji: '⭐', points: 5, weight: 8, size: 24, color: '#D9A21B' },
    { emoji: '🥦', points: -2, weight: 15, size: 28, color: '#5E8C4A' },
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
      ctx.font = `${item.type.size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(item.type.emoji, 0, 0);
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
          hudScore.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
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
    overlayText.textContent = '30 seconds. feed the rabbit. dodge the broccoli.';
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
  { title: 'Chikni Chameli', movie: 'Agneepath', spice: 5, note: "sheila's chaotic cousin." },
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
    if (song.note) {
      const note = document.createElement('span');
      note.className = 'song__note';
      note.textContent = song.note;
      meta.append(note);
    }

    const spice = document.createElement('span');
    spice.className = 'spice';
    spice.setAttribute('role', 'img');
    spice.setAttribute('aria-label', `spice level ${song.spice} out of 5`);
    spice.textContent = '🌶️'.repeat(song.spice);
    const dim = document.createElement('span');
    dim.className = 'spice__dim';
    dim.textContent = '🌶️'.repeat(5 - song.spice);
    spice.append(dim);

    const link = document.createElement('a');
    link.className = 'song__link';
    link.href = 'https://www.youtube.com/results?search_query=' +
      encodeURIComponent(`${song.title} ${song.movie} song`);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'find it ↗';
    link.setAttribute('aria-label', `Find ${song.title} (${song.movie}) on YouTube`);

    const eq = document.createElement('span');
    eq.className = 'eq';
    eq.setAttribute('aria-hidden', 'true');
    eq.innerHTML = '<i></i><i></i><i></i>';

    li.append(meta, spice, eq, link);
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
    'a dramatic close-up. one tear. it is actually a chili flake.',
    'you walk in, trip slightly, recover like a professional. the camera loves you.',
    'background dancers appear from nowhere. they were waiting behind the sofa.',
    'the spotlight finds you. the rabbit faints. the credits start early.',
  ];

  let lastFilm = -1;
  let currentFilm = FILMS[0];
  let posterPhoto = null;
  let posterPhotoUrl = null;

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

  if (photoInput) {
    photoInput.addEventListener('change', async () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      try {
        posterPhoto = await readPhoto(file);
        if (posterPhotoUrl) URL.revokeObjectURL(posterPhotoUrl);
        posterPhotoUrl = URL.createObjectURL(file);
        if (photoPreview) { photoPreview.src = posterPhotoUrl; photoPreview.hidden = false; }
        if (photoRemove) photoRemove.hidden = false;
        sfx.pop();
      } catch {
        posterPhoto = null;
        caption.textContent = 'that photo did not survive the red carpet. try a jpg.';
      }
    });
  }

  if (photoRemove) {
    photoRemove.addEventListener('click', () => {
      posterPhoto = null;
      if (photoInput) photoInput.value = '';
      if (photoPreview) { photoPreview.hidden = true; photoPreview.removeAttribute('src'); }
      photoRemove.hidden = true;
    });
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
      petal.textContent = pick(['🌹', '🌸', '✨', '💜', '⭐']);
      petal.style.left = rand(2, 96).toFixed(1) + '%';
      petal.style.animationDelay = rand(0, .9).toFixed(2) + 's';
      petal.style.animationDuration = rand(2.2, 4).toFixed(2) + 's';
      petal.style.fontSize = rand(.8, 1.4).toFixed(2) + 'rem';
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
    g.fillText('🐰', 540, 1260);

    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.rel = 'noopener';
      const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.userAgent.includes('Mac') && 'ontouchend' in document);
      if (isIOS) link.target = '_blank';
      else link.download = 'kashvi-kaif-poster.png';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'image/png');
    sfx.sparkle();
  };

  if (posterBtn) {
    posterBtn.addEventListener('click', () => {
      makePoster(currentFilm);
      posterBtn.textContent = 'saved ↓';
      window.setTimeout(() => { posterBtn.textContent = 'save the poster ↓'; }, 1600);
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
        sfx.pop();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'todo__delete';
      del.setAttribute('aria-label', `Delete ${todo.text}`);
      del.textContent = '✕';
      del.addEventListener('click', () => {
        const target = todos[index];
        li.classList.add('is-leaving');
        window.setTimeout(() => {
          const at = todos.indexOf(target);
          if (at === -1) return;
          todos.splice(at, 1);
          save();
          render();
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
    if (!text) return;
    todos.push({ text, done: false });
    freshTodo = todos[todos.length - 1];
    input.value = '';
    save();
    render();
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
    if (running) { stop(); return; }
    running = true;
    demo.hidden = false;
    btn.textContent = 'stop the exercise';
    run(2);
    sfx.blip();
  });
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

/* ---------- the kitchen ---------- */
(() => {
  const kitchen = $('.kitchen');
  if (!kitchen) return;

  const groups = $$('.chip-row[data-group]', kitchen);
  const pan = $('#kitchen-pan');
  const contents = $('#kitchen-contents');
  const statusEl = $('#kitchen-status');
  const cookBtn = $('#cook-btn');
  const result = $('#kitchen-result');
  const dishEl = $('#kitchen-dish');
  const starsEl = $('#kitchen-stars');
  const metersEl = $('#kitchen-meters');
  const reviewEl = $('#kitchen-review');
  const secretEl = $('#kitchen-secret');
  const plateFood = $('#kitchen-plate-food');
  const bookEl = $('#recipe-book');
  const emptyEl = $('#recipe-empty');
  const verdictEl = $('#kitchen-verdict');
  const tipEl = $('#kitchen-tip');
  const placeholder = $('#kitchen-placeholder');
  const statsEl = $('#kitchen-stats');
  const badgesEl = $('#kitchen-badges');
  const recipeMore = $('#recipe-more');

  const PANTRY = {
    base: [
      { id: 'maggi', label: 'maggi', emoji: '🍜', spice: 1, comfort: 4, chaos: 1 },
      { id: 'bread', label: 'bread', emoji: '🍞', spice: 0, comfort: 3, chaos: 1 },
      { id: 'rice', label: 'rice', emoji: '🍚', spice: 0, comfort: 4, chaos: 1 },
      { id: 'potato', label: 'potato', emoji: '🥔', spice: 0, comfort: 5, chaos: 1 },
      { id: 'roti', label: 'roti', emoji: '🫓', spice: 0, comfort: 4, chaos: 1 },
      { id: 'pasta', label: 'pasta', emoji: '🍝', spice: 0, comfort: 3, chaos: 2 },
    ],
    addon: [
      { id: 'cheese', label: 'cheese', emoji: '🧀', spice: 0, comfort: 3, chaos: 1 },
      { id: 'butter', label: 'butter', emoji: '🧈', spice: 0, comfort: 3, chaos: 1 },
      { id: 'egg', label: 'egg', emoji: '🥚', spice: 0, comfort: 2, chaos: 1 },
      { id: 'onion', label: 'onion', emoji: '🧅', spice: 1, comfort: 1, chaos: 1 },
      { id: 'tomato', label: 'tomato', emoji: '🍅', spice: 0, comfort: 1, chaos: 1 },
      { id: 'corn', label: 'corn', emoji: '🌽', spice: 0, comfort: 2, chaos: 1 },
      { id: 'chocolate', label: 'chocolate', emoji: '🍫', spice: 0, comfort: 2, chaos: 3 },
    ],
    masala: [
      { id: 'chilli', label: 'chilli flakes', spice: 4, comfort: 0, chaos: 1 },
      { id: 'chaat', label: 'chaat masala', spice: 2, comfort: 2, chaos: 1 },
      { id: 'oregano', label: 'oregano', spice: 0, comfort: 1, chaos: 0 },
      { id: 'garam', label: 'garam masala', spice: 2, comfort: 2, chaos: 0 },
      { id: 'sugar', label: 'sugar', spice: 0, comfort: 2, chaos: 2 },
    ],
    sauce: [
      { id: 'ketchup', label: 'ketchup', spice: 0, comfort: 2, chaos: 0 },
      { id: 'mayo', label: 'mayo', spice: 0, comfort: 2, chaos: 1 },
      { id: 'schezwan', label: 'schezwan', spice: 3, comfort: 1, chaos: 1 },
      { id: 'white', label: 'white sauce', spice: 0, comfort: 3, chaos: 1 },
    ],
    topping: [
      { id: 'sev', label: 'sev', spice: 1, comfort: 1, chaos: 0 },
      { id: 'lemon', label: 'lemon', spice: 0, comfort: 1, chaos: 0 },
      { id: 'coriander', label: 'coriander', spice: 0, comfort: 1, chaos: 0 },
      { id: 'cheese-slice', label: 'cheese slice', emoji: '🧀', spice: 0, comfort: 2, chaos: 1 },
    ],
    method: [
      { id: 'tawa', label: 'tawa' },
      { id: 'microwave', label: 'microwave' },
      { id: 'airfryer', label: 'air fryer' },
      { id: 'jugaad', label: 'jugaad' },
    ],
  };

  const NOTES = {
    maggi: 'maggi: the backbone of the nation.',
    bread: 'bread: the canvas of the desperate.',
    rice: 'rice at 2 AM is a lifestyle.',
    potato: "potato: you're speaking my language.",
    roti: 'roti energy.',
    pasta: 'pasta? in this economy?',
    cheese: 'cheese: brave.',
    butter: 'butter makes it legal.',
    egg: "egg: now it's a meal.",
    onion: 'onion: the drama ingredient.',
    tomato: 'tomato: vitamins, allegedly.',
    corn: 'corn: the fun one.',
    chocolate: 'chocolate: why.',
    chilli: 'chilli flakes: who hurt you.',
    chaat: 'chaat masala: delhi approves.',
    oregano: 'oregano: fancy.',
    garam: 'garam masala: grandma energy.',
    sugar: 'sugar: bold. wrong, but bold.',
    ketchup: "ketchup: the people's sauce.",
    mayo: 'mayo: controversial.',
    schezwan: 'schezwan: bold.',
    white: 'white sauce: okay, chef.',
    sev: 'sev: the crunch of champions.',
    lemon: 'lemon: a squeeze of hope.',
    coriander: 'coriander: green confetti.',
    'cheese-slice': 'cheese slice: go big.',
    tawa: 'the tawa gave it edges.',
    microwave: 'the microwave did it in 90 seconds and felt no shame.',
    airfryer: 'air fried. that does not make it healthy.',
    jugaad: 'the jugaad method is a legal grey area.',
  };

  const VERDICTS = {
    5: 'certified banger',
    4: 'street-food approved',
    3: 'technically food',
    2: 'a crime, but a fun one',
    1: 'the rabbit has left the kitchen',
  };

  const TIPS = [
    'tip: sev fixes everything. even when it does not.',
    'tip: if it looks bad, add coriander and call it rustic.',
    'tip: cheese is not a personality. it is a strategy.',
    'tip: when in doubt, more butter.',
    'tip: chilly potato is always the answer.',
    'tip: this stays between us and the pan.',
    'tip: taste it before you judge it. then judge it anyway.',
  ];

  const OPENERS_GOOD = ['okay. this is actually good.', 'chef. CHEF.', 'i would pay for this. in coins.', 'fine. FINE. it is good.'];
  const OPENERS_MID = ['solid. i have eaten worse at weddings.', 'hostel food energy, but with ambition.', 'respectable. barely.'];
  const OPENERS_BAD = ['this is a threat, not a dish.', 'i have questions. and a lawyer.', 'the pan is asking for a transfer.', 'i would not feed this to my enemies.'];
  const CLOSERS_GOOD = ['would eat again at 3 AM.', 'delhi street food would adopt you.'];
  const CLOSERS_MID = ['would not photograph it.', 'i am keeping the recipe. for evidence.'];
  const CLOSERS_BAD = ['the rabbit is crying. and not the happy kind.', 'we will not speak of this again.', 'serve it in the dark so nobody sees.'];

  const LIMITS = { base: 1, addon: 2, masala: 1, sauce: 1, topping: 1, method: 1 };
  let cooking = false;
  let cookToken = 0;
  const chosen = {};
  for (const group of Object.keys(PANTRY)) chosen[group] = new Set();

  const allChosen = () => Object.entries(chosen).flatMap(([group, set]) =>
    [...set].map(id => ({ group, ...PANTRY[group].find(item => item.id === id) })));

  const flyToPan = (emoji, source) => {
    const pan = $('#kitchen-pan');
    if (!pan || prefersReducedMotion()) return;

    const from = source.getBoundingClientRect();
    const to = pan.getBoundingClientRect();
    const host = source.closest('dialog') || document.body;
    const fly = document.createElement('span');
    fly.className = 'flying-bite';
    fly.textContent = emoji;
    fly.style.left = `${from.left + from.width / 2}px`;
    fly.style.top = `${from.top + from.height / 2}px`;
    host.append(fly);

    if (!fly.animate) { fly.remove(); return; }

    const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
    const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
    const animation = fly.animate([
      { transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: .18 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.45)`, opacity: 0 },
    ], { duration: 650, easing: 'cubic-bezier(.2, .9, .3, 1)' });
    animation.onfinish = () => fly.remove();
  };

  const syncChips = () => {
    for (const row of groups) {
      const group = row.dataset.group;
      for (const chip of $$('.chip', row)) {
        const active = chosen[group].has(chip.dataset.id);
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      }
    }
  };

  const ICON_BY_ID = {
    maggi: 'maggi', bread: 'bread', rice: 'rice', potato: 'potato', roti: 'roti', pasta: 'pasta',
    cheese: 'cheese', butter: 'butter', egg: 'egg', onion: 'onion', tomato: 'tomato', corn: 'corn',
    chocolate: 'chocolate', 'cheese-slice': 'cheese-slice', chilli: 'chilli', ketchup: 'sauce',
  };

  const drawnIds = picked => picked.map(p => ICON_BY_ID[p.id]).filter(Boolean);

  const updatePan = () => {
    const picked = allChosen();
    const base = picked.find(p => p.group === 'base');
    const method = picked.find(p => p.group === 'method');
    if (contents) {
      contents.innerHTML = drawnIds(picked)
        .map(id => `<svg class="pan-ingredient" viewBox="0 0 64 64" aria-hidden="true" style="--tilt:${rand(-14, 14).toFixed(1)}deg"><use href="#i-${id}"/></svg>`)
        .join('');
    }
    if (statusEl) {
      if (!base) statusEl.textContent = 'the pan is empty. add something.';
      else if (!method) statusEl.textContent = `${base.label} is waiting. pick a method.`;
      else statusEl.textContent = 'ready when you are.';
    }
    if (cookBtn) cookBtn.disabled = cooking || !(base && method);
  };

  for (const row of groups) {
    const group = row.dataset.group;
    for (const item of PANTRY[group]) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = item.label;
      chip.dataset.id = item.id;
      chip.setAttribute('aria-pressed', 'false');
      chip.addEventListener('click', () => {
        if (cooking) return;
        const set = chosen[group];
        const wasActive = set.has(item.id);
        if (wasActive) set.delete(item.id);
        else {
          let evicted = null;
          if (set.size >= LIMITS[group]) {
            if (LIMITS[group] === 1) set.clear();
            else {
              evicted = [...set][0];
              set.delete(evicted);
            }
          }
          set.add(item.id);
          flyToPan(item.emoji || '✦', chip);
          if (evicted) announce(`${evicted} out, ${item.label} in.`);
        }
        chip.classList.remove('pop');
        void chip.offsetWidth;
        chip.classList.add('pop');
        syncChips();
        updatePan();
        sfx.blip();
      });
      row.append(chip);
    }
  }

  const KEY = 'kashvi-recipes';
  let recipes = [];
  try { recipes = JSON.parse(store.get(KEY) || '[]'); } catch { recipes = []; }
  if (!Array.isArray(recipes)) recipes = [];
  recipes = recipes
    .filter(recipe => recipe && typeof recipe === 'object')
    .map(recipe => ({ ...recipe, tags: Array.isArray(recipe.tags) ? recipe.tags : [] }))
    .slice(0, 12);

  const renderBook = () => {
    if (!bookEl) return;
    bookEl.textContent = '';

    recipes.slice(0, 12).forEach(recipe => {
      const li = document.createElement('li');
      li.className = 'recipe';

      const name = document.createElement('span');
      name.className = 'recipe__name';
      name.textContent = String(recipe.name || 'untitled dish');

      const verdict = document.createElement('span');
      verdict.className = 'recipe__verdict';
      verdict.textContent = String(recipe.verdict || 'saved dish');

      const stars = document.createElement('span');
      stars.className = 'recipe__stars';
      const rating = Math.max(0, Math.min(5, Math.round(Number(recipe.stars) || 0)));
      stars.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);

      li.append(name, verdict, stars);
      bookEl.append(li);
    });

    if (statsEl) {
      const ratings = recipes.map(r => Math.max(0, Math.min(5, Math.round(Number(r.stars) || 0))));
      statsEl.textContent = recipes.length
        ? `${recipes.length} dish${recipes.length === 1 ? '' : 'es'} cooked · best ${Math.max(...ratings)}★`
        : 'no dishes yet.';
    }

    if (badgesEl) {
      badgesEl.textContent = '';
      const any = fn => recipes.some(fn);
      const badges = [
        ['first dish', recipes.length >= 1],
        ['five dishes', recipes.length >= 5],
        ['chaos chef', any(r => Number(r.chaos) >= 9)],
        ['sweet heat', any(r => (r.tags || []).includes('sweet-heat'))],
        ['chilly certified', any(r => (r.tags || []).includes('chilly'))],
        ["rabbit's favourite", any(r => Math.round(Number(r.stars) || 0) >= 5)],
      ];

      badges.forEach(([labelText, earned]) => {
        const badge = document.createElement('span');
        badge.className = 'badge' + (earned ? ' is-earned' : '');
        badge.textContent = labelText;
        badgesEl.append(badge);
      });
    }

    if (emptyEl) emptyEl.hidden = recipes.length > 0;
    if (recipeMore) recipeMore.textContent = recipes.length > 3 ? `showing the latest three · ${recipes.length} saved` : '';
  };

  const saveRecipe = recipe => {
    recipes.unshift(recipe);
    recipes = recipes.slice(0, 12);
    store.set(KEY, JSON.stringify(recipes));
    renderBook();
  };

  const dishName = (picked, stars) => {
    const base = picked.find(p => p.group === 'base');
    const addon = picked.find(p => p.group === 'addon');
    const sauce = picked.find(p => p.group === 'sauce');
    const masala = picked.find(p => p.group === 'masala');
    const method = picked.find(p => p.group === 'method');
    const hero = addon?.label || sauce?.label || masala?.label || '';
    const chaos = picked.reduce((sum, p) => sum + (p.chaos || 0), 0);
    const prefix = chaos >= 9 ? 'Unhinged' : chaos >= 7 ? '2 AM' : stars >= 4 ? "Chef's" : 'Suspicious';
    const style = method?.id === 'airfryer' ? 'Crispy' : method?.id === 'microwave' ? 'Express' : method?.id === 'jugaad' ? 'Jugaad' : stars >= 4 ? 'Deluxe' : 'Special';
    const cap = word => word.replace(/\b\w/g, c => c.toUpperCase());
    return `${prefix} ${hero ? cap(hero) + ' ' : ''}${cap(base?.label || 'mystery')} ${style}`;
  };

  const judge = () => {
    const picked = allChosen();
    const has = id => picked.some(p => p.id === id);
    const base = picked.find(p => p.group === 'base');
    const method = picked.find(p => p.group === 'method');
    const topping = picked.find(p => p.group === 'topping');
    if (!base || !method) return;

    let bonus = 0;
    if (has('potato') && has('chilli') && has('ketchup')) bonus += 3;
    if (has('maggi') && has('cheese')) bonus += 2;
    if (has('bread') && has('cheese')) bonus += 1;
    if (has('rice') && has('butter')) bonus += 1;
    if (has('chocolate') && has('chilli')) bonus -= 1;
    if (has('chocolate') && has('onion')) bonus -= 3;
    if (has('sugar') && has('schezwan')) bonus -= 2;

    const spice = Math.min(10, 1 + picked.reduce((sum, p) => sum + (p.spice || 0), 0));
    const comfort = Math.min(10, picked.reduce((sum, p) => sum + (p.comfort || 0), 0) + (has('butter') || has('cheese') ? 1 : 0));
    const chaos = Math.min(10, 2 + picked.filter(p => p.chaos).length + (method.id === 'jugaad' ? 3 : method.id === 'microwave' ? 1 : 0) + (has('chocolate') ? 2 : 0));
    const looks = Math.min(10, (topping ? 3 : 0) + (method.id === 'airfryer' ? 2 : 0) + (base.id === 'bread' ? 1 : 0) + Math.round(rand(0, 2)));
    const overall = Math.max(1, Math.min(10, (spice + comfort + chaos + looks) / 4 + 1.5 + bonus * .5));
    const full = Math.max(1, Math.min(5, Math.round(overall / 2 + .5)));
    const verdict = VERDICTS[full];

    let review;
    if (has('potato') && has('chilli') && has('ketchup')) review = 'this is chilly potato with extra steps. i respect it. 10/10.';
    else if (has('chocolate') && has('onion') && full <= 2) review = 'you are banned from the kitchen.';
    else if (has('chocolate') && has('chilli')) review = 'bold. probably illegal. the rabbit cried.';
    else if (has('maggi') && has('cheese')) review = "chef's kiss. this is the national dish of 2 AM.";
    else if (has('bread') && has('chocolate')) review = "that's a sandwich in denial.";
    else {
      const opener = pick(full >= 4 ? OPENERS_GOOD : full === 3 ? OPENERS_MID : OPENERS_BAD);
      const callout = pick(picked.filter(p => p.group !== 'method'));
      review = `${opener} ${callout ? NOTES[callout.id] || '' : ''} ${NOTES[method.id] || ''} ${pick(full >= 4 ? CLOSERS_GOOD : full === 3 ? CLOSERS_MID : CLOSERS_BAD)}`
        .replace(/\s+/g, ' ')
        .trim();
    }

    const name = dishName(picked, full);
    if (dishEl) dishEl.textContent = name;
    if (starsEl) starsEl.textContent = '★'.repeat(full) + '☆'.repeat(5 - full);
    if (verdictEl) verdictEl.textContent = verdict;
    if (secretEl) secretEl.hidden = bonus < 3;
    if (plateFood) {
      plateFood.innerHTML = drawnIds(picked)
        .slice(0, 3)
        .map((id, i) => `<svg x="${42 + i * 36}" y="46" width="48" height="48" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${id}"/></svg>`)
        .join('');
    }
    announce(`${name}. ${verdict}. ${full} out of 5 stars.`);
    typeText(reviewEl, review, 12);
    if (tipEl) tipEl.textContent = pick(TIPS);
    if (result) result.hidden = false;
    if (placeholder) placeholder.hidden = true;

    if (metersEl) {
      metersEl.textContent = '';
      [['spice', spice], ['comfort', comfort], ['chaos', chaos], ['looks', looks]].forEach(([label, value]) => {
        const row = document.createElement('div');
        row.className = 'kitchen__meter';
        const nameEl = document.createElement('span');
        nameEl.append(document.createTextNode(label + ' '));
        const num = document.createElement('b');
        num.textContent = value;
        nameEl.append(num);
        const bar = document.createElement('span');
        bar.className = 'kitchen__meter-bar';
        const meterFill = document.createElement('span');
        meterFill.className = 'kitchen__meter-fill';
        bar.append(meterFill);
        row.append(nameEl, bar);
        metersEl.append(row);
        window.requestAnimationFrame(() => { meterFill.style.width = `${value * 10}%`; });
      });
    }

    const tags = [];
    if (has('potato') && has('chilli') && has('ketchup')) tags.push('chilly');
    if (has('chocolate') && has('chilli')) tags.push('sweet-heat');
    if (has('cheese')) tags.push('cheese');

    saveRecipe({ name, stars: full, verdict, emoji: base.emoji || '🍽️', chaos, tags });
  };

  if (cookBtn) {
    cookBtn.addEventListener('click', () => {
      if (cookBtn.disabled || cooking) return;
      cooking = true;
      const token = ++cookToken;
      cookBtn.disabled = true;
      cookBtn.textContent = 'cooking…';
      kitchen.classList.add('is-cooking');
      if (pan) pan.classList.add('is-cooking');
      sfx.sizzle();
      window.setTimeout(() => {
        kitchen.classList.remove('is-cooking');
        if (pan) pan.classList.remove('is-cooking');
        cooking = false;
        cookBtn.textContent = 'cook it';
        updatePan();

        if (token !== cookToken) return;

        const dialog = cookBtn.closest('dialog');
        if (!dialog || !dialog.open) return;

        judge();
        sfx.sparkle();
        dialog.dispatchEvent(new CustomEvent('scene', { detail: { name: 'result' } }));
        window.requestAnimationFrame(() => result?.focus({ preventScroll: true }));
      }, 1300);
    });
  }

  $('#gift-kitchen')?.addEventListener('close', () => { cookToken++; });

  try { renderBook(); } catch { /* keep the rest of the site alive */ }
  updatePan();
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
      toggle.textContent = been.has(place.id) ? 'been there ✓' : 'been there';
      toggle.setAttribute('aria-pressed', String(been.has(place.id)));
      toggle.setAttribute('aria-label', `I have been to ${place.name}`);
      toggle.addEventListener('click', () => {
        if (been.has(place.id)) been.delete(place.id);
        else been.add(place.id);
        toggle.setAttribute('aria-pressed', String(been.has(place.id)));
        toggle.textContent = been.has(place.id) ? 'been there ✓' : 'been there';
        save();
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

  const skip = $('#delhi-skip');
  if (skip) {
    skip.addEventListener('click', () => {
      document.getElementById('gift-delhi')?.dispatchEvent(new CustomEvent('scene', { detail: { name: 'vibes' } }));
      sfx.blip();
    });
  }

  btn.addEventListener('click', () => { renderResult(); sfx.sparkle(); });

  renderList();
  renderVibes();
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
    fill.style.width = '3%';

    timers.forEach(window.clearTimeout);
    timers = steps.map((value, index) => window.setTimeout(() => {
      progress.textContent = value < 100 ? `locating your final gift… ${value}%` : 'downloading 1 (one) song… 100%';
      fill.style.width = value + '%';
      if (value === 100) {
        timers.push(window.setTimeout(() => {
          loading.hidden = true;
          video.hidden = false;
          frame.src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0';
          sfx.sparkle();
        }, 500));
      }
    }, 220 + index * 300));
  });

  dialog.addEventListener('close', () => {
    timers.forEach(window.clearTimeout);
    timers = [];
    frame.src = 'about:blank';
  });
})();

/* ---------- the scene pager (phones only) ---------- */
(() => {
  const isPhone = () => window.matchMedia('(max-width: 680px)').matches;

  for (const host of $$('[data-scenes]')) {
    const dialog = host.closest('dialog');
    if (!dialog) continue;
    const scenes = $$(':scope > .scene', host);
    if (scenes.length < 2) continue;

    const pager = document.createElement('div');
    pager.className = 'pager';
    pager.hidden = true;
    pager.innerHTML = `
      <button class="pager__btn" type="button" data-dir="-1" aria-label="Previous page">‹</button>
      <span class="pager__count" aria-live="polite">1 / ${scenes.length}</span>
      <button class="pager__btn" type="button" data-dir="1" aria-label="Next page">›</button>
    `;

    const foot = dialog.querySelector('.gift-dialog__foot');
    if (foot) foot.before(pager);
    else dialog.querySelector('.gift-dialog__panel')?.append(pager);

    const count = pager.querySelector('.pager__count');
    const buttons = $$('.pager__btn', pager);
    let index = 0;

    const update = () => {
      scenes.forEach((scene, i) => scene.classList.toggle('is-active', i === index));
      count.textContent = `${index + 1} / ${scenes.length}`;
      buttons[0].disabled = index === 0;
      buttons[1].disabled = index === scenes.length - 1;
      pager.hidden = !isPhone();
    };

    for (const button of buttons) {
      button.addEventListener('click', () => {
        const nextIndex = Math.max(0, Math.min(scenes.length - 1, index + Number(button.dataset.dir)));
        if (nextIndex === index) return;
        index = nextIndex;
        update();
        sfx.blip();
      });
    }

    dialog.addEventListener('scene', event => {
      const detail = event.detail || {};
      const at = typeof detail.index === 'number'
        ? detail.index
        : scenes.findIndex(scene => scene.dataset.scene === detail.name);
      if (at < 0) return;
      index = Math.max(0, Math.min(scenes.length - 1, at));
      update();
    });

    dialog.addEventListener('close', () => { index = 0; update(); });
    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(() => { resizeFrame = 0; update(); });
    });
    update();
  }
})();

/* ---------- the rabbit hunt ---------- */
(() => {
  const TOTAL = 10;
  const KEY = 'kashvi-rabbits';
  let found = new Set();
  try { found = new Set(JSON.parse(store.get(KEY) || '[]')); } catch { found = new Set(); }

  const counter = $('#rabbit-count');
  const positions = ['pos-a', 'pos-b', 'pos-c', 'pos-d'];

  const sync = () => {
    if (!counter) return;
    counter.textContent = `🐰 ${found.size}/${TOTAL}`;
    const done = found.size >= TOTAL;
    counter.classList.toggle('is-complete', done);
    counter.setAttribute('aria-label', done ? 'All rabbits found. Open your secret.' : `${found.size} of ${TOTAL} hidden rabbits found`);
  };

  const addRabbit = (host, id, posClass) => {
    if (!host) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hidden-rabbit ${posClass}`;
    btn.dataset.rabbit = id;
    btn.setAttribute('aria-label', 'Found a hidden rabbit');
    btn.textContent = '🐰';
    if (found.has(id)) btn.classList.add('is-found');
    btn.addEventListener('click', () => {
      if (found.has(id)) return;
      found.add(id);
      store.set(KEY, JSON.stringify([...found]));
      btn.classList.add('is-found');
      sfx.sparkle();
      burstConfetti(10);
      sync();
      announce(found.size >= TOTAL ? 'all ten rabbits found. the shelf has a secret for you.' : `${found.size} of ${TOTAL} rabbits found.`);
    });
    host.append(btn);
  };

  ['roast', 'court', 'game', 'katrina', 'kit', 'playlist', 'notes', 'kitchen', 'delhi'].forEach((id, index) => {
    addRabbit(document.querySelector(`#gift-${id} .gift-dialog__panel`), id, positions[index % positions.length]);
  });
  addRabbit(document.querySelector('.hero__art'), 'hero', 'pos-hero');

  if (counter) {
    counter.addEventListener('click', () => {
      if (found.size < TOTAL) {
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
    ['okay. FINE.', 'open it.'],
  ];

  let count = 0;

  card.addEventListener('click', () => {
    if (card.classList.contains('is-revealed')) {
      document.getElementById('tease-open')?.click();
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
        window.setTimeout(() => document.getElementById('tease-open')?.click(), 500);
      }
    }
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

/* ---------- the cake ---------- */
(() => {
  const stage = $('#cake-stage');
  const cake = $('#cake');
  const rabbit = $('#cake-rabbit');
  const plate = $('#cake-plate');
  const line = $('#cake-line');
  const blowBtn = $('#cake-blow');
  const replayBtn = $('#cake-replay');
  if (!stage || !cake || !rabbit || !blowBtn) return;

  let state = 'idle';
  let blows = 0;
  let timers = [];

  const later = (fn, ms) => timers.push(window.setTimeout(fn, ms));
  const say = text => { if (line) line.textContent = text; };

  const crumbs = () => {
    if (prefersReducedMotion()) return;
    for (let i = 0; i < 5; i++) {
      const crumb = document.createElement('span');
      crumb.className = 'crumb';
      crumb.style.setProperty('--cx', rand(-80, 80).toFixed(0) + 'px');
      crumb.style.setProperty('--cy', rand(-60, -10).toFixed(0) + 'px');
      stage.append(crumb);
      window.setTimeout(() => crumb.remove(), 800);
    }
  };

  const reset = () => {
    timers.forEach(window.clearTimeout);
    timers = [];
    state = 'idle';
    blows = 0;
    cake.dataset.bites = '0';
    cake.classList.remove('is-puffed', 'is-out');
    rabbit.classList.remove('is-in', 'is-hopping', 'is-eating', 'has-slice');
    plate.classList.remove('is-shown');
    blowBtn.hidden = false;
    blowBtn.disabled = false;
    blowBtn.textContent = 'blow the candle';
    if (replayBtn) replayBtn.hidden = true;
    say('make a wish. then blow the candle.');
  };

  const eat = () => {
    rabbit.classList.add('is-eating');
    say('the rabbit is eating your cake.');

    for (let bite = 1; bite <= 4; bite++) {
      later(() => {
        cake.dataset.bites = String(bite);
        crumbs();
        sfx.chomp();
      }, bite * 380);
    }

    later(() => {
      rabbit.classList.remove('is-eating', 'is-in');
      say('…okay. it is gone.');
    }, 4 * 380 + 500);

    later(() => {
      rabbit.classList.add('is-in', 'has-slice');
      say('one piece left. for you.');
      sfx.hop();
    }, 4 * 380 + 1700);

    later(() => {
      rabbit.classList.remove('has-slice');
      plate.classList.add('is-shown');
      say('happy birthday. do not tell the rabbit.');
      sfx.sparkle();
      if (replayBtn) replayBtn.hidden = false;
      state = 'done';
    }, 4 * 380 + 2900);
  };

  const wish = () => {
    state = 'wishing';
    cake.classList.add('is-out');
    say('wish saved. the rabbit will not tell.');
    sfx.sparkle();

    later(() => {
      rabbit.classList.add('is-in', 'is-hopping');
      say('wait. what is that.');
      sfx.hop();
    }, 900);

    later(() => {
      rabbit.classList.remove('is-hopping');
      eat();
    }, 1900);
  };

  blowBtn.addEventListener('click', () => {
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
  });

  if (replayBtn) replayBtn.addEventListener('click', reset);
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
  const moodsEl = $('#reply-moods');
  if (!textEl || !makeBtn || !canvasEl) return;

  const KEY = 'kashvi-reply';
  let draft = { text: '', mood: 'happy' };
  try { draft = { ...draft, ...JSON.parse(store.get(KEY) || '{}') }; } catch { /* ignore */ }

  let replyUrl = null;
  textEl.value = draft.text || '';

  const moodButtons = moodsEl ? $$('.chip', moodsEl) : [];
  const setMood = mood => moodButtons.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.mood === mood)));
  setMood(draft.mood);

  const saveDraft = () => {
    const mood = moodButtons.find(chip => chip.getAttribute('aria-pressed') === 'true')?.dataset.mood || 'happy';
    store.set(KEY, JSON.stringify({ text: textEl.value, mood }));
  };

  textEl.addEventListener('input', saveDraft);
  for (const chip of moodButtons) {
    chip.addEventListener('click', () => { setMood(chip.dataset.mood); saveDraft(); });
  }

  const wrap = (g, text, maxW) => {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  };

  const generate = async () => {
    const note = textEl.value.trim();
    if (!note) {
      status.textContent = 'write something first, genius.';
      textEl.focus();
      return;
    }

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

    g.font = '700 40px Fraunces, Georgia, serif';
    g.fillStyle = '#3A2D55';
    wrap(g, note, W - 420).slice(0, 15).forEach((line, i) => g.fillText(line, 72, 236 + i * 58));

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
    g.lineWidth = 4;
    g.strokeStyle = '#3A2D55';
    g.fillStyle = '#F5EFFF';
    g.beginPath(); g.ellipse(-24, -44, 12, 30, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(24, -44, 12, 30, 0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 42, 36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#3A2D55';
    g.beginPath(); g.arc(-14, -6, 4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(14, -6, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#E88BB0';
    g.beginPath(); g.moveTo(0, 6); g.lineTo(-6, 14); g.lineTo(6, 14); g.closePath(); g.fill();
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
      return;
    }

    if (replyUrl) URL.revokeObjectURL(replyUrl);
    replyUrl = URL.createObjectURL(blob);

    if (downloadEl) {
      downloadEl.href = replyUrl;
      const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.userAgent.includes('Mac') && 'ontouchend' in document);
      if (isIOS) downloadEl.setAttribute('target', '_blank');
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
    afterEl.hidden = false;
    textEl.hidden = true;
    if (moodsEl) moodsEl.hidden = true;
    makeBtn.hidden = true;
    if (hint) hint.hidden = true;
    status.textContent = '';
    sfx.sparkle();
  };

  makeBtn.addEventListener('click', generate);

  if (againBtn) {
    againBtn.addEventListener('click', () => {
      canvasEl.hidden = true;
      afterEl.hidden = true;
      textEl.hidden = false;
      if (moodsEl) moodsEl.hidden = false;
      makeBtn.hidden = false;
      if (hint) hint.hidden = false;
      textEl.focus();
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

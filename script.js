'use strict';

/* ---------- tiny helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const rand = (min, max) => Math.random() * (max - min) + min;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* private mode, whatever */ }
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
    btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  };

  btn.addEventListener('click', () => {
    sfx.toggle();
    sync();
    if (!sfx.isMuted()) sfx.pop();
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
    toggle.setAttribute('aria-label', on ? 'Switch to day mode' : 'Switch to 2 AM mode');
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
  const layer = document.querySelector('dialog[open] .confetti-layer') || $('#confetti-layer');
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
  if (!btn || !bubble) return;

  const lines = [
    'i am taller than her. i am a drawing.',
    'she stays up late. i respect it.',
    "chilly potato? don't mind if i do.",
    'this is a lot of lavender. perfect.',
    'nine gifts. i wrapped all of them. badly.',
    'delhi traffic could never catch me. i hop.',
    'i was told there would be carrots.',
    'katrina would love this shelf.',
  ];
  let i = 0;

  btn.addEventListener('click', () => {
    bubble.textContent = lines[i % lines.length];
    i++;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    sfx.pop();
  });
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

  const regular = gifts.filter(g => !g.classList.contains('gift--final'));
  const total = regular.length;
  const dialogFor = id => document.getElementById('gift-' + id);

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
    finalGift.disabled = !unlocked;
    finalGift.classList.toggle('is-locked', !unlocked);
    finalHint.textContent = unlocked ? 'unlocked. open it.' : 'unlocks when the other eight are open';
  };

  const openGift = id => {
    if (id === 'letter' && finalGift.disabled) return;
    const dialog = dialogFor(id);
    if (!dialog) return;

    dialog.showModal();
    if (!opened.has(id)) {
      opened.add(id);
      store.set(KEY, JSON.stringify([...opened]));
      sfx.unwrap();
    }
    update();
    window.dispatchEvent(new Event('resize')); // the game canvas sizes itself when visible
  };

  gifts.forEach(gift => gift.addEventListener('click', () => openGift(gift.dataset.gift)));

  $$('.gift-dialog').forEach(dialog => {
    dialog.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => dialog.close());
    });

    // click the backdrop to close
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });

    const next = dialog.querySelector('[data-next]');
    if (next) {
      next.addEventListener('click', () => {
        const current = dialog.id.replace('gift-', '');
        const ids = gifts.map(g => g.dataset.gift);
        const start = ids.indexOf(current);
        const ordered = [...ids.slice(start + 1), ...ids.slice(0, start + 1)];
        const nextId = ordered.find(id => {
          if (id === 'letter') return !finalGift.disabled && !opened.has('letter');
          return !opened.has(id);
        });
        dialog.close();
        if (nextId) window.setTimeout(() => openGift(nextId), 240);
      });
    }
  });

  update();
})();

/* ---------- roast dispenser ---------- */
const ROASTS = [
  { text: 'You call me small. Bold, from someone who needs a running start for the top shelf.' },
  { text: "You're not short. You're just… concentrated." },
  { text: "The rabbit on this page is a drawing and it's still taller than you." },
  { text: 'Your height has a loading screen.' },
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
  { text: "One day you'll grow. Emotionally, I mean. Probably." },
  { text: "I asked the rabbit to roast you. The rabbit said you're his favourite. Traitor." },
  { text: 'Your Spotify Wrapped is one song looping and you call it a personality.' },
  { text: 'You\'re five-foot-something, and the "something" is doing a lot of heavy lifting.' },
  { text: "You're the human version of a chatpata song stuck in my head. In a good way.", sweet: true },
  { text: "You're the friend who remembers the tiny things. That's the real superpower.", sweet: true },
];

(() => {
  const btn = $('#roast-btn');
  const line = $('#roast-line');
  const count = $('#roast-count');
  if (!btn || !line) return;

  let served = 0;
  let last = -1;

  btn.addEventListener('click', () => {
    let idx;
    do { idx = Math.floor(Math.random() * ROASTS.length); } while (idx === last && ROASTS.length > 1);
    last = idx;

    const roast = ROASTS[idx];
    line.textContent = roast.text;
    line.classList.toggle('roast-line--sweet', Boolean(roast.sweet));
    line.classList.remove('pop');
    void line.offsetWidth;
    line.classList.add('pop');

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
    btn.style.left = rand(pad, maxX).toFixed(0) + 'px';
    btn.style.top = rand(pad, maxY).toFixed(0) + 'px';
    btn.style.transform = 'none';
  };

  const verdict = () => {
    btn.hidden = true;
    log.hidden = true;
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

  const DURATION = 30;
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
  let score = 0;
  let timeLeft = DURATION;
  let elapsed = 0;
  let spawnIn = 0;
  let playing = false;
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
  }

  function resize() {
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

  const spawnParticles = (x, y, color) => {
    for (let i = 0; i < 6; i++) {
      particles.push({ x, y, vx: rand(-90, 90), vy: rand(-140, -20), life: 1, color });
    }
  };

  function loop(ts) {
    const dt = Math.min((ts - lastTs) / 1000, .05);
    lastTs = ts;

    elapsed += dt;
    timeLeft -= dt;
    if (hudTime) hudTime.textContent = Math.max(0, Math.ceil(timeLeft));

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
        score = Math.max(0, score + item.type.points);
        if (hudScore) {
          hudScore.textContent = score;
          hudScore.classList.remove('pop');
          void hudScore.offsetWidth;
          hudScore.classList.add('pop');
        }
        addFloat(item.x, item.y - 14, item.type);
        spawnParticles(item.x, item.y, item.type.color);
        sfx.catch(item.type.points);
        return false;
      }
      return item.y < H + 34;
    });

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

    render();

    if (timeLeft <= 0) {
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
    score = 0;
    timeLeft = DURATION;
    elapsed = 0;
    spawnIn = 0;
    items = [];
    floats = [];
    particles = [];
    if (hudScore) hudScore.textContent = '0';
    if (hudTime) hudTime.textContent = String(DURATION);
    overlay.hidden = true;
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const end = () => {
    playing = false;
    if (score > best) {
      best = score;
      store.set('kashvi-best', String(best));
      if (bestEl) bestEl.textContent = best;
    }
    overlayTitle.textContent = titleFor(score);
    overlayText.textContent = `You scored ${score} point${score === 1 ? '' : 's'} of chaos. Your best: ${best}.`;
    startBtn.textContent = 'play again';
    overlay.hidden = false;
    render();
    sfx.chime();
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

  const gameDialog = canvas.closest('dialog');
  const resetRound = () => {
    playing = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    items = [];
    floats = [];
    particles = [];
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
  { title: 'Kala Chashma', movie: 'Baar Baar Dekho', spice: 5 },
  { title: 'Badtameez Dil', movie: 'Yeh Jawaani Hai Deewani', spice: 5 },
  { title: 'Nachde Ne Saare', movie: 'Baar Baar Dekho', spice: 5 },
  { title: 'Chikni Chameli', movie: 'Agneepath', spice: 5 },
  { title: 'Gallan Goodiyaan', movie: 'Dil Dhadakne Do', spice: 4 },
  { title: 'London Thumakda', movie: 'Queen', spice: 4 },
  { title: 'Chammak Challo', movie: 'Ra.One', spice: 4 },
  { title: 'Sadi Gali', movie: 'Tanu Weds Manu', spice: 4 },
  { title: 'Tum Se Hi', movie: 'Jab We Met', spice: 2 },
];

(() => {
  const list = $('#song-list');
  if (!list) return;

  for (const song of SONGS) {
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
    link.textContent = 'play ↗';

    li.append(meta, spice, link);
    list.append(li);
  }
})();

/* ---------- katrina booth ---------- */
(() => {
  const btn = $('#katrina-btn');
  const stage = $('#katrina-stage');
  const film = $('#katrina-film');
  const caption = $('#katrina-caption');
  const petals = $('#katrina-petals');
  if (!btn || !stage) return;

  const FILMS = [
    'Chilly Potato Ki Jawaani',
    'Namastey Delhi',
    '2 AM: Ek Prem Kahani',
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

  btn.addEventListener('click', () => {
    let idx;
    do { idx = Math.floor(Math.random() * FILMS.length); } while (idx === lastFilm && FILMS.length > 1);
    lastFilm = idx;

    film.textContent = `in “${FILMS[idx]}”`;
    caption.textContent = pick(SCENES);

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
})();

/* ---------- 2 AM kit: focus timer ---------- */
(() => {
  const display = $('#timer-display');
  const modeEl = $('#timer-mode');
  const toggle = $('#timer-toggle');
  const reset = $('#timer-reset');
  const ring = $('#timer-progress');
  const hint = $('#timer-hint');
  if (!display || !ring) return;

  const FOCUS = 25 * 60;
  const BREAK = 5 * 60;
  const RADIUS = 52;
  const CIRC = 2 * Math.PI * RADIUS;

  ring.style.strokeDasharray = String(CIRC);

  let mode = 'focus';
  let total = FOCUS;
  let remaining = FOCUS;
  let ticking = false;
  let interval = null;

  const render = () => {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    display.textContent = `${m}:${String(s).padStart(2, '0')}`;
    modeEl.textContent = mode;
    ring.style.strokeDashoffset = String(CIRC * (1 - remaining / total));
    toggle.textContent = ticking ? 'pause' : `start ${mode}`;
  };

  const setMode = next => {
    mode = next;
    total = mode === 'focus' ? FOCUS : BREAK;
    remaining = total;
    render();
  };

  const tick = () => {
    remaining--;
    if (remaining <= 0) {
      const finished = mode;
      window.clearInterval(interval);
      interval = null;
      ticking = false;
      setMode(finished === 'focus' ? 'break' : 'focus');
      hint.textContent = finished === 'focus'
        ? 'focus done. stretch, drink water. hit start when you want the break.'
        : 'break over. hit start for another round.';
      sfx.chime();
      return;
    }
    render();
  };

  toggle.addEventListener('click', () => {
    ticking = !ticking;
    if (ticking) {
      interval = window.setInterval(tick, 1000);
      sfx.blip();
    } else {
      window.clearInterval(interval);
    }
    render();
  });

  reset.addEventListener('click', () => {
    ticking = false;
    window.clearInterval(interval);
    hint.textContent = '25 min focus · 5 min break · rabbit supervises.';
    setMode('focus');
  });

  render();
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

  const save = () => store.set(KEY, JSON.stringify(todos));

  const render = () => {
    list.textContent = '';
    todos.forEach((todo, index) => {
      const li = document.createElement('li');
      li.className = 'todo' + (todo.done ? ' is-done' : '');

      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'todo__label';
      label.textContent = todo.text;
      label.setAttribute('aria-pressed', String(todo.done));
      label.addEventListener('click', () => {
        todos[index].done = !todos[index].done;
        save();
        render();
        sfx.pop();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'todo__delete';
      del.setAttribute('aria-label', `Delete ${todo.text}`);
      del.textContent = '✕';
      del.addEventListener('click', () => {
        todos.splice(index, 1);
        save();
        render();
      });

      li.append(label, del);
      list.append(li);
    });
    empty.hidden = todos.length > 0;
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    todos.push({ text, done: false });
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

/* ---------- coupons ---------- */
(() => {
  const coupons = $$('.coupon');
  if (!coupons.length) return;

  let claimed = [];
  try { claimed = JSON.parse(store.get('kashvi-coupons') || '[]'); } catch { claimed = []; }
  const claimedSet = new Set(Array.isArray(claimed) ? claimed : []);

  for (const coupon of coupons) {
    const id = coupon.dataset.id;

    if (claimedSet.has(id)) {
      coupon.classList.add('is-claimed');
      coupon.setAttribute('aria-pressed', 'true');
      coupon.setAttribute('aria-disabled', 'true');
    }

    coupon.addEventListener('click', () => {
      if (claimedSet.has(id)) return;
      claimedSet.add(id);
      coupon.classList.add('is-claimed');
      coupon.setAttribute('aria-pressed', 'true');
      coupon.setAttribute('aria-disabled', 'true');
      store.set('kashvi-coupons', JSON.stringify([...claimedSet]));
      sfx.pop();
    });
  }
})();

/* ---------- open-when notes ---------- */
(() => {
  $$('.note').forEach((note, index) => {
    const toggle = note.querySelector('.note__toggle');
    const body = note.querySelector('.note__body');
    if (!toggle || !body) return;

    body.id = body.id || `note-body-${index + 1}`;
    toggle.setAttribute('aria-controls', body.id);
    body.inert = true;

    toggle.addEventListener('click', () => {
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
  });
})();

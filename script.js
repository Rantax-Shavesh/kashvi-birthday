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

const CONFETTI_BITS = ['💜', '🥔', '⭐', '🌸', '🐰', '✨'];

function burstConfetti(count = 30) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = $('#confetti-layer');
  if (!layer) return;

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
    icon.textContent = on ? '☀️' : '🌙';
    label.textContent = on ? 'day mode' : '2 AM mode';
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
    'pssst. scroll down. there is a game.',
    'delhi traffic could never catch me. i hop.',
    'i was told there would be carrots.',
  ];
  let i = 0;

  btn.addEventListener('click', () => {
    bubble.textContent = lines[i % lines.length];
    i++;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  });
})();

/* ---------- roast dispenser ---------- */
const ROASTS = [
  { text: 'You call me small, but you need a step stool to reach the top shelf of your own life.' },
  { text: "You're not short. You're just… concentrated." },
  { text: "The rabbit on this page is a drawing and it's still taller than you." },
  { text: 'Your height has a loading screen.' },
  { text: 'You at 2 AM: "one more reel". You at 9 AM: a documentary about regret.' },
  { text: 'Your sleep schedule is a horror movie with a laugh track.' },
  { text: 'Your blood type is chilly potato.' },
  { text: "You'd fight a crowd for chilly potato. And lose. Because you're small. Two jokes, one line." },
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
  { text: 'I asked the rabbit to roast you. The rabbit said the Delhi sun already did.' },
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
    burstConfetti(24);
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
  let score = 0;
  let timeLeft = DURATION;
  let elapsed = 0;
  let spawnIn = 0;
  let playing = false;
  let lastTs = 0;
  let best = Number(store.get('kashvi-best') || 0);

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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = rect.width;
    H = rect.height;
    rabbitX = Math.min(Math.max(rabbitX || W / 2, 30), W - 30);
    targetX = Math.min(Math.max(targetX || W / 2, 30), W - 30);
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
        if (hudScore) hudScore.textContent = score;
        addFloat(item.x, item.y - 14, item.type);
        return false;
      }
      return item.y < H + 34;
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
    requestAnimationFrame(loop);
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
    if (hudScore) hudScore.textContent = '0';
    if (hudTime) hudTime.textContent = String(DURATION);
    overlay.hidden = true;
    lastTs = performance.now();
    requestAnimationFrame(loop);
  };

  const end = () => {
    playing = false;
    if (score > best) {
      best = score;
      store.set('kashvi-best', String(best));
      if (bestEl) bestEl.textContent = best;
    }
    overlayTitle.textContent = titleFor(score);
    overlayText.textContent = `You caught ${score} point${score === 1 ? '' : 's'} of chaos. Best so far: ${best}.`;
    startBtn.textContent = 'play again';
    overlay.hidden = false;
    render();
  };

  const moveTo = clientX => {
    const rect = canvas.getBoundingClientRect();
    targetX = clientX - rect.left;
  };

  canvas.addEventListener('pointermove', e => moveTo(e.clientX));
  canvas.addEventListener('pointerdown', e => moveTo(e.clientX));

  window.addEventListener('keydown', e => {
    if (!playing) return;
    if (e.key === 'ArrowLeft') { targetX -= 48; e.preventDefault(); }
    if (e.key === 'ArrowRight') { targetX += 48; e.preventDefault(); }
  });

  window.addEventListener('resize', resize);
  startBtn.addEventListener('click', start);

  resize();
})();

/* ---------- playlist ---------- */
const SONGS = [
  { title: 'Kala Chashma', movie: 'Baar Baar Dekho', spice: 5 },
  { title: 'Badtameez Dil', movie: 'Yeh Jawaani Hai Deewani', spice: 5 },
  { title: 'Nachde Ne Saare', movie: 'Baar Baar Dekho', spice: 5 },
  { title: 'Gallan Goodiyaan', movie: 'Dil Dhadakne Do', spice: 4 },
  { title: 'London Thumakda', movie: 'Queen', spice: 4 },
  { title: 'Chammak Challo', movie: 'Ra.One', spice: 4 },
  { title: 'Sadi Gali', movie: 'Tanu Weds Manu', spice: 4 },
  { title: 'Kesariya', movie: 'Brahmastra', spice: 3 },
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
    }

    coupon.addEventListener('click', () => {
      if (claimedSet.has(id)) return;
      claimedSet.add(id);
      coupon.classList.add('is-claimed');
      coupon.setAttribute('aria-pressed', 'true');
      store.set('kashvi-coupons', JSON.stringify([...claimedSet]));
    });
  }
})();

/* ---------- open-when notes ---------- */
(() => {
  for (const toggle of $$('.note__toggle')) {
    toggle.addEventListener('click', () => {
      const note = toggle.closest('.note');
      const open = note.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }
})();

/* ---------- the last button ---------- */
(() => {
  const btn = $('#confetti-btn');
  const line = $('#final-line');
  if (!btn || !line) return;

  btn.addEventListener('click', () => {
    burstConfetti(36);
    line.hidden = false;
    line.classList.remove('pop');
    void line.offsetWidth;
    line.classList.add('pop');
    btn.textContent = 'again? okay 🐰';
  });
})();

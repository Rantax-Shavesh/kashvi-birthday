/* kitchen.js - the kitchen gift.
   Renders its own markup into #kitchen-root and owns every kitchen behaviour.
   Loaded after script.js (both defer), so it can use the shared helpers:
   $, $$, rand, pick, prefersReducedMotion, announce, typeText, store and sfx. */
(() => {
  'use strict';

  const root = document.getElementById('kitchen-root');
  if (!root) return;

  const init = () => {
    if (!root.dataset.rendered) {
      root.innerHTML = `
        <div class="kitchen">
          <div class="kitchen__stage">
            <div class="kitchen__pan" id="kitchen-pan">
              <div class="kitchen__contents" id="kitchen-contents" aria-hidden="true"></div>
              <span class="kitchen__steam" aria-hidden="true">~ ~ ~</span>
            </div>
            <p id="kitchen-status" class="kitchen__status" aria-live="polite">the pan is empty. add something.</p>
          </div>

          <div class="kitchen__controls" data-scenes>
            <div class="scene">
              <div class="chip-group">
                <p class="chip-label">base <span class="chip-label__hint">pick one</span></p>
                <div class="chip-row" data-group="base"></div>
              </div>
              <div class="chip-group">
                <p class="chip-label">add-ons <span class="chip-label__hint">up to two</span></p>
                <div class="chip-row" data-group="addon"></div>
              </div>
            </div>

            <div class="scene">
              <div class="chip-group">
                <p class="chip-label">masala <span class="chip-label__hint">pick one</span></p>
                <div class="chip-row" data-group="masala"></div>
              </div>
              <div class="chip-group">
                <p class="chip-label">sauce <span class="chip-label__hint">pick one</span></p>
                <div class="chip-row" data-group="sauce"></div>
              </div>
              <div class="chip-group">
                <p class="chip-label">topping <span class="chip-label__hint">pick one</span></p>
                <div class="chip-row" data-group="topping"></div>
              </div>
            </div>

            <div class="scene">
              <div class="chip-group">
                <p class="chip-label">method <span class="chip-label__hint">pick one</span></p>
                <div class="chip-row" data-group="method"></div>
              </div>
              <button id="cook-btn" class="btn btn--primary" type="button" disabled>cook it</button>
            </div>

            <div class="scene" data-scene="result">
              <div id="kitchen-result" class="kitchen__result" tabindex="-1" hidden>
                <svg class="kitchen__plate" viewBox="0 0 200 120" aria-hidden="true">
                  <ellipse cx="100" cy="92" rx="74" ry="18" fill="#FFFDF8" stroke="#3A2D55" stroke-width="2.5" />
                  <ellipse cx="100" cy="88" rx="56" ry="12" fill="#F1E9FB" />
                  <g id="kitchen-plate-food"></g>
                  <g class="kitchen__plate-steam">
                    <path d="M86 54 q-6 -10 0 -18 q6 -8 0 -16" fill="none" stroke="#C9B2EA" stroke-width="2.5" stroke-linecap="round" />
                    <path d="M106 56 q-6 -10 0 -18 q6 -8 0 -16" fill="none" stroke="#C9B2EA" stroke-width="2.5" stroke-linecap="round" />
                  </g>
                </svg>
                <p id="kitchen-dish" class="kitchen__dish"></p>
                <p id="kitchen-stars" class="kitchen__stars"></p>
                <p id="kitchen-verdict" class="kitchen__verdict"></p>
                <p id="kitchen-secret" class="kitchen__secret" hidden>secret menu unlocked ✦</p>
                <div id="kitchen-meters" class="kitchen__meters"></div>
              </div>
              <p id="kitchen-placeholder" class="micro">nothing cooked yet. the pan is waiting.</p>
            </div>

            <div class="scene" data-scene="review">
              <div class="kitchen__review-wrap">
                <h3 class="kitchen__book-title">the rabbit's review</h3>
                <p id="kitchen-review" class="kitchen__review">cook something and i'll say it to your face.</p>
                <p id="kitchen-tip" class="kitchen__tip"></p>
              </div>
            </div>

            <div class="scene">
              <div class="kitchen__book-wrap">
                <h3 class="kitchen__book-title">your recipe book</h3>
                <p id="kitchen-stats" class="micro">no dishes yet.</p>
                <ul id="recipe-book" class="recipe-book"></ul>
                <p id="recipe-more" class="micro recipe-more"></p>
                <div id="kitchen-badges" class="badges" role="group" aria-label="Kitchen badges"></div>
                <p id="recipe-empty" class="micro">nothing saved yet. cook something questionable.</p>
              </div>
            </div>
          </div>
        </div>
      `;
      root.dataset.rendered = '1';
    }

    const kitchen = $('.kitchen', root);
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

    document.dispatchEvent(new Event('scenes:changed'));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();

/* kitchen.js - the kitchen gift, v3.
   A 60-90 second replayable cooking mini-game in six pages:
   prep · chop · cook · plate · verdict · book.

   Integration contract (do not break):
   - #gift-kitchen, .gift-dialog__panel and data-gift="kitchen" live in index.html.
   - script.js injects a hidden rabbit into #gift-kitchen .gift-dialog__panel.
   - the dialog receives CustomEvent('scene', { detail: { name } }) on page changes.
   - localStorage 'kashvi-recipes' keeps loading old entries (migrated, never throws).

   kitchen.js owns its markup, its sprite (injected once into a hidden <svg>)
   and its sounds (a local Web Audio helper, separate from script.js's sfx). */
(() => {
  'use strict';

  const root = document.getElementById('kitchen-root');
  if (!root) return;

  // effects must live inside the open <dialog>: showModal() puts it in the top layer,
  // and nothing outside the top layer can paint above it whatever its z-index.
  const fxLayer = () => root.closest('dialog[open]') || document.body;

  /* ---------- tiny local helpers ---------- */
  const q = (sel, el = document) => el.querySelector(sel);
  const qa = (sel, el = document) => [...el.querySelectorAll(sel)];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const rnd = (a, b) => Math.random() * (b - a) + a;
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pickOne = arr => arr[Math.floor(Math.random() * arr.length)];
  const storeGet = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const storeSet = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
  const reducedMotion = () => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  };
  const isMuted = () => storeGet('kashvi-muted') === '1';
  const cap = word => String(word || '').replace(/\b\w/g, c => c.toUpperCase());
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svgIcon = (id, cls = 'k-icon') =>
    `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#k-${id}"/></svg>`;

  /* ---------- palette (one hand-drawn style) ---------- */
  const K = {
    paper: '#F6E7CF', paper2: '#FBF3E4', paperLight: '#FDF7EC', paperShade: '#E8D3B2',
    ink: '#3A2D55', inkSoft: '#55456F',
    brass: '#C9973F', brassLight: '#E3BC6E', brassDeep: '#A9762A',
    mint: '#CDEBDD', mintDeep: '#A6D6C2',
    chilli: '#D96A8A', chilliDeep: '#B94A6C',
    lav: '#B9A7E0', lavDeep: '#9A85CC',
    cream: '#FFF9EC',
  };

  /* ---------- the sprite: every line of kitchen art, injected once ---------- */
  const SPRITE = `
<svg class="k-sprite" aria-hidden="true" focusable="false" width="0" height="0">
  <defs>
    <symbol id="k-maggi" viewBox="0 0 64 64">
      <g fill="none" stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="32" cy="50" rx="23" ry="7" fill="${K.mint}"/>
        <ellipse cx="32" cy="48" rx="18" ry="5" fill="${K.paper2}"/>
        <path d="M13 42c5-7 9 3 14-3s9 3 13-3 8 3 11-3" stroke="${K.brass}" stroke-width="4.5"/>
        <path d="M15 48c5-7 9 3 14-3s9 3 13-3 7 3 9-2" stroke="${K.brassDeep}" stroke-width="3.5"/>
        <path d="M22 32c3-5 6 1 9-3s6 1 9-3" stroke="${K.brassLight}" stroke-width="3"/>
      </g>
    </symbol>
    <symbol id="k-bread" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 52V29c0-9 6-15 14-15s14 6 14 15v23z" fill="${K.paper}"/>
        <path d="M18 29c0-9 6-15 14-15s14 6 14 15" fill="${K.brass}"/>
        <path d="M26 32v14M32 30v16M38 32v14" fill="none" stroke="${K.brassDeep}"/>
      </g>
    </symbol>
    <symbol id="k-rice" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 33c1-9 5-14 12-14s11 5 12 14" fill="${K.cream}"/>
        <path d="M14 33h36c0 12-8 19-18 19s-18-7-18-19z" fill="${K.mint}"/>
        <path d="M12 33h40" fill="none"/>
        <g fill="${K.paperShade}" stroke="none">
          <ellipse cx="26" cy="28" rx="2.4" ry="1" transform="rotate(-24 26 28)"/>
          <ellipse cx="34" cy="24" rx="2.4" ry="1" transform="rotate(18 34 24)"/>
          <ellipse cx="37" cy="29" rx="2.4" ry="1" transform="rotate(-12 37 29)"/>
        </g>
        <path d="M20 40c3 5 7 7 12 7" fill="none" stroke="${K.mintDeep}"/>
      </g>
    </symbol>
    <symbol id="k-potato" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 17c11-4 22 2 24 13 2 10-6 20-16 20S11 42 15 31c1-5 2-11 6-14z" fill="${K.paper}"/>
        <path d="M24 21c2-2 5-3 8-2" fill="none" stroke="${K.paperLight}"/>
        <g fill="${K.ink}" stroke="none">
          <circle cx="26" cy="30" r="1.6"/><circle cx="36" cy="27" r="1.6"/><circle cx="33" cy="38" r="1.6"/><circle cx="43" cy="35" r="1.4"/>
        </g>
        <path d="M24 26c2 1 3 2 4 4M35 33c2 1 3 2 4 4" fill="none" stroke="${K.paperShade}" stroke-width="1.6"/>
      </g>
    </symbol>
    <symbol id="k-roti" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round">
        <circle cx="32" cy="34" r="21" fill="${K.paper}"/>
        <g fill="${K.brass}" stroke="none">
          <circle cx="24" cy="26" r="1.7"/><circle cx="38" cy="22" r="1.4"/><circle cx="42" cy="36" r="1.7"/>
          <circle cx="30" cy="40" r="1.5"/><circle cx="20" cy="38" r="1.3"/><circle cx="33" cy="30" r="1.2"/>
        </g>
        <path d="M20 24c3-3 7-5 11-5" fill="none" stroke="${K.paperLight}" stroke-width="3"/>
      </g>
    </symbol>
    <symbol id="k-pasta" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <g fill="${K.brassLight}">
          <path d="M14 24l12-6 5 11-12 6z" transform="rotate(12 22 28)"/>
          <path d="M26 40l12-6 5 11-12 6z" transform="rotate(-14 34 46)"/>
          <path d="M38 16l12-6 5 11-12 6z" transform="rotate(24 46 22)"/>
        </g>
        <path d="M18 25l4 9M30 41l4 9M42 17l4 9" fill="none"/>
      </g>
    </symbol>
    <symbol id="k-cheese" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10 46V26l44 20z" fill="${K.brass}"/>
        <path d="M10 26l44 20" fill="none"/>
        <g fill="${K.paper2}" stroke="none">
          <circle cx="22" cy="38" r="3.4"/><circle cx="34" cy="42" r="2.6"/><circle cx="30" cy="33" r="2.2"/>
        </g>
        <path d="M10 31v-5l12 5" fill="${K.brassLight}" stroke="none"/>
      </g>
    </symbol>
    <symbol id="k-butter" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="15" y="30" width="34" height="20" rx="3" fill="#F5D97E"/>
        <path d="M15 36h34" fill="none"/>
        <path d="M23 30v-7h18v7" fill="${K.paperLight}"/>
        <path d="M20 42c4 2 8 2 12 0" fill="none" stroke="#E3BC6E"/>
      </g>
    </symbol>
    <symbol id="k-egg" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M32 11c9 0 16 13 16 23s-7 16-16 16-16-6-16-16 7-23 16-23z" fill="${K.cream}"/>
        <circle cx="32" cy="35" r="8" fill="${K.brass}"/>
        <path d="M22 22c1-3 3-5 5-6" fill="none" stroke="${K.paperLight}" stroke-width="3"/>
      </g>
    </symbol>
    <symbol id="k-onion" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M32 21c10 0 17 8 17 16S41 52 32 52 15 45 15 37s7-16 17-16z" fill="${K.lav}"/>
        <path d="M32 21v31M23 25c-4 8-4 16 0 23M41 25c4 8 4 16 0 23" fill="none" stroke="${K.lavDeep}"/>
        <path d="M32 21c0-6 3-10 7-11M32 21c-1-5-4-8-8-9" fill="none" stroke="${K.mintDeep}" stroke-width="3"/>
        <path d="M20 44c2 3 5 5 8 6" fill="none" stroke="${K.paperLight}" stroke-width="2"/>
      </g>
    </symbol>
    <symbol id="k-tomato" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="37" r="17" fill="${K.chilli}"/>
        <path d="M32 22l-7-8 3 9-9-3 6 6-8 3 9 2-2 8 6-6 4 6 1-8 9-1-7-4 5-6-8 3z" fill="${K.mintDeep}"/>
        <path d="M32 22v-5" fill="none" stroke="${K.ink}"/>
        <path d="M22 30c1-3 3-5 6-6" fill="none" stroke="${K.paperLight}" stroke-width="3"/>
      </g>
    </symbol>
    <symbol id="k-corn" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="32" cy="32" rx="10" ry="21" fill="${K.brass}"/>
        <g fill="${K.brassLight}" stroke="none">
          <circle cx="28" cy="22" r="1.5"/><circle cx="35" cy="26" r="1.5"/><circle cx="28" cy="31" r="1.5"/>
          <circle cx="36" cy="35" r="1.5"/><circle cx="29" cy="40" r="1.5"/><circle cx="35" cy="44" r="1.5"/>
        </g>
        <path d="M26 14C16 22 14 42 22 52c6 7 10 1 8-9" fill="${K.mint}"/>
        <path d="M38 14c10 8 12 28 4 38-6 7-10 1-8-9" fill="${K.mint}"/>
        <path d="M24 36c-4 6-5 12-3 16M40 34c4 6 5 12 3 16" fill="none" stroke="${K.mintDeep}"/>
      </g>
    </symbol>
    <symbol id="k-choc" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="19" y="16" width="28" height="28" rx="3" fill="${K.brassDeep}"/>
        <path d="M19 25h28M19 34h28M28 16v28M37 16v28" fill="none" stroke="${K.ink}" opacity=".55"/>
        <path d="M16 44h32v8H16z" fill="${K.mint}"/>
        <path d="M22 18c2-1 4-1 6 0" fill="none" stroke="${K.brassLight}"/>
      </g>
    </symbol>
    <symbol id="k-paneer" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="14" y="30" width="22" height="20" rx="3" fill="${K.paperLight}"/>
        <rect x="29" y="18" width="21" height="20" rx="3" fill="${K.cream}"/>
        <g fill="${K.paperShade}" stroke="none">
          <circle cx="21" cy="38" r="1.2"/><circle cx="28" cy="42" r="1.2"/><circle cx="18" cy="45" r="1.2"/>
          <circle cx="36" cy="26" r="1.2"/><circle cx="44" cy="30" r="1.2"/><circle cx="40" cy="34" r="1.2"/>
        </g>
      </g>
    </symbol>
    <symbol id="k-capsicum" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17 35c-2 11 5 19 15 19s17-8 15-19c-1-6-6-8-10-8-3 0-5 1-8 0-5-1-11 2-12 8z" fill="${K.mintDeep}"/>
        <path d="M32 26v-7" fill="none"/>
        <path d="M32 28c-3-5-7-5-10-2M32 28c3-5 7-5 10-2" fill="none" stroke="${K.mint}"/>
        <path d="M25 37c-1 8 1 13 6 15" fill="none" stroke="${K.mint}"/>
      </g>
    </symbol>
    <symbol id="k-mushroom" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M26 33v13c0 4 2 7 6 7s6-3 6-7V33" fill="${K.paper}"/>
        <path d="M13 33c2-13 10-20 19-20s17 7 19 20z" fill="#EAD9C0"/>
        <g fill="${K.paperLight}" stroke="none">
          <circle cx="24" cy="24" r="3"/><circle cx="39" cy="20" r="2.2"/><circle cx="45" cy="28" r="2.6"/>
        </g>
        <path d="M13 33h38" fill="none"/>
        <path d="M18 28c1-3 3-6 5-8" fill="none" stroke="${K.paperLight}" stroke-width="2.6"/>
      </g>
    </symbol>
    <symbol id="k-honey" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 24h20l4 8v17a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V32z" fill="${K.brass}"/>
        <rect x="22" y="15" width="20" height="9" rx="2" fill="${K.paper}"/>
        <path d="M32 33l6 3.5v7L32 47l-6-3.5v-7z" fill="${K.paperLight}"/>
        <path d="M32 37v5" fill="none"/>
        <path d="M43 34c3 4 3 8 0 11" fill="${K.brassLight}" stroke="none"/>
      </g>
    </symbol>
    <symbol id="k-curd" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 32h36c0 12-8 19-18 19s-18-7-18-19z" fill="${K.mint}"/>
        <path d="M20 32c0-7 5-11 12-11s12 4 12 11" fill="${K.cream}"/>
        <path d="M26 27c3-3 6 1 9-1s5 1 6 3" fill="none" stroke="${K.lav}"/>
      </g>
    </symbol>
    <symbol id="k-peanut" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <g fill="${K.brassLight}">
          <ellipse cx="37" cy="40" rx="9" ry="11" transform="rotate(-24 37 40)"/>
          <ellipse cx="26" cy="25" rx="10" ry="12" transform="rotate(-24 26 25)"/>
        </g>
        <path d="M22 17c3-2 6-1 7 2M33 33c3-2 6-1 7 2" fill="none"/>
        <g fill="${K.brassDeep}" stroke="none">
          <circle cx="24" cy="22" r="1.2"/><circle cx="29" cy="28" r="1.2"/><circle cx="22" cy="29" r="1.2"/>
          <circle cx="35" cy="37" r="1.2"/><circle cx="40" cy="43" r="1.2"/><circle cx="33" cy="44" r="1.2"/>
        </g>
      </g>
    </symbol>
    <symbol id="k-chilli" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M28 20c9 1 15 10 12 21-3 10-13 14-18 8-4-5 1-10-1-16-1-4-4-5-4-9 0-2 4-5 11-4z" fill="${K.chilli}"/>
        <path d="M28 20c-2-5-6-6-9-5" fill="none" stroke="${K.mintDeep}" stroke-width="3.5"/>
        <path d="M32 26c4 4 5 9 4 14" fill="none" stroke="${K.paperLight}" stroke-width="2.4"/>
      </g>
    </symbol>
    <symbol id="k-chaat" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M15 34h34c0 11-7 17-17 17s-17-6-17-17z" fill="${K.paper}"/>
        <path d="M18 34c2-7 7-10 14-10s12 3 14 10" fill="${K.brass}"/>
        <g stroke="none">
          <circle cx="26" cy="30" r="1.5" fill="${K.chilli}"/><circle cx="34" cy="27" r="1.4" fill="${K.chilliDeep}"/>
          <circle cx="38" cy="31" r="1.3" fill="${K.mintDeep}"/><circle cx="30" cy="31" r="1.3" fill="${K.paperLight}"/>
        </g>
      </g>
    </symbol>
    <symbol id="k-oregano" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M32 52V22" fill="none" stroke="${K.mintDeep}"/>
        <g fill="${K.mint}">
          <ellipse cx="22" cy="28" rx="9" ry="5" transform="rotate(-32 22 28)"/>
          <ellipse cx="42" cy="24" rx="9" ry="5" transform="rotate(28 42 24)"/>
          <ellipse cx="24" cy="40" rx="8" ry="4.6" transform="rotate(-24 24 40)"/>
          <ellipse cx="41" cy="38" rx="8" ry="4.6" transform="rotate(22 41 38)"/>
        </g>
        <path d="M18 26c2-1 4-2 6-2M38 22c2-1 4-2 6-2" fill="none" stroke="${K.mintDeep}"/>
      </g>
    </symbol>
    <symbol id="k-garam" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="17" y="28" width="11" height="24" rx="5" fill="${K.brassDeep}"/>
        <path d="M22 33v14" fill="none" stroke="${K.paperShade}"/>
        <path d="M43 17l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="${K.ink}"/>
        <path d="M43 34l2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1z" fill="${K.brass}" stroke-width="2"/>
      </g>
    </symbol>
    <symbol id="k-sugar" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="18" y="32" width="18" height="17" rx="2" fill="${K.paperLight}"/>
        <rect x="29" y="21" width="16" height="16" rx="2" fill="${K.cream}"/>
        <path d="M45 16l1.5 4 4 1.5-4 1.5L45 27l-1.5-4-4-1.5 4-1.5z" fill="${K.brass}" stroke-width="1.6"/>
      </g>
    </symbol>
    <symbol id="k-ketchup" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M26 22h12v7l4 6v17a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4V35l4-6z" fill="${K.chilli}"/>
        <rect x="26" y="13" width="12" height="9" rx="2" fill="${K.brass}"/>
        <rect x="24" y="35" width="16" height="11" rx="2" fill="${K.paperLight}"/>
        <path d="M28 40c2 1 4 1 6 0" fill="none" stroke="${K.chilli}"/>
        <path d="M27 25c2-1 4-1 6 0" fill="none" stroke="${K.paperLight}" stroke-width="2"/>
      </g>
    </symbol>
    <symbol id="k-mayo" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 25h22v21a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5z" fill="${K.cream}"/>
        <rect x="21" y="16" width="22" height="9" rx="2" fill="${K.lav}"/>
        <path d="M27 34c3-3 6 2 9-1s5 1 5 4" fill="none" stroke="${K.mintDeep}"/>
      </g>
    </symbol>
    <symbol id="k-schezwan" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 33h36c0 12-8 19-18 19s-18-7-18-19z" fill="${K.chilliDeep}"/>
        <path d="M18 33c2-6 7-9 14-9s12 3 14 9" fill="${K.chilli}"/>
        <path d="M42 13c-4 4-2 9-6 13" fill="none" stroke="${K.chilli}" stroke-width="4"/>
        <path d="M21 40c2 4 6 6 10 6" fill="none" stroke="${K.paper}" opacity=".4"/>
      </g>
    </symbol>
    <symbol id="k-white" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 17h18v10l6 15c2 6-2 10-8 10H26c-6 0-10-4-8-10l4-15z" fill="${K.cream}"/>
        <path d="M40 25c6 1 9 5 7 10" fill="none"/>
        <path d="M24 28c-2 6-3 11-2 15" fill="none" stroke="${K.paperShade}"/>
      </g>
    </symbol>
    <symbol id="k-sev" viewBox="0 0 64 64">
      <g fill="none" stroke="${K.brass}" stroke-width="3" stroke-linecap="round">
        <path d="M12 41c7-11 15-13 21-7s12 4 17-4"/>
        <path d="M13 46c9-9 17-9 23-3s12 6 16 0"/>
        <path d="M17 34c9 2 13-4 19-6s10 2 12 8"/>
        <path d="M20 50c7-5 13-4 18 0s9 3 12-1"/>
      </g>
    </symbol>
    <symbol id="k-lemon" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M32 15c10 0 18 8 18 18S42 51 32 51 14 43 14 33s8-18 18-18z" fill="#F5D97E"/>
        <path d="M44 22c-4 6-6 13-6 22" fill="none" stroke="${K.brassLight}"/>
        <path d="M32 15c0-4 3-6 6-6-1 4-3 6-6 6z" fill="${K.mint}" stroke-width="2"/>
      </g>
    </symbol>
    <symbol id="k-coriander" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M32 52V31" fill="none" stroke="${K.mintDeep}"/>
        <ellipse cx="22" cy="28" rx="9" ry="5.5" transform="rotate(-34 22 28)" fill="${K.mint}"/>
        <ellipse cx="42" cy="25" rx="9" ry="5.5" transform="rotate(30 42 25)" fill="${K.mint}"/>
        <ellipse cx="32" cy="17" rx="6" ry="8" fill="${K.mint}"/>
        <path d="M32 17v8" fill="none" stroke="${K.mintDeep}"/>
      </g>
    </symbol>
    <symbol id="k-cheese-slice" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M11 43V25l38-9v27z" fill="${K.brass}"/>
        <path d="M49 16l4 4v22l-4 4z" fill="${K.brassLight}"/>
        <g fill="${K.paper2}" stroke="none">
          <circle cx="24" cy="32" r="3.4"/><circle cx="36" cy="27" r="2.6"/><circle cx="31" cy="38" r="2.2"/>
        </g>
      </g>
    </symbol>
    <symbol id="k-tawa" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="28" cy="38" rx="19" ry="9" fill="${K.ink}"/>
        <ellipse cx="28" cy="34" rx="19" ry="9" fill="${K.paper}"/>
        <path d="M47 32l12-7" fill="none" stroke-width="5"/>
        <path d="M20 33c4 3 12 3 16 0" fill="none" stroke="${K.paperShade}"/>
      </g>
    </symbol>
    <symbol id="k-microwave" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="18" width="46" height="30" rx="4" fill="${K.paper}"/>
        <rect x="14" y="23" width="26" height="20" rx="2" fill="${K.lav}"/>
        <path d="M18 33c3-3 5 3 8 0s5 3 8 0" fill="none" stroke="${K.paperLight}"/>
        <circle cx="47" cy="27" r="3" fill="${K.brass}"/>
        <path d="M44 36h7M44 41h7" fill="none"/>
        <path d="M13 48v3M51 48v3" fill="none"/>
      </g>
    </symbol>
    <symbol id="k-airfryer" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 22h28v26a7 7 0 0 1-7 7H25a7 7 0 0 1-7-7z" fill="${K.paper}"/>
        <path d="M18 30h28" fill="none"/>
        <path d="M18 22c0-5 28-5 28 0" fill="${K.lav}"/>
        <path d="M32 44c-4 0-6-3-6-6s3-6 6-6 6 3 6 6" fill="none" stroke="${K.brass}"/>
        <path d="M32 33c2 1 3 3 3 5" fill="none" stroke="${K.brass}"/>
        <path d="M22 36h-6v8h6" fill="none" stroke-width="5"/>
      </g>
    </symbol>
    <symbol id="k-jugaad" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 27h24l-3 21a6 6 0 0 1-6 5H29a6 6 0 0 1-6-5z" fill="${K.paper}"/>
        <rect x="17" y="21" width="30" height="8" rx="2" fill="${K.brass}"/>
        <path d="M41 22l8-14" fill="none" stroke-width="3.5"/>
        <circle cx="50" cy="7" r="3.5" fill="${K.lav}"/>
        <path d="M19 34l26-7" fill="none" stroke="${K.chilli}" stroke-width="6"/>
        <path d="M19 45l26-6" fill="none" stroke="${K.chilli}" stroke-width="4"/>
        <path d="M26 53c1 2 3 3 5 3" fill="none" stroke="${K.paperShade}"/>
      </g>
    </symbol>
    <symbol id="k-knife" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 42c10-12 24-20 38-21l4 5c-7 11-21 19-34 23z" fill="${K.paperLight}"/>
        <path d="M10 40c10-8 20-14 30-16" fill="none" stroke="${K.paperShade}" stroke-width="2"/>
        <path d="M44 21l7-3 7 12-7 4z" fill="${K.brass}"/>
        <circle cx="51" cy="26" r="1.6" fill="${K.ink}"/>
      </g>
    </symbol>
    <symbol id="k-board" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="6" y="24" width="52" height="24" rx="7" fill="${K.paperShade}"/>
        <circle cx="14" cy="36" r="3.2" fill="${K.paper2}"/>
        <path d="M24 30c8-2 16-2 24 0M24 42c8 2 16 2 24 0" fill="none" stroke="${K.paper}" opacity=".6"/>
      </g>
    </symbol>
    <symbol id="k-plate" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="32" cy="34" rx="27" ry="18" fill="${K.cream}"/>
        <ellipse cx="32" cy="34" rx="18" ry="11.5" fill="#F1E9FB"/>
        <path d="M14 26c2-4 6-7 10-8" fill="none" stroke="${K.paperLight}" stroke-width="2.6"/>
      </g>
    </symbol>
    <symbol id="k-star" viewBox="0 0 64 64">
      <path d="M32 7l7 15.6 16.6 2.1-12.1 11.6 3 16.5L32 44.8 17.5 52.8l3-16.5L8.4 24.7 25 22.6z" fill="currentColor" stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round"/>
    </symbol>
    <symbol id="k-medal" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 8l8 20M42 8l-8 20" fill="none" stroke="${K.chilli}" stroke-width="7"/>
        <circle cx="32" cy="40" r="13" fill="currentColor"/>
        <circle cx="32" cy="40" r="8" fill="${K.paperLight}"/>
        <path d="M32 35l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.5 3.6-.4z" fill="currentColor" stroke-width="1.6"/>
      </g>
    </symbol>
    <symbol id="k-bookmark" viewBox="0 0 64 64">
      <path d="M22 8h20v46l-10-9-10 9z" fill="${K.chilli}" stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M28 16h8M28 22h8" stroke="${K.paper}" stroke-width="2.5" stroke-linecap="round"/>
    </symbol>
    <symbol id="k-seal" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round">
        <circle cx="32" cy="32" r="21" fill="${K.brass}"/>
        <circle cx="32" cy="32" r="15" fill="none" stroke="${K.paperLight}" stroke-dasharray="4 3"/>
        <path d="M32 21l3.3 7 7.7.9-5.7 5.2 1.5 7.6L32 38l-6.8 3.7 1.5-7.6-5.7-5.2 7.7-.9z" fill="${K.paperLight}" stroke-width="1.6"/>
      </g>
    </symbol>
    <symbol id="k-stamp" viewBox="0 0 64 64">
      <g fill="none" stroke="${K.chilliDeep}" stroke-width="2.5" stroke-linecap="round">
        <circle cx="32" cy="32" r="23"/>
        <circle cx="32" cy="32" r="18" stroke-width="1.4"/>
        <path d="M20 40h24" stroke-width="1.6"/>
      </g>
      <text x="32" y="29" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="7" letter-spacing="1" fill="${K.chilliDeep}">RABBIT</text>
      <text x="32" y="37" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="6" letter-spacing=".6" fill="${K.chilliDeep}">APPROVED</text>
      <path d="M26 45l1.5 3 3.5.5-2.5 2.5.7 3.5-3.2-1.8-3.2 1.8.7-3.5-2.5-2.5 3.5-.5z" fill="${K.chilliDeep}" stroke="none" transform="translate(6 -2) scale(.7)"/>
    </symbol>
    <symbol id="k-dice" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round">
        <rect x="13" y="13" width="38" height="38" rx="9" fill="${K.paperLight}"/>
        <g fill="${K.ink}" stroke="none">
          <circle cx="23" cy="23" r="2.6"/><circle cx="41" cy="23" r="2.6"/><circle cx="32" cy="32" r="2.6"/>
          <circle cx="23" cy="41" r="2.6"/><circle cx="41" cy="41" r="2.6"/>
        </g>
      </g>
    </symbol>
    <symbol id="k-flame" viewBox="0 0 64 64">
      <path d="M32 6c6 11 15 17 15 28a15 15 0 0 1-30 0c0-7 5-11 9-18 2 5 4 7 6 9 2-7 2-13 0-19z" fill="${K.chilli}" stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M32 27c3 6 7 9 7 14a7 7 0 0 1-14 0c0-4 4-8 7-14z" fill="${K.brass}" stroke="${K.ink}" stroke-width="2"/>
    </symbol>
    <symbol id="k-rabbit" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 23C22 13 24 3 28 3s5 10 4 20" fill="${K.cream}"/>
        <path d="M38 23c-1-10 1-19 5-19s5 10 3 19" fill="${K.cream}"/>
        <path d="M26 19c-1-7 0-13 2-13s2 6 1 13M40 19c0-7 1-12 3-12s2 6 1 12" fill="${K.chilli}" stroke="none"/>
        <path d="M18 55c-2-14 4-24 14-24s16 10 14 24c-1 6-6 8-14 8s-13-2-14-8z" fill="${K.cream}"/>
        <circle cx="32" cy="31" r="11" fill="${K.cream}"/>
        <path d="M24 43h16l3 13c-7 2-15 2-22 0z" fill="${K.mint}"/>
        <path d="M26 43c0-4 12-4 12 0" fill="none"/>
        <path d="M28 50h8v5h-8z" fill="${K.mintDeep}" stroke-width="1.8"/>
        <path d="M21 45c-4 2-6 6-5 9M43 45c4 2 6 6 5 9" fill="none"/>
        <ellipse cx="23" cy="60" rx="6" ry="3" fill="${K.cream}"/>
        <ellipse cx="41" cy="60" rx="6" ry="3" fill="${K.cream}"/>
        <circle cx="28" cy="30" r="1.7" fill="${K.ink}" stroke="none"/>
        <circle cx="36" cy="30" r="1.7" fill="${K.ink}" stroke="none"/>
        <path d="M31 33h2l-1 1.6z" fill="${K.chilli}" stroke="none"/>
        <path d="M32 35c0 2-2 3-3 2M32 35c0 2 2 3 3 2" fill="none" stroke-width="1.6"/>
        <path d="M22 33h-6M22 36l-6 2M42 33h6M42 36l6 2" fill="none" stroke-width="1.5"/>
        <circle cx="24" cy="34" r="2.4" fill="${K.chilli}" stroke="none" opacity=".4"/>
        <circle cx="40" cy="34" r="2.4" fill="${K.chilli}" stroke="none" opacity=".4"/>
      </g>
    </symbol>
    <symbol id="k-rabbit-head" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 30C20 17 23 5 28 5s6 12 4 25" fill="${K.cream}"/>
        <path d="M40 30c-2-13 1-25 6-25s6 12 3 25" fill="${K.cream}"/>
        <path d="M26 25c-1-8 0-15 2-15s2 7 1 15M42 25c0-8 1-14 3-14s2 7 1 14" fill="${K.chilli}" stroke="none"/>
        <ellipse cx="33" cy="40" rx="17" ry="15" fill="${K.cream}"/>
        <circle cx="27" cy="38" r="2" fill="${K.ink}" stroke="none"/>
        <circle cx="39" cy="38" r="2" fill="${K.ink}" stroke="none"/>
        <path d="M32 42h2l-1 2z" fill="${K.chilli}" stroke="none"/>
        <path d="M33 44c0 2-2 3-4 2M33 44c0 2 2 3 4 2" fill="none" stroke-width="1.7"/>
        <path d="M18 42h-7M18 45l-7 2M48 42h7M48 45l7 2" fill="none" stroke-width="1.5"/>
        <circle cx="23" cy="43" r="2.6" fill="${K.chilli}" stroke="none" opacity=".4"/>
        <circle cx="43" cy="43" r="2.6" fill="${K.chilli}" stroke="none" opacity=".4"/>
      </g>
    </symbol>
    <symbol id="k-kadhai" viewBox="0 0 64 64">
      <g stroke="${K.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 26c0 15 10 26 24 26s24-11 24-26" fill="${K.ink}"/>
        <ellipse cx="32" cy="26" rx="24" ry="7" fill="${K.inkSoft}"/>
        <path d="M56 24h6v7h-6M8 24H2v7h6" fill="${K.ink}"/>
        <path d="M18 36c3 6 7 9 12 11" fill="none" stroke="${K.inkSoft}" stroke-width="2"/>
      </g>
    </symbol>
    <symbol id="k-target" viewBox="0 0 64 64">
      <g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
        <circle cx="32" cy="32" r="19" stroke-dasharray="5 6"/>
        <path d="M32 24v-5M32 45v-5M24 32h-5M45 32h-5"/>
      </g>
      <circle cx="32" cy="32" r="2.6" fill="currentColor"/>
    </symbol>
  </defs>
</svg>`;

  const injectSprite = () => {
    if (q('#k-sprite')) return;
    const host = document.createElement('div');
    host.id = 'k-sprite';
    host.hidden = true;
    host.innerHTML = SPRITE;
    document.body.append(host);
  };

  /* ---------- the rooftop stage: counter, tiles, shelf, ladle, clock, stove, rabbit ---------- */
  const STAGE = `
<svg class="k-stage__svg" viewBox="0 0 400 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="k-tile-pat" width="22" height="13" patternUnits="userSpaceOnUse">
      <rect width="22" height="13" fill="${K.paper2}"/>
      <path d="M0 .5h22M0 13h22M11 .5v13M0 6.5h11M22 6.5h0" stroke="${K.ink}" stroke-opacity=".16" stroke-width="1"/>
    </pattern>
    <linearGradient id="k-night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2B2140"/><stop offset="1" stop-color="${K.ink}"/>
    </linearGradient>
  </defs>

  <!-- 2 AM sky, moon, rooftops -->
  <rect x="0" y="0" width="400" height="30" fill="url(#k-night)"/>
  <circle cx="342" cy="15" r="10" fill="${K.paper}"/>
  <circle cx="338" cy="13" r="1.6" fill="${K.paperShade}"/>
  <circle cx="345" cy="18" r="1.2" fill="${K.paperShade}"/>
  <g fill="${K.paper}" opacity=".9">
    <path d="M40 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
    <path d="M86 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z"/>
    <path d="M156 7l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/>
    <path d="M226 12l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>
    <path d="M292 6l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>
  </g>
  <g fill="#4A3A66">
    <path d="M0 30V18h18v-6h14v18zM48 30V12h20v18zM84 30V20h12v10zM300 30V14h22v16zM336 30V20h16v10zM368 30V10h24v20z"/>
  </g>
  <g fill="${K.ink}" opacity=".55">
    <rect x="54" y="16" width="3" height="3"/><rect x="62" y="16" width="3" height="3"/>
    <rect x="306" y="18" width="3" height="3"/><rect x="376" y="14" width="3" height="3"/>
  </g>
  <!-- rooftop railing -->
  <g stroke="${K.brass}" stroke-width="2" stroke-linecap="round">
    <path d="M0 28h400M0 33h400"/>
    <path d="M12 28v5M52 28v5M92 28v5M132 28v5M172 28v5M212 28v5M252 28v5M292 28v5M332 28v5M372 28v5"/>
  </g>

  <!-- wall + tiled backsplash -->
  <rect x="0" y="33" width="400" height="44" fill="${K.paper}"/>
  <rect x="118" y="40" width="282" height="37" fill="url(#k-tile-pat)"/>
  <path d="M0 33h400" stroke="${K.ink}" stroke-width="1.6" opacity=".25"/>

  <!-- shelf with jars -->
  <g>
    <path d="M20 52h104" stroke="${K.brass}" stroke-width="3" stroke-linecap="round"/>
    <path d="M28 52v6M116 52v6" stroke="${K.brass}" stroke-width="2.4" stroke-linecap="round"/>
    <g stroke="${K.ink}" stroke-width="2" stroke-linejoin="round">
      <rect x="30" y="38" width="16" height="14" rx="2" fill="${K.mint}"/>
      <rect x="32" y="34" width="12" height="5" rx="1.5" fill="${K.brass}"/>
      <rect x="54" y="34" width="18" height="18" rx="3" fill="${K.chilli}"/>
      <rect x="57" y="30" width="12" height="5" rx="1.5" fill="${K.ink}"/>
      <path d="M80 52V40c0-3 3-3 3-6 0 3 3 3 3 6v12z" fill="${K.lav}"/>
      <path d="M100 52V42h10v10z" fill="${K.paper2}"/>
      <path d="M102 42c0-4 6-4 6 0" fill="${K.mintDeep}"/>
    </g>
    <path d="M58 40h10" stroke="${K.paperLight}" stroke-width="1.6" stroke-linecap="round"/>
  </g>

  <!-- hanging ladle -->
  <g stroke="${K.ink}" stroke-width="2" stroke-linecap="round">
    <path d="M136 34v4" />
    <circle cx="136" cy="38" r="1.6" fill="${K.brass}"/>
    <path d="M136 40v16" />
    <path d="M128 56a8 6 0 0 0 16 0z" fill="${K.mint}"/>
  </g>

  <!-- clock at 2:00 -->
  <g class="k-stage__clock">
    <circle cx="310" cy="55" r="12" fill="${K.paperLight}" stroke="${K.ink}" stroke-width="2.4"/>
    <circle cx="310" cy="55" r="9" fill="none" stroke="${K.ink}" stroke-width="1" opacity=".35"/>
    <path d="M310 42v3M310 65v3M297 55h3M320 55h3" stroke="${K.ink}" stroke-width="1.6" stroke-linecap="round"/>
    <path class="k-stage__hand-h" d="M310 55V47" stroke="${K.ink}" stroke-width="2.4" stroke-linecap="round"/>
    <path class="k-stage__hand-m" d="M310 55l6-2" stroke="${K.chilliDeep}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="310" cy="55" r="1.8" fill="${K.ink}"/>
  </g>

  <!-- counter -->
  <rect x="0" y="76" width="400" height="4" fill="${K.brass}"/>
  <rect x="0" y="80" width="400" height="20" fill="${K.paper2}"/>
  <path d="M0 80h400" stroke="${K.ink}" stroke-width="1.5" opacity=".35"/>
  <g stroke="${K.ink}" stroke-width="1.4" opacity=".22">
    <path d="M60 84v12M150 84v12M260 84v12M340 84v12"/>
  </g>
  <g>
    <rect x="118" y="86" width="26" height="8" rx="2" fill="none" stroke="${K.brass}" stroke-width="1.8"/>
    <circle cx="131" cy="90" r="1.4" fill="${K.brass}"/>
    <rect x="278" y="86" width="26" height="8" rx="2" fill="none" stroke="${K.brass}" stroke-width="1.8"/>
    <circle cx="291" cy="90" r="1.4" fill="${K.brass}"/>
  </g>

  <!-- stove + kadhai + flame -->
  <g>
    <ellipse cx="62" cy="78" rx="26" ry="4" fill="${K.ink}" opacity=".25"/>
    <g class="k-stage__flame">
      <path d="M40 78c-2-5 2-7 3-11 2 3 1 5 3 6 1-4 3-6 2-10 4 4 5 8 4 11 2-2 2-4 4-5 2 4 3 6 1 9z" fill="${K.chilli}" stroke="${K.ink}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M47 78c-1-3 1-4 2-6 1 2 3 3 3 6z" fill="${K.brass}"/>
    </g>
    <g class="k-stage__kadhai">
      <path d="M30 60c0 11 14 18 32 18s32-7 32-18" fill="${K.ink}"/>
      <ellipse cx="62" cy="60" rx="32" ry="8" fill="${K.inkSoft}"/>
      <ellipse cx="62" cy="60" rx="27" ry="6" fill="${K.paperShade}"/>
      <path d="M94 58h8v6h-8M30 58h-8v6h8" fill="${K.ink}"/>
    </g>
    <g class="k-stage__steam" stroke="${K.paperLight}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".85">
      <path d="M50 52c-4-4 4-6 0-11s3-6 0-10"/>
      <path d="M64 49c-4-4 4-6 0-11s3-6 0-10"/>
      <path d="M78 52c-4-4 4-6 0-11s3-6 0-10"/>
    </g>
  </g>

  <!-- chai cup -->
  <g stroke="${K.ink}" stroke-width="1.8" stroke-linejoin="round">
    <path d="M166 72h16v6a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" fill="${K.paperLight}"/>
    <path d="M182 74h3a3 3 0 0 1 0 6h-3" fill="none"/>
    <path d="M171 68c-1.5-2 1.5-3 0-5M177 68c-1.5-2 1.5-3 0-5" fill="none" stroke="${K.paperShade}" stroke-width="1.6"/>
  </g>

  <!-- rabbit on the counter -->
  <g class="k-stage__rabbit">
    <ellipse cx="240" cy="80" rx="22" ry="4" fill="${K.ink}" opacity=".2"/>
    <use href="#k-rabbit" x="208" y="22" width="64" height="64"/>
  </g>

  <!-- plant -->
  <g stroke="${K.ink}" stroke-width="1.8" stroke-linejoin="round">
    <path d="M352 72h22l-3 12h-16z" fill="${K.brass}"/>
    <path d="M363 72V56" fill="none" stroke="${K.mintDeep}" stroke-width="2.2"/>
    <path d="M363 64c-7-2-9-7-9-11 6 1 9 5 9 11z" fill="${K.mint}"/>
    <path d="M363 60c7-2 9-7 9-11-6 1-9 5-9 11z" fill="${K.mint}"/>
    <path d="M363 55c-2-5 1-9 4-11 1 5-1 9-4 11z" fill="${K.mintDeep}"/>
  </g>
</svg>`;

  /* ---------- the pantry ---------- */
  const PANTRY = {
    base: [
      { id: 'maggi', label: 'maggi', icon: 'maggi', spice: 1, comfort: 4, chaos: 1 },
      { id: 'bread', label: 'bread', icon: 'bread', spice: 0, comfort: 3, chaos: 1 },
      { id: 'rice', label: 'rice', icon: 'rice', spice: 0, comfort: 4, chaos: 1 },
      { id: 'potato', label: 'potato', icon: 'potato', spice: 0, comfort: 5, chaos: 1 },
      { id: 'roti', label: 'roti', icon: 'roti', spice: 0, comfort: 4, chaos: 1 },
      { id: 'pasta', label: 'pasta', icon: 'pasta', spice: 0, comfort: 3, chaos: 2 },
    ],
    addon: [
      { id: 'cheese', label: 'cheese', icon: 'cheese', spice: 0, comfort: 3, chaos: 1 },
      { id: 'butter', label: 'butter', icon: 'butter', spice: 0, comfort: 3, chaos: 1 },
      { id: 'egg', label: 'egg', icon: 'egg', spice: 0, comfort: 2, chaos: 1 },
      { id: 'onion', label: 'onion', icon: 'onion', spice: 1, comfort: 1, chaos: 1 },
      { id: 'tomato', label: 'tomato', icon: 'tomato', spice: 0, comfort: 1, chaos: 1 },
      { id: 'corn', label: 'corn', icon: 'corn', spice: 0, comfort: 2, chaos: 1 },
      { id: 'chocolate', label: 'chocolate', icon: 'choc', spice: 0, comfort: 2, chaos: 3 },
      { id: 'paneer', label: 'paneer', icon: 'paneer', spice: 0, comfort: 3, chaos: 1 },
      { id: 'capsicum', label: 'capsicum', icon: 'capsicum', spice: 0, comfort: 1, chaos: 1 },
      { id: 'mushroom', label: 'mushroom', icon: 'mushroom', spice: 0, comfort: 2, chaos: 2 },
      { id: 'honey', label: 'honey', icon: 'honey', spice: 0, comfort: 2, chaos: 2 },
      { id: 'curd', label: 'curd', icon: 'curd', spice: 0, comfort: 3, chaos: 1 },
      { id: 'peanut', label: 'peanut', icon: 'peanut', spice: 0, comfort: 2, chaos: 1 },
    ],
    masala: [
      { id: 'chilli', label: 'chilli flakes', icon: 'chilli', spice: 4, comfort: 0, chaos: 1 },
      { id: 'chaat', label: 'chaat masala', icon: 'chaat', spice: 2, comfort: 2, chaos: 1 },
      { id: 'oregano', label: 'oregano', icon: 'oregano', spice: 0, comfort: 1, chaos: 0 },
      { id: 'garam', label: 'garam masala', icon: 'garam', spice: 2, comfort: 2, chaos: 0 },
      { id: 'sugar', label: 'sugar', icon: 'sugar', spice: 0, comfort: 2, chaos: 2 },
    ],
    sauce: [
      { id: 'ketchup', label: 'ketchup', icon: 'ketchup', spice: 0, comfort: 2, chaos: 0 },
      { id: 'mayo', label: 'mayo', icon: 'mayo', spice: 0, comfort: 2, chaos: 1 },
      { id: 'schezwan', label: 'schezwan', icon: 'schezwan', spice: 3, comfort: 1, chaos: 1 },
      { id: 'white', label: 'white sauce', icon: 'white', spice: 0, comfort: 3, chaos: 1 },
    ],
    topping: [
      { id: 'sev', label: 'sev', icon: 'sev', spice: 1, comfort: 1, chaos: 0 },
      { id: 'lemon', label: 'lemon', icon: 'lemon', spice: 0, comfort: 1, chaos: 0 },
      { id: 'coriander', label: 'coriander', icon: 'coriander', spice: 0, comfort: 1, chaos: 0 },
      { id: 'cheese-slice', label: 'cheese slice', icon: 'cheese-slice', spice: 0, comfort: 2, chaos: 1 },
    ],
    method: [
      { id: 'tawa', label: 'tawa', icon: 'tawa' },
      { id: 'microwave', label: 'microwave', icon: 'microwave' },
      { id: 'airfryer', label: 'air fryer', icon: 'airfryer' },
      { id: 'jugaad', label: 'jugaad', icon: 'jugaad' },
    ],
  };

  const TABS = ['base', 'addon', 'masala', 'sauce', 'topping'];
  const LIMITS = { base: 1, addon: 2, masala: 1, sauce: 1, topping: 1, method: 1 };
  const TAB_LABEL = { base: 'base', addon: 'add-on', masala: 'masala', sauce: 'sauce', topping: 'topping' };
  const byId = (group, id) => PANTRY[group]?.find(item => item.id === id) || null;
  const itemById = id => {
    for (const group of Object.keys(PANTRY)) {
      const found = byId(group, id);
      if (found) return { group, ...found };
    }
    return null;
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
    paneer: 'paneer: suddenly a restaurant.',
    capsicum: 'capsicum: the crunch of responsibility.',
    mushroom: 'mushroom: fancy dirt.',
    honey: 'honey: sticky diplomacy.',
    curd: 'curd: calm in a bowl.',
    peanut: 'peanut: a tiny crunch of courage.',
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

  const MEDAL_LABEL = { chop: 'knife', heat: 'flame', plate: 'plating' };

  /* ---------- local sound: small Web Audio helper (kitchen.js owns these) ---------- */
  const ksfx = (() => {
    let ctx = null;
    let master = null;
    let sizzle = null;
    let sizzleWanted = false;
    let sizzleLevel = 0;
    let sizzleMuted = null;
    let muteState = null;

    const muted = () => {
      if (muteState === null) muteState = isMuted();
      return muteState;
    };

    const sizzleGain = () => .006 + sizzleLevel * .03;

    // mute and unmute take the same short linear fade: with setTargetAtTime
    // the decay to zero read as a cut and the rise from zero as a slow swell.
    const applySizzle = () => {
      if (!sizzle || !ctx) return;
      const t = ctx.currentTime;
      sizzle.bp.frequency.setTargetAtTime(700 + sizzleLevel * 4200, t, .06);
      const now = muted();
      const gain = sizzle.amp.gain;
      if (now !== sizzleMuted) {
        sizzleMuted = now;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(gain.value, t);
        gain.linearRampToValueAtTime(now ? 0 : sizzleGain(), t + .22);
      } else if (!now) {
        gain.setTargetAtTime(sizzleGain(), t, .06);
      }
    };

    const startSizzle = () => {
      sizzleWanted = true;
      muteState = isMuted();
      const ac = ensure();
      if (!ac || sizzle) return;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac, 2);
      src.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = .7;
      sizzleLevel = 0;
      sizzleMuted = false;
      const amp = ac.createGain();
      amp.gain.value = sizzleGain();
      src.connect(bp).connect(amp).connect(master);
      src.start();
      sizzle = { src, bp, amp };
      applySizzle();
    };

    const stopSizzle = () => {
      sizzleWanted = false;
      if (!sizzle) return;
      try { sizzle.src.stop(); } catch { /* already stopped */ }
      try { sizzle.src.disconnect(); } catch { /* already gone */ }
      sizzle = null;
      sizzleMuted = null;
    };

    // the sound toggle can flip in this tab (between kitchen visits, or on the
    // toggle itself) or in another one. script.js exposes no event, so re-read
    // the stored flag at every point the kitchen could have gone stale.
    const syncMute = () => {
      muteState = isMuted();
      if (!sizzleWanted) return;
      if (!muted() && !sizzle) startSizzle(); // it opened muted, so the loop never began
      else applySizzle();
    };

    window.addEventListener('storage', event => {
      if (event.key !== 'kashvi-muted') return;
      syncMute();
    });

    // a hidden tab must not keep the pan sizzling: tear the loop down but keep
    // "wanted" so it comes back exactly as it was (mute included) on return
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (sizzle) {
          try { sizzle.src.stop(); } catch { /* already stopped */ }
          try { sizzle.src.disconnect(); } catch { /* already gone */ }
          sizzle = null;
          sizzleMuted = null;
        }
        if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
        return;
      }
      if (ctx && ctx.state === 'suspended' && !isMuted()) ctx.resume().catch(() => {});
      if (sizzleWanted && !isMuted() && !sizzle) startSizzle();
      else applySizzle();
    });

    document.addEventListener('click', event => {
      if (!(event.target instanceof Element) || !event.target.closest('#sound-toggle')) return;
      // after the toggle's own handler has written kashvi-muted
      window.setTimeout(syncMute, 0);
    });

    const ensure = () => {
      if (isMuted() || document.hidden) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        if (!ctx) {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = .55;
          master.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { return null; }
      return ctx;
    };

    const noiseBuffer = (ac, dur) => {
      const buffer = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * dur)), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return buffer;
    };

    const tone = (freq, dur, type = 'sine', gain = .04, slide = 0, when = 0) => {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime + when;
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      amp.gain.setValueAtTime(gain, t);
      amp.gain.exponentialRampToValueAtTime(.0001, t + dur);
      osc.connect(amp).connect(master);
      osc.start(t);
      osc.stop(t + dur + .02);
    };

    const crackle = (dur, filterFreq, gain, when = 0) => {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime + when;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac, dur);
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = .8;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(gain, t);
      amp.gain.exponentialRampToValueAtTime(.0001, t + dur);
      src.connect(filter).connect(amp).connect(master);
      src.start(t);
    };

    return {
      unlock() { syncMute(); ensure(); },
      tap() { tone(rnd(300, 340), .06, 'square', .02, -40); },
      pick() { tone(rnd(520, 580), .08, 'triangle', .035, 120); },
      page() { crackle(.12, rnd(2600, 3400), .018); },
      chop(perfect) {
        crackle(.06, rnd(2200, 3200), .09);
        tone(perfect ? 190 : 140, .1, 'sine', .06, -90);
      },
      clink() {
        tone(rnd(1500, 1700), .06, 'triangle', .025, -200);
        tone(rnd(2300, 2600), .09, 'sine', .018, -400);
      },
      ding() {
        tone(880, .5, 'sine', .035);
        tone(1318.5, .4, 'sine', .02, 0, .06);
      },
      burn() {
        tone(150, .25, 'sawtooth', .022, -90);
        crackle(.2, 900, .025);
      },
      stars(n) {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].slice(0, clamp(n, 1, 5)).forEach((f, i) => tone(f, .4, 'triangle', .03, 0, i * .09));
      },
      sizzleStart() { startSizzle(); },
      sizzleSet(v) {
        sizzleLevel = clamp(v, 0, 1);
        applySizzle();
      },
      sizzleStop() { stopSizzle(); },
      stopLoops() { stopSizzle(); },
      syncMute,
    };
  })();

  /* ---------- run state (one dish per run) ---------- */
  const PAGES_META = [
    { id: 'prep', label: 'prep', short: 'pick' },
    { id: 'chop', label: 'chop', short: 'cut' },
    { id: 'cook', label: 'cook', short: 'heat' },
    { id: 'plate', label: 'plate', short: 'plate' },
    { id: 'verdict', label: 'verdict', short: 'judge' },
    { id: 'book', label: 'book', short: 'keep' },
  ];

  const emptyPicks = () => ({ base: [], addon: [], masala: [], sauce: [], topping: [] });
  const newRun = () => ({
    picks: emptyPicks(),
    method: null,
    scores: { chop: null, heat: null, plate: null },
    result: null,
    saved: false,
    page: 0,
  });

  let run = null;
  let currentPage = 0;

  /* ---------- the recipe book (kashvi-recipes, migrated) ---------- */
  const BOOK_KEY = 'kashvi-recipes';
  const BOOK_MAX = 12;

  const safeStars = value => clamp(Math.round(Number(value) || 0), 0, 5) || 1;
  const safeNumber = (value, fallback) => {
    if (value === null || value === undefined || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  const migrateRecipe = (raw, index) => {
    if (!raw || typeof raw !== 'object') return null;
    const stars = safeStars(raw.stars);
    const chaos = clamp(safeNumber(raw.chaos, 3), 0, 10);
    const meters = raw.meters && typeof raw.meters === 'object' ? raw.meters : {};
    return {
      name: String(raw.name || 'untitled dish').slice(0, 90),
      stars,
      verdict: String(raw.verdict || VERDICTS[stars] || 'saved dish').slice(0, 120),
      overall: clamp(safeNumber(raw.overall, stars * 2), 0, 10),
      chop: clamp(safeNumber(raw.chop, 6), 0, 10),
      heat: clamp(safeNumber(raw.heat, 6), 0, 10),
      plate: clamp(safeNumber(raw.plate, 6), 0, 10),
      chaos,
      tags: Array.isArray(raw.tags) ? raw.tags.map(String).slice(0, 6) : [],
      meters: {
        spice: clamp(safeNumber(meters.spice, 3), 0, 10),
        comfort: clamp(safeNumber(meters.comfort, stars * 2), 0, 10),
        chaos: clamp(safeNumber(meters.chaos, chaos), 0, 10),
        looks: clamp(safeNumber(meters.looks, stars * 2), 0, 10),
      },
      method: String(raw.method || ''),
      secret: String(raw.secret || '').slice(0, 40),
      ts: safeNumber(raw.ts, Date.now() - index * 60000),
    };
  };

  const loadBook = () => {
    let parsed = [];
    try { parsed = JSON.parse(storeGet(BOOK_KEY) || '[]'); } catch { parsed = []; }
    if (!Array.isArray(parsed)) parsed = [];
    return parsed
      .map(migrateRecipe)
      .filter(Boolean)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, BOOK_MAX);
  };

  let book = loadBook();

  const saveRecipe = recipe => {
    book = [migrateRecipe(recipe, 0), ...book].filter(Boolean).slice(0, BOOK_MAX);
    storeSet(BOOK_KEY, JSON.stringify(book));
  };

  /* ---------- timers, rAF and live announcements ---------- */
  const makeBag = () => {
    const timeouts = new Set();
    const cleanups = new Set();
    return {
      timeout(fn, ms) {
        const id = window.setTimeout(() => { timeouts.delete(id); fn(); }, ms);
        timeouts.add(id);
        return id;
      },
      cleanup(fn) { if (typeof fn === 'function') cleanups.add(fn); },
      clear() {
        for (const id of timeouts) window.clearTimeout(id);
        for (const fn of cleanups) { try { fn(); } catch { /* a cleanup must never break the page change */ } }
        timeouts.clear();
        cleanups.clear();
      },
    };
  };

  const tick = (bag, fn) => {
    let raf = 0;
    let alive = true;
    const loop = now => {
      if (!alive) return;
      let keep = true;
      try { keep = fn(now) !== false; } catch { keep = false; }
      if (alive && keep) raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    bag.cleanup(() => { alive = false; window.cancelAnimationFrame(raf); });
  };

  const liveEl = () => q('#k-live');
  const say = text => {
    const el = liveEl();
    if (el) el.textContent = String(text);
  };

  /* ---------- page 1 · prep ---------- */
  const PAN_SLOTS = [
    { x: 30, y: 24, r: -10 }, { x: 47, y: 20, r: 8 }, { x: 61, y: 28, r: -4 },
    { x: 36, y: 34, r: 6 }, { x: 52, y: 35, r: -8 }, { x: 44, y: 28, r: 3 },
  ];

  function mountPrep(host, api) {
    const bag = makeBag();
    const picks = run.picks;
    let tab = 'base';

    const tileHTML = (group, item) => `
      <button class="k-tile" type="button" data-group="${group}" data-id="${item.id}" aria-pressed="false">
        <span class="k-tile__art">${svgIcon(item.icon)}</span>
        <span class="k-tile__label">${item.label}</span>
        <span class="k-tile__wax" aria-hidden="true"></span>
      </button>`;

    host.innerHTML = `
      <div class="k-prep">
        <div class="k-shelf">
          <div class="k-tabs" role="tablist" aria-label="Ingredient shelves">
            ${TABS.map(g => `
              <button class="k-tab${g === tab ? ' is-active' : ''}" type="button" role="tab" id="k-tab-${g}"
                aria-selected="${g === tab}" aria-controls="k-panel-${g}" tabindex="${g === tab ? 0 : -1}" data-tab="${g}">
                <span class="k-tab__label">${TAB_LABEL[g]}</span>
                <span class="k-tab__pips" data-pips="${g}" aria-hidden="true"></span>
              </button>`).join('')}
          </div>
          ${TABS.map(g => `
            <div class="k-tiles" role="tabpanel" id="k-panel-${g}" aria-labelledby="k-tab-${g}" data-panel="${g}"${g === tab ? '' : ' hidden'}>
              ${PANTRY[g].map(item => tileHTML(g, item)).join('')}
            </div>`).join('')}
        </div>

        <div class="k-methods" role="group" aria-label="Cooking method">
          ${PANTRY.method.map(m => `
            <button class="k-method" type="button" data-method="${m.id}" aria-pressed="false">
              ${svgIcon(m.icon, 'k-method__icon')}
              <span class="k-method__label">${m.label}</span>
            </button>`).join('')}
        </div>

        <div class="k-prep__foot">
          <svg class="k-pan" viewBox="0 0 120 60" aria-hidden="true" focusable="false">
            <defs><clipPath id="k-pan-clip"><ellipse cx="50" cy="33" rx="32" ry="14"/></clipPath></defs>
            <path d="M13 30c0 13 16 22 37 22s37-9 37-22" fill="${K.ink}"/>
            <ellipse cx="50" cy="30" rx="37" ry="17" fill="${K.inkSoft}"/>
            <ellipse cx="50" cy="30" rx="32" ry="14" fill="#2B2140"/>
            <path d="M87 26h23" stroke="${K.ink}" stroke-width="6" stroke-linecap="round"/>
            <g clip-path="url(#k-pan-clip)" class="k-pan__fill"></g>
          </svg>
          <p class="k-prep__line" aria-live="off">the pan is empty. feed it.</p>
          <button class="k-surprise" type="button" data-act="surprise" aria-label="Surprise me: pick random ingredients">
            ${svgIcon('dice', 'k-surprise__icon')}
            <span>surprise</span>
          </button>
          <button class="k-surprise k-book-link" type="button" data-act="book" aria-label="Open the recipe book">
            ${svgIcon('bookmark', 'k-surprise__icon')}
            <span>book</span>
          </button>
        </div>
      </div>`;

    const tabs = qa('.k-tab', host);
    const panels = qa('.k-tiles', host);
    const tiles = qa('.k-tile', host);
    const methods = qa('.k-method', host);
    const panFill = q('.k-pan__fill', host);
    const prepLine = q('.k-prep__line', host);

    const syncPips = () => {
      for (const g of TABS) {
        const pips = q(`[data-pips="${g}"]`, host);
        if (!pips) continue;
        const count = picks[g].length;
        pips.innerHTML = Array.from({ length: LIMITS[g] }, (_, i) => `<i${i < count ? ' class="is-on"' : ''}></i>`).join('');
      }
    };

    const syncPan = () => {
      const chosen = Object.values(picks).flat();
      panFill.innerHTML = chosen.slice(0, PAN_SLOTS.length).map((id, i) => {
        const item = itemById(id);
        const slot = PAN_SLOTS[i];
        if (!item) return '';
        return `<use href="#k-${item.icon}" x="${slot.x - 9}" y="${slot.y - 9}" width="18" height="18" transform="rotate(${slot.r} ${slot.x} ${slot.y})"/>`;
      }).join('');
      const base = picks.base[0] ? byId('base', picks.base[0]) : null;
      prepLine.textContent = !base
        ? 'the pan is empty. feed it.'
        : !run.method
          ? `${base.label} is ready. pick a method below.`
          : 'the stove is warm. go chop.';
    };

    const syncTiles = () => {
      for (const tile of tiles) {
        const on = picks[tile.dataset.group].includes(tile.dataset.id);
        tile.classList.toggle('is-active', on);
        tile.setAttribute('aria-pressed', String(on));
      }
      syncPips();
      syncPan();
      api.setActions({ nextEnabled: picks.base.length > 0 && !!run.method });
    };

    const syncMethods = () => {
      for (const btn of methods) {
        const on = run.method === btn.dataset.method;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      }
    };

    const selectTab = (group, focusTab = false) => {
      tab = group;
      for (const btn of tabs) {
        const on = btn.dataset.tab === group;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', String(on));
        btn.tabIndex = on ? 0 : -1;
        if (on && focusTab) btn.focus();
      }
      for (const panel of panels) panel.hidden = panel.dataset.panel !== group;
    };

    const choose = (group, id, tile) => {
      const list = picks[group];
      const at = list.indexOf(id);
      const adding = at < 0;
      let evicted = null;
      if (!adding) list.splice(at, 1);
      else {
        if (list.length >= LIMITS[group]) evicted = list.shift();
        list.push(id);
      }
      if (adding && tile) flyToPan(tile, byId(group, id));
      ksfx.pick();
      syncTiles();
      const item = byId(group, id);
      const label = TAB_LABEL[group] || group;
      const name = item ? item.label : id;
      // one polite line per action: pick, unpick, or the swap when a shelf was full
      if (!adding) say(`${label}: ${name} removed.`);
      else if (evicted) {
        const old = byId(group, evicted);
        say(`${label} full: swapped ${old ? old.label : evicted} for ${name}.`);
      } else say(`${label}: ${name} picked.`);
    };

    const surprise = () => {
      for (const g of Object.keys(picks)) picks[g] = [];
      picks.base.push(pickOne(PANTRY.base).id);
      const extra = ri(0, 2);
      const addons = [...PANTRY.addon];
      for (let i = 0; i < extra; i++) picks.addon.push(addons.splice(ri(0, addons.length - 1), 1)[0].id);
      if (Math.random() < .85) picks.masala.push(pickOne(PANTRY.masala).id);
      if (Math.random() < .7) picks.sauce.push(pickOne(PANTRY.sauce).id);
      if (Math.random() < .75) picks.topping.push(pickOne(PANTRY.topping).id);
      run.method = pickOne(PANTRY.method).id;
      const dice = q('.k-surprise', host);
      dice.classList.remove('is-rolling');
      void dice.offsetWidth;
      dice.classList.add('is-rolling');
      ksfx.pick();
      syncTiles();
      syncMethods();
      say('surprise. the rabbit picked for you. it is judging you already.');
    };

    const flyToPan = (tile, item) => {
      if (!item || reducedMotion()) return;
      const pan = q('.k-pan', host);
      if (!pan || !pan.getClientRects().length) return; // landscape hides the pan: no corner flight
      const from = tile.getBoundingClientRect();
      const to = pan.getBoundingClientRect();
      const fly = document.createElement('span');
      fly.className = 'k-fly';
      fly.innerHTML = svgIcon(item.icon);
      fly.style.left = `${from.left + from.width / 2}px`;
      fly.style.top = `${from.top + from.height / 2}px`;
      fxLayer().append(fly);
      const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      if (!fly.animate) { fly.remove(); return; }
      const anim = fly.animate([
        { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1, offset: .2 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.35)`, opacity: 0 },
      ], { duration: 560, easing: 'cubic-bezier(.2,.9,.3,1)' });
      anim.onfinish = () => fly.remove();
    };

    const onHostClick = event => {
      const tabBtn = event.target.closest('.k-tab');
      if (tabBtn) { selectTab(tabBtn.dataset.tab); ksfx.tap(); return; }
      const tile = event.target.closest('.k-tile');
      if (tile) { choose(tile.dataset.group, tile.dataset.id, tile); return; }
      const method = event.target.closest('.k-method');
      if (method) {
        run.method = run.method === method.dataset.method ? null : method.dataset.method;
        ksfx.pick();
        syncMethods();
        syncTiles();
        say(run.method ? `${method.dataset.method} it is.` : 'method cleared.');
        return;
      }
      if (event.target.closest('[data-act="surprise"]')) { surprise(); return; }
      if (event.target.closest('[data-act="book"]')) { api.jump(5); return; }
    };

    const onTabKey = event => {
      const at = TABS.indexOf(tab);
      let next = null;
      if (event.key === 'ArrowRight') next = TABS[(at + 1) % TABS.length];
      if (event.key === 'ArrowLeft') next = TABS[(at - 1 + TABS.length) % TABS.length];
      if (event.key === 'Home') next = TABS[0];
      if (event.key === 'End') next = TABS[TABS.length - 1];
      if (!next) return;
      event.preventDefault();
      selectTab(next, true);
    };

    q('.k-prep', host).addEventListener('click', onHostClick);
    q('.k-tabs', host).addEventListener('keydown', onTabKey);

    syncTiles();
    syncMethods();
    api.setActions({ back: false, skip: false, nextLabel: 'chop it', nextEnabled: picks.base.length > 0 && !!run.method });

    return () => bag.clear();
  }

  /* ---------- page 2 · chop ---------- */
  function mountChop(host, api) {
    const bag = makeBag();
    const rm = reducedMotion();
    const baseId = picksList().base[0];
    const base = (baseId && byId('base', baseId)) || byId('base', 'potato');
    const icon = base?.icon || 'potato';

    host.innerHTML = `
      <div class="k-chop">
        <p class="k-goal" id="k-chop-goal">${rm ? 'five taps. the rabbit sharpened the knife for you.' : 'tap when the blade is in the green. five cuts.'}</p>
        <button class="k-chop__scene" type="button" aria-describedby="k-chop-goal" aria-label="Chop the ${base?.label || 'ingredient'}">
          <svg class="k-chop__svg" viewBox="0 0 200 132" aria-hidden="true" focusable="false">
            <defs>
              <clipPath id="k-half-l"><rect x="0" y="0" width="100" height="120"/></clipPath>
              <clipPath id="k-half-r"><rect x="100" y="0" width="100" height="120"/></clipPath>
            </defs>
            <g class="k-chop__board">
              <rect x="26" y="92" width="148" height="16" rx="8" fill="${K.paperShade}" stroke="${K.ink}" stroke-width="2.5"/>
              <circle cx="38" cy="100" r="3" fill="${K.paper2}" stroke="${K.ink}" stroke-width="1.8"/>
              <path d="M56 100h108" stroke="${K.paper}" stroke-width="2" opacity=".5"/>
            </g>
            <ellipse cx="100" cy="106" rx="27" ry="4" fill="rgba(58,45,85,.13)"/>
            <g class="k-chop__food" style="--k-turn:${ri(-10, 10)}deg">
              <g clip-path="url(#k-half-l)" class="k-chop__half k-chop__half--l"><svg x="72" y="52" width="56" height="56" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-${icon}"/></svg></g>
              <g clip-path="url(#k-half-r)" class="k-chop__half k-chop__half--r"><svg x="72" y="52" width="56" height="56" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-${icon}"/></svg></g>
            </g>
            <g class="k-chop__knife">
              <rect x="95" y="10" width="10" height="26" rx="5" fill="${K.brass}" stroke="${K.ink}" stroke-width="2.5"/>
              <path d="M95 34h10l12 28c-9 7-25 7-34 0z" fill="${K.paperLight}" stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round"/>
              <path d="M98 38c-2 8-1 16 3 24" fill="none" stroke="${K.paperShade}" stroke-width="2"/>
            </g>
            <g class="k-chop__timing">
              <rect x="40" y="116" width="120" height="9" rx="4.5" fill="${K.paper2}" stroke="${K.ink}" stroke-width="2"/>
              <rect x="77" y="117.4" width="46" height="6.2" rx="3.1" fill="${K.mintDeep}"/>
              <path d="M97.5 116.5h5" stroke="${K.ink}" stroke-width="2" stroke-linecap="round" opacity=".5"/>
              <line class="k-chop__mark" x1="100" y1="113.8" x2="100" y2="127.2" stroke="${K.chilliDeep}" stroke-width="3" stroke-linecap="round"/>
            </g>
          </svg>
          <span class="k-chop__bits" aria-hidden="true"></span>
        </button>
        <div class="k-chop__hud">
          <span class="k-dots" aria-hidden="true">${Array.from({ length: 5 }, () => '<i></i>').join('')}</span>
          <span class="k-chop__score" role="status">0 / 10</span>
        </div>
        <p class="k-chop__line" role="status">${rm ? 'tap anywhere on the board.' : 'wait for the blade. then tap.'}</p>
      </div>`;

    const scene = q('.k-chop__scene', host);
    const knife = q('.k-chop__knife', host);
    const mark = q('.k-chop__mark', host);
    const food = q('.k-chop__food', host);
    const bits = q('.k-chop__bits', host);
    const dots = qa('.k-dots i', host);
    const scoreEl = q('.k-chop__score', host);
    const line = q('.k-chop__line', host);

    let cuts = 0;
    let points = 0;
    let t0 = performance.now();
    let paused = 0;
    let freezeUntil = 0;
    let freezeT = 0;
    let pauseAt = 0;
    let finished = false;
    let idleTimer = 0;
    const PERIOD = 1300;
    const MAX = 26;

    const angleAt = now => {
      if (now < freezeUntil) return Math.sin((freezeT / PERIOD) * Math.PI * 2) * MAX;
      const t = now - t0 - paused;
      return Math.sin((t / PERIOD) * Math.PI * 2) * MAX;
    };

    const drawKnife = angle => {
      knife.setAttribute('transform', `rotate(${angle.toFixed(2)} 100 12)`);
      if (mark) {
        const x = (40 + ((angle + MAX) / (MAX * 2)) * 120).toFixed(1);
        mark.setAttribute('x1', x);
        mark.setAttribute('x2', x);
      }
    };

    const armIdle = () => {
      window.clearTimeout(idleTimer);
      idleTimer = bag.timeout(() => rabbitCut(), 3000);
    };

    const burst = () => {
      if (rm) return;
      const colors = [K.brass, K.chilli, K.mintDeep, K.paperShade];
      for (let i = 0; i < 8; i++) {
        const bit = document.createElement('i');
        bit.style.setProperty('--dx', `${rnd(-46, 46)}px`);
        bit.style.setProperty('--dy', `${rnd(-40, 18)}px`);
        bit.style.setProperty('--rot', `${rnd(-160, 160)}deg`);
        bit.style.background = pickOne(colors);
        bits.append(bit);
        bag.timeout(() => bit.remove(), 640);
      }
    };

    const updateHud = () => {
      scoreEl.textContent = `${points} / 10`;
      dots.forEach((dot, i) => {
        const state = dot.dataset.state;
        dot.classList.toggle('is-on', i < cuts);
        dot.classList.toggle('is-perfect', state === 'perfect');
        dot.classList.toggle('is-good', state === 'good');
        dot.classList.toggle('is-rabbit', state === 'rabbit');
      });
    };

    const finish = () => {
      finished = true;
      window.clearTimeout(idleTimer);
      run.scores.chop = points;
      api.setActions({ nextEnabled: true, skip: false });
      const verdict = points >= 9 ? 'surgical. the rabbit is impressed.' : points >= 6 ? 'solid knife work. some fingers intact.' : 'the board is fine. the ingredient is not.';
      line.textContent = verdict;
      scoreEl.textContent = `${points} / 10`;
      say(`Chop finished. ${points} out of 10. ${verdict}`);
      ksfx.stars(points >= 8 ? 4 : points >= 5 ? 2 : 1);
    };

    const registerCut = (kind, pts) => {
      if (finished) return;
      cuts++;
      points += pts;
      dots[cuts - 1].dataset.state = kind;
      updateHud();
      if (cuts >= 5) finish();
    };

    const split = () => {
      food.classList.remove('is-cut');
      void food.getBoundingClientRect();
      food.style.setProperty('--k-turn', `${ri(-14, 14)}deg`);
      food.classList.add('is-cut');
      scene.classList.remove('is-shake');
      void scene.offsetWidth;
      scene.classList.add('is-shake');
      burst();
    };

    const chopAt = angle => {
      if (finished) return;
      const a = Math.abs(angle);
      let kind = 'miss';
      let pts = 0;
      if (rm) { kind = 'perfect'; pts = 2; }
      else if (a <= 4) { kind = 'perfect'; pts = 2; }
      else if (a <= 10) { kind = 'good'; pts = 1; }
      split();
      if (kind === 'perfect' && !rm) {
        // hitstop: the blade hangs mid-swing for 55ms, then resumes where it stopped
        const now = performance.now();
        freezeT = now - t0 - paused;
        freezeUntil = now + 55;
        paused += 55;
        scene.classList.remove('is-perfect');
        void scene.offsetWidth;
        scene.classList.add('is-perfect');
        bag.timeout(() => scene.classList.remove('is-perfect'), 240);
      }
      ksfx.chop(kind === 'perfect');
      registerCut(kind, pts);
      if (!finished) {
        line.textContent = kind === 'perfect' ? 'perfect cut.' : kind === 'good' ? 'clean enough.' : 'missed the ingredient. bold.';
        armIdle();
      }
    };

    const tap = () => {
      if (finished) return;
      ksfx.unlock();
      chopAt(rm ? 0 : angleAt(performance.now()));
    };

    const rabbitCut = () => {
      if (finished) return;
      drawKnife(0);
      split();
      ksfx.chop(false);
      dots[cuts].dataset.state = 'rabbit';
      registerCut('rabbit', 1);
      if (!finished) {
        line.textContent = 'the rabbit cut one for you. it counted.';
        armIdle();
      }
    };

    scene.addEventListener('click', tap);

    if (!rm) {
      tick(bag, now => {
        if (finished) return false;
        drawKnife(angleAt(now));
      });
    } else {
      drawKnife(0);
    }

    armIdle();
    bag.cleanup(() => window.clearTimeout(idleTimer));
    api.setActions({ back: true, skip: true, nextLabel: 'to the stove', nextEnabled: false });

    return () => bag.clear();
  }

  /* ---------- page 3 · cook ---------- */
  function mountCook(host, api) {
    const bag = makeBag();
    const method = run.method || 'tawa';
    const rm = reducedMotion();
    const DURATION = 6000;
    const BANDS = {
      tawa: { lo: 132, hi: 166 },
      microwave: { lo: 112, hi: 172 },
      airfryer: { lo: 134, hi: 176 },
      jugaad: { lo: 78, hi: 212 },
    };
    const RATES = {
      tawa: { up: 150, down: 170 },
      microwave: { up: 120, down: 90 },
      airfryer: { up: 128, down: 116 },
      jugaad: { up: 140, down: 124 },
    };
    const METHOD_NOTE = {
      tawa: 'the tawa heats fast and the window is narrow. short bursts.',
      microwave: 'the microwave heats in steps. hold, release, hold.',
      airfryer: 'the air fryer drifts. follow the green.',
      jugaad: 'jugaad flickers, but it forgives almost anything.',
    };
    const baseId = picksList().base[0];
    const base = baseId ? byId('base', baseId) : null;
    const band = BANDS[method] || BANDS.tawa;
    const rate = RATES[method] || RATES.tawa;

    host.innerHTML = `
      <div class="k-cook">
        <p class="k-goal" id="k-cook-goal">hold to heat. keep it in the green for six seconds. ${METHOD_NOTE[method]}</p>
        <div class="k-cook__scene">
          <svg class="k-cook__art" viewBox="0 0 200 110" aria-hidden="true" focusable="false">
            <g class="k-cook__flame">
              <path class="k-cook__flame-out" d="M68 96c-6-12 2-16 4-24 4 6 2 10 6 12 2-8 6-12 4-20 8 8 10 16 8 22 4-4 4-8 8-10 4 8 6 12 2 20z" fill="${K.chilli}" stroke="${K.ink}" stroke-width="2.5" stroke-linejoin="round"/>
              <path class="k-cook__flame-in" d="M84 96c-2-6 2-8 4-12 2 4 6 6 6 12z" fill="${K.brass}"/>
            </g>
            <g class="k-cook__pan">
              <path d="M44 64c0 20 26 34 56 34s56-14 56-34" fill="${K.ink}"/>
              <ellipse cx="100" cy="64" rx="56" ry="14" fill="${K.inkSoft}"/>
              <ellipse cx="100" cy="64" rx="48" ry="10.5" fill="#2B2140"/>
              <path d="M156 60h26v8h-26" fill="${K.ink}"/>
              <path d="M18 60h26v8H18" fill="${K.ink}"/>
            </g>
            <g class="k-cook__food">
              <ellipse cx="100" cy="63" rx="34" ry="6.5" fill="${K.brass}"/>
              <circle cx="86" cy="61" r="2.2" fill="${K.brassLight}"/>
              <circle cx="112" cy="64" r="2" fill="${K.brassLight}"/>
              <circle cx="100" cy="60" r="1.6" fill="${K.paperLight}"/>
            </g>
            <g class="k-cook__smoke" fill="none" stroke="${K.inkSoft}" stroke-width="2.4" stroke-linecap="round" opacity="0">
              <path d="M78 52c-5-6 5-8 0-15s4-8 0-14"/>
              <path d="M100 48c-5-6 5-8 0-15s4-8 0-14"/>
              <path d="M122 52c-5-6 5-8 0-15s4-8 0-14"/>
            </g>
          </svg>
          <div class="k-dial" role="meter" aria-label="Heat" aria-valuemin="0" aria-valuemax="240" aria-valuenow="0">
            <svg viewBox="0 0 120 88" aria-hidden="true" focusable="false">
              <path class="k-dial__track" d="" fill="none" stroke="${K.paperShade}" stroke-width="9" stroke-linecap="round"/>
              <path class="k-dial__band" d="" fill="none" stroke="${K.mintDeep}" stroke-width="9" stroke-linecap="round"/>
              <g class="k-dial__ticks" stroke="${K.ink}" stroke-width="1.4" stroke-linecap="round"></g>
              <line class="k-dial__needle" x1="60" y1="58" x2="60" y2="24" stroke="${K.chilliDeep}" stroke-width="3" stroke-linecap="round"/>
              <circle cx="60" cy="58" r="4" fill="${K.ink}"/>
            </svg>
            <p class="k-dial__readout"><b>0</b><span>°</span></p>
          </div>
        </div>
        <div class="k-cook__meter" role="progressbar" aria-label="Cooking time" aria-valuemin="0" aria-valuemax="6" aria-valuenow="0"><span></span></div>
        <button class="k-hold" type="button">
          <span class="k-hold__label">hold to heat</span>
          <span class="k-hold__key" aria-hidden="true">space</span>
        </button>
        <div class="k-cook__foot">
          <p class="k-cook__line" role="status">${base ? base.label : 'the pan'} is waiting.</p>
          <button class="k-rabbit-cook" type="button" hidden>let the rabbit cook</button>
        </div>
      </div>`;

    const scene = q('.k-cook__scene', host);
    const dial = q('.k-dial', host);
    const needle = q('.k-dial__needle', host);
    const readout = q('.k-dial__readout b', host);
    const track = q('.k-dial__track', host);
    const bandPath = q('.k-dial__band', host);
    const ticks = q('.k-dial__ticks', host);
    const meter = q('.k-cook__meter', host);
    const meterFill = q('.k-cook__meter span', host);
    const holdBtn = q('.k-hold', host);
    const holdLabel = q('.k-hold__label', host);
    const line = q('.k-cook__line', host);
    const rabbitBtn = q('.k-rabbit-cook', host);
    const smoke = q('.k-cook__smoke', host);

    const polar = (heat, r) => {
      const a = (210 - clamp(heat, 0, 240)) * Math.PI / 180;
      return [60 + r * Math.cos(a), 58 - r * Math.sin(a)];
    };
    const arcPath = (lo, hi, r) => {
      const [x1, y1] = polar(lo, r);
      const [x2, y2] = polar(hi, r);
      const large = hi - lo > 180 ? 1 : 0;
      // sweep 1 = clockwise on screen = from lo up over the top to hi
      return `M${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    };

    track.setAttribute('d', arcPath(0, 240, 42));
    ticks.innerHTML = Array.from({ length: 9 }, (_, i) => {
      const [x1, y1] = polar(i * 30, 34);
      const [x2, y2] = polar(i * 30, 27);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    }).join('');

    let holding = false;
    let heat = 12;
    let elapsed = 0;
    let inBand = 0;
    let last = 0;
    let done = false;
    let autoCook = false;
    let finishedScore = null;
    let lastInput = performance.now();
    let stepClock = 0;
    let readoutClock = 0;
    let ariaClock = 0;
    let wasInBand = false;
    let lastPulse = 0;
    let lastSizzle = -1;

    const currentBand = () => {
      const b = { ...band };
      if (method === 'airfryer' && !rm) {
        const drift = Math.sin(elapsed / 650) * 24;
        b.lo += drift;
        b.hi += drift;
      }
      return b;
    };

    const setOffer = show => {
      const hadFocus = document.activeElement === rabbitBtn;
      rabbitBtn.hidden = !show;
      // hiding the button under focus drops focus to <body>: hand it to the next action
      if (!show && hadFocus) api.focusNext();
    };

    const finish = () => {
      if (done) return;
      done = true;
      const score = autoCook ? 6 : clamp(Math.round((inBand / Math.max(1, elapsed)) * 10), 0, 10);
      finishedScore = score;
      run.scores.heat = score;
      holding = false;
      const holdHadFocus = document.activeElement === holdBtn;
      holdBtn.disabled = true;
      holdLabel.textContent = 'done';
      api.setActions({ nextEnabled: true, skip: false });
      if (holdHadFocus) api.focusNext();
      line.textContent = score >= 9 ? 'perfect sear. the kadhai respects you.' : score >= 6 ? 'decent heat. nothing is on fire.' : score >= 3 ? 'a little scorched. the rabbit will cope.' : 'the rabbit has questions about the flame.';
      say(`Cooking done. Heat ${score} out of 10.`);
      ksfx.sizzleStop();
      ksfx.ding();
      setOffer(score < 6);
    };

    const startHold = () => {
      if (done) return;
      holding = true;
      lastInput = performance.now();
      if (autoCook) { autoCook = false; setOffer(false); }
      scene.classList.add('is-held');
      ksfx.unlock();
    };
    const endHold = () => {
      holding = false;
      lastInput = performance.now();
      scene.classList.remove('is-held');
    };

    const loop = now => {
      if (!last) last = now;
      const dt = Math.min(64, now - last);
      last = now;
      if (done) return false;

      elapsed = Math.min(DURATION, elapsed + dt);
      const b = currentBand();

      if (autoCook) {
        const target = (b.lo + b.hi) / 2;
        heat += (target - heat) * Math.min(1, dt / 280);
      } else if (holding) {
        if (method === 'microwave' && !rm) {
          stepClock += dt;
          while (stepClock >= 700) {
            stepClock -= 700;
            heat = clamp(heat + rate.up * .7, 0, 240);
          }
        } else {
          heat = clamp(heat + rate.up * dt / 1000, 0, 240);
        }
      } else {
        stepClock = 0;
        heat = clamp(heat - rate.down * dt / 1000, 0, 240);
      }

      const shown = method === 'jugaad' && !rm ? clamp(heat + Math.sin(now / 55) * 16, 0, 240) : heat;
      const isIn = shown >= b.lo && shown <= b.hi;
      if (isIn) inBand += dt;
      // the rabbit cooking is the announcement that matters: band chatter must not overwrite the offer line
      if (!autoCook && isIn !== wasInBand) say(isIn ? 'in the green.' : shown < b.lo ? 'too cold.' : 'too hot.');
      if (isIn && !wasInBand && !rm && now - lastPulse > 650) {
        lastPulse = now;
        scene.classList.remove('is-band');
        void scene.offsetWidth;
        scene.classList.add('is-band');
        bag.timeout(() => scene.classList.remove('is-band'), 280);
      }
      wasInBand = isIn;

      const [nx, ny] = polar(shown, 34);
      needle.setAttribute('x2', nx.toFixed(1));
      needle.setAttribute('y2', ny.toFixed(1));
      bandPath.setAttribute('d', arcPath(b.lo, b.hi, 42));

      scene.classList.toggle('is-hot', shown > b.hi);
      scene.classList.toggle('is-cold', shown < b.lo);
      scene.classList.toggle('is-held', holding || autoCook);
      smoke.style.opacity = shown > b.hi ? String(clamp((shown - b.hi) / 40, .2, 1)) : '0';

      // the fill scales on the compositor: this loop never writes a layout property
      meterFill.style.transform = `scaleX(${elapsed / DURATION})`;
      // numbers update at ~10 Hz (and on the final frame); the bar itself stays smooth every frame
      if (now - readoutClock >= 100 || elapsed >= DURATION) {
        readoutClock = now;
        readout.textContent = String(Math.round(shown));
        meter.setAttribute('aria-valuenow', (elapsed / 1000).toFixed(1));
      }
      if (now - ariaClock > 180) {
        ariaClock = now;
        dial.setAttribute('aria-valuenow', String(Math.round(shown)));
        dial.setAttribute('aria-valuetext', `${Math.round(shown)} degrees, target ${Math.round(b.lo)} to ${Math.round(b.hi)}`);
      }
      const sizzleLevel = Math.round((shown / 240) * 20) / 20;
      if (sizzleLevel !== lastSizzle) { lastSizzle = sizzleLevel; ksfx.sizzleSet(sizzleLevel); }

      if (!holding && !autoCook && now - lastInput > 3000) {
        autoCook = true;
        line.textContent = 'the rabbit has taken the pan.';
        setOffer(true);
        say('Three seconds idle. The rabbit offers to cook.');
      }

      if (elapsed >= DURATION) finish();
    };

    const onRabbit = () => {
      if (done) {
        if (finishedScore !== null && finishedScore < 6) {
          run.scores.heat = 6;
          finishedScore = 6;
          const b = currentBand();
          const mid = Math.round((b.lo + b.hi) / 2);
          line.textContent = 'fine. the rabbit cooked it. six out of ten.';
          // the rAF loop has stopped: move the needle and the meter text with the readout
          readout.textContent = String(mid);
          const [nx, ny] = polar(mid, 34);
          needle.setAttribute('x2', nx.toFixed(1));
          needle.setAttribute('y2', ny.toFixed(1));
          dial.setAttribute('aria-valuenow', String(mid));
          dial.setAttribute('aria-valuetext', `${mid} degrees, target ${Math.round(b.lo)} to ${Math.round(b.hi)}`);
          say('The rabbit cooked it. Six out of ten.');
          ksfx.ding();
          setOffer(false);
        }
        return;
      }
      autoCook = true;
      setOffer(true);
      line.textContent = 'the rabbit has taken the pan.';
      say('The rabbit has taken the pan.');
      bag.timeout(finish, 700);
    };

    holdBtn.addEventListener('pointerdown', event => { event.preventDefault(); startHold(); });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) holdBtn.addEventListener(type, endHold);
    holdBtn.addEventListener('keydown', event => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) startHold();
    });
    holdBtn.addEventListener('keyup', event => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      endHold();
    });
    rabbitBtn.addEventListener('click', onRabbit);

    ksfx.sizzleStart();
    tick(bag, loop);
    api.setActions({ back: true, skip: true, nextLabel: 'to the plate', nextEnabled: false });

    return () => bag.clear();
  }

  function picksList() { return run?.picks || emptyPicks(); }

  /* ---------- page 4 · plate ---------- */
  function mountPlate(host, api) {
    const bag = makeBag();
    const rm = reducedMotion();
    const TOKENS = [
      { id: 'mint', icon: 'coriander', label: 'mint' },
      { id: 'sev', icon: 'sev', label: 'sev' },
      { id: 'lemon', icon: 'lemon', label: 'lemon' },
    ];
    const SPOTS = [{ x: 30, y: 36 }, { x: 64, y: 30 }, { x: 47, y: 60 }];
    const placed = [];
    let selected = null;
    let done = false;
    let idleTimer = 0;

    host.innerHTML = `
      <div class="k-plate-page">
        <p class="k-goal" id="k-plate-goal">drag a garnish onto the plate, or tap it and then a spot.</p>
        <div class="k-plate">
          <svg class="k-plate__svg" viewBox="0 0 200 140" aria-hidden="true" focusable="false">
            <ellipse cx="100" cy="70" rx="88" ry="58" fill="${K.cream}" stroke="${K.ink}" stroke-width="2.5"/>
            <ellipse cx="100" cy="70" rx="60" ry="37" fill="#F1E9FB" stroke="${K.ink}" stroke-width="1.5" opacity=".8"/>
            <path d="M38 40c8-12 20-19 32-22" fill="none" stroke="${K.paperLight}" stroke-width="3" stroke-linecap="round"/>
          </svg>
          ${SPOTS.map((spot, i) => `
            <button class="k-target" type="button" data-target="${i}" style="--x:${spot.x}%;--y:${spot.y}%"
              aria-label="Plate spot ${i + 1}, empty">${svgIcon('target')}</button>`).join('')}
        </div>
        <div class="k-tokens" role="group" aria-label="Garnishes">
          ${TOKENS.map(token => `
            <button class="k-token" type="button" data-token="${token.id}" aria-pressed="false" aria-label="${token.label} garnish">
              ${svgIcon(token.icon)}
              <span>${token.label}</span>
            </button>`).join('')}
        </div>
        <p class="k-plate__line" role="status">three garnishes. make it look expensive.</p>
      </div>`;

    const plate = q('.k-plate', host);
    const line = q('.k-plate__line', host);
    const tokenEls = qa('.k-token', host);
    const targetEls = qa('.k-target', host);

    const center = el => {
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };

    const armIdle = () => {
      window.clearTimeout(idleTimer);
      if (done) return;
      idleTimer = bag.timeout(() => rabbitPlate(), 5000);
    };

    const select = tokenEl => {
      if (done || tokenEl.classList.contains('is-used')) return;
      armIdle(); // a selection is input: the rabbit must not plate mid-choice
      selected = selected === tokenEl ? null : tokenEl;
      tokenEls.forEach(el => {
        const on = el === selected;
        el.classList.toggle('is-selected', on);
        el.setAttribute('aria-pressed', String(on));
      });
      if (selected) line.textContent = `${selected.dataset.token} in hand. pick a spot.`;
      ksfx.tap();
    };

    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(idleTimer);
      const points = { perfect: 2, good: 1, rabbit: 2 / 3 };
      const score = placed.length >= 3
        ? clamp(Math.round((4 + placed.reduce((sum, p) => sum + (points[p.quality] || 0), 0)) * 10) / 10, 0, 10)
        : 0;
      run.scores.plate = score;
      api.setActions({ nextEnabled: true, skip: false });
      line.textContent = score >= 9 ? 'that belongs in a magazine. a cheap one, but still.' : score >= 6 ? 'plated. presentable. mostly.' : 'it is on the plate. that counts.';
      say(`Plating done. ${score} out of 10.`);
      ksfx.stars(score >= 8 ? 3 : 1);
    };

    const place = (tokenEl, targetEl, distance, forced) => {
      if (done || tokenEl.classList.contains('is-used') || targetEl.classList.contains('is-filled')) return;
      let quality = forced || null;
      if (!quality) {
        if (distance <= 12) quality = 'perfect';
        else if (distance <= 30) quality = 'good';
        else {
          tokenEl.classList.remove('is-wobble');
          void tokenEl.offsetWidth;
          tokenEl.classList.add('is-wobble');
          line.textContent = 'that missed the plate. the rabbit saw it.';
          return;
        }
      }
      const token = TOKENS.find(t => t.id === tokenEl.dataset.token);
      placed.push({ id: token.id, quality });
      const hadFocus = document.activeElement === targetEl || document.activeElement === tokenEl;
      targetEl.classList.add('is-filled');
      targetEl.innerHTML = svgIcon(token.icon);
      targetEl.setAttribute('aria-label', `Spot, ${token.label} placed`);
      targetEl.disabled = true;
      tokenEl.classList.add('is-used');
      tokenEl.disabled = true;
      tokenEl.setAttribute('aria-pressed', 'false');
      if (selected === tokenEl) {
        selected = null;
        tokenEl.classList.remove('is-selected');
      }
      ksfx.clink();
      if (!rm) {
        const shine = document.createElement('span');
        shine.className = 'k-shine';
        targetEl.append(shine);
        bag.timeout(() => shine.remove(), 520);
      }
      line.textContent = quality === 'perfect' ? 'perfect. the rabbit squinted approvingly.' : 'close enough. garnish is forgiving.';
      say(`${token.label} plated, ${quality}.`);
      if (placed.length >= 3) finish();
      else armIdle();
      // the focused control just got disabled: hand focus to the next empty spot or the next action
      if (hadFocus) {
        const nextTarget = targetEls.find(t => !t.classList.contains('is-filled'));
        if (nextTarget) nextTarget.focus();
        else api.focusNext();
      }
    };

    const rabbitPlate = () => {
      if (done) return;
      const free = targetEls.filter(t => !t.classList.contains('is-filled'));
      const left = tokenEls.filter(t => !t.classList.contains('is-used'));
      const pairs = left.map((token, i) => ({ token, target: free[i] })).filter(pair => pair.target);
      if (!pairs.length) { finish(); return; }
      line.textContent = 'the rabbit is plating. it has opinions.';
      pairs.forEach(({ token, target }, i) => {
        bag.timeout(() => {
          place(token, target, 0, 'rabbit');
          if (!done && placed.length < 3) armIdle(); // a skipped drop must not stall the round
        }, i * 280);
      });
    };

    const onTokenDown = (tokenEl, event) => {
      if (done || tokenEl.classList.contains('is-used')) return;
      armIdle(); // a drag is input: the rabbit must not plate mid-drag
      const startX = event.clientX;
      const startY = event.clientY;
      let ghost = null;
      let moved = false;

      const move = moveEvent => {
        if (!moved && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 8) {
          moved = true;
          ghost = document.createElement('span');
          ghost.className = 'k-drag-ghost';
          ghost.innerHTML = tokenEl.innerHTML;
          fxLayer().append(ghost);
          bag.cleanup(() => ghost?.remove()); // a page change mid-drag must not leak the ghost
        }
        if (ghost) {
          ghost.style.left = `${moveEvent.clientX}px`;
          ghost.style.top = `${moveEvent.clientY}px`;
        }
      };
      const up = upEvent => {
        tokenEl.removeEventListener('pointermove', move);
        tokenEl.removeEventListener('pointerup', up);
        tokenEl.removeEventListener('pointercancel', up);
        if (ghost) ghost.remove();
        if (!moved) return; // a plain tap: let the click handler select it
        tokenEl.dataset.suppressClick = '1';
        bag.timeout(() => delete tokenEl.dataset.suppressClick, 350);
        const drop = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
        const targetEl = drop?.closest('.k-target');
        if (targetEl && !targetEl.classList.contains('is-filled')) {
          const c = center(targetEl);
          place(tokenEl, targetEl, Math.hypot(upEvent.clientX - c.x, upEvent.clientY - c.y));
        } else {
          tokenEl.classList.remove('is-wobble');
          void tokenEl.offsetWidth;
          tokenEl.classList.add('is-wobble');
          line.textContent = 'drop it on the plate, chef.';
        }
      };
      tokenEl.setPointerCapture?.(event.pointerId);
      tokenEl.addEventListener('pointermove', move);
      tokenEl.addEventListener('pointerup', up);
      tokenEl.addEventListener('pointercancel', up);
    };

    tokenEls.forEach(tokenEl => {
      tokenEl.addEventListener('pointerdown', event => onTokenDown(tokenEl, event));
      tokenEl.addEventListener('click', event => {
        if (tokenEl.dataset.suppressClick) return;
        select(tokenEl);
        // keyboard activation: hop to the first empty spot so the plate follows the pick
        if (event.detail === 0 && selected === tokenEl) {
          const spot = targetEls.find(t => !t.classList.contains('is-filled'));
          if (spot) spot.focus(); else api.focusNext();
        }
      });
    });

    targetEls.forEach(targetEl => {
      targetEl.addEventListener('click', event => {
        if (!selected) { line.textContent = 'pick a garnish first.'; return; }
        if (targetEl.classList.contains('is-filled')) return;
        const tokenEl = selected;
        const c = center(targetEl);
        // a tap scores exactly like a drop: distance from the tapped point to the spot.
        // keyboard activation (Enter/Space) reports 0,0 and counts as a centred tap.
        const tapped = event.clientX !== 0 || event.clientY !== 0;
        const distance = tapped ? Math.hypot(event.clientX - c.x, event.clientY - c.y) : 0;
        place(tokenEl, targetEl, distance);
      });
    });

    armIdle();
    api.setActions({ back: true, skip: true, nextLabel: 'the verdict', nextEnabled: false });

    return () => bag.clear();
  }

  /* ---------- scoring: picks 40 · heat 25 · chop 20 · plate 15 ---------- */
  const COMBO_RULES = [
    { ids: ['maggi', 'cheese'], points: 2, tag: 'cheese' },
    { ids: ['bread', 'cheese'], points: 1 },
    { ids: ['rice', 'butter'], points: 1 },
    { ids: ['mushroom', 'butter'], points: 1 },
    { ids: ['paneer', 'capsicum'], points: 1 },
    { ids: ['curd', 'honey'], points: 1 },
    { ids: ['peanut', 'chocolate'], points: 1 },
    { ids: ['chocolate', 'chilli'], points: -1, tag: 'sweet-heat' },
    { ids: ['chocolate', 'onion'], points: -3 },
    { ids: ['sugar', 'schezwan'], points: -2 },
  ];

  /* ---------- the secret menu: combos worth a named dish ---------- */
  const SECRET_KEY = 'kashvi-secrets';
  const SECRETS = [
    {
      id: 'chilly-champion',
      name: 'Chilly Potato Champion',
      lore: 'ketchup-glossed, chilli-dusted: the plate every Dilli kid orders and every Dilli mother judges.',
      seal: 'medal',
      ids: ['potato', 'chilli', 'ketchup'],
      points: 3,
      tag: 'chilly',
    },
    {
      id: 'dahi-bhalla',
      name: 'Chandni Chowk Dahi Bhalla',
      lore: 'cold curd, soft potato, sev on top: the oldest hug in the lane, served in a leaf bowl.',
      seal: 'seal',
      ids: ['potato', 'curd', 'sev'],
      points: 3,
    },
    {
      id: 'karol-bagh-maggi',
      name: 'Karol Bagh Maggi Mahal',
      lore: 'hostel maggi with cheese and butter, eaten standing up while the kettle is still warm.',
      seal: 'star',
      ids: ['maggi', 'cheese', 'butter'],
      points: 3,
    },
  ];

  // a dish can clear the secret threshold without matching a listed combo
  const HOUSE_SECRET = {
    id: 'rabbits-off-menu',
    name: "Rabbit's Off-Menu Special",
    lore: 'no fixed recipe. whatever the pan had. the rabbit denies everything.',
    seal: 'rabbit-head',
  };

  const allSecrets = () => [...SECRETS, HOUSE_SECRET];
  const secretById = id => allSecrets().find(secret => secret.id === id) || null;

  const loadSecrets = () => {
    let parsed = [];
    try { parsed = JSON.parse(storeGet(SECRET_KEY) || '[]'); } catch { parsed = []; }
    if (!Array.isArray(parsed)) parsed = [];
    const known = new Set(allSecrets().map(secret => secret.id));
    return [...new Set(parsed.map(String).filter(id => known.has(id)))];
  };

  let unlockedSecrets = loadSecrets();

  const unlockSecret = id => {
    if (!id || unlockedSecrets.includes(id)) return false;
    unlockedSecrets = [...unlockedSecrets, id];
    storeSet(SECRET_KEY, JSON.stringify(unlockedSecrets));
    return true;
  };

  const METHOD_ADJ = { tawa: 'Tawa-Tossed', microwave: 'Microwave-Zapped', airfryer: 'Air-Whipped', jugaad: 'Jugaad-Juggled' };

  function computeResult() {
    const picks = run.picks;
    const flat = Object.entries(picks).flatMap(([group, ids]) => ids.map(id => ({ group, ...(byId(group, id) || {}) })));
    const has = id => flat.some(item => item.id === id);
    const base = flat.find(item => item.group === 'base') || { label: 'mystery', icon: 'potato', comfort: 2 };
    const method = run.method || 'tawa';

    const combos = COMBO_RULES.filter(rule => rule.ids.every(has));
    const secret = SECRETS.find(entry => entry.ids.every(has)) || null;
    const bonus = combos.reduce((sum, rule) => sum + rule.points, 0) + (secret ? secret.points : 0);
    const tags = combos.filter(rule => rule.tag && rule.points > 0).map(rule => rule.tag);
    if (secret?.tag) tags.push(secret.tag);
    if (has('chocolate') && has('chilli')) tags.push('sweet-heat');

    const picksScore = clamp(
      4 + Math.min(2, picks.addon.length) + (picks.masala.length ? 1 : 0) + (picks.sauce.length ? 1 : 0) + (picks.topping.length ? 1 : 0) + bonus,
      0, 10
    );

    const chop = run.scores.chop ?? 6;
    const heat = run.scores.heat ?? 6;
    const plate = run.scores.plate ?? 6;
    const overall = clamp(picksScore * .4 + heat * .25 + chop * .2 + plate * .15, 0, 10);

    let stars = clamp(Math.max(1, Math.round(overall / 2)), 1, 5);
    if (has('potato') && has('chilli') && has('ketchup')) stars = 5;
    if (has('chocolate') && has('onion')) stars = 1;

    const spice = clamp(1 + flat.reduce((sum, item) => sum + (item.spice || 0), 0), 0, 10);
    const comfort = clamp(flat.reduce((sum, item) => sum + (item.comfort || 0), 0) + (has('butter') || has('cheese') ? 1 : 0), 0, 10);
    const chaos = clamp(2 + flat.filter(item => item.chaos).length + (method === 'jugaad' ? 3 : method === 'microwave' ? 1 : 0) + (has('chocolate') ? 2 : 0), 0, 10);
    const looks = clamp(Math.round(plate / 2) + (picks.topping.length ? 2 : 0) + (method === 'airfryer' ? 1 : 0) + (base.id === 'bread' ? 1 : 0) + ri(0, 2), 0, 10);

    const techniqueAvg = (chop + heat + plate) / 3;
    const technique = techniqueAvg >= 8 ? 'Flambéed' : techniqueAvg >= 6 ? 'Pan-Seared' : techniqueAvg >= 4 ? 'Home-Style' : 'Improvised';
    const topping = picks.topping[0] ? byId('topping', picks.topping[0]) : null;
    const name = `${METHOD_ADJ[method] || 'Pan-Tossed'} ${cap(base.label)}, ${technique}${topping ? ` with ${cap(topping.label)}` : ''}`;

    let review;
    if (has('potato') && has('chilli') && has('ketchup')) review = 'this is chilly potato with extra steps. i respect it. 10/10.';
    else if (has('chocolate') && has('onion') && stars <= 2) review = 'you are banned from the kitchen.';
    else if (has('chocolate') && has('chilli')) review = 'bold. probably illegal. the rabbit cried.';
    else if (has('maggi') && has('cheese')) review = "chef's kiss. this is the national dish of 2 AM.";
    else if (has('bread') && has('chocolate')) review = "that's a sandwich in denial.";
    else {
      const opener = pickOne(stars >= 4 ? OPENERS_GOOD : stars === 3 ? OPENERS_MID : OPENERS_BAD);
      const callout = pickOne(flat.filter(item => item.group !== 'method'));
      review = `${opener} ${callout ? NOTES[callout.id] || '' : ''} ${NOTES[method] || ''} ${pickOne(stars >= 4 ? CLOSERS_GOOD : stars === 3 ? CLOSERS_MID : CLOSERS_BAD)}`
        .replace(/\s+/g, ' ').trim();
    }
    const gameCallouts = [];
    if (chop >= 9) gameCallouts.push('your knife work is suspiciously professional.');
    else if (chop <= 2) gameCallouts.push('the knife won. i saw it.');
    if (heat >= 9) gameCallouts.push('perfect heat. did you actually watch it?');
    else if (heat <= 2) gameCallouts.push('it is burnt. we both know it is burnt.');
    if (plate >= 9) gameCallouts.push('the plating is doing a lot of heavy lifting.');
    if (gameCallouts.length) review = `${review} ${gameCallouts[0]}`;

    return {
      name,
      stars,
      verdict: VERDICTS[stars],
      overall: Math.round(overall * 10) / 10,
      picksScore: Math.round(picksScore * 10) / 10,
      chop, heat, plate,
      bonus,
      secret: secret ? { id: secret.id, name: secret.name, lore: secret.lore, seal: secret.seal } : null,
      tags: [...new Set(tags)],
      meters: { spice, comfort, chaos, looks },
      review,
      method,
      baseIcon: base.icon || 'potato',
    };
  }

  /* ---------- page 5 · verdict ---------- */
  function mountVerdict(host, api) {
    const bag = makeBag();
    if (!run.result) run.result = computeResult();
    const result = run.result;
    // a listed secret names the dish; no legal pick combo reaches bonus 3 without one
    // (max is 2, e.g. maggi + cheese), so the house special opens at 2
    const revealed = result.bonus >= 3
      ? (result.secret || HOUSE_SECRET)
      : (result.bonus >= 2 && !result.secret ? HOUSE_SECRET : null);

    if (revealed) unlockSecret(revealed.id);

    if (!run.saved) {
      run.saved = true;
      saveRecipe({
        name: result.name, stars: result.stars, verdict: result.verdict, overall: result.overall,
        chop: result.chop, heat: result.heat, plate: result.plate, chaos: result.meters.chaos,
        tags: result.tags, meters: result.meters, method: result.method,
        secret: revealed ? revealed.id : '', ts: Date.now(),
      });
    }

    const starHTML = Array.from({ length: 5 }, (_, i) =>
      `<svg class="k-star${i < result.stars ? ' is-on' : ''}" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-star"/></svg>`).join('');

    const medalFor = (key, score) => {
      const tier = score >= 8 ? 'gold' : score >= 5 ? 'silver' : 'bronze';
      return `<li class="k-medal k-medal--${tier}">
        <svg class="k-medal__art" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-medal"/></svg>
        <span class="k-medal__label">${MEDAL_LABEL[key]}</span>
        <b class="k-medal__score">${score}</b>
      </li>`;
    };

    const meter = ([label, value]) => `
      <div class="k-meter">
        <span class="k-meter__label">${label} <b>${value}</b></span>
        <span class="k-meter__bar"><span class="k-meter__fill" style="--p:${value / 10}"></span></span>
      </div>`;

    host.innerHTML = `
      <div class="k-verdict${revealed ? ' k-verdict--secret' : ''}">
        <div class="k-verdict__top">
          <span class="k-verdict__stamp" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#k-stamp"/></svg></span>
          <div class="k-verdict__headline">
            <h3 class="k-dish">${result.name}</h3>
            <p class="k-stars"><span class="k-sr">${result.stars} out of 5 stars</span>${starHTML}</p>
            <p class="k-verdict__line">${result.verdict}</p>
          </div>
        </div>
        <ul class="k-medals">${medalFor('chop', result.chop)}${medalFor('heat', result.heat)}${medalFor('plate', result.plate)}</ul>
        <div class="k-meters">${Object.entries(result.meters).map(meter).join('')}</div>
        <div class="k-review">
          <svg class="k-review__face" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-rabbit-head"/></svg>
          <p class="k-review__text" id="k-review-text"></p>
        </div>
        ${revealed ? `<div class="k-secret-card">
          <span class="k-secret-card__seal" aria-hidden="true">${svgIcon(revealed.seal, 'k-secret-card__seal-art')}</span>
          <span class="k-secret-card__body">
            <span class="k-secret-card__kicker">secret menu unlocked</span>
            <span class="k-secret-card__name">${esc(revealed.name)}</span>
            <span class="k-secret-card__lore">${esc(revealed.lore)}</span>
          </span>
        </div>` : ''}
        <p class="k-tip">${pickOne(TIPS)}</p>
      </div>`;

    const reviewEl = q('#k-review-text', host);
    const review = result.review;
    if (reducedMotion()) reviewEl.textContent = review;
    else {
      let i = 0;
      const step = () => {
        if (!reviewEl.isConnected) return;
        reviewEl.textContent = review.slice(0, ++i);
        if (i < review.length) bag.timeout(step, 14);
      };
      step();
    }

    const verdictLine = `${result.name}. ${result.verdict}. ${result.stars} out of 5 stars.${revealed ? ` Secret menu unlocked: ${revealed.name}.` : ''}`;
    // lands just after the page controller's own "verdict. page 5 of 6." announcement
    bag.timeout(() => say(verdictLine), 80);
    ksfx.stars(result.stars);
    if (revealed) bag.timeout(() => ksfx.ding(), 320);
    api.setActions({ back: false, skip: false, nextLabel: 'the recipe book', nextEnabled: true });

    return () => bag.clear();
  }

  /* ---------- page 6 · book ---------- */
  function mountBook(host, api) {
    const bag = makeBag();
    book = loadBook();
    unlockedSecrets = loadSecrets();
    const PAGE_SIZE = 3;
    let page = 0;
    const pageCount = Math.max(1, Math.ceil(book.length / PAGE_SIZE));

    const badges = [
      ['first dish', book.length >= 1],
      ['five dishes', book.length >= 5],
      ['chaos chef', book.some(r => r.meters.chaos >= 9)],
      ['sweet heat', book.some(r => r.tags.includes('sweet-heat'))],
      ['chilly certified', book.some(r => r.tags.includes('chilly'))],
      ["rabbit's favourite", book.some(r => r.stars >= 5)],
      ['knife work', book.some(r => r.chop >= 10)],
      ['fire dancer', book.some(r => r.heat >= 9)],
      ['pretty plate', book.some(r => r.plate >= 10)],
      ['secret menu', unlockedSecrets.length >= 1],
    ];

    const stats = () => {
      const dishes = book.length;
      const best = dishes ? Math.max(...book.map(r => r.stars)) : 0;
      const average = dishes ? (book.reduce((sum, r) => sum + r.overall, 0) / dishes).toFixed(1) : '0';
      return { dishes, best, average };
    };

    const entryHTML = (recipe, index) => {
      const secret = recipe.secret ? secretById(recipe.secret) : null;
      return `
      <li class="k-book__entry${index < PAGE_SIZE ? ' is-shown' : ''}${secret ? ' k-book__entry--secret' : ''}" data-index="${index}"${secret ? ` title="secret menu: ${esc(secret.name)}"` : ''}>
        <span class="k-book__entry-name">${secret ? svgIcon('seal', 'k-book__entry-seal') : ''}${esc(recipe.name)}${secret ? `<span class="k-sr"> (secret menu)</span>` : ''}</span>
        <span class="k-book__entry-stars"><span class="k-sr">${recipe.stars} out of 5 stars</span><span aria-hidden="true">${'★'.repeat(recipe.stars)}${'☆'.repeat(5 - recipe.stars)}</span></span>
        <span class="k-book__entry-verdict">${esc(recipe.verdict)}</span>
      </li>`;
    };

    const render = () => {
      const s = stats();
      host.innerHTML = `
        <div class="k-book">
          <div class="k-book__scroll">
            <p class="k-book__stats">
              <span><b>${s.dishes}</b> dish${s.dishes === 1 ? '' : 'es'}</span>
              <span><b>${s.best}★</b> best</span>
              <span><b>${s.average}</b> average</span>
            </p>
            <ul class="k-book__list" aria-label="Saved recipes">
              ${book.map(entryHTML).join('')}
            </ul>
            <div class="k-book__pager" ${book.length > PAGE_SIZE ? '' : 'hidden'}>
              <button class="k-book__arrow" type="button" data-dir="-1" aria-label="Earlier recipes">‹</button>
              <span class="k-book__count" aria-live="polite">${page + 1} / ${pageCount}</span>
              <button class="k-book__arrow" type="button" data-dir="1" aria-label="Later recipes">›</button>
            </div>
            ${unlockedSecrets.length ? `<div class="k-book__secrets">
              <p class="k-book__secrets-title">secret menu</p>
              <ul class="k-book__secret-list" aria-label="Unlocked secret dishes">
                ${unlockedSecrets.map(id => {
                  const secret = secretById(id);
                  if (!secret) return '';
                  return `<li class="k-book__secret" title="${esc(secret.lore)}">
                    ${svgIcon(secret.seal, 'k-badge__seal')}
                    <span>${esc(secret.name)}</span>
                  </li>`;
                }).join('')}
              </ul>
            </div>` : ''}
            <p class="k-book__empty" ${book.length ? 'hidden' : ''}>nothing saved yet. cook something questionable.</p>
          </div>
          <ul class="k-book__badges" aria-label="Kitchen badges">
            ${badges.map(([label, earned]) => `
              <li class="k-badge${earned ? ' is-earned' : ''}">
                <svg class="k-badge__seal" viewBox="0 0 64 64" aria-hidden="true"><use href="#k-seal"/></svg>
                <span>${label}</span>
              </li>`).join('')}
          </ul>
        </div>`;

      // the ends of the book are not page turns: mark them so they neither
      // look enabled nor play the page sound
      const syncPager = () => {
        q('.k-book__count', host).textContent = `${page + 1} / ${pageCount}`;
        qa('.k-book__arrow', host).forEach(btn => {
          const next = page + Number(btn.dataset.dir);
          btn.setAttribute('aria-disabled', String(next < 0 || next >= pageCount));
        });
      };

      syncPager();

      qa('.k-book__arrow', host).forEach(btn => {
        btn.addEventListener('click', () => {
          const next = page + Number(btn.dataset.dir);
          if (next < 0 || next >= pageCount) return;
          page = next;
          qa('.k-book__entry', host).forEach((entry, i) => {
            entry.classList.toggle('is-shown', Math.floor(i / PAGE_SIZE) === page);
          });
          syncPager();
          ksfx.page();
        });
      });
    };

    render();
    api.setActions({ back: false, skip: false, nextLabel: 'cook another', nextEnabled: true });

    return () => bag.clear();
  }

  /* ---------- page controller ---------- */
  const PAGE_MOUNTS = {
    prep: mountPrep,
    chop: mountChop,
    cook: mountCook,
    plate: mountPlate,
    verdict: mountVerdict,
    book: mountBook,
  };

  const NEXT_LABEL = {
    prep: 'chop it', chop: 'to the stove', cook: 'to the plate',
    plate: 'the verdict', verdict: 'the recipe book', book: 'cook another',
  };

  const init = () => {
    injectSprite();

    const dialog = root.closest('dialog');
    const shell = document.createElement('div');
    shell.className = 'kitchen';
    shell.dataset.page = 'prep';
    shell.innerHTML = `
      <div class="k-stage">${STAGE}</div>
      <ol class="k-rail" aria-hidden="true">
        ${PAGES_META.map(page => `<li class="k-rail__item"><span class="k-rail__bar"></span><span class="k-rail__label">${page.short}</span></li>`).join('')}
      </ol>
      <div class="k-page" id="k-page" tabindex="-1"></div>
      <div class="k-actions">
        <button class="k-btn k-btn--back" type="button" data-act="back" aria-label="Back a page"><span class="k-btn__chev" aria-hidden="true">‹</span><span class="k-btn__word">back</span></button>
        <button class="k-btn k-btn--ghost" type="button" data-act="skip">skip</button>
        <button class="k-btn k-btn--primary" type="button" data-act="next">next</button>
      </div>
      <p class="k-live k-sr" id="k-live" role="status" aria-live="polite"></p>`;
    root.append(shell);

    const pageHost = q('#k-page', shell);
    const backBtn = q('[data-act="back"]', shell);
    const skipBtn = q('[data-act="skip"]', shell);
    const nextBtn = q('[data-act="next"]', shell);
    const railItems = qa('.k-rail__item', shell);

    let pageCleanup = null;
    let actions = { back: false, skip: false, nextLabel: 'next', nextEnabled: true };
    let isOpen = false;
    let skipSay = 0;
    // a double-tap on the same direction must not skip a page (and its payoff);
    // back then next is two different intentions, so only repeats of one kind are locked
    let lastNav = 0;
    let lastNavKind = '';
    const navLocked = kind => lastNavKind === kind && performance.now() - lastNav < 300;
    const markNav = kind => { lastNav = performance.now(); lastNavKind = kind; };
    const resetNav = () => { lastNav = 0; lastNavKind = ''; };

    const renderActions = () => {
      backBtn.hidden = !actions.back;
      skipBtn.hidden = !actions.skip;
      nextBtn.textContent = actions.nextLabel;
      nextBtn.disabled = !actions.nextEnabled;
    };

    const setActions = patch => {
      Object.assign(actions, patch);
      renderActions();
    };

    const updateRail = () => {
      railItems.forEach((item, i) => {
        item.classList.toggle('is-active', i === currentPage);
        item.classList.toggle('is-done', i < currentPage);
      });
    };

    const go = index => {
      window.clearTimeout(skipSay);
      if (pageCleanup) { try { pageCleanup(); } catch { /* never break a page change */ } pageCleanup = null; }
      ksfx.stopLoops();
      currentPage = clamp(index, 0, PAGES_META.length - 1);
      if (run) run.page = currentPage;
      const meta = PAGES_META[currentPage];
      shell.dataset.page = meta.id;
      pageHost.className = `k-page k-page--${meta.id}`;
      pageHost.innerHTML = '';
      pageHost.setAttribute('aria-label', `${meta.label}, page ${currentPage + 1} of ${PAGES_META.length}`);
      updateRail();

      const api = {
        setActions,
        focusNext: () => nextBtn.focus(),
        next: advance,
        back: goBack,
        skip: skipPage,
        jump: index => { resetNav(); go(index); },
        say,
      };
      const mount = PAGE_MOUNTS[meta.id];
      pageCleanup = (mount && mount(pageHost, api)) || null;

      if (dialog) dialog.dispatchEvent(new CustomEvent('scene', { detail: { name: meta.id } }));
      say(`${meta.label}. page ${currentPage + 1} of ${PAGES_META.length}.`);
      if (isOpen) {
        try { pageHost.focus({ preventScroll: true }); } catch { /* focus is a nicety */ }
      }
    };

    const startRun = () => {
      run = newRun();
      go(0);
    };

    const advance = () => {
      if (navLocked('next')) return; // a double-tap must not skip the verdict payoff
      markNav('next');
      const id = PAGES_META[currentPage].id;
      if (id === 'book') { startRun(); return; }
      go(currentPage + 1);
    };

    const goBack = () => {
      if (navLocked('back')) return;
      markNav('back');
      go(currentPage - 1);
    };

    const skipPage = () => {
      const id = PAGES_META[currentPage].id;
      if (id === 'chop' && run.scores.chop === null) run.scores.chop = 6;
      if (id === 'cook' && run.scores.heat === null) run.scores.heat = 6;
      if (id === 'plate' && run.scores.plate === null) run.scores.plate = 6;
      if (id === 'chop' || id === 'cook' || id === 'plate') {
        resetNav(); // another kind of navigation: the next tap is not a double-tap
        const dest = PAGES_META[currentPage + 1];
        go(currentPage + 1);
        // after the page line, so a screen reader hears the skip too instead of just the final value;
        // the verdict announces its own line at +80ms, so a skip line at +120ms would overwrite it
        if (!dest || dest.id !== 'verdict') {
          skipSay = window.setTimeout(() => say('Skipped. The rabbit gave you a six and did not even look up.'), 120);
        }
      }
    };

    nextBtn.addEventListener('click', () => {
      if (navLocked('next')) return;
      ksfx.unlock();
      ksfx.page();
      advance();
    });
    backBtn.addEventListener('click', () => {
      if (navLocked('back')) return;
      ksfx.page();
      goBack();
    });
    skipBtn.addEventListener('click', () => { ksfx.page(); skipPage(); });

    const enter = () => {
      if (isOpen) return;
      isOpen = true;
      resetNav();
      ksfx.syncMute(); // the sound toggle may have flipped since the last visit
      if (!run) run = newRun();
      go(run.page || 0);
    };

    const leave = () => {
      isOpen = false;
      if (pageCleanup) { try { pageCleanup(); } catch { /* ignore */ } pageCleanup = null; }
      ksfx.stopLoops();
      // a book peek from prep must not strand an unsaved run on page 5: reopening starts fresh
      if (run && run.page === 5 && !run.saved) run.page = 0;
    };

    if (dialog) {
      new MutationObserver(() => {
        if (dialog.open) enter(); else leave();
      }).observe(dialog, { attributes: true, attributeFilter: ['open'] });

      dialog.addEventListener('close', () => {
        leave();
        if (run && run.saved) run = null;
      });
      if (dialog.open) enter();
    }

    if (!run) run = newRun();
    go(run.page || 0);
    renderActions();
  };

  init();
})();

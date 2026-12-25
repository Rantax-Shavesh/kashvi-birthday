# Kashvi's 15th birthday site 🐰

A zero-budget, no-build-step birthday gift: plain HTML, CSS and JS. Lavender paper, a rabbit with opinions, and **ten gifts that reveal one at a time** (nine numbered boxes plus the final letter), with a mystery box on the shelf that refuses to be counted.

## What's inside

| Gift | What it is |
| --- | --- |
| 01 · The Roast Dispenser | Height jokes, Delhi jokes, 2 AM jokes, chilly potato jokes, plus a couple of secretly sweet ones |
| 02 · Height Court™ | A button that runs away from you, then issues an official **SMOL certificate** (appeals are denied) |
| 03 · Chilly Potato Catch | A 30-second rabbit game with combo multipliers, screen shake and a saved high score |
| 04 · The Katrina Booth | A Bollywood entrance generator: "Kashvi Kaif in…" plus a downloadable film poster |
| 05 · The 2 AM Kit | The to-do list and rabbit-guided breathing. (The focus timer was voted out.) |
| 06 · Chatpate Songs | 9 Hindi tracks ranked by spice, linking to YouTube |
| 07 · Open When… | Three notes for three moods |
| 08 · The Kitchen | A six-page cooking game (prep, chop, cook, plate, verdict, book): pick ingredients, chop, cook and plate, then get judged by the rabbit on spice/comfort/chaos/looks - a dish name, stars and a review, saved to the recipe book |
| 09 · Delhi, Your Version | Mark places you've been, pick your vibes, and get a Delhi type plus three recommendations |
| 10 · The Last Gift | The birthday letter. Unlocks when the other nine are opened |

The mystery box is not one of the ten: the shelf counts nine boxes and the letter, and the progress bar never counts the mystery card. It is also not a gift. Do not open it.

Before anything else, a taped **countdown card** holds the screen until **26.12 at 12:00 am** (your own local midnight, the same clock the birthday takeover uses): *"This shelf opens at midnight."* Leave the page open and it unlocks itself on the stroke of midnight with no reload - the invitation gate is already underneath, and a browser that already saved `kashvi-unlocked` goes straight to the playbill (or the shelf if the intro was seen). After midnight it never locks again.

The chat link preview is a static countdown edition, because chat apps do not run scripts and cannot tick: title *"This shelf opens at midnight 🐰"*, description *"12:00 am on the 26th, sharp. Leave the page open and watch it unlock itself."*, and the taped `og-image-midnight.png` card (the old `og-image.png` is kept for the stickers page). The browser tab title says "This shelf opens at midnight" while locked and flips back to "Happy 15th, Kashvi" at unlock. WhatsApp caches a preview per exact URL, so a link previewed before this change keeps the old card; append a harmless query string (for example `?for=kashvi`) or share a fresh one to force a new preview.

Before the shelf there is a short opening-night sequence: a taped invitation gate ("This shelf is for one person.") that cracks its wax seal when the right name is typed, a playbill intro that can be skipped, then the hero stage with the rabbit MC, the polaroid and the shelf peek.

Open all nine regular gifts and **the drawer** appears: the useful kit moves out of its box and stays on the page forever, every gift is one tap away, the rabbit sticker pack gets a shortcut, and a note for next year is waiting (it unlocks on 26.12.2027).

Everything is saved in `localStorage` under `kashvi-*` keys: `kashvi-opened` (opened gifts), `kashvi-best` (high score), `kashvi-todos` (to-do list), `kashvi-recipes` (recipe book), `kashvi-delhi` (Delhi picks), `kashvi-rabbits` (rabbit-hunt finds), `kashvi-reply` (letter reply draft), `kashvi-secrets` (secret-menu dishes), `kashvi-theme` (day/night), `kashvi-muted` (sound) and `kashvi-unlocked` (name gate). The intro flag is `sessionStorage` only, so the intro replays in a new tab.

## Run it locally

```bash
npx serve .
# or
python -m http.server 8000
```

Opening `index.html` straight from disk also works for layout and gifts. Two things only work over `http(s)` (including GitHub Pages): the **offline cache** (service workers are disabled on `file://`) and, in Chrome, the **woff2 fonts** (blocked by the browser's local-file CORS rule, so the system fallbacks take over). Use a local server to see the real thing.

## Deploy it free on GitHub Pages

1. Create a repo on GitHub, for example `lavender-shelf`.
2. From this folder:

```bash
git remote add origin https://github.com/<your-username>/lavender-shelf.git
git push -u origin main
```

3. On GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.**
4. Wait a minute, then share:

```
https://<your-username>.github.io/lavender-shelf/
```

## Files

| Path | What it is |
| --- | --- |
| `index.html` | the shelf, hero, gate, intro and every dialog |
| `styles.css`, `script.js` | main styles and behaviour (gifts, gate, intro, ambience, cake scene, sound, drawer) |
| `kitchen.css`, `kitchen.js` | the kitchen game, lazy-loaded the first time it is opened (and warmed in the background) |
| `fonts/` | self-hosted woff2 files + `fonts.css` + OFL licences (no Google Fonts requests) |
| `sw.js` | service worker: precaches the shelf so it works offline |
| `manifest.webmanifest` | installable app metadata (icons, shortcuts, screenshots) |
| `photos/` | the 12 curated photos published with the site |
| `stickers/` | the rabbit sticker pack + phone wallpapers (see `stickers/README.md`) |
| `screenshots/` | install screenshots referenced by the manifest |

## Make it yours

- `index.html` — the gift shelf, dialog copy, the letter, notes and Katrina stage text.
- `script.js` — `ROASTS` (roast lines), `SONGS` (playlist), `FILMS` / `SCENES` (Katrina booth) and `PLACES` (Delhi list).
- `kitchen.js` / `kitchen.css` — the kitchen game: `PANTRY` (ingredients with their spice/comfort/chaos scores), the six pages, scoring, verdicts and the recipe book.
- `styles.css` — colors, fonts and spacing. Everything hangs off the CSS variables at the top.
- `fonts/fonts.css` — the three typefaces: Caveat, Fraunces and Nunito (all SIL OFL, licences alongside).

Small details already baked in:

- 2 AM mode turns on automatically after 9 PM (or before 7 AM), because she's awake anyway. There's a toggle too.
- Sound is synthesized in the browser with Web Audio (no audio files), with a mute toggle.
- The Chef Judge is fully local: no API keys, no network calls, nothing to leak.
- No third-party requests at all: fonts are self-hosted, and every script, style and image is same-origin.
- 12 curated photos live in `photos/` and are published with the site; the raw originals at the repo root are gitignored and should never be committed.
- **Works offline.** On the first visit `sw.js` precaches the shelf, the kitchen, all 12 photos, the fonts and the 8+8 sticker files (~2.2 MB, in the background after load). After that the whole gift — gate, shelf, games, kitchen, letter, stickers page — opens with no signal. Pages are network-first (so a new version shows up immediately online) and fall back to the cached copy when offline or slow; other same-origin files are cached as they are visited, which includes the phone wallpapers.
- **Installable.** `manifest.webmanifest` + a 180 px Apple touch icon + maskable icons: "Add to Home Screen" gives a standalone "Kashvi 15" icon with a stickers shortcut.
- Fully responsive, made for opening on a phone: tested from 280 px wide up to 1280 px. The one accepted compromise is the letter's 4th page on ultra-short landscape screens (667×375), which runs ~24 px past the fold.

### When you change something

If you edit any file the service worker precaches (`index.html`, `styles.css`, `script.js`, `kitchen.css`, `kitchen.js`, fonts, photos, icons, `manifest.webmanifest`, `stickers/index.html` or the 8+8 sticker PNGs), bump `VERSION` at the top of `sw.js` (for example `v1` → `v2`). The new worker installs next to the old cache, activates, and deletes the old cache; pages already open pick it up on their next load.

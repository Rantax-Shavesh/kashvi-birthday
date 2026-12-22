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

Open all nine regular gifts and **the drawer** appears: the useful kit moves out of its box and stays on the page forever, every gift is one tap away, and a note for next year is waiting (it unlocks on 26.12.2027).

Everything is saved in `localStorage` under `kashvi-*` keys: `kashvi-opened` (opened gifts), `kashvi-best` (high score), `kashvi-todos` (to-do list), `kashvi-recipes` (recipe book), `kashvi-delhi` (Delhi picks), `kashvi-rabbits` (rabbit-hunt finds), `kashvi-reply` (letter reply draft), `kashvi-secrets` (secret-menu dishes), `kashvi-theme` (day/night), `kashvi-muted` (sound) and `kashvi-unlocked` (name gate). The intro flag is `sessionStorage` only, so the intro replays in a new tab.

## Run it locally

Just open `index.html` in a browser. That's it.

Or with a local server:

```bash
npx serve .
```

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

## Make it yours

- `index.html` — the gift shelf, dialog copy, the letter, notes and Katrina stage text.
- `script.js` — `ROASTS` (roast lines), `SONGS` (playlist), `FILMS` / `SCENES` (Katrina booth) and `PLACES` (Delhi list).
- `kitchen.js` / `kitchen.css` — the kitchen game: `PANTRY` (ingredients with their spice/comfort/chaos scores), the six pages, scoring, verdicts and the recipe book.
- `styles.css` — colors, fonts and spacing. Everything hangs off the CSS variables at the top.

Small details already baked in:

- 2 AM mode turns on automatically after 9 PM (or before 7 AM), because she's awake anyway. There's a toggle too.
- Sound is synthesized in the browser with Web Audio (no audio files), with a mute toggle.
- The Chef Judge is fully local: no API keys, no network calls, nothing to leak.
- 12 curated photos live in `photos/` and are published with the site; the raw originals at the repo root are gitignored and should never be committed.
- Installable to the home screen via `manifest.webmanifest`.
- Fully responsive, made for opening on a phone.

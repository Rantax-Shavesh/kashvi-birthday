# Kashvi's 15th birthday site 🐰

A zero-budget, no-build-step birthday gift: plain HTML, CSS and JS. Lavender paper, a rabbit with opinions, and **nine gifts that reveal one at a time**.

## What's inside

| Gift | What it is |
| --- | --- |
| 01 · The Roast Dispenser | Height jokes, Delhi jokes, 2 AM jokes, chilly potato jokes, plus a couple of secretly sweet ones |
| 02 · Height Court™ | A button that runs away from you, then issues an official **SMOL certificate** |
| 03 · Chilly Potato Catch | A 30-second rabbit game (🥔 +1, 🥕 +2, ⭐ +5, 🥦 −2) with saved high score |
| 04 · The Katrina Booth | A Bollywood entrance generator: "Kashvi Kaif in…" every roll is a new fake film |
| 05 · The 2 AM Kit | Actually useful: 25/5 focus timer with progress ring, a saved to-do list, rabbit-guided breathing |
| 06 · Chatpate Songs | 9 Hindi tracks ranked by spice, linking to YouTube |
| 07 · The Coupon Book | 6 permanent coupons (chilly potato, late-night call, roast immunity…) |
| 08 · Open When… | Three notes for three moods |
| 09 · The Last Gift | The birthday letter. Unlocks when the other eight are opened |

The shelf progress, opened gifts, high score, claimed coupons, to-do list and theme are all saved in `localStorage`.

## Run it locally

Just open `index.html` in a browser. That's it.

Or, if you want a local server:

```bash
npx serve .
```

## Deploy it free on GitHub Pages

1. Create a new repo on GitHub, for example `kashvi-birthday`.
2. From this folder:

```bash
git remote add origin https://github.com/<your-username>/kashvi-birthday.git
git push -u origin main
```

3. On GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.**
4. Wait a minute, then send her:

```
https://<your-username>.github.io/kashvi-birthday/
```

## Make it yours

- `index.html` — the gift shelf, dialog copy, the letter, coupons, notes, and the Katrina stage text.
- `script.js` — `ROASTS` (roast lines), `SONGS` (playlist), `FILMS` / `SCENES` (Katrina booth), and the game tuning.
- `styles.css` — colors, fonts and spacing. Everything hangs off the CSS variables at the top.

Small details already baked in:

- 2 AM mode turns on automatically after 9 PM (or before 7 AM), because she's awake anyway. There's a toggle too.
- Sound is synthesized in the browser with Web Audio (no audio files), with a mute toggle.
- No photos needed, no external assets except Google Fonts. All art is hand-coded SVG/CSS.
- Fully responsive, made for opening on a phone.

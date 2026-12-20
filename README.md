# Kashvi's 15th birthday site 🐰

A zero-budget, no-build-step birthday gift: plain HTML, CSS and JS. Lavender paper, a rabbit with opinions, a height court, a chilly-potato catching game, a chatpate playlist, coupons that never expire, and three 3 AM notes.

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

- `index.html` — the letter text, the sign-off (`from your friend (the taller one)`), the coupons, the notes.
- `script.js` — the roast lines (`ROASTS`), the playlist (`SONGS`), the rabbit's lines, and the game tuning.
- `styles.css` — colors, fonts, spacing. Everything hangs off the CSS variables at the top.

Small details already baked in:

- 2 AM mode turns on automatically after 9 PM (or before 7 AM), because she's awake anyway. There's a toggle too.
- The high score and claimed coupons are saved in her browser.
- No photos, no external assets except Google Fonts. All art is hand-coded SVG.
- Fully responsive, made for opening on a phone.

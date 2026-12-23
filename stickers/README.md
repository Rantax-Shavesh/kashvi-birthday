# Rabbit stickers & phone things 🐰

For Kashvi's 15th: eight rabbit stickers plus a phone-sized collection (wallpapers, chat backgrounds, highlight covers, a 2 AM card, a story background, a profile picture, a playlist cover and a printable bookmark), all in the same lavender-and-ink style as the birthday site: lavender fur `#F5EFFF` (gradient to `#DDD0F3`), dark outline `#3A2D55`, pink inner ears `#F7C8DC`.

The page at `stickers/index.html` is the shop window: a grid of everything with save, share and download buttons. It uses the same self-hosted fonts as the shelf (`../fonts/`) and shares the shelf's service worker, so once the site has been opened online the sticker pack works offline too.

## The sticker pack (8)

Every sticker is **512×512 px with a transparent background**, ready for WhatsApp and Instagram. **SVG is the source of truth**; the PNGs are rendered from the SVGs with headless Chrome.

| Sticker | Transparent PNG | Instagram 512 copy | SVG source |
| --- | --- | --- | --- |
| happy | `happy.png` | `ig/happy-512.png` | `happy.svg` |
| judging (side-eye) | `judging.png` | `ig/judging-512.png` | `judging.svg` |
| crying | `crying.png` | `ig/crying-512.png` | `crying.svg` |
| sunglasses · kala chashma | `sunglasses.png` | `ig/sunglasses-512.png` | `sunglasses.svg` |
| chef hat | `chef.png` | `ig/chef-512.png` | `chef.svg` |
| sleepy | `sleepy.png` | `ig/sleepy-512.png` | `sleepy.svg` |
| angry | `angry.png` | `ig/angry-512.png` | `angry.svg` |
| heart / love | `love.png` | `ig/love-512.png` | `love.svg` |

- **save** downloads the transparent PNG (`<name>.png`), **SVG** downloads the vector source.
- **share** uses the Web Share API with a `File` (built from `fetch('ig/<name>-512.png')`) so Android Chrome can send the PNG straight to WhatsApp, Instagram, Photos or any app that accepts image files. When the browser cannot share files, it falls back to downloading the PNG.

## Phone things (`phone/`)

The page shows a small preview from `phone/previews/` (fast, lazy-loaded) and each download button saves the full-resolution file from `phone/`.

| File | Size | What it is |
| --- | --- | --- |
| `phone/lock-screen.png` | 1179×2556 | Lock screen wallpaper: rabbit sitting on a paper moon, "2 am" in script |
| `phone/home-screen.png` | 1179×2556 | Home screen wallpaper: dotted lavender paper, cream moon, faint K monogram |
| `phone/calendar-26.png` | 1179×2556 | December 2026 calendar wallpaper with the 26th circled |
| `phone/chat-instagram.png` | 1080×1920 | Instagram chat wallpaper: faint rabbit faces, hearts, stars and 2 am notes |
| `phone/chat-whatsapp.png` | 1080×1920 | WhatsApp chat wallpaper in mint with faint chilly potatoes, K monograms and stars |
| `phone/story.png` | 1080×1920 | Story background: dashed arch doorway, big "2 am", rabbit at the floor line |
| `phone/two-am-card.png` | 1080×1350 | Framed affirmation card with a sleeping rabbit |
| `phone/profile.png` | 1080×1080 | Profile picture: big serif K with a rabbit on its shoulder |
| `phone/playlist.png` | 1080×1080 | Playlist cover: cassette labelled "chilly potato club · side A" |
| `phone/bookmark.png` | 600×1800 | Printable bookmark: "read past midnight", rabbit, quote, big K |
| `phone/highlight-rabbit.png` | 1080×1080 | Highlight cover: rabbit face on lilac |
| `phone/highlight-potato.png` | 1080×1080 | Highlight cover: steaming potato on peach |
| `phone/highlight-songs.png` | 1080×1080 | Highlight cover: beamed music notes on pink |
| `phone/highlight-kitchen.png` | 1080×1080 | Highlight cover: steaming cooking pot on cream |
| `phone/highlight-delhi.png` | 1080×1080 | Highlight cover: gateway arch on mint |
| `phone/highlight-letter.png` | 1080×1080 | Highlight cover: envelope on lavender |

`phone/previews/` holds the smaller thumbnails the page displays (472×1022 for the wallpapers, 432 px wide for the rest, 240×720 for the bookmark). They are previews only; the downloads always use `phone/`.

## Preview

Open `stickers/index.html` through the site (`/stickers/`) or any local server. On iOS, `download` attributes are rewritten to open the file in a new tab so it can be saved from the share sheet; Android Chrome downloads directly and uses the share sheet for stickers.

## Offline behaviour

- Precached by `sw.js` on the first visit to the shelf: `index.html` (the stickers page) plus the 8 transparent PNGs and the 8 `ig/*-512.png` share files, so the pack and its share buttons work offline.
- Cached as you visit them: `phone/previews/*` and `phone/*` (the full-size wallpapers are ~4.4 MB together, so they are deliberately not precached on first load).
- If you add or rename stickers, update `PRECACHE` and bump `VERSION` in `../sw.js`.

## Notes

- Each SVG is self-contained (`viewBox="0 0 512 512"`) with no external assets or fonts.
- PNG export: open the SVG in a browser or use any SVG renderer at 512×512 with transparent background.
- The page and its files are unlisted (`noindex`); the folder is reachable at `/lavender-shelf/stickers/` and from the shelf's drawer once all nine regular gifts are opened.

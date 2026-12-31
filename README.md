# Side Two

Album recommendations based on the music you listen to, plus the 500 greatest albums ever made. Open any album in Spotify.

## Features

- **For You** (`/`): focused recommendation with Like, Queue, and Add to Collection (each with confirmation), Back/Next navigation, and an Up Next strip. Fits 360x640 without vertical scrolling.
- **Best** (`/best`): Rolling Stone 500 Greatest Albums of All Time (2020), 3-column compact grid, genre filter with Confirm, sorted by our personal score.
- **You** (`/you`): edit genres with Confirm, view Queue, Collection (listened), and Liked albums, remove items with Confirm, reset taste and history with Confirm.
- **Album page** (`/album/:id`): release date, artist, type, genres, track count, duration, label, Open in Spotify, and tracklist.
- Dark navy and gold mobile-first UI, boot animation, smooth transitions, offline PWA support.

## Data & scripts

- `public/catalog.json`, `public/best.json`, `public/schedule.json`.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`.
- GitHub Actions `.github/workflows/update-catalog.yml` runs every Monday and manually.
- `side-two:profile` in `localStorage`; legacy keys are preserved and migrated.

## Local development (Windows)

```bash
npm.cmd install
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Commands: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`, `node scripts/update-catalog.mjs`, `node scripts/update-best.mjs`.

Service worker `public/sw.js` uses cache `side-two-v32` with network-first for `catalog.json`, `schedule.json`, and `best.json`. Push to `main` deploys to Vercel.
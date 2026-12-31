# Side Two

Album recommendations based on the music you listen to, plus the 500 greatest albums ever made. Open any album in Spotify.

## Features

- **For You** (`/`): onboarding to choose genres, then a focused recommendation with Like, Queue, and Add to Collection actions. No recommendation reason text; every action asks for confirmation. Up Next strip opens album pages.
- **Best** (`/best`): Rolling Stone 500 Greatest Albums of All Time (2020) with genre filter (with Confirm), sorted by our personal score when no genre is selected. 30 albums per page.
- **You** (`/you`): edit genres (with Confirm), view Queue, Collection (listened), and Liked albums, remove items with Confirm, reset taste and history with Confirm.
- **Album detail** (`/album/:id`): release date, artist, type, genres, track count, duration, label, Open in Spotify, and tracklist from the Deezer proxy.
- Boot animation, smooth transitions, confirmation dialog for every user decision, and offline PWA support.

## Data & scripts

- `public/catalog.json` - Deezer albums & EPs across 40 genres.
- `public/best.json` - 500 greatest albums (Rolling Stone 2020) with rank, cover, genres, Spotify.
- `public/schedule.json` - daily album schedule.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`.
- GitHub Actions `.github/workflows/update-catalog.yml` runs every Monday and manually; commits only when data changes.
- `side-two:profile` in `localStorage` stores `{ onboarded, genres, artists, liked, queue, collection, disliked, skipped }`; legacy keys are preserved and migrated.

## Local development (Windows)

```bash
npm.cmd install
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Other commands: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`, `node scripts/update-catalog.mjs`, `node scripts/update-best.mjs`.

Service worker `public/sw.js` uses cache `side-two-v29` with network-first for `catalog.json`, `schedule.json`, and `best.json`. Push to `main` deploys to Vercel.
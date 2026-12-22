# MediaVault

A self-hosted tracker for games, anime, manga, books, films and TV, for one person. A Python server (standard library only), one HTML app, no accounts, no build step. This page is the guide to the **current** code. [REFERENCE.md](REFERENCE.md) is the detailed reference: files, settings, API, providers, follow engine, skins and security. It replaces the old Word document.

## Where things are

| Path | What it is |
|---|---|
| `server.py` | The whole backend: storage, providers, follow engine, alerts, AI features, HTTP routes |
| `static/app.js`, `style.css`, `index.html` | The app. Mounted read-only, so editing them needs only a page reload (twice, see below) |
| `static/sw.js` | Service worker: opens from the saved copy first, fetches updates in the background |
| `static/fonts/`, `fonts.css` | Self-hosted Latin fonts. Japanese and Korean text uses the system fonts |
| `tests/check.py` | Server checks. Run before every rebuild |
| `tests/ui_check.py` | Browser checks (needs Playwright). Run from a laptop copy |
| `backup/` | Nightly restic job, restore test, README |
| `docker-compose.yml` | `mediavault`, and `ntfy` when the `ntfy` profile is on (`COMPOSE_PROFILES=ntfy` in `.env`) |
| `docker-compose.ai.yml` | Optional: an Ollama service, and the AI settings for `mediavault`. Add it with `-f` |

Changing `server.py` or `docker-compose.yml` needs `docker compose up -d --build`. Changing `static/` does not. After a front-end change, open the app **twice**: the first launch fetches the update, the second uses it.

## Pages

Overview, Log, Library (Classic and Hall 3D), **Franchises** (every franchise as a card: progress bar, average score, time logged, the next title to start, and its titles in order; each has a **Map** button), Board, Queue, Discover, Coming up, Insights, Recap, Taste, Ranking, Extras, then **Backup** (export, import, delete all), **Server** (live stats, snapshots, trends, storage tidy-up) and **Settings** (theme, start page, connections, notifications, quick add, covers, refresh).

Extras holds six small tools: next in series, draw three, life river, year poster, guess the cover, time capsule.

## Saving and safety

- Every change is written atomically. A snapshot of the library is kept for the first save of each day (last 30), in `data/backups/`.
- A title edit carries its last-seen `updated` stamp. If the server's copy changed since, the save is refused (409) and the server's version wins.
- **Unconfirmed changes are kept on the device** (`localStorage` keys `mv.out:*`): title edits, deletes, settings, sessions, journal notes and collection edits. They are sent when the server answers again. A queued change that is out of date is dropped with a message.
- If `settings.json`, `collections.json` or `capsules.json` cannot be read, the server **refuses to start** and leaves the file alone.
- Restore: the app's JSON export is restored by the server (`/api/restore`), matching titles by id, never deleting, safe to repeat. The Server page restores a daily snapshot after a preview, and saves a `before-restore-…` copy first.

## Notifications (ntfy)

Sent by the server, 08:00 to 20:00 UTC, each at most once. Switches are in Settings. On by default: backup failed or missing for two days, disk below 10% free, buttons on the untouched alert. Off by default: release day, untouched for 30 days, goal pace, weekly digest, on this day. The untouched alert carries **+1**, **Finished** and **On hold** buttons, each signed for one title and one moment, valid 48 hours, usable once.

## Local AI (Ollama, optional)

Set `OLLAMA_URL` to turn it on. `EMBED_MODEL` (default `nomic-embed-text`) powers **Meaning** search in the Library and **Similar in your library**. The index is built in small batches with pauses and only for new or changed titles. `CHAT_MODEL` (for example `llama3.2:3b`) powers **Where was I?**, **Why it fits** and **Ask your library**. Everything stays on the machine. Remove the variables to switch it all off.

- **Ask** turns a sentence into the Library's own filters (type, status, list, sort, unrated, planned for 3, 6 or 12+ months, one search word). It cannot filter by length, year or platform and says so. Nothing in the library changes.
- **Why it fits** (Tonight picker) is written only from facts: time on the backlog, length against your time budget, your note, and how it relates to titles you finished and scored. The pick itself is random.
- **Chat** is the avatar button at the bottom right. Each message finds the titles it matches (by name and by meaning), adds a few counts from the server and answers from those. Replies appear as they are written, and the Send button turns into Stop while it writes (what arrived stays, marked as stopped). It is read-only, shows the titles it mentioned as buttons, and keeps the conversation in `data/chat.json` (last 40 messages, the same on every device, cleared with New chat; it is plain text on your server and part of your backups). `ASSISTANT_NAME` renames it (default Archivist). To see exactly what it is given for a question, with no model call: `curl -s -H 'X-MV: 1' 'http://127.0.0.1:8095/api/ai/context?q=my+favourite+game'`.
- **Personality.** Write a few sentences about how the assistant should talk in `data/persona.txt` (the first 800 characters count, read on every message, so no rebuild). Each skin can have its own: `data/persona/<skin>.txt`, where the skin is `nier` (the default look), `sig` (Signalis) or `fata` (Morgana). A skin without a file uses `persona.txt`. An optional first line such as `name: 2B` renames the assistant for that skin. Ready-made ones for 2B (`nier`), Elster (`sig`) and the Maid (`fata`) are in `docs/personas/`; edit them freely. It only changes the style: the rules about not inventing your data come first. Delete the file to go back to the default. Heavy role-play makes a small model less accurate, so keep it short.
- **Avatar pictures.** For one skin, put them in `data/avatar/<skin>/` (same skin ids as above); a skin without its own pictures uses the shared ones. Drop `neutral`, `thinking`, `happy` and `sorry` (`.png`, `.webp`, `.gif` or `.jpg`) into `data/avatar/`. Square, at least 256 px, a transparent background looks best. Any that are missing fall back to `neutral`, so add that one first; with no `neutral` file a drawn face is used. No rebuild is needed: reload the page.
- Meaning search sees each title's name, type, genres, tags, franchise, notes and liked text. For games linked to IGDB it also sees IGDB's camera view ("side view" is written as side-scrolling, usually 2D), themes, game modes and keywords, fetched in the background and refreshed every 90 days. Link your games in Discover's IGDB panel so they get them. A word that is in none of these (and not in your own tags) cannot be found by meaning.

## Settings the server reads

`DATA`, `PORT`, `ALLOWED_HOSTS`, `ALLOWED_TS_USERS`, `CSP`, `TMDB_KEY`, `RAWG_KEY`, `IGDB_ID`, `IGDB_SECRET`, `NTFY_URL`, `NTFY_TOPIC`, `NTFY_TOKEN`, `NTFY_CLICK`, `OLLAMA_URL`, `EMBED_MODEL`, `CHAT_MODEL`, `EMBED_NUM_GPU` (`0` runs meaning search on the processor so the chat model keeps the whole graphics card), `ASSISTANT_NAME`, `RECAP_TIMEOUT`, `MV_COVERS_MAX_MB`, `MV_LOG_LIMIT`. Secrets live in `.env` (never committed).

## Files in `data/`

`library.json`, `settings.json`, `collections.json`, `capsules.json`, `history.jsonl`, `sessions.jsonl`, `journal.jsonl`, `ratings.jsonl`, `covers/`, `backups/`, `follow.json`, `notify.json` (what alerts were sent), `trends.json` (daily size samples), `embeddings.json` (search index, can be deleted and rebuilt), `action.key` (signs notification buttons), caches, and `offsite-status.json` (written by the backup job).

## API routes (all need the `X-MV: 1` header and an allowed Host)

Library: `/api/entries`, `/api/batch`, `/api/details`, `/api/search`. Logs: `/api/sessions`, `/api/journal`, `/api/ratings`, `/api/history`. Settings: `/api/settings`, `/api/settings/merge`, `/api/collections`, `/api/capsules`. Safety: `/api/restore`, `/api/snapshot`, `/api/storage`, `/api/storage/clean`. Alerts: `/api/alerts`, `/api/alerts/read`, `/api/follow/check`, `/api/upcoming`, `/api/ntfy/test`, `/api/act` (notification buttons), `/follow.ics`. Providers: `/api/anilist/*`, `/api/igdb/match`, `/api/discover/detail`. Status: `/api/health`, `/api/server`. AI: `/api/ai/status`, `search`, `similar`, `recap`, `why`, `filter`.

## Running and checking

```sh
cd mediavault
python3 tests/check.py            # server checks
docker compose up -d --build      # after server.py or compose changes
docker compose logs --tail 20 mediavault
```

Good signs: `all passed`, a log line `MediaVault listening on :8000`, and figures on the Server page.

## Reaching it

To reach it from other devices, put it on a private network. Tailscale Serve is the simplest way (see the root README), and the name it gives you goes into `ALLOWED_HOSTS`. Install the app as a PWA from Edge or Chrome (desktop) or Safari (iPhone).

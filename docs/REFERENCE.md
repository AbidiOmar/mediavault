# MediaVault reference

Checked against the code on 21 December 2026. For the everyday guide, read `README.md`. The Tailscale and ntfy setup steps below were written for the author's own setup and were not re-run in this review.

## 1. What it is

A self-hosted personal media tracker for one person: no accounts, no database, no build step. One Python server (standard library only) serves a static web app and a JSON API, keeps the library in files under `data/`, and is reached from a phone or desktop over Tailscale. Local AI features use an Ollama server if one is configured.

- **Types:** Anime, Manga, Manhwa, Manhua, Book, Web novel, Light novel, Game, Movie, TV, Other.
- **Statuses:** Planned, In progress, On hold, Finished, DNF.
- **Server:** `server.py`, Python 3 `ThreadingHTTPServer`, standard library only.
- **Frontend:** plain JavaScript and CSS, an installable PWA.

## 2. Files

### Project folder

| Path | What it is |
| --- | --- |
| `server.py` | The whole backend: storage, providers, follow engine, AI, HTTP routes |
| `Dockerfile`, `docker-compose.yml`, `docker-compose.ai.yml` | The image; the `mediavault` and (profile `ntfy`) `ntfy` services; and the optional Ollama service |
| `.env` | Secrets read by compose: `TMDB_KEY`, `RAWG_KEY`, `IGDB_ID`, `IGDB_SECRET`, `NTFY_TOPIC`, `NTFY_TOKEN` |
| `static/` | `index.html`, `app.js`, `style.css`, `shell.js`, `theme.js`, `sw.js`, `fonts.css`, `fonts/`, `vendor/xlsx.full.min.js`, icons, manifest. Mounted read-only |
| `data/` | Everything the app creates, mounted at `/data` |
| `ntfy/` | ntfy's cache and auth databases |
| `backup/` | `mv-backup.sh`, its timer, and a restore test |
| `docs/` | These documents, and example personas in `docs/personas/` |
| `tests/check.py` | The test suite: `python3 tests/check.py` |

`static/` is mounted read-only, so a change to a static file shows on the next page load. A change to `server.py` or the Dockerfile needs `docker compose up -d --build`.

### Data folder

| File or folder | Contents |
| --- | --- |
| `library.json` | All entries |
| `backups/` | Daily snapshots of the library and settings; the newest 30 of each are kept |
| `covers/` | Cached cover images, named by a hash of the source URL |
| `history.jsonl` | Append-only log of status changes |
| `sessions.jsonl`, `journal.jsonl`, `ratings.jsonl` | Play/read/watch sessions, journal notes, score changes. Copied once a day before the first write, last 30 kept |
| `settings.json` | Goals, hidden suggestions and other page settings |
| `collections.json` | Named lists of titles |
| `capsules.json` | Sealed time-capsule notes |
| `follow.json`, `notify.json`, `trends.json` | Follow-engine state; which alerts were already sent and the alert settings; one sample a day of library size and disk use, kept for a year |
| `anilist-cache.json`, `igdb-cache.json` | Cached provider lookups |
| `embeddings.json` | Vectors for meaning search |
| `igdb-meta.json` | IGDB's camera view, themes, game modes and keywords for linked games, added to their meaning-search text and refreshed after 90 days |
| `chat.json` | The saved conversation with the assistant (last 40 messages) |
| `action.key` | Secret used to sign the buttons on notifications |
| `offsite-status.json` | Written by `backup/mv-backup.sh`, read by the Backup and Server views |
| `avatar/`, `persona/`, `persona.txt` | The assistant's pictures and personalities, shared or per skin |

The data folder is plain files, so backing it up backs up the whole app.

## 3. Configuration

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATA` | `/data` | Data folder |
| `PORT` | `8000` | Port inside the container |
| `TMDB_KEY` | empty | TMDB v3 key or v4 token; enables movies and TV |
| `RAWG_KEY` | empty | Adds game search and rough playtimes |
| `IGDB_ID`, `IGDB_SECRET` | empty | Twitch client credentials; enable IGDB search, time-to-beat, Discover and Follow for games |
| `NTFY_URL`, `NTFY_TOPIC`, `NTFY_TOKEN`, `NTFY_CLICK` | empty, `mediavault`, empty, empty | Where alerts are published, the topic, its bearer token, and the page a tap opens. An empty URL turns push off |
| `ALLOWED_HOSTS` | empty | Host names the API answers to. Empty disables the check |
| `ALLOWED_TS_USERS` | empty | Tailscale logins allowed to use the API. Empty disables the check |
| `AL_GAP` | `2.1` | Seconds between AniList requests |
| `CSP` | on | `0` stops sending the Content-Security-Policy header |
| `MV_COVERS_MAX_MB` | `0` | Cap for the cover cache; `0` means no cap |
| `MV_LOG_LIMIT` | `1000000` | Most records read from a log file |
| `OLLAMA_URL` | empty | The Ollama server (`http://ollama:11434`). Empty turns every AI feature off |
| `EMBED_MODEL` | `nomic-embed-text` | Model for meaning search |
| `EMBED_NUM_GPU` | empty | `0` runs meaning search on the processor so the chat model keeps the whole graphics card |
| `CHAT_MODEL` | empty | Model for chat, recaps, "Why it fits" and Ask. Empty turns those off |
| `ASSISTANT_NAME` | `Archivist` | The assistant's default name |
| `RECAP_TIMEOUT` | `180` | Seconds to wait for the chat model |
| `AI_START_DELAY`, `AI_INTERVAL` | `120`, `300` | When the meaning-search index starts and how often it checks for changed titles |

### Compose

**mediavault** builds the local Dockerfile and runs as `MV_UID:MV_GID` (default `1000:1000`): read-only root filesystem with a `/tmp` tmpfs, all capabilities dropped, `no-new-privileges`, 512 MB memory, 256 processes, rotated logs. It publishes `MV_BIND:MV_PORT` (default `127.0.0.1:8095`). Its healthcheck calls `/api/health` with `X-MV: 1` every 30 seconds. Every setting comes from `.env`, and nothing personal is in the compose file.

**ntfy** is the push server, on `127.0.0.1:8096`, deny-all by default. It only starts with the `ntfy` profile (`COMPOSE_PROFILES=ntfy`).

**ollama** is in `docker-compose.ai.yml`: add it with `docker compose -f docker-compose.yml -f docker-compose.ai.yml up -d`. It keeps two models loaded (`OLLAMA_MAX_LOADED_MODELS=2`) for ten minutes (`OLLAMA_KEEP_ALIVE=10m`), and meaning search runs on the processor (`EMBED_NUM_GPU=0`) so the chat model has the whole graphics card.

**Personal overrides** go in `docker-compose.override.yml`, which Compose reads automatically and git ignores. `docker-compose.override.example.yml` shows one that joins an existing Docker network.

### Exposing it

Both services bind to loopback only. Tailscale Serve puts them on the tailnet over HTTPS:

```
sudo tailscale serve --bg http://127.0.0.1:8095
sudo tailscale serve --bg --https=8443 http://127.0.0.1:8096
```

### ntfy setup

1. Set `NTFY_BASE_URL` on the ntfy service to its tailnet address.
2. Create an ntfy user and an access token inside the container, and put the token in `.env` as `NTFY_TOKEN`.
3. In the phone app, add the server, sign in, and subscribe to your `NTFY_TOPIC`.
4. In Discover, use the Alerts panel's test button, which calls `/api/ntfy/test`.

### Everyday commands

```
docker compose up -d --build
docker compose logs -f mediavault
docker compose run --rm mediavault python3 server.py --backups
```

## 4. Storage, backups and recovery

### How a save works

1. The server builds the new library on the side and validates every entry.
2. It writes `library.json.tmp`, flushes and fsyncs it, and renames it over `library.json`. A crash leaves the old file intact.
3. Only after the write succeeds does it swap the new library into memory, so a failed save never leaves memory ahead of the disk.
4. Status changes are appended to `history.jsonl`. A failed history write is logged and never blocks the save.

### Snapshots

- The first write of each day copies the previous file to `data/backups/library-YYYY-MM-DD.json`; settings get `settings-YYYY-MM-DD.json`. Each copy is parsed before it is renamed into place.
- The newest 30 of each are kept. Only correctly named files are ever rotated away.
- A snapshot is the library as it was before that day's first change.
- In the app, `POST /api/snapshot` previews what a restore would bring back and revert, and applies it, with an undo.

### Restore from the command line

It runs before the library loads, so it works on a damaged library.

```
docker compose run --rm mediavault python3 server.py --backups
docker compose run --rm mediavault python3 server.py --restore library-2026-12-01.json
```

`--backups` lists snapshots with their entry counts, or UNUSABLE. `--restore` validates the snapshot, keeps the current file as `library.json.replaced-<timestamp>`, and swaps the snapshot in. Start the server again afterwards.

### A damaged library

On startup the server refuses to boot if `library.json` is unreadable. It leaves the file alone, prints the newest snapshots and the exact restore command, and exits. The same protection applies to `settings.json`, `collections.json` and `capsules.json`: a damaged file is never overwritten. The chat history is the exception, because it only holds a conversation.

### Off-site copy and exports

The server only reads `data/offsite-status.json`, written by `backup/mv-backup.sh` on a timer. The Backup view shows its age and warns if the last run failed or is over 3 days old. The app exports Excel, CSV and JSON and imports `.xlsx`, `.xls`, `.csv` and `.json`; `POST /api/restore` takes a full JSON export (up to 40 MB).

## 5. API reference

Every `/api/` call needs the header `X-MV: 1` and a Host listed in `ALLOWED_HOSTS`. Responses are JSON with `Cache-Control: no-store`. Request bodies are capped at 4 MB, except restore. Errors: 421 bad Host, 403 missing `X-MV` or a user outside `ALLOWED_TS_USERS`, 400 invalid data, 409 a stale edit, 5xx a failed save (nothing changed).

### Library

| Method and path | What it does |
| --- | --- |
| `GET /api/entries` | All entries |
| `PUT /api/entries/<id>` | Create or replace one entry. A stale copy is refused with 409 and the server's copy |
| `DELETE /api/entries/<id>` | Delete one entry |
| `POST /api/batch` | `{put, delete, quiet}`: up to 1000 puts and 5000 deletes, all or nothing |
| `GET /api/history` | Status-change log (last 50,000 lines) |
| `GET /api/settings` | Page settings |
| `POST /api/settings/merge` | `{set: {...}, del: [...]}`: only what one device changed, so a stale copy on another device cannot overwrite the rest |

### Logs, lists and capsules

| Method and path | What it does |
| --- | --- |
| `GET`, `POST /api/sessions` | Sessions. Kinds: play, read, watch, step, other. Units: min, h, pages, ch, eps, vol, step |
| `GET`, `POST /api/journal` | Journal notes with a phase: before, during, after, revisit |
| `GET /api/ratings` | Score-change log |
| `GET /api/collections`, `/api/collections/<id>` | Named lists of titles |
| `GET`, `POST /api/capsules` | `{id, x, d}`: a note of up to 1000 characters, sealed once. The same text again is a safe retry; different text for a sealed id is refused |

### Search and lookup

| Method and path | What it does |
| --- | --- |
| `GET /api/search?q=&only=` | Searches the providers in parallel (shared 8-worker pool, 12 s deadline); `only` limits to one type |
| `GET /api/details?src=steam&id=` | Details for one Steam item |
| `GET /api/discover/detail?src=anilist\|igdb&id=` | Details for one Discover item |
| `POST /api/cover` | `{url}`: downloads a cover to `data/covers/` and returns its local path |
| `POST /api/anilist/match`, `/relations`, `/web`, `/recs`, `/bymal` | AniList matching; sequels and prequels; every kind of relation; recommendations; MyAnimeList ids to AniList entries |
| `POST /api/igdb/match`, `/related` | IGDB matching and related games |

### Follow and alerts

| Method and path | What it does |
| --- | --- |
| `GET /api/alerts`, `POST /api/alerts/read` | The alert list; mark read or clear |
| `POST /api/follow/check` | Run the follow check now |
| `POST /api/ntfy/test` | Send a test push |
| `GET /api/upcoming` | Not-yet-released items of followed titles, from the last check |
| `GET /follow.ics` | The same as a calendar feed (no `X-MV` header, so a calendar app can read it) |
| `POST /api/act` | A pressed notification button: `+1`, Finished or On hold. Buttons are signed with `data/action.key` and expire |

### Backups and storage

| Method and path | What it does |
| --- | --- |
| `POST /api/snapshot` | `{name, apply, removeSince}`: preview a snapshot restore, or apply it |
| `POST /api/restore` | Restore from a full JSON export |
| `GET /api/storage`, `POST /api/storage/clean` | Disk use and unused covers; delete unused covers |
| `GET /api/health`, `GET /api/server` | Liveness and the status page: entries, started, library size, offsite status, which providers are configured, snapshots |

### Local AI

| Method and path | What it does |
| --- | --- |
| `GET /api/ai/status?skin=` | Whether search and chat are on, how many titles are indexed, how many games have IGDB details (`igdb_details`), the assistant's name and avatar pictures for the skin |
| `GET /api/ai/search?q=`, `/api/ai/similar?id=` | Meaning search; titles like this one |
| `GET /api/ai/recap?id=` | "Where was I?" for one title |
| `GET /api/ai/why?id=&time=&hours=` | "Why it fits" for the Tonight picker |
| `GET /api/ai/filter?q=` | Turns a sentence into Library filters |
| `GET /api/ai/context?q=&skin=` | Exactly what the chat would be given, with no model call |
| `POST /api/ai/chat` | `{messages, skin, stream}`. With `"stream": true` it answers as lines of JSON: `start`, `delta`, then `done` or `error` |
| `GET`, `POST /api/chat/history` | The saved conversation |

### Static routes

`/`, `/sw.js`, the manifest, icons, `/fonts/`, `/vendor/xlsx.full.min.js`, `/covers/<hash>.<ext>` (immutable cache), and the assistant's pictures at `/avatar/<mood>` and `/avatar/<skin>/<mood>`. These need no `X-MV` header, so images can load.

### Validation

Text fields are capped at 20,000 characters and dates must be real days (`2026-02-31` is rejected). The server stamps `added` and `updated`. The socket timeout is 30 seconds.

## 6. Integrations

The server is the only thing that contacts outside services.

| Provider | Used for | Key | Notes |
| --- | --- | --- | --- |
| AniList | Anime, manga, manhwa; relations, recommendations | none | One request per `AL_GAP` seconds. Relations cached 7 days, recommendations 14 |
| Open Library | Books | none | |
| Steam | Games and details | none | Store search plus app details |
| RAWG | Games | `RAWG_KEY` | Platform, genres, average playtime |
| IGDB | Games, time-to-beat, related games, follow checks | `IGDB_ID`, `IGDB_SECRET` | Twitch client-credentials token, cached until near expiry |
| TMDB | Movies and TV | `TMDB_KEY` | |
| MangaUpdates | Novels | none | Results come back as Web novel and can be changed when adding |

Providers without a key are skipped. `/api/search` asks the providers that fit the type and drops a slow one rather than waiting for it.

**Outbound allow-list.** Every outbound request goes through one function that only allows: anilist.co, openlibrary.org, archive.org, steamstatic.com, steampowered.com, tmdb.org, themoviedb.org, rawg.io, igdb.com, twitch.tv, mangaupdates.com. Redirects are re-checked against the same list. Ollama and ntfy are separate, fixed addresses set in the environment.

## 7. Follow engine and alerts

- **When it runs:** an hourly background tick runs the full check once more than 23 hours have passed since the last, and the Check now button runs it on demand.
- **First pass:** the first check of a title only records a baseline, so nothing that already existed raises an alert. Later checks compare against it.
- **State:** changes are staged and committed with their alerts, so state and alerts agree. It lives in `data/follow.json` under its own lock.
- **Push:** alerts go to ntfy with a bearer token, retried with backoff. Unpushed alerts from the last 24 hours are retried automatically.
- **Alert settings** (`data/notify.json`): `backup`, `disk` and `buttons` are on by default. `release` (the day a followed title comes out), `stale` (untouched for 30 days), `goals`, `digest` (a Sunday summary) and `memory` ("On this day") are off until switched on.
- **In the app:** Overview shows unread alerts, Discover has the Alerts panel and the IGDB link panel, and "Coming up" lists upcoming releases.

If nothing arrives: check `/api/health`, confirm the topic and token, send the test notification, and read `docker compose logs mediavault`.

## 8. Frontend

The page is `static/index.html` plus `app.js` (one script in a closure), `style.css`, `shell.js`, `theme.js` and `sw.js`. A hash router picks a view. On phones the bottom bar shows Overview, Log, Library and Discover, with the rest in a More sheet.

### Views

| View | Purpose |
| --- | --- |
| Overview | In progress, goals, new alerts |
| Log | Chronological list with quick add |
| Library | Filterable grid, with a Hall mode on wide screens |
| Franchises | Every franchise with its progress bar, average score, time logged and the next title to start; search, sort and "only with titles left"; a card opens to its titles in order |
| Map | The links between the titles of one franchise, or around one title: circles coloured by status and sized by time logged, arrows from earlier work to later (sequel, adaptation, spin-off), plain lines for other relations. Opened from a franchise card's Map button or a title page's Related works panel. Uses the links stored on titles; a dashed line ties unconnected clusters to the franchise. A list version sits under the drawing |
| Board | Status columns |
| Queue | "What should I start next?" |
| Discover | Search and add from providers; Alerts; IGDB link |
| Coming up | Upcoming releases of followed titles |
| Insights, Recap | Charts and a period summary |
| Rank | Orders titles that share a score |
| Backup, Server, Settings | Export and import, status, interface settings |
| Import | Imports from a spreadsheet, MyAnimeList, Playnite, Letterboxd or Goodreads, with a preview before anything is saved (`docs/IMPORTING.md`) |
| Taste, Extras | Added after the Word document; not described here yet |

### Saving

Every edit goes through a save queue. Bulk changes use `/api/batch` and fall back to per-entry saves if the batch fails. A sync indicator shows saving, saved or error. The library is never kept in the browser; the server is the source of truth.

### Keyboard

| Key | Action |
| --- | --- |
| Ctrl+K (Cmd+K) | Command palette |
| `/` | Focus search, opening the Library if needed |
| `N` | Add a title |
| `?` | Show the shortcut list |
| Esc | Close the open panel |

### Browser storage

`localStorage` keys: `mv.skin`, `mv.theme`, `mv.sound`, `mv.libview`, `mv.colview`, `mv.start`, `mv.snap`, `mv.snapAt`, `mv.setSnap`, `mv.lastExport`.

### PWA

A manifest and `sw.js` make it installable. Serve it over HTTPS (Tailscale Serve does). The service worker serves the app shell from its cache and refreshes it in the background, so a changed `app.js` shows up on the second load.

## 9. Skins and themes

NieR is the base look. Other skins are overrides under `:root[data-skin="..."]`.

| Skin | Value | Look |
| --- | --- | --- |
| NieR | `nier` (no attribute) | Parchment and ink; light and dark |
| Signalis | `sig` | Dark only, near-black with a red accent and scanlines |
| Morgana | `fata` | Dark only, warm black with gold and crimson |

- **Choice:** stored in `localStorage` as `mv.skin`. `theme.js` in the page head applies it before first paint.
- **Light and dark:** `data-theme` is the explicit choice for NieR; `theme.js` resolves the effective value into `data-mode`. Signalis and Morgana are always dark. Style dark overrides with `data-mode`, not `data-theme`.
- **Fonts** are served from `static/fonts/` through `fonts.css`; nothing is loaded from outside.
- **The assistant follows the skin.** Pictures go in `data/avatar/<skin>/` and a personality in `data/persona/<skin>.txt`, using the skin values above. A skin id is 1 to 12 lowercase letters or digits.

### Adding a skin

1. Add its option to the skin select and its value to the allowed lists in `theme.js` and `shell.js`.
2. Write a `:root[data-skin="yours"]` block in `style.css` that redefines the colour variables (`--bg`, `--surface`, `--line`, `--fg`, `--muted`, `--accent`), the font variables and any component overrides.
3. If it is dark only, add it to the dark list in `theme.js`, and give it a status-bar colour.
4. Add its avatar pictures and persona if you want the assistant to change with it.

## 10. Security model

There are no accounts: access control is the network. The app listens on `127.0.0.1` only, and Tailscale Serve is the only way in.

| Layer | What it does |
| --- | --- |
| Network | Ports bind to loopback; Tailscale Serve exposes them to your tailnet only |
| Host check | `ALLOWED_HOSTS` rejects any other Host with 421, which blocks DNS rebinding |
| Tailscale identity | Optional `ALLOWED_TS_USERS` requires a matching login header, otherwise 403 |
| `X-MV: 1` header | Required on every API call. It forces a CORS preflight the server never grants, so other sites cannot drive the API from your browser |
| CSP | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. There are no inline scripts |
| Other headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and no-store on API responses |
| Outbound allow-list | Only the provider hosts above, redirects included |
| Input limits | 4 MB bodies, 20,000-character text, real dates, batch caps, 30 s socket timeout |
| Chat | The browser can send only user and assistant messages; the server builds the prompt. The assistant is read-only |
| Container | Non-root, read-only filesystem, no capabilities, `no-new-privileges`, 512 MB and 256 processes |

Secrets are environment variables in `.env`. Keep `.env` out of any repository or backup you share; it is git-ignored. Keys are never sent to the browser, and `/api/health` only says whether each is set.

## 11. Known limits and open items

The full audit, with what was checked, what was fixed and what is still open, is in [AUDIT.md](AUDIT.md).

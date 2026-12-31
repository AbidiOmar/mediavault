# Changelog

Newest first. One line each. Add a line with every change you keep.

## December 2026 (this round)
- Tests for the routes that call outside services (`tests/providers.py`), using stand-ins for each provider and for ntfy.
- Imports from Letterboxd (watched, ratings, diary and watchlist CSVs, merged per film) and Goodreads (library CSV, with series, shelves, review and read count). The front-end logic now has tests in `tests/js/`, run by CI.
- Release tooling: a release workflow that tests, publishes a multi-architecture Docker image to the GitHub Container Registry and creates the GitHub release; `docker-compose.image.yml` to run the prebuilt image; Dependabot; the browser test now covers the franchise hub and the map and runs in CI (not blocking yet); `docs/RELEASING.md`; the quick start now creates `./data` itself (Docker otherwise makes it owned by root).
- Security fixes after the first CodeQL scan (`docs/AUDIT.md`): outbound requests must resolve to public addresses, path and snapshot names are matched whole and kept inside their folder, header values cannot carry line breaks, the `Accept-Encoding` check no longer uses a regular expression, an address like `#__proto__` no longer breaks the page (the router picks the view from its own list of names), CI runs with read-only permissions. Also fixed a bug from the last clean-up (the AniList linking tool would have thrown) and added ESLint to CI.
- Public release preparation: a root README, licence, security policy and contributing guide; a generic `docker-compose.yml` (the ntfy and AI parts are optional); third-party notices with the bundled font and SheetJS licences; CI that runs the tests; personal paths and host names removed from the backup files and docs.
- Code audit (`docs/AUDIT.md`): the service worker's cover cache is capped at 1500 covers; two unescaped spots in the page are escaped; 16 new tests cover `/api/batch` and eight other local routes; dead Collections CSS, unused variables and a repeated guard call are removed; one input gained a label. The open items are listed in `docs/AUDIT.md`.
- Relationship map: the links between a franchise's titles drawn as a graph (circle colour = status, size = time logged, arrows from earlier work to later), with a list version underneath. Open it from a franchise card or from Related works on a title page. Built from the links stored in your library.
- Franchise hub (Franchises in the menu): each franchise as a card with a progress bar, average score, time logged and the next title to start, and its titles in order when opened. Franchise names are matched without regard to case or spacing.
- Meaning search now also reads IGDB's camera view, themes, game modes and keywords for linked games (`data/igdb-meta.json`), so "2D", "open world" and similar words can find them.
- Added `docs/REFERENCE.md`, a verified reference that replaces the old Word document.
- Meaning search can run on the processor (`EMBED_NUM_GPU=0`, set in compose), because two models on a 4 GB card pushed part of the chat model onto the CPU and made it much slower.
- Chat: the conversation is saved on the server (`data/chat.json`), so the phone and the desktop continue the same one. `GET/POST /api/chat/history`.
- Chat: replies stream in as the model writes them, with a Stop button. The server sends one JSON line per piece (`POST /api/ai/chat` with `"stream": true`); without that flag it answers in one piece as before.
- Chat: avatar pictures, personality and name can differ per skin (`data/avatar/<skin>/`, `data/persona/<skin>.txt`). Switching skin changes them straight away.
- Chat: a personality can be written in `data/persona.txt`. Franchise questions are worked out in code from the franchise field (titles, finished, average score).
- Chat: "what is my favourite game" and "what did I play the most" are worked out in code and handed to the model as a finished answer, which cuts the guessing. Replies are shorter and never answer a question with a question.
- Chat: a question about one type (games, anime, VNs) is answered from that type only, and equal scores are ordered by time logged.
- Chat: favourites now come from per-type top-scored and most-time lists, and the prompt forbids guessed numbers. `/api/ai/context` shows what it was given.
- Chat with your library: a floating avatar and a read-only panel, answered by the local model from the titles it matches. Avatar pictures go in `data/avatar/`.
- Where was I?, Why it fits and Ask your library (local chat model). Ollama moved onto the GPU.
- Tried rewriting meaning-search requests with the chat model and removed it: it invented descriptions, and it made Ollama swap models on every search.
- Search by meaning and Similar in your library (local embeddings).
- Offline queue now covers sessions, journal notes and collections. Fonts are self-hosted. ntfy image pinned.
- Opens from the saved copy at once, with a loading skeleton. Updates apply on the next launch.
- Notification buttons (+1, Finished, On hold), release dates, trends on the Server page.
- Release-day, untouched, goal, digest, on-this-day, backup and disk alerts, with switches in Settings.
- Backup page split into Backup, Settings and Server. Menu regrouped.
- Restore from a daily snapshot (with preview and undo). Restore from JSON export now brings back everything.
- Damaged settings, collections or capsules files stop the start-up instead of being overwritten.
- Export buttons fixed (they did nothing). Share target for installed apps (Android, Windows).
- Library draws in batches. Filters button. Page no longer slides at its edges.
- Extras page: next in series, draw three, life river, year poster, guess the cover, time capsule.
- Compression and caching for static files. Listen queue raised to 64.
- Tests added: `tests/check.py`, `tests/ui_check.py`.

## Before that
Earlier work, up to the MAL / Playnite import, predates this changelog.

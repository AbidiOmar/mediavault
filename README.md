# MediaVault

A self-hosted tracker for the games, anime, manga, books, films and TV you play, read and watch, all in one place and all yours.

There are no accounts, no database and no build step. The server is one Python file that uses only the standard library, it keeps your library in plain files you can back up, and it runs in a small locked-down Docker container. It is built for one person (or one household) running it on their own machine, and reached from a phone or laptop over a private network.


![Overview](docs/screenshots/overview.png)
![Library](docs/screenshots/library.png)
![Skins](docs/screenshots/skins.png)
![Franchises](docs/screenshots/franchises.png)
![Discover](docs/screenshots/discover.png)


## What it does

- **One library for everything.** Anime, manga, manhwa, manhua, books, web and light novels, games, films and TV, each with a status (planned, in progress, on hold, finished, dropped), progress, score, notes and dates.
- **Lots of ways to look at it.** A filterable library (with an optional 3D "Hall" on wide screens), a board, a chronological log with quick add, saved views, collections, and a command palette (Ctrl+K).
- **Finding things to add.** Search AniList, Open Library, Steam, RAWG, IGDB, TMDB and MangaUpdates from one box, with covers, genres, time-to-beat and related works.
- **Franchises.** A hub with one card per franchise (progress bar, average score, time logged, what to start next) and a map of how the titles are linked.
- **Following.** Follow a title and get alerts for new seasons, chapters, release dates and "out today", on your phone through [ntfy](https://ntfy.sh), with buttons to mark progress. A "Coming up" agenda and a calendar feed (`/follow.ics`).
- **Insights.** Charts, a recap of any period, taste summaries, a "what should I start next?" planner, and small extras such as a time capsule and a year poster.
- **Imports and exports.** Import spreadsheets (`.xlsx`, `.csv`, `.json`), a MyAnimeList export, a Playnite library, your Letterboxd history or your Goodreads library (see [docs/IMPORTING.md](docs/IMPORTING.md)); export to Excel, CSV or JSON.
- **Safe by design.** Every save is atomic, there are daily snapshots with a preview-and-undo restore in the app, the server refuses to start on a damaged file instead of overwriting it, and there is an optional encrypted offsite backup with [restic](https://restic.net).
- **Phone friendly.** An installable app that opens from its saved copy, queues edits made offline, and has light, dark and three skins (NieR, Signalis and Morgana inspired colour schemes).
- **Optional local AI** (through [Ollama](https://ollama.com), nothing leaves your machine): search by meaning, "where was I?" recaps, plain-language library filters, and a chat assistant that knows your library. Off unless you turn it on.

With an empty library the app shows example entries, so you can look around before adding anything.

## Quick start

You need Docker with the Compose plugin.

```sh
git clone https://github.com/AbidiOmar/mediavault.git
cd mediavault
cp .env.example .env
docker compose up -d --build
```

Open <http://localhost:8095>. Your library is stored in `./data`.

- **Linux:** if you are not user 1000, put your ids in `.env` first (`MV_UID` and `MV_GID`, from `id -u` and `id -g`), so the container can write to `./data`.
- **Without Docker:** `DATA=./data python3 server.py` serves it on port 8000. It needs only Python's standard library. The image and the tests use Python 3.15; other versions are untested.
- **Updating:** `git pull`, then `docker compose up -d --build`. Changes to the files in `static/` only need a page reload (open the app twice: the first launch fetches the update).

### Keys for the metadata providers (optional)

AniList, Open Library and Steam need nothing. For the rest, get a free key and put it in `.env`:

| Provider | Gives you | Key |
| --- | --- | --- |
| [TMDB](https://www.themoviedb.org/settings/api) | Films and TV | `TMDB_KEY` |
| [RAWG](https://rawg.io/apidocs) | Game search and rough playtimes | `RAWG_KEY` |
| IGDB (a [Twitch developer](https://dev.twitch.tv) application) | Games, time-to-beat, related games, release dates | `IGDB_ID` and `IGDB_SECRET` |

## Using it from your phone

By default MediaVault listens on `localhost` only, which is safe. To use it away from the machine it runs on, put it on a private network. [Tailscale Serve](https://tailscale.com/kb/1242/tailscale-serve) is the simplest way:

```sh
sudo tailscale serve --bg http://127.0.0.1:8095
```

Then add the name Tailscale gives you to `ALLOWED_HOSTS` in `.env` (for example `media.your-tailnet.ts.net`) and run `docker compose up -d` again.

> **There is no login.** MediaVault trusts the network it runs on. Do not publish it to the internet, and do not use Tailscale Funnel or a plain port forward, unless something in front of it asks for a login. See [SECURITY.md](SECURITY.md).

## Notifications (optional)

Follow alerts are sent through [ntfy](https://docs.ntfy.sh). To use the bundled server:

1. In `.env` set `COMPOSE_PROFILES=ntfy`, a long random `NTFY_TOPIC`, and `NTFY_URL=http://ntfy:80`. If your phone reaches ntfy at an address other than `http://localhost:8096`, set `NTFY_BASE_URL` to it.
2. `docker compose up -d`, then create a user and a token: `docker exec -it ntfy ntfy user add --role=admin you` and `docker exec ntfy ntfy token add you`.
3. Put the token in `.env` as `NTFY_TOKEN`, run `docker compose up -d` again, and subscribe to the topic in the ntfy app.
4. In MediaVault, open Discover, then the Alerts panel, and press the test button.

Already run ntfy somewhere? Skip the profile and point `NTFY_URL` and `NTFY_TOKEN` at it.

## Local AI (optional)

```sh
docker compose -f docker-compose.yml -f docker-compose.ai.yml up -d --build
docker exec ollama ollama pull nomic-embed-text
docker exec ollama ollama pull llama3.2:3b
```

This adds an Ollama container and switches on meaning search, recaps, "Ask" and the chat assistant. A small model such as `llama3.2:3b` runs on a CPU, slowly, and well on a graphics card with a few GB of memory; for an NVIDIA card, install the NVIDIA Container Toolkit and uncomment `gpus: all` in `docker-compose.ai.yml`. The assistant's pictures and personalities are yours to add: see `docs/README.md`.

The assistant is read-only and works from what is in your library. It is a small local model, so expect it to be friendly and sometimes wrong.

## Backups

The app keeps daily snapshots of your library in `data/backups/` and can restore one from the Server page. For a copy that survives the disk dying, the `backup/` folder has an encrypted, deduplicated nightly job using restic, with a restore test. See `backup/README.md`.

## Documentation

- [docs/README.md](docs/README.md): the guide to the code and the day-to-day commands
- [docs/IMPORTING.md](docs/IMPORTING.md): bringing in your history from MyAnimeList, Playnite, Letterboxd and Goodreads
- [docs/REFERENCE.md](docs/REFERENCE.md): every file, setting, API route, provider and skin
- [docs/DECISIONS.md](docs/DECISIONS.md): why things are the way they are
- [docs/AUDIT.md](docs/AUDIT.md): what was checked in the last code audit, and what is open
- [docs/CHANGELOG.md](docs/CHANGELOG.md)

## Tests

```sh
python3 tests/check.py
```

This starts the server on a spare port with a throw-away data folder and checks saving, restoring, the guards and the AI routes (against a stand-in model). The browser checks in `tests/ui_check.py` need Playwright.

## Contributing

Bug reports and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Licence

MIT: see [LICENSE](LICENSE). The bundled fonts and SheetJS keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

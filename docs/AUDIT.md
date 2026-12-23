# Code audit, 21 December 2026

Scope: `server.py` (about 3,900 lines), the front end (`app.js`, `style.css`, `sw.js`, `shell.js`, `theme.js`), the tests, compose and the docs. Everything below was checked in the code on this date; nothing here comes from memory of how it was meant to work.

## Method

- **Automated:** `pyflakes` and `vulture` on the Python, ESLint (undefined names, unused variables, unreachable code) on the front end, an AST pass over every broad `except`, a scan of every `${...}` in the HTML templates for text that is not escaped, a static scan for images without alt text and controls without names, and a comparison of every API route against the tests.
- **By hand:** whether every HTTP method goes through the request guard, the outbound allow-list and the cover download, what entry validation enforces, how files are written, which data is shared between threads, and how "today" is decided.

## What held up

- **Request guard.** `GET`, `PUT`, `DELETE` and `POST` all call the guard before any API work; `HEAD` goes through `GET`. The guard checks the Host, the Tailscale user (when configured) and the `X-MV` header.
- **Outbound requests.** One function makes them: https only, host on the allow-list, redirects re-checked, response size capped. Covers must come back as JPEG, PNG, WebP or GIF (never SVG), and every response carries `nosniff`.
- **Writes.** Files are written to a temporary name, flushed, and renamed into place; shared state sits behind locks, and memory is only updated after the disk write succeeds.
- **Errors.** There are 40 broad `except` clauses. 38 log what happened, one re-raises and one handles it. None is silent.
- **Front end.** ESLint finds no undefined names. All `${...}` in HTML templates that hold text from the library, imports or providers are escaped, apart from the two spots fixed below. Stored-data parsing is guarded, the timers are few and the document-level listeners are added once.
- **Accessibility scan.** No images without alt text. The one icon-only button without a name is the toast action button, which is named when it is shown.

## Fixed in this audit

| Finding | Severity | Change |
| --- | --- | --- |
| Two places put text into the page unescaped: a title's status in the "what to start next" list, and a relation type that is not one of the known labels | Low | Both escaped. The server accepts any text in `status` and `type` by design, so that an old backup can always be restored; the front end therefore has to escape them, and the content security policy would block inline scripts in any case |
| The service worker's cover cache grew without limit | Low | Keeps the newest 1500 covers |
| Nine local routes had no test, including `/api/batch`, which every bulk edit uses | Medium | 16 new checks: batch saves, all-or-nothing, conflicts and force, deletes, limits, history, and the shape and refusals of the health, server, history, alerts, storage and upcoming routes. They found no bugs |
| Dead CSS from the old Collections page, an unused variable in each language, one unlabeled input, a duplicate minutes-per-title calculation, a repeated guard call on `/api/capsules` | Tidy-up | Removed or merged |

## Open

| Item | Notes |
| --- | --- |
| 13 of 43 routes still have no test | They are the provider lookups, cover download, follow check and ntfy test, which need a network. They need stand-ins for the outside services, as the Ollama tests have |
| Static pages, covers and avatar pictures skip the Host and Tailscale-user check | They hold no data apart from cover images and avatar pictures, and the API is guarded. Left as it is |
| The server runs in UTC | Alerts, the digest and snapshot names use UTC or the server's own day, so for UTC+1 a boundary can be up to an hour off. Optional: add `TZ: "<+01>-1"` to the `mediavault` service in compose (Python honours that form without a time zone database) |
| Images that are not pinned | `ollama/ollama:latest`, Portainer, Glances and Filebrowser follow `latest`. To pin one: `docker image inspect <image> --format '{{index .RepoDigests 0}}'` and use that in compose |
| No cap on simultaneous connections | The container's process limit is the only brake. Fine on a tailnet for one person |
| Log writes read the whole log | Saving a session or journal note scans the file for an existing id. Fine for thousands of rows; add an in-memory index only if the logs reach tens of thousands |
| Functions replaced after they are defined | `setSync`, `offsiteStatus`, `exportX`, `paintCover`, `doFinish` and `palAll` are reassigned later in `app.js`. They work, but fold them in one at a time, each with a test |
| Long request handlers | `do_GET`, `do_POST` and `do_PUT` are about 175, 225 and 98 lines. A table of routes would read better |
| Import lookups | The AniList `idMal_in` query used by the MyAnimeList import has not been confirmed live, and imported games have no covers until the IGDB link is run in Discover |

## CodeQL review, 21 December 2026

GitHub's CodeQL reported nine alerts on the first public push. Each was checked against the code before anything was changed. Two are false positives, the rest were real but smaller than their labels, and all of them are now fixed or answered.

| Alert | Verdict | What changed |
| --- | --- | --- |
| Workflow has no permissions (`ci.yml`) | Fair: least privilege is good practice | `permissions: contents: read` |
| Path built from user input: snapshot open and the `/covers/` route (3 alerts) | The paths were already restricted: the name had to match a strict pattern and the resolved path had to stay inside the folder. The pattern used `$`, which also accepts a trailing newline, a harmless slip | Whole-name matching (`fullmatch`), and the containment check now sits in the helper that builds the path. Tests for newline and `..` names |
| Full SSRF in `fetch` | Not exploitable as reported: the URL must be https, on the allow-list (whole host names only), and every redirect is checked again | Added a second wall: the name must also resolve only to public addresses (never loopback, private, link-local or Tailscale space). CodeQL cannot see a custom allow-list, so it may keep the alert: dismiss it as a false positive and say why |
| HTTP response splitting in `_send` | No request-derived value reached a header: content types come from fixed tables or from file names that match a strict pattern | Every header name and value now has line breaks stripped |
| Polynomial regular expression (the `Accept-Encoding` q-value) | The pattern was anchored and not ambiguous, and header size is bounded | Replaced with plain parsing. A test sends 30,000 spaces and expects a quick answer |
| Unvalidated dynamic method call (`VIEWS[view]()`, twice) | Real but minor: `#__proto__` in the address bar made the page fail to draw. The first two fixes (a check in a helper, then a `Map` lookup) did not satisfy CodeQL, which still treated the looked-up name as coming from the address bar | The router now picks the view name out of the list of real view names (`Object.keys(VIEWS).find(...)`) instead of using the name as it arrived, so what is stored in `view` is always one of our own strings. The page title lookup uses a `Map` |
| DOM text reinterpreted as HTML (the download helper) | False positive: the link's address is always a `blob:` URL from `URL.createObjectURL`, used with the `download` attribute, so no HTML is involved | None. Dismiss it as a false positive |

While re-running the front-end lint for this review, its undefined-name rule found a bug from the 20 December clean-up: a variable called `done` was removed because nothing read it, but `alLink` (the AniList linking tool) still incremented it, which would throw when it ran. The increment is gone too. ESLint now runs in CI (`eslint.config.mjs`), so an undefined name fails the build.

# Contributing

Thanks for taking an interest. MediaVault is a small project with a few firm rules that keep it simple to run and to read.

## Ground rules

- **Standard library only on the server.** No pip packages, no database. If a feature needs one, open an issue to discuss it first.
- **No build step on the front end.** Plain JavaScript and CSS, served as they are. No frameworks, bundlers or CDN scripts: the Content-Security-Policy forbids them.
- **Escape everything.** Text from the library, an import or a provider goes through `esc()` before it reaches the page.
- **Keep it accessible.** Controls need names, images need alt text, and everything has to work from the keyboard.
- **Don't weaken the safety model.** Saves stay atomic, a damaged state file stops the server, and the API stays behind the guard.

## Running it while you work

```sh
python3 tests/check.py                      # server checks, about a minute
DATA=./data PORT=8000 python3 server.py    # run it without Docker
```

The front end lives in `static/` and needs only a page reload (twice: the first launch fetches the update). For `server.py` changes restart the server. To run the front-end syntax check as CI does: `node --check static/app.js`.

## Tests

- Any change to `server.py` needs a check in `tests/check.py`. The suite starts the server on a spare port with a throw-away data folder, and uses a stand-in for Ollama, so it needs no network. Routes that call outside services are checked in `tests/providers.py`, which `check.py` runs.
- `tests/ui_check.py` drives a real browser with Playwright (`pip install playwright && python -m playwright install chromium`). CI runs it too, without blocking for now.
- Front-end logic is tested without a browser: `for f in tests/js/*.test.js; do node $f; done`. Each file loads the real code from `static/app.js`, so it needs Node but no packages.
- Run `python3 -m pyflakes server.py tests/check.py` too; it should print nothing.
- Lint the front end as CI does: `npm install --no-save eslint@9 globals && npx eslint static/*.js`. An undefined name is an error.

## Pull requests

- Keep each one focused, and describe what you changed and how you tried it.
- Update `docs/` if you change behaviour (`REFERENCE.md` for settings and routes, `CHANGELOG.md` for the user-visible change).
- If you add a setting, add it to `.env.example`, `docker-compose.yml` and `docs/REFERENCE.md`.

## Adding a skin

See "Adding a skin" in `docs/REFERENCE.md`.

By contributing you agree that your work is licensed under the project's MIT licence.

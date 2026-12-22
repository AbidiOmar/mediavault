#!/usr/bin/env python3
"""Checks the app's screens in a real browser, against a throwaway copy of the server. Your library is never touched.
Run from the project folder:  python3 tests/ui_check.py      (needs: pip install playwright, and Chromium)
Set MV_CHROMIUM=/usr/bin/chromium to use a Chromium that is already installed."""
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request as u
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = tempfile.mkdtemp(prefix="mv-ui-")
with socket.socket() as s:
    s.bind(("127.0.0.1", 0)); PORT = s.getsockname()[1]
B, failed = "http://127.0.0.1:%d" % PORT, []


def api(path, body=None, method=None):
    r = u.Request(B + "/api/" + path, None if body is None else json.dumps(body).encode(), {"X-MV": "1", "Content-Type": "application/json"}, method=method)
    return json.load(u.urlopen(r, timeout=10))


def check(name, ok):
    print(("ok    " if ok else "FAIL  ") + name)
    if not ok: failed.append(name)


proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env={**os.environ, "DATA": DATA, "PORT": str(PORT), "ALLOWED_HOSTS": "127.0.0.1"}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: socket.create_connection(("127.0.0.1", PORT), 0.2).close(); break
        except OSError: time.sleep(0.1)
    for i, (t, ty, st) in enumerate([("Dune", "Book", "Finished"), ("Dune", "Game", "Planned"), ("Monster", "Manga", "In progress"), ("Hades", "Game", "Finished")]):
        api("entries/e%d" % i, {"id": "e%d" % i, "title": t, "type": ty, "status": st, "progress": "ch 1" if st == "In progress" else "", "finished": "2026-02-01" if st == "Finished" else ""}, "PUT")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("MV_CHROMIUM") or None)
        ctx = browser.new_context(viewport={"width": 390, "height": 800}, accept_downloads=True, service_workers="block")
        ctx.route("**/fonts.g*/**", lambda r: r.abort())
        page, errors = ctx.new_page(), []
        page.on("pageerror", lambda e: errors.append(str(e)[:100])); page.on("dialog", lambda d: d.accept())
        views = ["overview", "log", "library", "board", "queue", "discover", "upcoming", "insights", "recap", "taste", "rank", "extras", "settings", "server", "backup"]
        wide = []
        for v in views:
            page.goto(B + "/#" + v); page.wait_for_timeout(500)
            if page.evaluate("document.documentElement.scrollWidth") > 392: wide.append(v)
        check("every page opens without errors (%d pages)" % len(views), not errors)
        check("no page scrolls sideways on a phone", not wide)
        page.goto(B + "/#library"); page.wait_for_selector("#list .card")
        check("library shows every title", page.locator("#list .card").count() == 4)
        page.fill("#q", "monster"); page.wait_for_timeout(400)
        check("search narrows the list", page.locator("#list .card").count() == 1)
        page.fill("#q", ""); page.wait_for_timeout(400)
        page.click("[data-bump=e2]"); page.wait_for_timeout(800)
        check("+1 saves progress on the server", [e for e in api("entries") if e["id"] == "e2"][0]["progress"] == "ch 2")
        page.goto(B + "/#backup"); page.wait_for_timeout(800)
        names = []
        for act in ("x-json", "x-csv", "x-xlsx"):
            with page.expect_download() as d: page.click("[data-act=%s]" % act)
            names.append(d.value.suggested_filename)
        check("all three exports download", len(names) == 3)
        page.goto(B + "/#settings"); page.wait_for_timeout(800)
        page.check("[data-notify=digest]"); page.wait_for_timeout(1500)
        check("a notification switch is saved", api("settings").get("notify", {}).get("digest") is True)
        for i in range(4): api("entries/e%d" % i, method="DELETE")
        # restore a backup made from the full library
        full = {"app": "MediaVault", "entries": [{"id": "r1", "title": "Dune", "type": "Book", "status": "Finished"}, {"id": "r2", "title": "Dune", "type": "Game", "status": "Planned"}]}
        path = os.path.join(DATA, "bk.json"); json.dump(full, open(path, "w"))
        page.goto(B + "/#backup"); page.wait_for_timeout(800); page.set_input_files("#imp", path); page.wait_for_timeout(2500)
        check("restoring a backup keeps two titles with one name", sorted(e["type"] for e in api("entries")) == ["Book", "Game"])
        browser.close()
finally:
    proc.terminate(); proc.wait(10); shutil.rmtree(DATA, ignore_errors=True)
print("\n%d failed" % len(failed) if failed else "\nall passed")
sys.exit(1 if failed else 0)

#!/usr/bin/env python3
"""Checks for the network-backed routes. Every outside service is a stand-in, so no network is needed.
Run from anywhere: python3 tests/providers.py (tests/check.py runs it too)."""
import atexit, http.server, json, os, shutil, sys, tempfile, threading, urllib.error, urllib.parse, urllib.request

ROOT = os.environ.get("MV_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = tempfile.mkdtemp(prefix="mv-prov-")
atexit.register(shutil.rmtree, DATA, ignore_errors=True)
PUSHES, NTFY_FAIL = [], []


class Ntfy(http.server.BaseHTTPRequestHandler):
    """Stands in for the ntfy server."""
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        PUSHES.append((dict(self.headers), body.decode("utf-8", "replace")))
        self.send_response(500 if NTFY_FAIL else 200)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *a):
        pass


ntfy = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Ntfy)
threading.Thread(target=ntfy.serve_forever, daemon=True).start()
os.environ.update(DATA=DATA, TMDB_KEY="k" * 32, RAWG_KEY="rk", IGDB_ID="cid", IGDB_SECRET="sec", AL_GAP="0", ALLOWED_HOSTS="127.0.0.1", ALLOWED_TS_USERS="",
                  NTFY_URL="http://127.0.0.1:%d" % ntfy.server_port, NTFY_TOKEN="tok", NTFY_TOPIC="topic", OLLAMA_URL="", CHAT_MODEL="")
sys.path.insert(0, ROOT)
import server as m  # noqa: E402  (the environment above has to be set first)

CALLS, DOWN = [], set()
NODE = {"id": 1, "idMal": 101, "type": "ANIME", "format": "TV", "status": "FINISHED", "title": {"english": "Stand In", "romaji": "Sutando In"}, "synonyms": ["SI"],
        "startDate": {"year": 2020, "month": 4, "day": 3}, "endDate": {"year": 2020}, "genres": ["Action"], "averageScore": 80, "episodes": 12, "chapters": None,
        "countryOfOrigin": "JP", "coverImage": {"large": "https://s4.anilist.co/c.jpg", "extraLarge": "https://s4.anilist.co/c.jpg", "medium": "https://s4.anilist.co/c.jpg"},
        "description": "A <b>show</b>.", "studios": {"nodes": [{"name": "Studio"}]}, "tags": [{"name": "Isekai", "rank": 90}], "siteUrl": "https://anilist.co/anime/1",
        "nextAiringEpisode": None, "bannerImage": None, "duration": 24, "season": "SPRING", "seasonYear": 2020, "popularity": 10, "externalLinks": [], "streamingEpisodes": [],
        "characters": {"edges": []}, "staff": {"edges": []}, "trailer": None, "rankings": [], "source": "ORIGINAL"}
SEQUEL = dict(NODE, id=2, idMal=102, title={"english": "Stand In 2", "romaji": "Sutando In 2"})
BOOK = dict(NODE, id=3, type="MANGA", format="MANGA", title={"english": "Stand In: The Manga", "romaji": "Sutando Manga"}, episodes=None, chapters=40)


def reply(obj, ctype="application/json"):
    return (obj if isinstance(obj, bytes) else json.dumps(obj).encode()), ctype


def anilist(payload):
    q, v = payload.get("query", ""), payload.get("variables") or {}
    if "a:Page" in q or "a: Page" in q:
        return {"data": {"a": {"media": [NODE]}, "m": {"media": [BOOK]}, "n": {"media": []}}}
    if "p0:Page" in q or "p0: Page" in q:
        return {"data": {"p%d" % i: {"media": [NODE]} for i in range(len([k for k in v if k.startswith("s")]))}}
    if "idMal_in" in q:
        return {"data": {"Page": {"media": [NODE], "pageInfo": {"hasNextPage": False}}}}
    if "id_in" in q:
        rel = {"edges": [{"relationType": "SEQUEL", "node": SEQUEL}, {"relationType": "ADAPTATION", "node": BOOK}]}
        rec = {"nodes": [{"rating": 7, "mediaRecommendation": SEQUEL}, {"rating": 0, "mediaRecommendation": BOOK}]}
        return {"data": {"Page": {"media": [dict(NODE, id=i, relations=rel, recommendations=rec) for i in (v.get("ids") or [1])], "pageInfo": {"hasNextPage": False}}}}
    return {"data": {"Media": NODE}}


def igdb(path, body):
    game = {"id": 100, "name": "IG Game", "first_release_date": 1500000000, "genres": [{"name": "Adventure"}], "platforms": [{"name": "PC", "abbreviation": "PC"}],
            "cover": {"image_id": "abc"}, "summary": "A game.", "url": "https://www.igdb.com/games/ig-game", "rating": 80, "rating_count": 5, "game_type": 0, "themes": [{"name": "Fantasy"}],
            "game_modes": [{"name": "Single player"}]}
    if path.endswith("game_time_to_beats"):
        return [{"game_id": 100, "normally": 36000}]
    if "collections.games.id" in body:
        return [{"id": 100, "first_release_date": 1500000000, "collections": [{"games": [{"id": 101}]}], "franchises": [], "similar_games": [{"id": 102}]}]
    if "where id = (" in body:
        return [dict(game, id=int(x), name="IG %s" % x) for x in body.split("where id = (")[1].split(")")[0].split(",") if x.strip().isdigit()]
    return [game]


def fake_fetch(url, data=None, headers=None, timeout=8, limit=2_000_000):
    u = urllib.parse.urlparse(url)
    host, path = u.hostname, u.path
    body = data.decode("utf-8", "replace") if data else ""
    CALLS.append((host, path, body, headers or {}, url))
    if host in DOWN:
        raise urllib.error.URLError("stand-in: %s is down" % host)
    if host == "graphql.anilist.co":
        return reply(anilist(json.loads(body)))
    if host == "openlibrary.org":
        return reply({"docs": [{"key": "/works/OL1W", "title": "Stand In Book", "author_name": ["An Author"], "first_publish_year": 1999, "cover_i": 5,
                                "subject": ["Fiction", "Adventure"], "number_of_pages_median": 320}]})
    if host == "store.steampowered.com" and path.endswith("appdetails"):
        return reply({"42": {"success": True, "data": {"genres": [{"description": "Action"}], "short_description": "A <b>steam</b> game &amp; more.", "release_date": {"date": "12 May, 2019"}}}})
    if host == "store.steampowered.com":
        return reply({"items": [{"id": 42, "name": "Stand In Steam"}]})
    if host == "api.rawg.io":
        return reply({"results": [{"id": 7, "name": "Stand In Rawg", "released": "2018-03-01", "genres": [{"name": "RPG"}], "playtime": 20, "platforms": [{"platform": {"name": "PC"}}], "background_image": "https://media.rawg.io/a.jpg"}]})
    if host == "id.twitch.tv":
        return reply({"access_token": "tok", "expires_in": 3600, "token_type": "bearer"})
    if host == "api.igdb.com":
        return reply(igdb(path, body))
    if host == "api.themoviedb.org" and "genre" in path:
        return reply({"genres": [{"id": 18, "name": "Drama"}]})
    if host == "api.themoviedb.org":
        return reply({"results": [{"media_type": "movie", "id": 5, "title": "Stand In Film", "release_date": "2010-01-02", "genre_ids": [18], "overview": "o", "poster_path": "/p.jpg"},
                                  {"media_type": "person", "id": 9, "name": "Somebody"}]})
    if host == "api.mangaupdates.com":
        return reply({"results": [{"record": {"series_id": 11, "title": "Stand In Novel", "type": "Novel", "year": "2015", "genres": [{"genre": "Fantasy"}], "image": {"url": {"original": "https://cdn.mangaupdates.com/a.jpg"}}, "description": "n"}}]})
    if host in ("s4.anilist.co", "covers.openlibrary.org"):
        if path.endswith(".txt"):
            return reply(b"<html></html>", "text/html")
        return reply(b"\xff\xd8\xff\xe0stand-in jpeg", "image/jpeg")
    raise urllib.error.URLError("stand-in: nothing answers %s" % url)


m.fetch = fake_fetch
for d in ("covers", "backups"):
    os.makedirs(os.path.join(DATA, d), exist_ok=True)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), m.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % srv.server_port


def api(path, body=None, method=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data, {"X-MV": "1", "Content-Type": "application/json"}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {"raw": raw[:200].decode("utf-8", "replace")}


failed = []


def check(name, ok):
    print(("ok    " if ok else "FAIL  ") + name)
    if not ok:
        failed.append(name)


code, r = api("/api/search?q=stand")
check("search merges results from the providers", code == 200 and {"steam", "anilist", "igdb"} <= {x["src"] for x in r["results"]})
check("a one-letter search calls nothing", api("/api/search?q=a")[1]["results"] == [])
code, r = api("/api/details?src=steam&id=42")
check("Steam details are cleaned of HTML", code == 200 and r["year"] == 2019 and "<" not in r["synopsis"])
check("details with a bad id are empty", api("/api/details?src=steam&id=x") == (200, {}))
for src, i in (("anilist", 1), ("igdb", 100)):
    code, r = api("/api/discover/detail?src=%s&id=%d" % (src, i))
    check(src + " discover detail", code == 200 and r["src"] == src and bool(r["title"]))
check("discover detail refuses a bad source", api("/api/discover/detail?src=x&id=1")[0] == 400)
code, r = api("/api/anilist/match", {"items": [{"k": "a", "title": "Stand In"}]})
check("AniList match", code == 200 and r["results"]["a"])
code, r = api("/api/anilist/bymal", {"ids": [101], "kind": "anime"})
check("AniList by MAL id", code == 200 and "101" in r["results"])
for route in ("relations", "web", "recs"):
    code, r = api("/api/anilist/" + route, {"ids": [1]})
    check("AniList " + route, code == 200 and r["results"]["1"])
    check("AniList %s refuses ids that are not numbers" % route, api("/api/anilist/" + route, {"ids": ["x"]})[0] >= 400)
code, r = api("/api/igdb/match", {"items": [{"k": "g", "title": "IG Game"}]})
check("IGDB match", code == 200 and r["results"]["g"][0]["id"] == "100")
code, r = api("/api/igdb/related", {"ids": [100]})
check("IGDB related", code == 200 and "sim" in r["results"]["100"])
check("IGDB refuses a body that is not an object", api("/api/igdb/match", [])[0] == 400)
code, r = api("/api/cover", {"url": "https://s4.anilist.co/c.jpg"})
check("a cover is saved", code == 200 and os.path.isfile(os.path.join(DATA, r["path"].lstrip("/"))))
n = len(CALLS)
check("a cover from a host that is not allowed is refused unfetched", api("/api/cover", {"url": "https://example.com/a.jpg"})[0] == 400 and len(CALLS) == n)
check("a cover that is not an image is refused", api("/api/cover", {"url": "https://s4.anilist.co/c.txt"})[0] == 502)
code, r = api("/api/follow/check", {})
check("a follow check starts", code == 200 and r["ok"] is True)
code, r = api("/api/ntfy/test", {})
check("the test notification is sent", code == 200 and r["ok"] is True and any("Test notification" in p[1] for p in PUSHES))
NTFY_FAIL.append(1)
check("a failing ntfy server is reported", api("/api/ntfy/test", {})[1].get("ok") is False)
NTFY_FAIL.clear()

DOWN.update({"store.steampowered.com", "graphql.anilist.co", "api.igdb.com", "s4.anilist.co"})
code, r = api("/api/search?q=other")
check("search still answers with some providers down", code == 200 and r["results"] and r["errors"])
check("AniList down is an error, not a crash", api("/api/anilist/relations", {"ids": [9], "fresh": True})[0] >= 400)
check("IGDB down is an error, not a crash", api("/api/igdb/match", {"items": [{"k": "z", "title": "Unseen"}]})[0] >= 400)
check("a cover host that is down is an error", api("/api/cover", {"url": "https://s4.anilist.co/new.jpg"})[0] == 502)

print("\n%d failed" % len(failed) if failed else "\nall passed")
sys.exit(1 if failed else 0)

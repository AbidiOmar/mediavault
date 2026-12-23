#!/usr/bin/env python3
"""MediaVault self-hosted server: serves the UI, stores the library as JSON,
looks titles up on public databases and caches cover images locally."""
import calendar
import collections
import datetime
import difflib
import operator
import struct
import base64
import hmac
import gzip
import hashlib
import ipaddress
import html
import json
import socket
import math
import mimetypes
import os
import re
import shutil
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, wait
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DATA = os.environ.get("DATA", "/data")
PORT = int(os.environ.get("PORT", "8000"))
TMDB_KEY = os.environ.get("TMDB_KEY", "").strip()
RAWG_KEY = os.environ.get("RAWG_KEY", "").strip()
IGDB_ID = os.environ.get("IGDB_ID", "").strip()
IGDB_SECRET = os.environ.get("IGDB_SECRET", "").strip()
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(DATA, "library.json")
COVERS = os.path.join(DATA, "covers")
# Optional limits. LOG_LIMIT caps how many log records the app reads back (0 = no cap). COVERS_MAX_MB trims covers that no title uses
# once the folder passes this size (0 = off); covers a title uses are never removed.
LOG_LIMIT = int(os.environ.get("MV_LOG_LIMIT", "1000000") or 0)
COVERS_MAX_MB = float(os.environ.get("MV_COVERS_MAX_MB", "0") or 0)
BACKUPS = os.path.join(DATA, "backups")
HIST = os.path.join(DATA, "history.jsonl")          # append-only log of status changes
SETTINGS = os.path.join(DATA, "settings.json")      # goals, hidden suggestions
ALCACHE = os.path.join(DATA, "anilist-cache.json")  # AniList relations / recommendations
IGCACHE = os.path.join(DATA, "igdb-cache.json")     # IGDB series / similar games
FOLLOW_FILE = os.path.join(DATA, "follow.json")     # what followed series looked like at the last check, plus alerts
SESS = os.path.join(DATA, "sessions.jsonl")         # append-only: one line per play / read / watch session
JOUR = os.path.join(DATA, "journal.jsonl")          # append-only: journal notes; a later line with the same id replaces it
RATES = os.path.join(DATA, "ratings.jsonl")         # append-only: every score change, so old opinions are never lost
NTFY_URL = os.environ.get("NTFY_URL", "").strip()   # e.g. http://ntfy:80 (self-hosted ntfy); empty = no push
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "mediavault").strip()
NTFY_CLICK = os.environ.get("NTFY_CLICK", "").strip()  # page opened when the notification is tapped
NTFY_TOKEN = os.environ.get("NTFY_TOKEN", "").strip()  # access token for an ntfy server that has auth enabled
# Comma separated Host names this server answers to (empty = no check). Defeats DNS rebinding.
ALLOWED_HOSTS = {h.strip().lower() for h in os.environ.get("ALLOWED_HOSTS", "").split(",") if h.strip()}
# Optional: only these Tailscale logins (header set by `tailscale serve`) may use the API. Empty = no check.
TS_USERS = {u.strip().lower() for u in os.environ.get("ALLOWED_TS_USERS", "").split(",") if u.strip()}
OFFSITE = os.path.join(DATA, "offsite-status.json") # written by backup/mv-backup.sh
for d in (DATA, COVERS, BACKUPS):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------- storage
LOCK = threading.Lock()


class StoreError(Exception):
    """library.json is not what MediaVault wrote."""


class SaveError(Exception):
    """A write did not reach the disk. Nothing was changed in memory either."""


class BodyTooLarge(ValueError):
    pass


def _snapshots(prefix="library"):
    """Correctly named snapshots, newest first: [(name, path)]. Anything else in backups/ is left alone."""
    pat = re.compile(r"^%s-\d{4}-\d{2}-\d{2}\.json$" % re.escape(prefix))
    try:
        names = sorted((f for f in os.listdir(BACKUPS) if pat.match(f)), reverse=True)
    except OSError:
        return []
    return [(n, os.path.join(BACKUPS, n)) for n in names]


def _snap_info():
    s = _snapshots("library")
    days = [n[len("library-"):-len(".json")] for n, _ in s]  # newest first
    return {"count": len(s), "latest": days[0] if days else "", "days": days}


def _parse_library(data):
    if not isinstance(data, dict):
        raise StoreError("the top level is not a JSON object")
    entries = data.get("entries", {})
    if not isinstance(entries, dict):
        raise StoreError('"entries" is not an object')
    for k, v in entries.items():
        if not isinstance(v, dict):
            raise StoreError("entry %r is not an object" % k)
    return entries


def _write_json(path, obj):
    """Write to a temp file, force it to disk, then swap it in. A crash or power cut leaves the old file intact."""
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


for _f in os.listdir(BACKUPS):  # half-written files from an earlier crash
    if _f.endswith(".tmp"):
        try:
            os.remove(os.path.join(BACKUPS, _f))
        except OSError:
            pass


def _cli():
    """python3 server.py --backups | --restore NAME. Runs before the library is loaded, so it works on a damaged one."""
    args = sys.argv[1:]
    if not args or args[0] not in ("--backups", "--restore"):
        return
    snaps = _snapshots("library")
    if args[0] == "--backups":
        if not snaps:
            print("No snapshots in %s" % BACKUPS)
        for n, p in snaps:
            try:
                with open(p, encoding="utf-8") as f:
                    info = "%d entries" % len(_parse_library(json.load(f)))
            except (OSError, ValueError, StoreError) as e:
                info = "UNUSABLE (%s)" % e
            print("%s   %s" % (n, info))
        sys.exit(0)
    name = args[1] if len(args) > 1 else ""
    found = dict(snaps).get(name)
    if not found:
        sys.exit("Unknown snapshot %r. Run with --backups to list them." % name)
    try:
        with open(found, encoding="utf-8") as f:
            count = len(_parse_library(json.load(f)))
    except (OSError, ValueError, StoreError) as e:
        sys.exit("That snapshot is not usable (%s). Try an older one." % e)
    if os.path.exists(LIB):
        keep = "%s.replaced-%s" % (LIB, time.strftime("%Y%m%d-%H%M%S"))
        shutil.copyfile(LIB, keep)
        print("The library that was there is kept as %s" % keep)
    tmp = LIB + ".restore"
    shutil.copyfile(found, tmp)
    with open(tmp, "rb") as f:
        os.fsync(f.fileno())
    os.replace(tmp, LIB)
    print("Restored %s (%d entries). Start the server again." % (name, count))
    sys.exit(0)


def _load():
    try:
        with open(LIB, encoding="utf-8") as f:
            return _parse_library(json.load(f))
    except FileNotFoundError:
        return {}
    except (OSError, ValueError, StoreError) as e:
        snaps = _snapshots("library")
        msg = ["", "MediaVault is not starting because %s cannot be read: %s." % (LIB, e),
               "The file was left exactly as it is. Nothing was overwritten."]
        if snaps:
            msg += ["Newest snapshots (each is the library as it was before that day's first change):"]
            msg += ["    " + n for n, _ in snaps[:5]]
            msg += ["To go back to the newest one, run this once (it keeps the damaged file next to it), then start again:",
                    "    python3 server.py --restore %s" % snaps[0][0],
                    "In Docker:  docker compose run --rm <service> python3 server.py --restore %s" % snaps[0][0]]
        else:
            msg.append("There is no snapshot to restore from. The damaged file may still be repairable by hand.")
        sys.exit("\n".join(msg))


_cli()
STORE = _load()


def _snapshot(prefix, src):
    """Keep the state as it was before the first write of each day; the last 30 per kind are kept.
    Copied to a temp file, checked, then renamed, so a crash can never leave a half-written snapshot that
    later saves would trust. Only correctly named snapshot files are ever rotated away."""
    snap = os.path.join(BACKUPS, "%s-%s.json" % (prefix, time.strftime("%Y-%m-%d")))
    if not os.path.exists(src) or os.path.exists(snap):
        return
    tmp = snap + ".tmp"
    try:
        shutil.copyfile(src, tmp)
        with open(tmp, encoding="utf-8") as f:
            json.load(f)
        os.replace(tmp, snap)
    except Exception as e:  # a failed backup is logged, it must not stop the user's save
        print("snapshot failed:", repr(e), flush=True)
        try:
            os.remove(tmp)
        except OSError:
            pass
        return
    for _, path in _snapshots(prefix)[30:]:
        try:
            os.remove(path)
        except OSError as e:
            print("snapshot rotation failed:", repr(e), flush=True)


def _save(store=None):
    """Write the library atomically (the first write of each day snapshots the previous state)."""
    _snapshot("library", LIB)
    _write_json(LIB, {"entries": STORE if store is None else store})


def _commit(puts=(), dels=(), quiet=False, log=True):
    """Apply writes all or nothing. Caller holds LOCK. The new state is built on the side, written to disk,
    and only then swapped in, so a failed save can never leave memory ahead of the disk."""
    global STORE
    new, now, events, stamps, rates = dict(STORE), _now(), [], {}, []
    for e in puts:
        old = _apply(e, quiet, new)
        events.append(_event(old, e, e["id"], now))
        rates.append(_rate_event(old, e, now))
        new[e["id"]] = e
        stamps[e["id"]] = {"added": e["added"], "updated": e["updated"]}
    for i in dels:
        old = new.pop(i, None)
        if old is not None:
            events.append(_event(old, None, i, now))
    try:
        _save(new)
    except Exception as ex:
        print("save failed, nothing was changed:", repr(ex), flush=True)
        raise SaveError(str(ex))
    STORE = new
    if not log:  # a restore is not something that happened to the titles today
        return stamps
    try:
        _log(events)
    except Exception as ex:
        print("history log failed:", repr(ex), flush=True)
    try:
        _log(rates, RATES)
    except Exception as ex:
        print("ratings log failed:", repr(ex), flush=True)
    return stamps


TEXT_MAX, DATE_RE = 20000, re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _real_date(v):
    """True only for a day that exists: 2026-02-31 and 2026-15-42 look right but are not dates."""
    if not (isinstance(v, str) and DATE_RE.match(v)):
        return False
    try:
        datetime.date.fromisoformat(v)
        return True
    except ValueError:
        return False


def _cover_ok(cv, i):
    """A cover is empty, a stored /covers/ file, an uploaded JPEG data URI or an https URL on an allowed host.
    A value that is already stored is always accepted, so an old entry can never become unsaveable."""
    if cv in ("", None) or cv == (STORE.get(i) or {}).get("cover"):
        return True
    return isinstance(cv, str) and (
        (cv.startswith("/covers/") and bool(COVER_RE.fullmatch(cv[len("/covers/"):])))
        or cv.startswith("data:image/jpeg;base64,") or host_ok(cv))


def _check_entry(e, eid=None):
    """'' when an incoming entry may be stored, else the reason. Strict about types and sizes, lenient about content."""
    if not isinstance(e, dict):
        return "entry must be an object"
    i = eid if eid is not None else e.get("id", "")
    if not isinstance(i, str) or not ID_RE.match(i):
        return "bad id"
    t = e.get("title")
    if not isinstance(t, str) or not t.strip():
        return "title required"
    if len(t) > 300:
        return "title is too long"
    if len(json.dumps(e)) > 600_000:
        return "entry is too large"
    if not _cover_ok(e.get("cover"), i):
        return "cover must be a stored cover, an uploaded JPEG or an allowed https URL"
    for k, v in e.items():
        if isinstance(v, str) and k != "cover" and len(v) > TEXT_MAX:
            return "%s is too long" % k
        if isinstance(v, list) and (len(v) > 200 or any(not isinstance(x, (str, int, float)) for x in v)):
            return "%s must be a short list of text" % k
    sc = e.get("score")
    if sc not in ("", None) and (isinstance(sc, bool) or not isinstance(sc, (int, float)) or not 0 <= sc <= 10):
        return "score must be a number from 0 to 10"
    for k in ("started", "finished"):
        v = e.get(k)
        if v not in ("", None) and not _real_date(v):
            return "%s must be YYYY-MM-DD" % k
    return ""


# ---- timestamps and history
ISO_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
META = ("added", "updated", "refreshed")  # bookkeeping, not part of an entry's content


def _now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _iso(v):
    return v if isinstance(v, str) and ISO_RE.match(v) else ""


STARTED = _now()  # shown as uptime in the Backup view


def _content(e):
    return {k: v for k, v in e.items() if k not in META}


def _apply(e, quiet=False, store=None):
    """Stamp one incoming entry against what is stored. Caller holds LOCK.
    added: kept once set. Entries that predate tracking stay empty rather than get a made-up date.
    updated: moves only when the content really changed (and never for quiet writes such as a refresh)."""
    old = (STORE if store is None else store).get(e["id"])
    now = _now()
    e["added"] = (old or {}).get("added") or _iso(e.get("added")) or (now if old is None else "")
    e["refreshed"] = _iso(e.get("refreshed"))
    if old is None:
        e["updated"] = _iso(e.get("updated")) or now
    elif _content(old) != _content(e) and not quiet:
        e["updated"] = now
    else:
        e["updated"] = old.get("updated", "")
    return old


def _event(old, new, eid, now):
    a = old.get("status") if old else None
    b = new.get("status") if new else None
    if a == b:
        return None
    ref = new or old or {}
    return {"t": now, "id": eid, "title": ref.get("title", ""), "type": ref.get("type", ""), "from": a, "to": b}


def _log(events, path=None):
    events = [x for x in events if x]
    if events:
        with open(path or HIST, "a", encoding="utf-8") as f:
            for x in events:
                f.write(json.dumps(x, ensure_ascii=False) + "\n")


def _history():
    out = []
    try:
        with open(HIST, encoding="utf-8") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
    except FileNotFoundError:
        pass
    return out[-50000:]


def _sc(v):
    """A score as a float, or None when there is none."""
    if v in ("", None) or isinstance(v, bool):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _rate_event(old, new, now):
    """One line per score change (and per first score), so a later re-rating never overwrites the earlier opinion."""
    a, b = _sc((old or {}).get("score")), _sc((new or {}).get("score"))
    if b is None or a == b:
        return None
    return {"t": now, "id": new["id"], "title": new.get("title", ""), "from": a, "to": b}


# ---- append-only logs: sessions, journal, ratings
LOGLOCK = threading.Lock()


def _snap_log(path):
    """Copy a log once per day before its first write (last 30 kept), like the library snapshots."""
    base, ext = os.path.splitext(os.path.basename(path))
    snap = os.path.join(BACKUPS, "%s-%s%s" % (base, time.strftime("%Y-%m-%d"), ext))
    if not os.path.exists(path) or os.path.exists(snap):
        return
    try:
        shutil.copyfile(path, snap + ".tmp")
        os.replace(snap + ".tmp", snap)
    except Exception as e:
        print("log snapshot failed:", repr(e), flush=True)
        return
    pat = re.compile(r"^%s-\d{4}-\d{2}-\d{2}%s$" % (re.escape(base), re.escape(ext)))
    try:
        old = sorted((f for f in os.listdir(BACKUPS) if pat.match(f)), reverse=True)[30:]
    except OSError:
        old = []
    for f in old:
        try:
            os.remove(os.path.join(BACKUPS, f))
        except OSError:
            pass


def _read_log(path, limit=None):
    limit = LOG_LIMIT if limit is None else limit
    out = []
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
    except FileNotFoundError:
        pass
    return out[-limit:] if limit and len(out) > limit else out


def _resolve(rows):
    """Replay an edit log: the last line per id wins, {"id": ..., "del": true} removes the item."""
    cur = {}
    for r in rows:
        if not isinstance(r, dict) or not isinstance(r.get("id"), str):
            continue
        if r.get("del"):
            cur.pop(r["id"], None)
        else:
            cur[r["id"]] = r
    return list(cur.values())


def _compact_log(path):
    """Sessions and journal are edit logs: every edit and every delete adds a line. This rewrites the file with one line per item
    that still exists, which is exactly what _resolve shows, so nothing visible changes. A copy of the old file is kept first."""
    with LOGLOCK:
        rows = _read_log(path, 0)
        live = _resolve(rows)
        dead = len(rows) - len(live)
        if dead < max(2000, len(live)):  # only when at least half of the file is dead weight
            return 0
        base, ext = os.path.splitext(os.path.basename(path))
        shutil.copyfile(path, os.path.join(BACKUPS, "%s-before-tidy%s" % (base, ext)))
        tmp = path + ".tidy.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            for r in live:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
        return dead


def _log_lines(path):
    try:
        with open(path, "rb") as f:
            return sum(1 for _ in f)
    except OSError:
        return 0


_COVER_REF = re.compile(r"/covers/([A-Za-z0-9._-]+)")


def _referenced_covers():
    """Every cover file something points at: the titles, and any other data file (follow, settings, collections...)."""
    refs = set()
    with LOCK:
        for e in STORE.values():
            m = _COVER_REF.search(e.get("cover") or "") if isinstance(e.get("cover"), str) else None
            if m:
                refs.add(m.group(1))
    try:
        for fn in os.listdir(DATA):
            if fn.endswith(".json"):
                try:
                    with open(os.path.join(DATA, fn), encoding="utf-8", errors="replace") as f:
                        refs.update(_COVER_REF.findall(f.read()))
                except OSError:
                    pass
    except OSError:
        pass
    return refs


def _cover_files():
    out = []
    try:
        for fn in os.listdir(COVERS):
            if fn.endswith(".tmp"):
                continue
            try:
                st = os.stat(os.path.join(COVERS, fn))
                out.append((fn, st.st_size, st.st_mtime))
            except OSError:
                pass
    except OSError:
        pass
    return out


def _clean_covers(min_age=86400, target_bytes=None):
    """Delete covers nothing uses, oldest first, never one younger than min_age (it may be about to be saved on a title).
    With target_bytes, stop as soon as the folder is that small."""
    refs, files = _referenced_covers(), _cover_files()
    total = sum(f[1] for f in files)
    n = freed = 0
    now = time.time()
    for fn, size, _ in sorted((f for f in files if f[0] not in refs and now - f[2] >= min_age), key=lambda f: f[2]):
        if target_bytes is not None and total <= target_bytes:
            break
        try:
            os.remove(os.path.join(COVERS, fn))
        except OSError:
            continue
        n, freed, total = n + 1, freed + size, total - size
    return n, freed


def _enforce_cover_limit():
    if COVERS_MAX_MB > 0:
        _clean_covers(3600, int(COVERS_MAX_MB * 1024 * 1024))


def _storage_info():
    refs, files = _referenced_covers(), _cover_files()
    unused = [f for f in files if f[0] not in refs]
    logs = {}
    for name, path in (("history", HIST), ("sessions", SESS), ("journal", JOUR), ("ratings", RATES)):
        lines = _log_lines(path)
        live = len(_resolve(_read_log(path, 0))) if name in ("sessions", "journal") else lines
        logs[name] = {"lines": lines, "live": live}
    return {"covers": {"files": len(files), "bytes": sum(f[1] for f in files), "unused": len(unused), "unused_bytes": sum(f[1] for f in unused), "limit_mb": COVERS_MAX_MB},
            "logs": logs, "log_limit": LOG_LIMIT}


SESS_KINDS = ("play", "read", "watch", "step", "other")
SESS_UNITS = ("min", "h", "pages", "ch", "eps", "vol", "step")
JOUR_PHASES = ("before", "during", "after", "revisit")


def _log_write(path, body):
    """Validate and append one sessions / journal operation. Returns (item, error)."""
    if not isinstance(body, dict):
        return None, "bad request"
    kind = "sessions" if path == SESS else "journal"
    iid = body.get("id")
    if not isinstance(iid, str) or not ID_RE.match(iid):
        return None, "bad id"
    now = _now()
    with LOGLOCK:
        _snap_log(path)
        if body.get("op") == "del":
            row = {"id": iid, "del": True, "t": now}
            with open(path, "a", encoding="utf-8") as f:
                f.write(json.dumps(row) + "\n")
            return row, ""
        eid = body.get("e")
        with LOCK:
            known = isinstance(eid, str) and eid in STORE
        if not known:
            return None, "unknown title"
        day = body.get("d") or time.strftime("%Y-%m-%d")
        if not _real_date(day):
            return None, "d must be YYYY-MM-DD"
        prev = next((r for r in _resolve(_read_log(path)) if r["id"] == iid), None)
        row = {"id": iid, "e": eid, "d": day, "t": (prev or {}).get("t") or now}
        if kind == "sessions":
            n = body.get("n")
            if isinstance(n, bool) or not isinstance(n, (int, float)) or not 0 < n <= 100000:
                return None, "n must be a positive number"
            if body.get("k") not in SESS_KINDS or body.get("u") not in SESS_UNITS:
                return None, "bad kind or unit"
            note = body.get("note") or ""
            if not isinstance(note, str) or len(note) > 500:
                return None, "note is too long"
            row.update({"k": body["k"], "n": n, "u": body["u"], "note": note})
        else:
            x = body.get("x")
            if body.get("ph") not in JOUR_PHASES or not isinstance(x, str) or not x.strip() or len(x) > TEXT_MAX:
                return None, "bad phase or text"
            row.update({"ph": body["ph"], "x": x, "u2": now})
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        return row, ""


def _refuse(path, prefix, why):
    """Stop rather than start with an empty copy: the next save would replace the damaged file for good."""
    snaps = _snapshots(prefix)
    raise SystemExit("\nMediaVault is not starting because %s cannot be read: %s.\n"
                     "The file was left exactly as it is. Nothing was overwritten.\n%s\n"
                     % (path, why, ("Daily copies to restore from:\n  " + "\n  ".join(s[1] for s in snaps[:5])) if snaps
                        else "There is no daily copy. Restore the file from your backup, or repair it by hand."))


def _read_state(path, prefix):
    """The file's JSON object, or None when there is no file yet."""
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except FileNotFoundError:
        return None
    except (OSError, ValueError) as e:
        _refuse(path, prefix, e)
    if not isinstance(d, dict):
        _refuse(path, prefix, "it does not hold a JSON object")
    return d


def _load_settings():
    return _read_state(SETTINGS, "settings") or {}


SETTINGS_STORE = _load_settings()


# ---------------------------------------------------------------- time capsules
CAPS_FILE = os.path.join(DATA, "capsules.json")


def _load_caps():
    return _read_state(CAPS_FILE, "capsules") or {}


CAPS = _load_caps()


def _save_caps(new):
    """Caller holds LOCK. Memory changes only after the file is written."""
    _snapshot("capsules", CAPS_FILE)
    _write_json(CAPS_FILE, new)
    CAPS.clear()
    CAPS.update(new)


def _move_old_capsules():
    """Capsules used to live in settings as cap_<id>. Write them here first, then drop them from settings."""
    old = {k: v for k, v in SETTINGS_STORE.items() if k.startswith("cap_") and isinstance(v, dict)}
    if not old:
        return
    with LOCK:
        _save_caps({**{k[4:]: v for k, v in old.items()}, **CAPS})
        rest = {k: v for k, v in SETTINGS_STORE.items() if k not in old}
        _save_settings(rest)
        SETTINGS_STORE.clear()
        SETTINGS_STORE.update(rest)
    print("moved %d time capsules out of settings" % len(old), flush=True)


def _save_settings(store=None):
    _snapshot("settings", SETTINGS)
    _write_json(SETTINGS, SETTINGS_STORE if store is None else store)


# ---------------------------------------------------------------- outbound http
ALLOWED = ("anilist.co", "openlibrary.org", "archive.org", "steamstatic.com",
           "steampowered.com", "tmdb.org", "themoviedb.org", "rawg.io", "igdb.com", "twitch.tv", "mangaupdates.com")
UA = "MediaVault/1.0 (self-hosted personal media tracker)"


def host_ok(url):
    p = urllib.parse.urlparse(url)
    h = (p.hostname or "").lower()
    return p.scheme == "https" and any(h == s or h.endswith("." + s) for s in ALLOWED)


def host_public(url):
    """True when every address the host name resolves to is a public one: never loopback, private, link-local or Tailscale space.
    A second wall behind the allow-list, in case an allowed name were ever pointed at something inside."""
    host = urllib.parse.urlparse(url).hostname or ""
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        return bool(infos) and all(ipaddress.ip_address(i[4][0]).is_global for i in infos)
    except (OSError, ValueError):
        return False


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not host_ok(newurl) or not host_public(newurl):
            raise urllib.error.URLError("redirect to a host that is not allowed")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = urllib.request.build_opener(SafeRedirect)


def fetch(url, data=None, headers=None, timeout=8, limit=2_000_000):
    if not host_ok(url):
        raise ValueError("host not allowed")
    if not host_public(url):
        raise ValueError("host does not resolve to a public address")
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **(headers or {})})
    with OPENER.open(req, timeout=timeout) as r:
        body = r.read(limit + 1)
        if len(body) > limit:
            raise ValueError("response too large")
        return body, r.headers.get("Content-Type", "")


def get_json(url, **kw):
    return json.loads(fetch(url, **kw)[0])


def plain(s, n=300):
    s = re.sub(r"<br\s*/?>", " ", s or "")
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\s+", " ", html.unescape(s)).strip()
    if len(s) <= n:
        return s
    cut = s[:n]
    i = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[: i + 1] if i > 120 else cut.rstrip() + "…"


# ---------------------------------------------------------------- providers
ANI_Q = """query($s:String){
 a:Page(perPage:4){media(search:$s,type:ANIME,sort:SEARCH_MATCH){...F}}
 m:Page(perPage:5){media(search:$s,type:MANGA,format_not:NOVEL,sort:SEARCH_MATCH){...F}}
 n:Page(perPage:4){media(search:$s,type:MANGA,format:NOVEL,sort:SEARCH_MATCH){...F}}
}
fragment F on Media{id title{romaji english} format countryOfOrigin genres episodes chapters volumes
 startDate{year} coverImage{large} description(asHtml:false)}"""


def _ani(m, kind):
    t = m.get("title") or {}
    country = m.get("countryOfOrigin") or "JP"
    if kind == "Anime":
        typ = "Anime"
        eps = m.get("episodes")
        length = "Movie" if m.get("format") == "MOVIE" else ("%s eps" % eps if eps else "")
    else:
        if m.get("format") == "NOVEL":
            typ = "Light novel" if country == "JP" else "Web novel"
        else:
            typ = {"KR": "Manhwa", "CN": "Manhua"}.get(country, "Manga")
        ch, vol = m.get("chapters"), m.get("volumes")
        length = "%s ch" % ch if ch else ("%s vols" % vol if vol else "")
    return {
        "src": "anilist", "id": str(m["id"]),
        "title": t.get("english") or t.get("romaji") or "",
        "type": typ, "year": (m.get("startDate") or {}).get("year"),
        "genres": (m.get("genres") or [])[:4], "length": length, "platform": "",
        "synopsis": plain(m.get("description")),
        "cover": (m.get("coverImage") or {}).get("large") or "",
    }


def anilist(q):
    d = al_query(ANI_Q, {"s": q})  # shares the spacing, the lock and the 429 back-off with every other AniList call
    return ([_ani(m, "Anime") for m in ((d.get("a") or {}).get("media") or [])] +
            [_ani(m, "Manga") for m in ((d.get("m") or {}).get("media") or [])] +
            [_ani(m, "Manga") for m in ((d.get("n") or {}).get("media") or [])])


# ---------------------------------------------------------------- AniList: links, sequels, recommendations
AL_URL = "https://graphql.anilist.co"
_AL = {"lock": threading.Lock(), "last": 0.0, "until": 0.0, "paged": True, "prio": 0, "plock": threading.Lock()}
# AniList currently allows about 30 requests a minute; 2.1 s between calls stays under that.
AL_GAP = float(os.environ.get("AL_GAP", "2.1"))
_ALC_LOCK = threading.Lock()
AL_MEDIA = ("fragment M on Media{id type title{romaji english} synonyms format status countryOfOrigin genres "
            "episodes chapters volumes startDate{year month day} coverImage{large} averageScore}")


def _retry_after(v):
    try:
        return int(v or 60)
    except (TypeError, ValueError):  # an HTTP-date instead of seconds
        return 60


class ALError(Exception):
    def __init__(self, msg, retry=0):
        super().__init__(msg)
        self.retry = retry


def _cache_age(c, now):
    """Age of a cache record in seconds, or None when the record is malformed (a bad or future-dated timestamp is a cache miss, never an error)."""
    t = c.get("t") if isinstance(c, dict) else None
    if isinstance(t, bool) or not isinstance(t, (int, float)) or not math.isfinite(t):
        return None
    age = now - t
    return age if age > -300 else None


def _load_alc():
    """A damaged cache is only a cache miss: anything unexpected is dropped, never a crash at start-up."""
    out = {"rel": {}, "rec": {}, "web": {}}
    try:
        with open(ALCACHE, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return out
    if isinstance(d, dict):
        for k in out:
            sub = d.get(k)
            if isinstance(sub, dict):
                out[k] = {i: c for i, c in sub.items() if isinstance(c, dict) and "v" in c and _cache_age(c, time.time()) is not None}
    return out


ALC = _load_alc()


def al_query(query, variables=None, prio=False):
    """One GraphQL call, spaced out so the server stays well under AniList's rate limit.
    prio=True is for something a person is waiting on (the details drawer): background batches
    (sequel and suggestion scans) step aside for it instead of making it queue behind dozens of calls."""
    if prio:
        with _AL["plock"]:
            _AL["prio"] += 1
    try:
        while True:
            try:
                return _al_query(query, variables, prio)
            except _Yield:
                time.sleep(0.05)
    finally:
        if prio:
            with _AL["plock"]:
                _AL["prio"] -= 1


class _Yield(Exception):
    pass


def _al_query(query, variables=None, prio=False):
    with _AL["lock"]:
        if not prio and _AL["prio"]:  # someone is waiting on a details drawer: let them go first
            raise _Yield()
        now = time.time()
        if now < _AL["until"]:  # AniList told us to back off: tell the page how long, instead of asking again
            raise ALError("rate limited", int(_AL["until"] - now) + 1)
        wait = AL_GAP - (now - _AL["last"])
        if wait > 0:
            time.sleep(wait)
        try:
            body, _ = fetch(AL_URL, data=json.dumps({"query": query, "variables": variables or {}}).encode(),
                            headers={"Content-Type": "application/json", "Accept": "application/json"},
                            timeout=20, limit=4_000_000)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                retry = min(120, max(5, _retry_after(e.headers.get("Retry-After"))))
                _AL["until"] = time.time() + retry
                raise ALError("rate limited", retry)
            try:
                detail = e.read(400).decode("utf-8", "replace")
            except Exception:
                detail = ""
            raise ALError("anilist http %s %s" % (e.code, detail))
        finally:
            _AL["last"] = time.time()
    d = json.loads(body)
    if d.get("errors") and not d.get("data"):
        raise ALError("anilist error: " + json.dumps(d["errors"])[:300])
    return d.get("data") or {}


def _al_node(m):
    """A Media object in the same shape the search results use, plus what sequels and suggestions need."""
    if not m:
        return None
    o = _ani(m, "Anime" if m.get("type") == "ANIME" else "Manga")
    t = m.get("title") or {}
    sd = m.get("startDate") or {}
    date = "-".join(["%04d" % sd["year"]] + (["%02d" % sd["month"]] + (["%02d" % sd["day"]] if sd.get("day") else []) if sd.get("month") else [])) if sd.get("year") else ""
    o.update({"format": m.get("format") or "", "status": m.get("status") or "", "score": m.get("averageScore"), "date": date,
              "romaji": t.get("romaji") or "", "english": t.get("english") or "",
              "synonyms": (m.get("synonyms") or [])[:6]})
    return o


def _chunks(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]


def _al_batch(ids, sel):
    """Media for many ids in one request. Falls back to one request per id if AniList refuses the paged form."""
    q = "query($ids:[Int],$n:Int){Page(page:1,perPage:$n){media(id_in:$ids){%s}}} %s" % (sel, AL_MEDIA)
    if _AL["paged"]:
        try:
            return al_query(q, {"ids": ids, "n": len(ids)})["Page"]["media"]
        except ALError as e:
            if e.retry or len(ids) == 1:
                raise
            if str(e).startswith("anilist http 400"):  # the paged form is refused for good: stop trying it every time
                _AL["paged"] = False
    out = []
    for i in ids:
        d = al_query("query($id:Int){Media(id:$id){%s}} %s" % (sel, AL_MEDIA), {"id": i})
        if d.get("Media"):
            out.append(d["Media"])
    return out


def _age(fresh, ttl):
    """fresh=True means "refresh anything older than 6 hours"; a number means "older than that many seconds"."""
    return min(ttl, fresh if isinstance(fresh, (int, float)) and not isinstance(fresh, bool) else 6 * 3600)


def _cached(kind, ids, fresh, ttl, sel, build, size=25):
    """Per-id results from the on-disk cache, fetching only what is missing or stale."""
    out, need, now = {}, [], time.time()
    with _ALC_LOCK:
        for i in ids:
            c = ALC[kind].get(str(i))
            # "check again" only refreshes what is more than 6 hours old, so repeated clicks cost nothing
            age = _cache_age(c, now)
            if age is not None and age < (_age(fresh, ttl) if fresh else ttl):
                out[str(i)] = c["v"]
            else:
                need.append(i)
    for chunk in _chunks(need, size):
        got = {str(m["id"]): build(m) for m in _al_batch(chunk, sel)}
        with _ALC_LOCK:
            for i in chunk:  # an id AniList no longer knows is cached as empty, not asked for again
                v = got.get(str(i), [])
                # an empty answer is trusted for an hour only, a real one for the full TTL
                ALC[kind][str(i)] = {"t": time.time() - (0 if v else max(0, ttl - 3600)), "v": v}
                out[str(i)] = v
            _write_json(ALCACHE, ALC)
    return out


def al_relations(ids, fresh=False):
    def build(m):
        res = []
        for ed in ((m.get("relations") or {}).get("edges") or []):
            if ed.get("relationType") in ("SEQUEL", "PREQUEL"):
                n = _al_node(ed.get("node"))
                if n:
                    n["relation"] = ed["relationType"]
                    res.append(n)
        return res
    return _cached("rel", ids, fresh, 7 * 86400, "id relations{edges{relationType node{...M}}}", build)


WEB_REL = ("SEQUEL", "PREQUEL", "ADAPTATION", "SOURCE", "SIDE_STORY", "SPIN_OFF", "PARENT", "ALTERNATIVE", "SUMMARY", "OTHER")


def al_web(ids, fresh=False):
    """Every kind of relation (adaptation, source, spin-off, side story...), not only sequels and prequels."""
    def build(m):
        res = []
        for ed in ((m.get("relations") or {}).get("edges") or []):
            if ed.get("relationType") in WEB_REL:
                n = _al_node(ed.get("node"))
                if n:
                    n["relation"] = ed["relationType"]
                    res.append(n)
        return res
    return _cached("web", ids, fresh, 7 * 86400, "id relations{edges{relationType node{...M}}}", build)


_DET = {}
_DET_LOCK = threading.Lock()
_FMT = {"TV": "TV", "TV_SHORT": "TV short", "MOVIE": "Movie", "SPECIAL": "Special", "OVA": "OVA", "ONA": "ONA", "MUSIC": "Music",
        "MANGA": "Manga", "NOVEL": "Novel", "ONE_SHOT": "One shot"}
_STAT = {"FINISHED": "Finished", "RELEASING": "Releasing", "NOT_YET_RELEASED": "Not released yet", "CANCELLED": "Cancelled", "HIATUS": "On hiatus"}
_CTRY = {"JP": "Japan", "KR": "South Korea", "CN": "China", "TW": "Taiwan"}
AL_DETAIL = ("query($id:Int){Media(id:$id){id idMal type format status season seasonYear title{romaji english native} "
             "description(asHtml:false) bannerImage coverImage{extraLarge large} genres tags{name rank isMediaSpoiler isGeneralSpoiler} "
             "episodes duration chapters volumes countryOfOrigin source startDate{year month day} endDate{year month day} "
             "averageScore popularity studios(isMain:true){nodes{name}} trailer{id site thumbnail} "
             "externalLinks{site url type} siteUrl}}")
_LINK_NAMES = {"store.steampowered.com": "Steam", "steampowered.com": "Steam", "gog.com": "GOG", "epicgames.com": "Epic Games",
               "itch.io": "itch.io", "youtube.com": "YouTube", "youtu.be": "YouTube", "twitter.com": "X / Twitter", "x.com": "X / Twitter",
               "wikipedia.org": "Wikipedia", "reddit.com": "Reddit", "discord.gg": "Discord", "discord.com": "Discord",
               "twitch.tv": "Twitch", "apps.apple.com": "App Store", "play.google.com": "Google Play", "xbox.com": "Xbox",
               "playstation.com": "PlayStation", "nintendo.com": "Nintendo", "humblebundle.com": "Humble Bundle"}


def _link_label(url):
    h = (urllib.parse.urlparse(url).hostname or "").lower()
    h = h[4:] if h.startswith("www.") else h
    for k, v in _LINK_NAMES.items():
        if h == k or h.endswith("." + k):
            return v
    return h or "Website"


def _date_txt(d):
    d = d or {}
    if not d.get("year"):
        return ""
    return "-".join(["%04d" % d["year"]] + (["%02d" % d["month"]] + (["%02d" % d["day"]] if d.get("day") else []) if d.get("month") else []))


def al_detail(i):
    m = (al_query(AL_DETAIL, {"id": int(i)}, prio=True) or {}).get("Media") or {}
    if not m:
        return {}
    t = m.get("title") or {}
    facts = []
    def add(k, v):
        if v not in (None, "", []):
            facts.append([k, str(v)])
    add("Format", _FMT.get(m.get("format"), (m.get("format") or "").replace("_", " ").title()))
    add("Status", _STAT.get(m.get("status"), ""))
    a, b = _date_txt(m.get("startDate")), _date_txt(m.get("endDate"))
    add("Published" if m.get("type") == "MANGA" else "Aired", a if not b or a == b else "%s to %s" % (a, b))
    add("Season", ("%s %s" % ((m.get("season") or "").title(), m.get("seasonYear") or "")).strip())
    if m.get("episodes"):
        add("Episodes", "%s%s" % (m["episodes"], " x %s min" % m["duration"] if m.get("duration") else ""))
    add("Chapters", m.get("chapters"))
    add("Volumes", m.get("volumes"))
    add("Studio", ", ".join(n.get("name", "") for n in ((m.get("studios") or {}).get("nodes") or [])[:2]))
    add("Source", (m.get("source") or "").replace("_", " ").capitalize())
    add("Origin", _CTRY.get(m.get("countryOfOrigin"), m.get("countryOfOrigin") or ""))
    tags = [x["name"] for x in sorted(m.get("tags") or [], key=lambda x: -(x.get("rank") or 0))
            if not x.get("isMediaSpoiler") and not x.get("isGeneralSpoiler")][:8]
    tr = m.get("trailer") or {}
    trailer = None
    if tr.get("id") and tr.get("site") == "youtube":
        trailer = {"url": "https://www.youtube.com/watch?v=" + urllib.parse.quote(tr["id"]), "thumb": tr.get("thumbnail") or "", "site": "YouTube"}
    elif tr.get("id") and tr.get("site") == "dailymotion":
        trailer = {"url": "https://www.dailymotion.com/video/" + urllib.parse.quote(tr["id"]), "thumb": tr.get("thumbnail") or "", "site": "Dailymotion"}
    links = []
    if m.get("siteUrl"):
        links.append({"label": "AniList", "url": m["siteUrl"], "kind": "info"})
    if m.get("idMal"):
        links.append({"label": "MyAnimeList", "url": "https://myanimelist.net/%s/%s" % ("anime" if m.get("type") == "ANIME" else "manga", m["idMal"]), "kind": "info"})
    for x in m.get("externalLinks") or []:
        if x.get("url") and x.get("site") and x.get("type") in ("STREAMING", "INFO", "SOCIAL") and len(links) < 12:
            links.append({"label": x["site"], "url": x["url"], "kind": "watch" if x["type"] == "STREAMING" else "info"})
    return {"src": "anilist", "id": str(m["id"]), "title": t.get("english") or t.get("romaji") or "", "native": t.get("native") or "",
            "synopsis": plain(m.get("description"), 1600), "banner": m.get("bannerImage") or "",
            "cover": (m.get("coverImage") or {}).get("extraLarge") or (m.get("coverImage") or {}).get("large") or "",
            "genres": m.get("genres") or [], "tags": tags, "facts": facts,
            "score": {"label": "AniList", "value": "%s%%" % m["averageScore"], "n": m.get("popularity")} if m.get("averageScore") else None,
            "trailer": trailer, "screens": [], "links": links}


def ig_detail(i):
    rows = ig_call("games", "fields name,summary,storyline,url,first_release_date,aggregated_rating,aggregated_rating_count,rating,rating_count,"
                            "genres.name,themes.name,platforms.name,game_modes.name,cover.image_id,screenshots.image_id,artworks.image_id,"
                            "videos.video_id,videos.name,websites.url,involved_companies.developer,involved_companies.publisher,"
                            "involved_companies.company.name; where id = %d; limit 1;" % int(i))
    if not rows:
        return {}
    g = rows[0]
    img = lambda iid, t: "https://images.igdb.com/igdb/image/upload/%s/%s.jpg" % (t, iid)
    facts = []
    def add(k, v):
        if v not in (None, "", []):
            facts.append([k, str(v)])
    ts = g.get("first_release_date")
    add("Released", time.strftime("%Y-%m-%d", time.gmtime(ts)) if ts else "")
    comp = g.get("involved_companies") or []
    add("Developer", ", ".join((c.get("company") or {}).get("name", "") for c in comp if c.get("developer"))[:120])
    add("Publisher", ", ".join((c.get("company") or {}).get("name", "") for c in comp if c.get("publisher"))[:120])
    add("Platforms", ", ".join(p.get("name", "") for p in g.get("platforms") or [])[:200])
    add("Modes", ", ".join(x.get("name", "") for x in g.get("game_modes") or []))
    vids = [v for v in (g.get("videos") or []) if v.get("video_id")]
    trailer = {"url": "https://www.youtube.com/watch?v=" + urllib.parse.quote(vids[0]["video_id"]),
               "thumb": "https://img.youtube.com/vi/%s/hqdefault.jpg" % urllib.parse.quote(vids[0]["video_id"]), "site": "YouTube"} if vids else None
    links = [{"label": "IGDB", "url": g["url"], "kind": "info"}] if g.get("url") else []
    for w in (g.get("websites") or [])[:12]:
        if w.get("url", "").startswith("http"):
            links.append({"label": _link_label(w["url"]), "url": w["url"], "kind": "info"})
    if g.get("aggregated_rating"):
        score = {"label": "Critics", "value": "%d%%" % round(g["aggregated_rating"]), "n": g.get("aggregated_rating_count")}
    elif g.get("rating"):
        score = {"label": "IGDB users", "value": "%d%%" % round(g["rating"]), "n": g.get("rating_count")}
    else:
        score = None
    shots = [img(s["image_id"], "t_screenshot_big") for s in (g.get("screenshots") or []) if s.get("image_id")][:8]
    art = [a["image_id"] for a in (g.get("artworks") or []) if a.get("image_id")]
    return {"src": "igdb", "id": str(g["id"]), "title": g.get("name", ""), "native": "",
            "synopsis": plain(g.get("summary") or g.get("storyline"), 1600),
            "banner": img(art[0], "t_1080p") if art else "",
            "cover": img(g["cover"]["image_id"], "t_cover_big") if (g.get("cover") or {}).get("image_id") else "",
            "genres": [x.get("name", "") for x in g.get("genres") or []], "tags": [x.get("name", "") for x in g.get("themes") or []],
            "facts": facts, "score": score, "trailer": trailer, "screens": shots, "links": links}


def det_cached(src, i):
    key = (src, i)
    now = time.time()
    with _DET_LOCK:
        c = _DET.get(key)
        if c and now - c[0] < 6 * 3600:
            return c[1]
    v = al_detail(i) if src == "anilist" else (ig_detail(i) if IGDB_ID and IGDB_SECRET else {})
    if v:
        with _DET_LOCK:
            _DET[key] = (now, v)
            if len(_DET) > 300:
                for k in sorted(_DET, key=lambda k: _DET[k][0])[:100]:
                    _DET.pop(k, None)
    return v


def al_recs(ids, fresh=False):
    def build(m):
        res = []
        for r in ((m.get("recommendations") or {}).get("nodes") or []):
            n = _al_node(r.get("mediaRecommendation"))
            if n and (r.get("rating") or 0) > 0:
                n["rating"] = r["rating"]
                res.append(n)
        return res
    return _cached("rec", ids, fresh, 14 * 86400, "id recommendations(sort:RATING_DESC,perPage:10){nodes{rating mediaRecommendation{...M}}}", build, 12)


def al_match(items):
    """items: [{"k": key, "title": str, "kind": "anime"|"manga"}] -> {key: [candidate, ...]} (up to 8 titles per request)."""
    out = {}
    for chunk in _chunks(items, 8):
        defs, parts, vs = [], [], {}
        for n, it in enumerate(chunk):
            vs["s%d" % n] = str(it["title"])[:150]
            defs.append("$s%d:String" % n)
            parts.append("p%d:Page(perPage:4){media(search:$s%d,type:%s,sort:SEARCH_MATCH){...M}}"
                         % (n, n, "ANIME" if it["kind"] == "anime" else "MANGA"))
        d = al_query("query(%s){%s} %s" % (",".join(defs), " ".join(parts), AL_MEDIA), vs)
        for n, it in enumerate(chunk):
            out[it["k"]] = [_al_node(m) for m in ((d.get("p%d" % n) or {}).get("media") or [])]
    return out


def al_bymal(ids, kind):
    """MyAnimeList ids -> {mal id: node}, 50 per request (AniList's page size). Ids AniList does not know are left out.
    Same node shape as search results, so imported titles get the same English title, type (manhwa and manhua come
    from the country), length, genres and cover as titles added with Look up."""
    out = {}
    typ = "ANIME" if kind == "anime" else "MANGA"
    for chunk in _chunks([int(i) for i in ids], 50):
        d = al_query("query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:%s){...M idMal}}} %s" % (typ, AL_MEDIA), {"ids": chunk})
        for m in ((d.get("Page") or {}).get("media") or []):
            if m.get("idMal"):
                out[str(m["idMal"])] = _al_node(m)
    return out


def al_media(i):
    d = al_query("query($id:Int){Media(id:$id){...M description(asHtml:false)}} " + AL_MEDIA, {"id": int(i)})
    return _al_node(d.get("Media")) or {}


# ---------------------------------------------------------------- IGDB: series and similar games
_IGL = {"lock": threading.Lock(), "last": 0.0}
_IGC_LOCK = threading.Lock()


def _load_igc():
    try:
        with open(IGCACHE, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    if not isinstance(d, dict):
        return {}
    return {i: c for i, c in d.items() if isinstance(c, dict) and isinstance(c.get("v"), dict) and _cache_age(c, time.time()) is not None}


IGC = _load_igc()
IG_BASE = ["name", "first_release_date", "genres.name", "platforms.abbreviation", "cover.image_id", "version_parent"]
GAME_OK = (None, 0, 4)  # main game, standalone expansion; remakes, ports, DLC and bundles are left out


def _ig_str(s, n=120):
    """Text for inside an Apicalypse "..." string: no quotes, backslashes or control characters can leave it."""
    return re.sub(r'[\\"\x00-\x1f\x7f]', " ", str(s))[:n].strip()


def ig_call(path, query):
    """IGDB allows 4 requests a second; stay at about 3."""
    with _IGL["lock"]:
        wait = 0.33 - (time.time() - _IGL["last"])
        if wait > 0:
            time.sleep(wait)
        try:
            return igdb_post(path, query)
        finally:
            _IGL["last"] = time.time()


def ig_games(body, prefix=""):
    """Run a games query. `@F` stands for the field list (with the game-type field, which has had two names)."""
    last = None
    for tf in ("game_type", "category", None):
        flds = ",".join(prefix + x for x in IG_BASE + ([tf] if tf else []))
        try:
            return ig_call("games", body.replace("@F", flds)), tf
        except urllib.error.HTTPError as e:
            last = e
            if e.code != 400:
                raise
    raise last


def _ig_node(g, tf, rel="SEQUEL"):
    ts = g.get("first_release_date")
    d = time.strftime("%Y-%m-%d", time.gmtime(ts)) if ts else ""
    img = (g.get("cover") or {}).get("image_id")
    return {
        "src": "igdb", "id": "g%s" % g["id"], "raw": str(g["id"]), "title": g.get("name", ""), "type": "Game",
        "year": int(d[:4]) if d else None, "date": d, "format": "GAME", "relation": rel, "rating": 1,
        "status": "FINISHED" if d and d <= time.strftime("%Y-%m-%d") else "NOT_YET_RELEASED",
        "genres": [x["name"] for x in g.get("genres", [])][:4], "length": "",
        "platform": ", ".join(p.get("abbreviation", "") for p in g.get("platforms", [])[:2] if p.get("abbreviation")),
        "synopsis": "", "cover": "https://images.igdb.com/igdb/image/upload/t_cover_big/%s.jpg" % img if img else "",
        "_t": g.get(tf) if tf else None, "_vp": g.get("version_parent"),
    }


def ig_related_fresh(ids):
    out = {}
    for chunk in _chunks(ids, 8):
        body = ("fields id,first_release_date,collections.games.id,franchises.games.id,similar_games.id; "
                "where id = (%s); limit 50;" % ",".join(str(int(i)) for i in chunk))
        # first pass: just ids, so the heavy expansion below runs once per game with a small payload
        for g in ig_call("games", body):
            gid = g["id"]
            col = [x["id"] for c in g.get("collections", []) for x in (c.get("games") or []) if isinstance(x, dict)]
            fra = [x["id"] for c in g.get("franchises", []) for x in (c.get("games") or []) if isinstance(x, dict)]
            sim = [x["id"] for x in g.get("similar_games", []) if isinstance(x, dict)]
            out[gid] = {"col": col, "fra": fra, "sim": sim, "date": g.get("first_release_date")}
    # second pass: details for every game mentioned
    # IGDB ids grow with time: when capping, drop the OLDEST games, never the newest
    want = sorted({x for v in out.values() for k in ("col", "fra", "sim") for x in v[k]} - set(out), reverse=True)[:600]
    det = {}
    for chunk in _chunks(want, 100):
        body = "fields @F; where id = (%s); limit 100;" % ",".join(str(i) for i in chunk)
        rows, tf = ig_games(body)
        for r in rows:
            det[r["id"]] = _ig_node(r, tf)
    res = {}
    for gid, v in out.items():
        base = v["date"]
        pick = v["col"] or v["fra"]
        seq = []
        for i in pick:
            n = det.get(i)
            if not n or i == gid or n["_vp"] or n["_t"] not in GAME_OK:
                continue
            if base and n["date"] and n["date"] <= time.strftime("%Y-%m-%d", time.gmtime(base)):
                continue
            seq.append(n)
        seq.sort(key=lambda n: n["date"] or "9999")
        sim = [det[i] for i in v["sim"] if i in det and not det[i]["_vp"] and det[i]["_t"] in GAME_OK][:12]
        # seq is oldest-first with undated games last, so [-30:] keeps the newest and the announced-but-undated
        res[str(gid)] = {"seq": [_ig_clean(n) for n in seq[-30:]], "sim": [_ig_clean(n) for n in sim]}
    return res


def _ig_clean(n):
    return {k: v for k, v in n.items() if not k.startswith("_")}


def ig_related(ids, fresh=False):
    out, need, now = {}, [], time.time()
    with _IGC_LOCK:
        for i in ids:
            c = IGC.get(str(i))
            age = _cache_age(c, now)
            if age is not None and age < (_age(fresh, 7 * 86400) if fresh else 7 * 86400):
                out[str(i)] = c["v"]
            else:
                need.append(i)
    for chunk in _chunks(need, 8):
        got = ig_related_fresh(chunk)
        with _IGC_LOCK:
            for i in chunk:
                v = got.get(str(i), {"seq": [], "sim": []})
                IGC[str(i)] = {"t": time.time() - (0 if (v.get("seq") or v.get("sim")) else 7 * 86400 - 3600), "v": v}
                out[str(i)] = v
            _write_json(IGCACHE, IGC)
    return out


def ig_match(items):
    out = {}
    for it in items:
        safe = _ig_str(it["title"])
        rows, tf = ig_games('search "%s"; fields @F; limit 4;' % safe)
        out[it["k"]] = [{"id": str(r["id"]), "title": r.get("name", ""), "year": _ig_node(r, tf)["year"]} for r in rows]
    return out


# ---------------------------------------------------------------- follow: daily check for new sequels, alerts, ntfy
FLOCK = threading.Lock()
FRUN = {"running": False}


def _load_follow():
    out = {"snap": {}, "alerts": [], "last": "", "error": ""}
    try:
        with open(FOLLOW_FILE, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return out
    if not isinstance(d, dict):
        return out
    if isinstance(d.get("snap"), dict):
        out["snap"] = {k: {"title": str(v.get("title", "")), "nodes": {n: c for n, c in v["nodes"].items() if isinstance(c, dict)}}
                       for k, v in d["snap"].items() if isinstance(v, dict) and isinstance(v.get("nodes"), dict)}
    if isinstance(d.get("alerts"), list):
        out["alerts"] = [a for a in d["alerts"] if isinstance(a, dict) and isinstance(a.get("id"), str)]
    for k in ("last", "error"):
        if isinstance(d.get(k), str):
            out[k] = d[k]
    return out


FOLLOW = _load_follow()


def ntfy_send(title, message, retries=3, priority=3, tag="tv", actions=None):
    """Publish one notification. Retries network errors, 429 and 5xx with backoff; a 4xx is final."""
    if not NTFY_URL:
        return False
    body = {"topic": NTFY_TOPIC, "title": title, "message": message, "tags": [tag], "priority": priority}
    if NTFY_CLICK:
        body["click"] = NTFY_CLICK
    if actions:
        body["actions"] = actions
    hdr = {"Content-Type": "application/json"}
    if NTFY_TOKEN:
        hdr["Authorization"] = "Bearer " + NTFY_TOKEN
    for n in range(max(1, retries)):
        try:
            req = urllib.request.Request(NTFY_URL, data=json.dumps(body).encode(), headers=hdr)
            with urllib.request.urlopen(req, timeout=8) as r:
                if 200 <= r.status < 300:
                    return True
        except urllib.error.HTTPError as e:
            print("ntfy http", e.code, flush=True)
            if e.code < 500 and e.code != 429:
                return False
        except Exception as e:
            print("ntfy failed:", repr(e), flush=True)
        if n + 1 < retries:
            time.sleep(2 ** n)
    return False


def _fold(s, sp=False):
    """Titles are compared the same way everywhere: accents and Arabic vowel marks are dropped, case is ignored, punctuation and
    spaces are ignored, and letters of every script (Japanese, Korean, Arabic, accented Latin) are kept."""
    t = unicodedata.normalize("NFKD", str(s or ""))
    t = re.sub("[\u0300-\u036f\u064b-\u065f\u0670]", "", t)
    t = unicodedata.normalize("NFKC", t).lower()
    return re.sub(r"[\W_]+", " " if sp else "", t).strip()


def _nt(s):
    return _fold(s)


def _best(title, cands, ok):
    t, best, bs = _nt(title), None, 0.0
    for c in cands:
        if not ok(c):
            continue
        for name in {c.get("title"), c.get("romaji"), c.get("english"), *(c.get("synonyms") or [])}:
            n = _nt(name)
            if not n or not t:
                continue
            sc = difflib.SequenceMatcher(None, t, n).ratio()
            if (n in t or t in n) and min(len(n), len(t)) >= 5:
                sc = max(sc, 0.8)
            if sc > bs:
                bs, best = sc, c
    return best if bs >= 0.7 else None


ANIME_FMT = ("TV", "TV_SHORT", "MOVIE", "OVA", "ONA")
MANGA_T = ("Manga", "Manhwa", "Manhua", "Light novel", "Web novel")


def _link_followed(ents):
    """Followed titles that were never linked get matched here, so Follow works without the Discover link step."""
    ig_ok = bool(IGDB_ID and IGDB_SECRET)
    todo_al = [e for e in ents if e.get("type") in ("Anime",) + MANGA_T and not (e.get("src") == "anilist" and str(e.get("srcId", "")).isdigit())]
    todo_ig = [e for e in ents if ig_ok and e.get("type") == "Game" and not (e.get("igdb") or e.get("src") == "igdb")]
    changed = []
    if todo_al:
        res = al_match([{"k": e["id"], "title": e["title"], "kind": "anime" if e["type"] == "Anime" else "manga"} for e in todo_al[:30]])
        for e in todo_al:
            b = _best(e["title"], res.get(e["id"], []), lambda c, e=e: (c.get("type") == "Anime") == (e["type"] == "Anime"))
            if b:
                changed.append((e["id"], {"src": "anilist", "srcId": str(b["id"])}))
    if todo_ig:
        res = ig_match([{"k": e["id"], "title": e["title"]} for e in todo_ig[:30]])
        for e in todo_ig:
            b = _best(e["title"], res.get(e["id"], []), lambda c: True)
            if b:
                changed.append((e["id"], {"igdb": b["id"]}))
    if changed:
        with LOCK:
            puts = [dict(STORE[eid], **fields) for eid, fields in changed if eid in STORE]
            if puts:
                try:
                    _commit(puts, [], True)  # a link is bookkeeping: "last changed" does not move
                except SaveError:
                    pass  # they are linked again on the next check
        for eid, fields in changed:
            for e in ents:
                if e["id"] == eid:
                    e.update(fields)


def _compact(n):
    return {k: n.get(k) for k in ("id", "raw", "src", "title", "type", "year", "genres", "length", "cover", "format", "status", "date", "platform")}


def run_follow(max_age=1800):
    """One pass over every followed title. The first pass for a title only records what exists (no alerts)."""
    with FLOCK:
        if FRUN["running"]:
            return
        FRUN["running"] = True
    notify = []
    try:
        with LOCK:
            allents = [dict(e) for e in STORE.values()]
        ents = [e for e in allents if e.get("follow")]
        _link_followed(ents)
        lib_ids = {(e.get("src"), str(e.get("srcId"))) for e in allents if e.get("src")} | {("igdb", str(e.get("igdb"))) for e in allents if e.get("igdb")}
        lib_titles = {_nt(e.get("title")) for e in allents}
        now, today, new_alerts, new_snap = _now(), time.strftime("%Y-%m-%d"), [], {}
        al = [e for e in ents if e.get("src") == "anilist" and str(e.get("srcId", "")).isdigit()]
        ig = [e for e in ents if IGDB_ID and IGDB_SECRET and e.get("type") == "Game" and (e.get("igdb") or e.get("src") == "igdb")]
        seqs, failed = {}, []
        if al:  # each provider on its own: one being down must not throw away the other's results
            try:
                rel = al_relations([int(e["srcId"]) for e in al], max_age)
                for e in al:
                    anime = e["type"] == "Anime"
                    seqs[e["id"]] = [n for n in rel.get(str(e["srcId"]), []) if n.get("relation") == "SEQUEL"
                                     and ((n["type"] == "Anime" and (not n.get("format") or n["format"] in ANIME_FMT)) if anime else n["type"] != "Anime")]
            except ALError as ex:
                print("follow check (AniList):", ex, flush=True)
                failed.append("AniList is rate limiting" if ex.retry else "AniList did not answer")
        if ig:
            try:
                r2 = ig_related([int(e.get("igdb") or e["srcId"]) for e in ig], max_age)
                for e in ig:
                    seqs[e["id"]] = r2.get(str(e.get("igdb") or e["srcId"]), {}).get("seq", [])
            except Exception as ex:
                print("follow check (IGDB) failed:", repr(ex), flush=True)
                failed.append("IGDB did not answer")
        for e in al + ig:
            if e["id"] not in seqs:  # its provider failed: keep the old snapshot instead of overwriting it
                continue
            cur = {}
            with FLOCK:
                old = FOLLOW["snap"].get(e["id"])
            for n in seqs.get(e["id"], []):
                p = ((old or {}).get("nodes") or {}).get(n["id"]) or {}
                d = n.get("date")
                cur[n["id"]] = {"s": n.get("status", ""), "d": d if d is not None else p.get("d", ""), "t": n["title"], "r": bool(n.get("date")) and n["date"] <= today}
            if old and old.get("nodes") and not cur:  # a suspicious empty answer must not wipe the baseline
                continue
            if old is not None:
                for nid, c in cur.items():
                    n = next(x for x in seqs[e["id"]] if x["id"] == nid)
                    p = old["nodes"].get(nid)
                    kind = None
                    if p is None:
                        if (n.get("src"), str(n.get("raw") or n["id"])) in lib_ids or _nt(n["title"]) in lib_titles:
                            continue
                        kind, what = "new", "New sequel"
                    elif p.get("s") == "NOT_YET_RELEASED" and c["s"] == "RELEASING":
                        kind, what = "airing", "Now airing"
                    elif c["d"] and c["d"] != p.get("d", ""):
                        kind, what = "date", ("Release date changed" if p.get("d") else "Release date announced")
                    elif n.get("src") == "igdb" and c["r"] and not p.get("r"):
                        kind, what = "released", "Out now"
                    if kind:
                        aid = "%s|%s|%s|%s" % (e["id"], nid, kind, c["d"])
                        with FLOCK:
                            seen = any(a["id"] == aid for a in FOLLOW["alerts"])
                        if not seen and not any(a["id"] == aid for a in new_alerts):
                            det = ", ".join(x for x in [c["d"], {"TV": "TV", "TV_SHORT": "Short", "MOVIE": "Movie"}.get(n.get("format"), (n.get("format") or "").replace("_", " ").title()) if n.get("src") != "igdb" else ""] if x)
                            a = {"id": aid, "t": now, "kind": kind, "entry": e["id"], "from": e["title"], "title": n["title"],
                                 "msg": "%s: %s (follows %s)%s" % (what, n["title"], e["title"], " · " + det if det else ""), "read": False, "pushed": False, "node": _compact(n)}
                            new_alerts.append(a)
            new_snap[e["id"]] = {"title": e["title"], "nodes": cur}
        with FLOCK:  # snapshots and alerts are committed together: a pass either counts completely or not at all
            FOLLOW["snap"].update(new_snap)
            FOLLOW["alerts"] = (new_alerts + FOLLOW["alerts"])[:200]  # merged with what was marked read or cleared meanwhile
            if not failed:  # a partial pass is retried by the hourly loop
                FOLLOW["last"] = now
            FOLLOW["error"] = ("; ".join(failed) + ", the next check will continue") if failed else ""
        notify = new_alerts
    except ALError as e:
        with FLOCK:
            FOLLOW["error"] = "AniList is rate limiting, the next check will continue" if e.retry else "AniList did not answer"
        print("follow check:", e, flush=True)
    except Exception as e:
        with FLOCK:
            FOLLOW["error"] = "The check failed, see the server log"
        print("follow check failed:", repr(e), flush=True)
    finally:
        try:  # saving can fail (disk full); the running flag must be released either way
            with LOCK:
                live = {e["id"] for e in STORE.values() if e.get("follow")}
            with FLOCK:
                FOLLOW["snap"] = {k: v for k, v in FOLLOW["snap"].items() if k in live}
                _write_json(FOLLOW_FILE, FOLLOW)
        except Exception as ex:
            print("follow save failed:", repr(ex), flush=True)
        finally:
            with FLOCK:
                FRUN["running"] = False
    if notify:  # after the runner is free: a slow ntfy server must not keep the check marked as running
        threading.Thread(target=_notify, args=(notify,), daemon=True).start()


_NLOCK = threading.Lock()


def _mark_pushed(ids):
    with FLOCK:
        for x in FOLLOW["alerts"]:
            if x["id"] in ids:
                x["pushed"] = True
        try:
            _write_json(FOLLOW_FILE, FOLLOW)
        except Exception as ex:
            print("follow save failed:", repr(ex), flush=True)


def _notify(alerts):
    """Push alerts; only the ones ntfy accepted are marked pushed, so the rest are retried by _retry_unpushed."""
    with _NLOCK:
        sent = set()
        for a in alerts[:5]:
            if ntfy_send("MediaVault", a["msg"]):
                sent.add(a["id"])
        rest = alerts[5:]
        if rest and ntfy_send("MediaVault", "and %d more new sequel alerts" % len(rest)):
            sent.update(a["id"] for a in rest)
        if sent:
            _mark_pushed(sent)


def _retry_unpushed():
    """Alerts created by this version carry pushed=False. Retry the ones from the last 24 h that ntfy never took.
    Alerts from before this change have no flag and are never re-sent. Very new ones are skipped (still in flight)."""
    if not NTFY_URL:
        return
    now, todo = time.time(), []
    with FLOCK:
        for a in FOLLOW["alerts"]:
            if a.get("pushed") is False and not a.get("read"):
                try:
                    age = now - calendar.timegm(time.strptime(a.get("t", ""), "%Y-%m-%dT%H:%M:%SZ"))
                except (ValueError, TypeError, OverflowError):
                    continue
                if 600 < age < 24 * 3600:
                    todo.append(dict(a))
    if todo:
        _notify(todo)


def _follow_loop():
    time.sleep(120)
    while True:
        try:
            try:
                age = time.time() - calendar.timegm(time.strptime(FOLLOW.get("last") or "", "%Y-%m-%dT%H:%M:%SZ"))
            except (ValueError, TypeError, OverflowError):
                age = None  # missing or unreadable: same as never checked
            if age is None or age > 23 * 3600:
                run_follow()
            _retry_unpushed()
        except Exception as e:
            print("follow loop:", repr(e), flush=True)
        time.sleep(3600)


def _ol_type(subjects):
    s = " ".join(subjects or []).lower()
    if "light novel" in s:
        return "Light novel"
    if "web novel" in s or "webnovel" in s or "web fiction" in s:
        return "Web novel"
    return "Book"


def openlibrary(q):
    url = "https://openlibrary.org/search.json?" + urllib.parse.urlencode({
        "q": q, "limit": 4,
        "fields": "key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median"})
    out = []
    for b in get_json(url).get("docs", []):
        subs = [s for s in (b.get("subject") or []) if len(s) < 26][:3]
        pages = b.get("number_of_pages_median")
        out.append({
            "src": "openlibrary", "id": b.get("key", ""), "title": b.get("title", ""), "type": _ol_type(b.get("subject")),
            "year": b.get("first_publish_year"), "genres": subs,
            "length": "%s pages" % pages if pages else "", "platform": "", "synopsis": "",
            "creator": (b.get("author_name") or [""])[0],
            "cover": "https://covers.openlibrary.org/b/id/%s-L.jpg" % b["cover_i"] if b.get("cover_i") else "",
        })
    return out


def mangaupdates(q):
    """Novels only (AniList already covers manga, manhwa and manhua well). MangaUpdates does not say whether a
    novel started as a web novel or a light novel, so these come back as Web novel and can be changed when adding."""
    body = json.dumps({"search": q, "perpage": 6}).encode()
    d = get_json("https://api.mangaupdates.com/v1/series/search", data=body,
                 headers={"Content-Type": "application/json", "Accept": "application/json"})
    out = []
    for h in d.get("results") or []:
        r = h.get("record") or {}
        if str(r.get("type") or "").lower() != "novel" or not r.get("series_id"):
            continue
        year = str(r.get("year") or "")
        out.append({
            "src": "mangaupdates", "id": str(r["series_id"]), "title": plain(r.get("title"), 160), "type": "Web novel",
            "year": int(year) if year.isdigit() else None,
            "genres": [g.get("genre") for g in (r.get("genres") or []) if g.get("genre")][:4],
            "length": "", "platform": "", "synopsis": plain(r.get("description"), 400), "creator": "",
            "cover": (((r.get("image") or {}).get("url") or {}).get("original")) or "",
        })
    return out[:4]


def steam(q):
    url = "https://store.steampowered.com/api/storesearch/?" + urllib.parse.urlencode(
        {"term": q, "l": "english", "cc": "us"})
    out = []
    for it in get_json(url).get("items", [])[:4]:
        out.append({
            "src": "steam", "id": str(it["id"]), "title": it.get("name", ""), "type": "Game",
            "year": None, "genres": [], "length": "", "platform": "Steam", "synopsis": "",
            "cover": "https://cdn.cloudflare.steamstatic.com/steam/apps/%s/library_600x900.jpg" % it["id"],
        })
    return out


def steam_details(app_id):
    app_id = int(app_id)
    d = get_json("https://store.steampowered.com/api/appdetails?appids=%d&l=english" % app_id)
    x = (d.get(str(app_id)) or {}).get("data") or {}
    year = re.search(r"(19|20)\d\d", (x.get("release_date") or {}).get("date", ""))
    return {"genres": [g["description"] for g in x.get("genres", [])][:4],
            "synopsis": plain(x.get("short_description")),
            "year": int(year.group(0)) if year else None}


def rawg(q):
    url = "https://api.rawg.io/api/games?" + urllib.parse.urlencode(
        {"key": RAWG_KEY, "search": q, "page_size": 4})
    out = []
    for g in get_json(url).get("results", []):
        plats = [p["platform"]["name"] for p in g.get("platforms") or []][:2]
        out.append({
            "src": "rawg", "id": str(g["id"]), "title": g.get("name", ""), "type": "Game",
            "year": int(g["released"][:4]) if g.get("released") else None,
            "genres": [x["name"] for x in g.get("genres", [])][:4], "length": "",
            "hours": g.get("playtime") or None,  # RAWG's average hours to play, 0 when unknown
            "platform": ", ".join(plats), "synopsis": "", "cover": g.get("background_image") or "",
        })
    return out


# IGDB (Twitch login): games plus real time-to-beat data. Hours are the "normally" pace, in seconds / 3600.
_IG = {"token": "", "exp": 0.0}


def igdb_token():
    if _IG["token"] and time.time() < _IG["exp"] - 60:
        return _IG["token"]
    body, _ = fetch("https://id.twitch.tv/oauth2/token",
                    data=urllib.parse.urlencode({"client_id": IGDB_ID, "client_secret": IGDB_SECRET,
                                                 "grant_type": "client_credentials"}).encode(),
                    headers={"Content-Type": "application/x-www-form-urlencoded"})
    d = json.loads(body)
    _IG["token"], _IG["exp"] = d["access_token"], time.time() + int(d.get("expires_in", 3600))
    return _IG["token"]


def igdb_post(path, query):
    body, _ = fetch("https://api.igdb.com/v4/" + path, data=query.encode(),
                    headers={"Client-ID": IGDB_ID, "Authorization": "Bearer " + igdb_token(),
                             "Accept": "application/json", "Content-Type": "text/plain"})
    return json.loads(body)


def igdb(q):
    safe = _ig_str(q)
    games = ig_call("games", 'search "%s"; fields name,first_release_date,genres.name,'
                               'platforms.abbreviation,cover.image_id; limit 6;' % safe)
    ttb = {}
    if games:
        ids = ",".join(str(int(g["id"])) for g in games)
        for t in ig_call("game_time_to_beats",
                           "fields game_id,hastily,normally,completely; where game_id = (%s); limit 20;" % ids):
            sec = t.get("normally") or t.get("hastily") or t.get("completely")
            if sec:
                ttb[t["game_id"]] = round(sec / 3600, 1)
    out = []
    for g in games:
        ts = g.get("first_release_date")
        img = (g.get("cover") or {}).get("image_id")
        out.append({
            "src": "igdb", "id": str(g["id"]), "title": g.get("name", ""), "type": "Game",
            "year": time.gmtime(ts).tm_year if ts else None,
            "genres": [x["name"] for x in g.get("genres", [])][:4], "length": "",
            "platform": ", ".join(p.get("abbreviation", "") for p in g.get("platforms", [])[:2] if p.get("abbreviation")),
            "synopsis": "", "hours": ttb.get(g["id"]),
            "cover": "https://images.igdb.com/igdb/image/upload/t_cover_big/%s.jpg" % img if img else "",
        })
    return out


_GEN = {}


def tmdb_get(path, **params):
    headers = {}
    if TMDB_KEY.startswith("eyJ"):
        headers["Authorization"] = "Bearer " + TMDB_KEY
    else:
        params["api_key"] = TMDB_KEY
    return get_json("https://api.themoviedb.org/3/%s?%s" % (path, urllib.parse.urlencode(params)),
                    headers=headers)


def tmdb(q):
    if not _GEN:
        for kind in ("movie", "tv"):
            for g in tmdb_get("genre/%s/list" % kind)["genres"]:
                _GEN[g["id"]] = g["name"]
    out = []
    for r in tmdb_get("search/multi", query=q, include_adult="false").get("results", []):
        if r.get("media_type") not in ("movie", "tv"):
            continue
        date = r.get("release_date") or r.get("first_air_date") or ""
        out.append({
            "src": "tmdb", "id": str(r["id"]), "title": r.get("title") or r.get("name") or "",
            "type": "Movie" if r["media_type"] == "movie" else "TV",
            "year": int(date[:4]) if date[:4].isdigit() else None,
            "genres": [_GEN[i] for i in r.get("genre_ids", []) if i in _GEN][:4],
            "length": "", "platform": "", "synopsis": plain(r.get("overview")),
            "cover": "https://image.tmdb.org/t/p/w500" + r["poster_path"] if r.get("poster_path") else "",
        })
        if len(out) >= 4:
            break
    return out


_SEARCH_POOL = ThreadPoolExecutor(8, thread_name_prefix="search")  # shared and bounded: abandoned lookups cannot pile up threads


def search(q, only=None):
    provs = [("AniList", anilist), ("MangaUpdates", mangaupdates), ("Open Library", openlibrary), ("Steam", steam)]
    if IGDB_ID and IGDB_SECRET:
        provs.append(("IGDB", igdb))
    if RAWG_KEY:
        provs.append(("RAWG", rawg))
    if TMDB_KEY:
        provs.append(("TMDB", tmdb))
    if only:  # e.g. {"igdb", "rawg"}: bulk jobs ask only the sources they can use
        provs = [p for p in provs if p[0].lower().replace(" ", "") in only]
    futs = [(n, _SEARCH_POOL.submit(f, q)) for n, f in provs]
    wait([fu for _, fu in futs], timeout=12)  # one deadline for everyone, not 12 s each
    for _, fu in futs:
        fu.cancel()  # only helps for work that has not started; running requests end by their own 8 s HTTP timeout
    results, errors = [], []
    for n, fu in futs:
        try:
            if not fu.done():
                raise TimeoutError("no answer in 12 s")
            results += fu.result()
        except Exception as e:  # one failing source must not break the rest
            print("search source failed:", n, repr(e), flush=True)
            errors.append(n)
    # a MangaUpdates novel that AniList also has is the same title; keep the richer AniList one
    seen = {k for k in (_nt(r.get("title")) for r in results if r.get("src") == "anilist") if k}
    results = [r for r in results
               if not (r.get("src") == "mangaupdates" and _nt(r.get("title")) in seen)]
    return {"results": results, "errors": errors,
            "sources": [n for n, _ in provs]}


# ---------------------------------------------------------------- covers
EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
COVER_RE = re.compile(r"[a-f0-9]{16}\.(jpg|png|webp|gif)")  # always used with fullmatch


def cache_cover(url):
    name = hashlib.sha1(url.encode()).hexdigest()[:16]
    for ext in EXT.values():
        if os.path.exists(os.path.join(COVERS, name + ext)):
            return "/covers/" + name + ext
    body, ctype = fetch(url, limit=3_000_000, timeout=10)
    ext = EXT.get(ctype.split(";")[0].strip().lower())
    if not ext:
        raise ValueError("not an image")
    dest = os.path.join(COVERS, name + ext)
    tmp = "%s.%d.%d.tmp" % (dest, os.getpid(), threading.get_ident())  # per-request name: two downloads never share a file
    try:
        with open(tmp, "wb") as f:
            f.write(body)
        os.replace(tmp, dest)
    except BaseException:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise
    try:
        _enforce_cover_limit()
    except Exception as ex:
        print("cover limit check failed:", repr(ex), flush=True)
    return "/covers/" + name + ext


# ---------------------------------------------------------------- http server
def safe_child(base_dir, name):
    base = os.path.realpath(base_dir)
    target = os.path.realpath(os.path.join(base, name))
    if not target.startswith(base + os.sep):
        return None  # outside the folder, whatever the name did with ".." or links
    return target


ID_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,80}$")
POST_ROUTES = ("/api/batch", "/api/alerts/read", "/api/follow/check", "/api/ntfy/test", "/api/igdb/match",
               "/api/igdb/related", "/api/cover", "/api/sessions", "/api/journal", "/api/settings/merge", "/api/storage/clean", "/api/capsules", "/api/restore", "/api/snapshot", "/api/act", "/api/ai/chat", "/api/chat/history")
DAY, NOW = "public, max-age=86400", "no-cache"
# Set CSP=0 to turn the header off if it ever blocks something you need.
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
       "font-src 'self'; img-src 'self' data: blob: https:; connect-src 'self'; "
       "frame-ancestors 'none'; base-uri 'none'; form-action 'self'") if os.environ.get("CSP", "1") != "0" else ""
FONT_FILES = ['shippori-mincho-latin-500-normal.woff2', 'shippori-mincho-latin-700-normal.woff2', 'zen-kaku-gothic-new-latin-400-normal.woff2', 'zen-kaku-gothic-new-latin-500-normal.woff2', 'zen-kaku-gothic-new-latin-700-normal.woff2', 'ibm-plex-mono-latin-400-normal.woff2', 'ibm-plex-mono-latin-500-normal.woff2', 'cormorant-sc-latin-500-normal.woff2', 'cormorant-sc-latin-600-normal.woff2', 'cormorant-sc-latin-700-normal.woff2', 'eb-garamond-latin-400-normal.woff2', 'eb-garamond-latin-500-normal.woff2', 'eb-garamond-latin-600-normal.woff2', 'eb-garamond-latin-400-italic.woff2']
STATIC = {  # path -> (file in static/, content type, cache policy)
    "/fonts.css": ("fonts.css", "text/css; charset=utf-8", DAY),
    **{"/fonts/" + n: ("fonts/" + n, "font/woff2", DAY) for n in FONT_FILES},
    "/vendor/xlsx.full.min.js": ("vendor/xlsx.full.min.js", "text/javascript; charset=utf-8", DAY),
    "/favicon.ico": ("favicon.ico", "image/x-icon", DAY),
    "/apple-touch-icon.png": ("apple-touch-icon.png", "image/png", DAY),
    "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json", NOW),
    "/sw.js": ("sw.js", "text/javascript; charset=utf-8", NOW),
    "/theme.js": ("theme.js", "text/javascript; charset=utf-8", NOW),
    "/shell.js": ("shell.js", "text/javascript; charset=utf-8", NOW),
    "/icon-192.png": ("icon-192.png", "image/png", DAY),
    "/icon-512.png": ("icon-512.png", "image/png", DAY),
    "/icon-maskable-512.png": ("icon-maskable-512.png", "image/png", DAY),
    "/style.css": ("style.css", "text/css; charset=utf-8", NOW),
    "/app.js": ("app.js", "text/javascript; charset=utf-8", NOW),
}


def _hdr(v):
    """A header value with any line break taken out, so nothing a request influences can start a new header."""
    return str(v).replace("\r", "").replace("\n", "")


def _accepts_gzip(header):
    """True when the Accept-Encoding header allows gzip (a q=0 entry refuses it)."""
    for part in (header or "").lower().split(","):
        name, _, params = part.partition(";")
        if name.strip() == "gzip":
            q = params.strip()
            if q.startswith("q="):
                try:
                    return float(q[2:]) > 0  # q=0, q=0.0 and the like refuse gzip
                except ValueError:
                    pass
            return True
    return False


# ---------------------------------------------------------------- calendar feed (follow.json release dates -> .ics)
def _ics_esc(v):
    return str(v).replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def _ics_fold(line):
    """RFC 5545: lines are at most 75 octets; continuation lines start with one space. Never split a UTF-8 character."""
    if len(line.encode("utf-8")) <= 75:
        return line
    out, cur = [], b""
    for ch in line:
        cb = ch.encode("utf-8")
        if len(cur) + len(cb) > (75 if not out else 74):
            out.append(cur.decode("utf-8"))
            cur = cb
        else:
            cur += cb
    out.append(cur.decode("utf-8"))
    return "\r\n ".join(out)


def _upcoming():
    """Not-yet-released nodes of followed titles, from the last follow check. A date may be a day, a month, a year, or
    missing (announced without a date). One node can follow from two followed titles: it is listed once."""
    cut = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 86400))  # keep yesterday: the phone may be in a later time zone
    with LOCK:
        followed = {e["id"] for e in STORE.values() if e.get("follow")}
    with FLOCK:
        snap = {k: v for k, v in FOLLOW["snap"].items() if k in followed}
    out, seen = [], set()
    for eid, v in snap.items():
        for nid, c in (v.get("nodes") or {}).items():
            if c.get("r") or nid in seen:
                continue
            d = c.get("d") or ""
            if d:
                if not re.fullmatch(r"\d{4}(-\d{2}(-\d{2})?)?", d) or d < cut[:len(d)]:
                    continue
            elif c.get("s") != "NOT_YET_RELEASED":
                continue
            seen.add(nid)
            out.append({"id": nid, "t": c.get("t") or "Release", "d": d, "s": c.get("s") or "", "entry": eid, "from": v.get("title") or ""})
    return out


def follow_ics():
    """All-day events for upcoming releases. Only exact days (YYYY-MM-DD) become events:
    a year or a month alone has no honest day to put on a calendar."""
    stamp = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime())
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MediaVault//Releases//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
             "X-WR-CALNAME:MediaVault releases", "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"]
    for it in _upcoming():
        try:
            day = datetime.date.fromisoformat(it["d"]) if re.fullmatch(r"\d{4}-\d{2}-\d{2}", it["d"]) else None
        except ValueError:
            day = None
        if not day:
            continue
        uid = re.sub(r"[^A-Za-z0-9._-]", "-", str(it["id"])) + "@mediavault"
        lines += ["BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + stamp,
                  "DTSTART;VALUE=DATE:" + day.strftime("%Y%m%d"),
                  "DTEND;VALUE=DATE:" + (day + datetime.timedelta(days=1)).strftime("%Y%m%d"),
                  "SUMMARY:" + _ics_esc(it["t"]),
                  "DESCRIPTION:" + _ics_esc("Follows " + (it["from"] or "a title in your library")),
                  "TRANSP:TRANSPARENT", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(_ics_fold(x) for x in lines) + "\r\n"


# ---------------------------------------------------------------- collections (custom shelves of titles, in their own file)
COLS_FILE = os.path.join(DATA, "collections.json")
COLS_LOCK = threading.Lock()
COL_SORTS = ("rating", "date", "title")
MAX_COLS, MAX_MEMBERS = 200, 3000


def _col_clean(c, prev=None):
    """One collection, checked and trimmed. Raises ValueError for anything that is not a usable collection.
    `members` is the order of the titles; it is only shown as-is while `manual` is true (the person dragged something),
    otherwise the page sorts by `sort`."""
    if not isinstance(c, dict):
        raise ValueError("not an object")
    cid = str(c.get("id", ""))
    if not ID_RE.match(cid):
        raise ValueError("bad id")
    name = " ".join(str(c.get("name", "")).split())[:60]
    if not name:
        raise ValueError("a collection needs a name")
    members, seen = [], set()
    for m in (c.get("members") if isinstance(c.get("members"), list) else []):
        m = str(m)
        if ID_RE.match(m) and m not in seen:
            seen.add(m)
            members.append(m)
            if len(members) > MAX_MEMBERS:
                raise ValueError("too many titles")
    sort = c.get("sort") if c.get("sort") in COL_SORTS else "rating"
    return {"id": cid, "name": name, "desc": str(c.get("desc", "")).strip()[:500], "sort": sort, "manual": bool(c.get("manual")),
            "members": members, "created": (prev or {}).get("created") or _now(), "rev": 0, "updated": ""}


def _load_cols():
    d = _read_state(COLS_FILE, "collections")
    if d is None:
        return {}
    if not isinstance(d.get("items"), list):
        _refuse(COLS_FILE, "collections", "the list of collections is missing")
    out = {}
    for c in d["items"]:
        try:
            k = _col_clean(c, c if isinstance(c, dict) else None)
            k["rev"] = max(1, int(c.get("rev") or 1))
            k["updated"] = str(c.get("updated") or "")
            out[k["id"]] = k
        except (ValueError, TypeError) as e:  # skipping it would delete it at the next save
            _refuse(COLS_FILE, "collections", "one collection is damaged (%s)" % e)
    return out


COLS = _load_cols()


def _save_cols():
    _snapshot("collections", COLS_FILE)
    _write_json(COLS_FILE, {"v": 1, "items": list(COLS.values())})


def _col_same(a, b):
    return all(a.get(k) == b.get(k) for k in ("name", "desc", "sort", "manual", "members"))


# ---------------------------------------------------------------- restore from a JSON export
def _list(v):
    return [x for x in v if isinstance(x, dict)] if isinstance(v, list) else []


def _log_row_ok(r, kind):
    if not (isinstance(r.get("id"), str) and ID_RE.match(r["id"]) and _real_date(r.get("d"))):
        return False
    if kind == "sessions":
        n = r.get("n")
        return (not isinstance(n, bool) and isinstance(n, (int, float)) and 0 < n <= 100000
                and r.get("k") in SESS_KINDS and r.get("u") in SESS_UNITS)
    return r.get("ph") in JOUR_PHASES and isinstance(r.get("x"), str) and 0 < len(r["x"]) <= TEXT_MAX


def restore(data):
    """Merge a backup into what is here. Titles are matched by id (or, failing that, by one title of the same name AND type).
    A title changed here after the backup was made is kept. Nothing is deleted. Running it twice changes nothing."""
    out = {k: 0 for k in ("added", "updated", "kept", "skipped", "sessions", "journal", "ratings", "collections", "capsules", "settings")}
    entries = _list(data.get("entries"))
    in_backup = {e.get("id") for e in entries if isinstance(e.get("id"), str)}
    ids = {}  # id in the backup -> id here
    with LOCK:
        by_name = {}
        for i, e in STORE.items():
            if i not in in_backup:
                by_name.setdefault((str(e.get("title", "")).lower(), e.get("type")), []).append(i)
        puts = {}
        for e in entries:
            e, old_id = dict(e), e.get("id")
            if not (isinstance(old_id, str) and ID_RE.match(old_id)) or _check_entry(e, old_id):
                out["skipped"] += 1
                continue
            eid = old_id
            if eid not in STORE:
                same = by_name.get((str(e.get("title", "")).lower(), e.get("type")), [])
                if len(same) == 1:
                    eid = same.pop()
            ids[old_id] = e["id"] = eid
            cur = STORE.get(eid)
            if cur is None:
                out["added"] += 1
            elif _content(cur) == _content(e) or str(cur.get("updated", "")) > str(e.get("updated", "")):
                out["kept"] += 1
                continue
            else:
                out["updated"] += 1
            puts[eid] = e
        if puts:
            _commit(list(puts.values()), [], False, log=False)
        known = set(STORE)

    with LOGLOCK:
        for kind, path in (("sessions", SESS), ("journal", JOUR)):
            have = {r.get("id") for r in _read_log(path, 0) if isinstance(r, dict)}  # includes deleted ones: they stay deleted
            rows = []
            for r in _list(data.get(kind)):
                r = dict(r, e=ids.get(r.get("e"), r.get("e")))
                if r["e"] in known and r.get("id") not in have and _log_row_ok(r, kind):
                    have.add(r["id"])
                    rows.append(r)
            if rows:
                _snap_log(path)
                _log(rows, path)
                out[kind] = len(rows)
        key = lambda r: json.dumps(r, sort_keys=True)
        have = {key(r) for r in _read_log(RATES, 0)}
        rows = []
        for r in _list(data.get("ratings")):
            r = dict(r, id=ids.get(r.get("id"), r.get("id")))
            if r["id"] in known and key(r) not in have:
                have.add(key(r))
                rows.append(r)
        if rows:
            _log(rows, RATES)
            out["ratings"] = len(rows)

    st = data.get("settings") if isinstance(data.get("settings"), dict) else {}
    caps = dict(data.get("capsules")) if isinstance(data.get("capsules"), dict) else {}
    with LOCK:
        merged = dict(SETTINGS_STORE)
        for k, v in st.items():
            if k.startswith("cap_"):  # older exports kept time capsules here
                caps.setdefault(k[4:], v)
            elif 0 < len(k) <= 80 and merged.get(k) in (None, [], {}, "") and v not in (None, [], {}, ""):
                merged[k] = v
                out["settings"] += 1
        if out["settings"]:
            if len(json.dumps(merged)) > 200_000:
                out["settings"] = 0
            else:
                _save_settings(merged)
                SETTINGS_STORE.clear()
                SETTINGS_STORE.update(merged)
        new = dict(CAPS)
        for i, c in caps.items():
            i = ids.get(i, i)
            if i in known and i not in new and isinstance(c, dict) and isinstance(c.get("x"), str) and 0 < len(c["x"]) <= 1000:
                new[i] = {"x": c["x"], "d": str(c.get("d", ""))[:10]}
                out["capsules"] += 1
        if out["capsules"]:
            _save_caps(new)

    with COLS_LOCK:
        for c in _list(data.get("collections")):
            if c.get("id") in COLS or len(COLS) >= MAX_COLS:
                continue
            try:
                c = dict(c, members=[ids.get(m, m) for m in (c.get("members") or [])])
                k = _col_clean(c, c)
            except (ValueError, TypeError):
                continue
            k["rev"], k["updated"] = 1, _now()
            COLS[k["id"]] = k
            out["collections"] += 1
        if out["collections"]:
            _save_cols()
    return out


RECENT = collections.deque(maxlen=30)  # the last things the server printed, for the Server page


class _Tee:
    def __init__(self, out):
        self.out = out

    def write(self, text):
        for line in text.splitlines():
            if line.strip():
                RECENT.append(time.strftime("%d %b %H:%M ", time.gmtime()) + line.strip()[:200])
        return self.out.write(text)

    def flush(self):
        self.out.flush()


def _json_or(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, type(default)) else default
    except (OSError, ValueError):
        return default


HITS = {"all": 0, "errors": 0}  # since start-up; approximate, which is enough for a status page


def _first(path, key=None):
    """One number from a /proc or cgroup file, or None where the system does not offer it."""
    try:
        with open(path) as f:
            for line in f:
                if key is None or line.startswith(key):
                    return int(line.split()[0 if key is None else 1])
    except (OSError, ValueError, IndexError):
        return None


def _server_stats():
    sizes, covers = {}, 0
    for folder, _, files in os.walk(DATA):
        top = os.path.relpath(folder, DATA).split(os.sep)[0]
        for name in files:
            try:
                n = os.path.getsize(os.path.join(folder, name))
            except OSError:
                continue
            group = top if top in ("covers", "backups") else "logs" if name.endswith(".jsonl") else "library and settings"
            sizes[group] = sizes.get(group, 0) + n
            covers += top == "covers"
    disk, rss = shutil.disk_usage(DATA), _first("/proc/self/status", "VmRSS:")
    snaps = []
    for name, path in _snapshots("library")[:10]:
        try:
            snaps.append({"name": name, "bytes": os.path.getsize(path)})
        except OSError:
            pass
    with LOCK:
        types = dict(collections.Counter(str(e.get("type") or "Other") for e in STORE.values()))
    try:
        undos = sorted((n for n in os.listdir(BACKUPS) if n.startswith("before-restore-") and SNAP_NAME.fullmatch(n)), reverse=True)[:3]
    except OSError:
        undos = []
    return {"ai": ai_status(), "trends": _json_or(TRENDS_FILE, {}), "undos": undos, "snapshots": snaps, "offsite": _json_or(OFFSITE, {}), "sent": _json_or(NOTIFY_FILE, {}), "types": types,
            "recent": list(RECENT)[::-1],
            "connections": {"ntfy": bool(NTFY_URL), "TMDB": bool(TMDB_KEY), "RAWG": bool(RAWG_KEY), "IGDB": bool(IGDB_ID and IGDB_SECRET)},
            "started": STARTED, "python": sys.version.split()[0], "requests": HITS["all"], "errors": HITS["errors"],
            "threads": threading.active_count(), "cpus": os.cpu_count(),
            "load": [round(x, 2) for x in os.getloadavg()] if hasattr(os, "getloadavg") else None,
            "memory": rss * 1024 if rss else None, "container_memory": _first("/sys/fs/cgroup/memory.current"),
            "memory_limit": _first("/sys/fs/cgroup/memory.max"),
            "disk_total": disk.total, "disk_free": disk.free, "sizes": sizes, "covers": covers}


# ---------------------------------------------------------------- search by meaning (local AI through Ollama)
OLLAMA_URL = os.environ.get("OLLAMA_URL", "").strip().rstrip("/")  # empty = the feature is off
EMBED_MODEL = os.environ.get("EMBED_MODEL", "nomic-embed-text").strip()
EMBED_NUM_GPU = os.environ.get("EMBED_NUM_GPU", "").strip()  # "0" keeps the small embedding model on the processor, so the chat model gets the whole graphics card. Empty = Ollama decides.
EMB_FILE = os.path.join(DATA, "embeddings.json")
EMB = {}  # id -> (hash of the text it was made from, unit-length vector)
AI = {"loaded": False, "running": False, "error": ""}
EMB_LOCK = threading.Lock()


def _embed(texts):
    body = {"model": EMBED_MODEL, "input": texts}
    if EMBED_NUM_GPU.isdigit():
        body["options"] = {"num_gpu": int(EMBED_NUM_GPU)}
    req = urllib.request.Request(OLLAMA_URL + "/api/embed", json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.load(r)["embeddings"]
    if len(out) != len(texts):
        raise ValueError("wrong number of vectors")
    return [_unit(v) for v in out]


def _unit(v):
    n = sum(x * x for x in v) ** 0.5 or 1.0
    return [x / n for x in v]


# ---------------------------------------------------------------- IGDB details for meaning search: camera view, themes, modes, keywords
IG_META_FILE = os.path.join(DATA, "igdb-meta.json")
IG_META = _json_or(IG_META_FILE, {})  # igdb id (as text) -> {"p": camera views, "t": themes, "m": modes, "k": keywords, "at": when it was fetched}
IG_META_DAYS = 90
IG_VIEW = {"side view": "side view (side-scrolling, usually 2D)", "bird view/isometric": "top-down or isometric view", "first person": "first-person",
           "third person": "third-person", "text": "text-based", "auditory": "audio-only", "virtual reality": "VR"}


def _ig_id(e):
    if e.get("type") != "Game":
        return None
    try:
        return int(e.get("igdb") or (e.get("srcId") if e.get("src") == "igdb" else None))
    except (TypeError, ValueError):
        return None


def ig_meta_refresh(ids):
    """Fetches the camera view, themes, game modes and keywords for these IGDB ids, fifty at a time. A game IGDB does not return is remembered as empty."""
    ids = sorted(set(ids))
    for k in range(0, len(ids), 50):
        chunk = ids[k:k + 50]
        rows = ig_call("games", "fields id,themes.name,player_perspectives.name,game_modes.name,keywords.name; where id = (%s); limit 50;" % ",".join(str(i) for i in chunk))
        got = {}
        for g in rows if isinstance(rows, list) else []:
            if isinstance(g, dict) and g.get("id") is not None:
                names = lambda key, n: [str(x["name"])[:40] for x in (g.get(key) or []) if isinstance(x, dict) and x.get("name")][:n]
                got[str(g["id"])] = {"p": names("player_perspectives", 3), "t": names("themes", 6), "m": names("game_modes", 5), "k": names("keywords", 8)}
        now = int(time.time())
        for i in chunk:
            IG_META[str(i)] = {**got.get(str(i), {"p": [], "t": [], "m": [], "k": []}), "at": now}
        _write_json(IG_META_FILE, IG_META)


def ig_meta_pass(limit=150):
    """Fetches details for linked games that have none yet, or whose copy is over 90 days old. Returns how many were asked for."""
    if not (IGDB_ID and IGDB_SECRET):
        return 0
    with LOCK:
        ents = list(STORE.values())
    cutoff = time.time() - IG_META_DAYS * 86400
    want = sorted({i for i in (_ig_id(e) for e in ents) if i and IG_META.get(str(i), {}).get("at", 0) < cutoff})[:limit]
    if want:
        ig_meta_refresh(want)
    return len(want)


def _emb_text(e):
    parts = [e.get("title"), e.get("type"), ", ".join(e.get("genres") or []), ", ".join(e.get("tags") or []), e.get("franchise"),
             (e.get("notes") or "")[:400], (e.get("liked") or "")[:200]]
    meta = IG_META.get(str(_ig_id(e)))  # a linked game also carries what IGDB says about it, so "2D" or "open world" can find it
    if meta:
        view = ", ".join(IG_VIEW.get(str(x).lower(), str(x).lower()) for x in meta.get("p") or [])
        for label, val in (("Camera", view), ("Themes", ", ".join(meta.get("t") or [])), ("Modes", ", ".join(meta.get("m") or [])), ("Keywords", ", ".join(meta.get("k") or []))):
            if val:
                parts.append("%s: %s" % (label, val))
    return "search_document: " + ". ".join(str(p) for p in parts if p)


def _emb_load():
    with EMB_LOCK:
        if AI["loaded"]:
            return
        d = _json_or(EMB_FILE, {})
        if d.get("model") == EMBED_MODEL:
            for i, (h, b) in (d.get("items") or {}).items():
                raw = base64.b64decode(b)
                EMB[i] = (h, list(struct.unpack("<%de" % (len(raw) // 2), raw)))
        AI["loaded"] = True


def _emb_save():
    items = {i: [h, base64.b64encode(struct.pack("<%de" % len(v), *v)).decode()] for i, (h, v) in list(EMB.items())}
    _write_json(EMB_FILE, {"model": EMBED_MODEL, "items": items})


def ai_index_pass():
    """Embeds new and changed titles, a few at a time with pauses, and forgets deleted ones. Returns how many were done."""
    _emb_load()
    try:
        ig_meta_pass()
    except Exception as ex:  # IGDB being down or slow must never stop the search index
        print("igdb details paused:", type(ex).__name__, ex, flush=True)
    with LOCK:
        texts = {i: _emb_text(e) for i, e in STORE.items()}
    todo = [(i, t, hashlib.sha1(t.encode()).hexdigest()[:12]) for i, t in texts.items()]
    todo = [x for x in todo if x[0] not in EMB or EMB[x[0]][0] != x[2]]
    gone = [i for i in list(EMB) if i not in texts]
    for i in gone:
        EMB.pop(i, None)
    done = 0
    for k in range(0, len(todo), 8):
        batch = todo[k:k + 8]
        for (i, _, h), v in zip(batch, _embed([t for _, t, _ in batch])):
            EMB[i] = (h, v)
        done += len(batch)
        if done % 40 == 0:
            _emb_save()
        time.sleep(1.0)  # leave the processor to everything else
    if done or gone:
        _emb_save()
    return done


def _dot(a, b):
    return sum(map(operator.mul, a, b))


def ai_search(q, limit=30):
    _emb_load()
    v = _embed(["search_query: " + q])[0]
    with LOCK:
        live = set(STORE)
    scored = sorted(((_dot(v, vec), i) for i, (_, vec) in EMB.items() if i in live), reverse=True)[:limit]
    return [{"id": i, "score": round(s, 3)} for s, i in scored]


def ai_similar(eid, limit=8):
    _emb_load()
    if eid not in EMB:
        return []
    v = EMB[eid][1]
    with LOCK:
        live = set(STORE)
    scored = sorted(((_dot(v, vec), i) for i, (_, vec) in EMB.items() if i in live and i != eid), reverse=True)[:limit]
    return [{"id": i, "score": round(s, 3)} for s, i in scored]


def _ai_loop():
    time.sleep(float(os.environ.get("AI_START_DELAY", "120")))  # after start-up has settled
    while True:
        try:
            AI["running"], AI["error"] = True, ""
            ai_index_pass()
        except Exception as ex:
            AI["error"] = "%s: %s" % (type(ex).__name__, ex)
            print("search index paused:", AI["error"], flush=True)
        finally:
            AI["running"] = False
        time.sleep(float(os.environ.get("AI_INTERVAL", "300")))


def ai_status(skin=""):
    _emb_load()
    with LOCK:
        total = len(STORE)
    return {"enabled": bool(OLLAMA_URL), "indexed": sum(1 for i in EMB if i in STORE), "total": total, "running": AI["running"], "error": AI["error"],
            "igdb_details": len(IG_META), "chat": bool(OLLAMA_URL and CHAT_MODEL), "chat_model": CHAT_MODEL, "name": _persona(skin)[0] or ASSISTANT_NAME,
            "avatar": {m: ("/avatar/%s/%s?v=%d" % (v[3], m, v[2])) if v[3] else ("/avatar/%s?v=%d" % (m, v[2])) for m, v in _avatar_files(skin).items()}}


# ---------------------------------------------------------------- "Where was I?" recap (a small chat model through Ollama)
CHAT_MODEL = os.environ.get("CHAT_MODEL", "").strip()  # empty = recaps are off
RECAP_TIMEOUT = float(os.environ.get("RECAP_TIMEOUT", "180"))  # loading a cold model alone can take a minute
RECAP = {}  # title id -> (hash of the facts it was written from, text). In memory only: a restart starts clean.
CHAT_LOCK = threading.Lock()  # one recap at a time: the model shares the machine with everything else
RECAP_SYSTEM = ("You help a person pick a title back up after a break. Write 2 to 4 short sentences of plain English, "
                "speaking to the person as 'you'. Use ONLY the facts you are given. Never add plot, characters, mechanics or "
                "events from your own knowledge of the title, and never guess what happens next. Say how far they got and how "
                "long ago they last touched it, then what their own notes say they were thinking or planning. If the notes "
                "are thin, say so in one sentence instead of filling the gap. No lists, no headings, no emoji.")


def _recap_facts(e):
    """Only what the person logged, as plain lines: progress, recent sessions, journal, notes. Returns (text, has_material)."""
    eid = e["id"]
    by_day = lambda r: (str(r.get("d", "")), str(r.get("t", "")))
    sess = sorted((r for r in _resolve(_read_log(SESS)) if r.get("e") == eid), key=by_day)
    jour = sorted((r for r in _resolve(_read_log(JOUR)) if r.get("e") == eid), key=by_day)
    lines = ["Title: %s (%s)" % (e.get("title", ""), e.get("type", "") or "unknown type"), "Status: %s" % (e.get("status") or "unknown")]
    if e.get("progress"):
        lines.append("Progress: %s" % str(e["progress"])[:80])
    if e.get("score") not in (None, ""):
        lines.append("Your score: %s/10" % e["score"])
    last = max([str(r.get("d", "")) for r in sess + jour if _real_date(str(r.get("d", "")))] or [""])
    if last:
        ago = max(0, (datetime.date.today() - datetime.date.fromisoformat(last)).days)
        lines.append("Last logged activity: %s (%d day%s ago)" % (last, ago, "" if ago == 1 else "s"))
    for label, key, cap in (("Your notes", "notes", 600), ("What you liked", "liked", 300), ("What you disliked", "disliked", 300)):
        if str(e.get(key) or "").strip():
            lines.append("%s: %s" % (label, str(e[key]).strip()[:cap]))
    if sess:
        lines.append("Recent sessions, oldest first:")
        for r in sess[-8:]:
            n = r.get("n")
            lines.append("- %s: %s %s%s" % (r.get("d", ""), ("%g" % n) if isinstance(n, (int, float)) else "", r.get("u", ""),
                                            (" - " + str(r["note"])[:200]) if r.get("note") else ""))
    if jour:
        lines.append("Journal notes, oldest first:")
        for r in jour[-5:]:
            lines.append("- %s (%s): %s" % (r.get("d", ""), r.get("ph", ""), str(r.get("x", "")).strip()[:500]))
    has = bool(sess or jour or e.get("progress"))  # notes alone say what a title is, not where you were in it
    return "\n".join(lines)[:3500], has


def _chat_raw(messages, fmt=None, temp=0.3, limit=220):
    body = {"model": CHAT_MODEL, "stream": False, "messages": messages, "options": {"temperature": temp, "num_predict": limit}}
    if fmt:
        body["format"] = fmt  # a JSON schema: the model can only answer in this shape
    if "qwen3" in CHAT_MODEL.lower():
        body["think"] = False  # these models think out loud by default; none of these features need it
    req = urllib.request.Request(OLLAMA_URL + "/api/chat", json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=RECAP_TIMEOUT) as r:
        out = json.load(r)
    text = re.sub(r"<think>.*?</think>", "", str((out.get("message") or {}).get("content") or ""), flags=re.S).strip()
    if not text:
        raise ValueError("the model returned nothing")
    return text


def _chat(system, user, fmt=None, temp=0.3, limit=220):
    return _chat_raw([{"role": "system", "content": system}, {"role": "user", "content": user}], fmt, temp, limit)


def ai_recap(eid, fresh=False):
    """A short 'where was I' for one title, or None for an unknown id. Nothing logged yet = no model call, so nothing to invent from."""
    with LOCK:
        e = dict(STORE[eid]) if eid in STORE else None
    if e is None:
        return None
    facts, has = _recap_facts(e)
    if not has:
        return {"text": "", "empty": True, "model": CHAT_MODEL}
    h = hashlib.sha1((CHAT_MODEL + facts).encode()).hexdigest()[:12]
    hit = RECAP.get(eid)
    if hit and hit[0] == h and not fresh:
        return {"text": hit[1], "model": CHAT_MODEL, "cached": True}
    with CHAT_LOCK:
        hit = RECAP.get(eid)  # a double click may have just written it
        if hit and hit[0] == h and not fresh:
            return {"text": hit[1], "model": CHAT_MODEL, "cached": True}
        text = _chat(RECAP_SYSTEM, facts + "\n\nWrite the recap.")
        if len(RECAP) >= 200:
            RECAP.pop(next(iter(RECAP)))
        RECAP[eid] = (h, text)
    return {"text": text, "model": CHAT_MODEL, "cached": False}


# ---------------------------------------------------------------- "Why it fits" (Tonight picker) and "Ask your library" (plain-language filters)
WHY = {}  # title id -> (hash of the facts, text)
WHY_SYSTEM = ("You give a person one or two short sentences on why a title from their own backlog could suit them tonight. "
              "Use ONLY the facts you are given. Never describe the title's story, characters or quality from your own knowledge. "
              "If the facts give little reason, say plainly that it is simply a backlog pick, and do not invent one. "
              "Never say you chose it or that it is the best choice: it was picked at random from the titles that matched their filters. "
              "No lists, no headings, no emoji.")


def _why_facts(e, budget, hours):
    with LOCK:
        ents = [x for x in STORE.values()]
    today = datetime.date.today()
    lines = ["Title: %s (%s)" % (e.get("title", ""), e.get("type", "") or "unknown type")]
    genres = [str(g) for g in (e.get("genres") or []) if isinstance(g, str)][:5]
    if genres:
        lines.append("Genres: " + ", ".join(genres))
    tags = [str(t) for t in (e.get("tags") or []) if isinstance(t, str)][:5]
    if tags:
        lines.append("Your own tags: " + ", ".join(tags))
    added = str(e.get("added") or "")[:10]
    if _real_date(added):
        months = (today - datetime.date.fromisoformat(added)).days / 30.44
        lines.append("On your backlog since %s (about %d month%s)." % (added, round(months), "" if round(months) == 1 else "s"))
    if hours:
        lines.append("Estimated length: %g hours." % hours)
    if budget:
        lines.append("Tonight's time budget: up to %g hours." % budget)
    if str(e.get("notes") or "").strip():
        lines.append("Your own note about it: " + str(e["notes"]).strip()[:300])
    mine = {g.lower() for g in genres}
    peers = [x for x in ents if x.get("id") != e.get("id") and x.get("status") == "Finished" and mine & {str(g).lower() for g in (x.get("genres") or [])}]
    scored = sorted(((_sc(x.get("score")), x) for x in peers if _sc(x.get("score")) is not None), key=lambda t: -t[0])
    if peers:
        lines.append("Finished titles in your library that share a genre with it: %d." % len(peers))
    if scored:
        lines.append("Those you scored average %.1f/10. Best of them: %s." % (sum(v for v, _ in scored) / len(scored), ", ".join("%s (%g/10)" % (x.get("title", ""), v) for v, x in scored[:2])))
    try:
        close = [live for live in (STORE.get(i["id"]) for i in ai_similar(e["id"], 5)) if live]
    except (OSError, ValueError, KeyError):
        close = []
    if close:
        bits = []
        for x in close[:4]:
            sc = _sc(x.get("score"))
            bits.append("%s (%s%s)" % (x.get("title", ""), x.get("status", ""), ", %g/10" % sc if sc is not None and x.get("status") == "Finished" else ""))
        lines.append("Closest in your library: " + "; ".join(bits) + ".")
    return "\n".join(lines)[:2500]


def ai_why(eid, budget=0.0, hours=0.0, fresh=False):
    with LOCK:
        e = dict(STORE[eid]) if eid in STORE else None
    if e is None:
        return None
    facts = _why_facts(e, budget, hours)
    h = hashlib.sha1((CHAT_MODEL + facts).encode()).hexdigest()[:12]
    hit = WHY.get(eid)
    if hit and hit[0] == h and not fresh:
        return {"text": hit[1], "model": CHAT_MODEL, "cached": True}
    with CHAT_LOCK:
        hit = WHY.get(eid)
        if hit and hit[0] == h and not fresh:
            return {"text": hit[1], "model": CHAT_MODEL, "cached": True}
        text = _chat(WHY_SYSTEM, facts + "\n\nWrite the one or two sentences.", limit=120)
        if len(WHY) >= 200:
            WHY.pop(next(iter(WHY)))
        WHY[eid] = (h, text)
    return {"text": text, "model": CHAT_MODEL, "cached": False}


FILTER_STATUSES = ("Planned", "In progress", "On hold", "Finished", "DNF")
FILTER_SORTS = {"recent": "latest date", "added": "recently added", "addedold": "added longest ago", "changed": "recently changed",
                "oldest": "oldest first", "title": "title A to Z", "score": "highest rated first"}
FILTER_SYSTEM = ("You turn a request about a personal media library into filter settings. Choose type, status, tag and sort only from the "
                 "lists you are given, and leave a field empty (\"\" or false or 0) when the request does not mention it. 'unrated' means "
                 "titles without a score. 'planned_months' is 3, 6 or 12 for titles that have waited on the backlog at least that long. "
                 "Put leftover descriptive words, such as a mood or a theme, into 'search' as one to three plain words. Never copy a type, "
                 "status or sort word into 'search'. Anything you cannot express with these settings (length, year, platform, a person) "
                 "goes in 'unsupported' as a few words, not in 'search'.\n"
                 "Example: 'cosy games I have not started' -> type Game, status Planned, search cosy.\n"
                 "Example: 'my best finished anime' -> type Anime, status Finished, sort score.")


def ai_filter(text):
    with LOCK:
        ents = list(STORE.values())
    types = sorted({str(e.get("type")) for e in ents if e.get("type")})
    tagc = collections.Counter(t for e in ents for t in (e.get("tags") or []) if isinstance(t, str) and t.strip())
    tags = [t for t, _ in tagc.most_common(40)]
    schema = {"type": "object", "additionalProperties": False,
              "properties": {"type": {"type": "string", "enum": [""] + types}, "status": {"type": "string", "enum": [""] + list(FILTER_STATUSES)},
                             "tag": {"type": "string", "enum": [""] + tags}, "sort": {"type": "string", "enum": [""] + list(FILTER_SORTS)},
                             "unrated": {"type": "boolean"}, "planned_months": {"type": "integer", "enum": [0, 3, 6, 12]},
                             "search": {"type": "string"}, "unsupported": {"type": "string"}},
              "required": ["type", "status", "tag", "sort", "unrated", "planned_months", "search", "unsupported"]}
    user = "Request: %s\nTypes: %s\nStatuses: %s\nTags: %s\nSorts: %s" % (
        text, ", ".join(types) or "none", ", ".join(FILTER_STATUSES), ", ".join(tags) or "none",
        ", ".join("%s (%s)" % kv for kv in FILTER_SORTS.items()))
    with CHAT_LOCK:
        raw = json.loads(_chat(FILTER_SYSTEM, user, fmt=schema, temp=0.0, limit=160))
    if not isinstance(raw, dict):
        raise ValueError("the model did not return settings")
    pick = lambda v, options: {o.lower(): o for o in options}.get(str(v or "").strip().lower(), "")
    f = {"type": pick(raw.get("type"), types), "status": pick(raw.get("status"), FILTER_STATUSES), "tag": pick(raw.get("tag"), tags),
         "sort": pick(raw.get("sort"), FILTER_SORTS), "rated": "no" if raw.get("unrated") is True else "",
         "age": raw["planned_months"] if raw.get("planned_months") in (3, 6, 12) else 0,
         "q": re.sub(r"[\x00-\x1f]", " ", str(raw.get("search") or "")).strip()[:60]}
    if f["age"]:
        f["status"] = "Planned"  # the 'planned for' filter only means something for planned titles
    return {"filters": f, "unsupported": str(raw.get("unsupported") or "").strip()[:120], "model": CHAT_MODEL}


# ---------------------------------------------------------------- chat with the library (read-only) and its avatar
ASSISTANT_NAME = (os.environ.get("ASSISTANT_NAME", "Archivist").strip() or "Archivist")[:30]
AVATAR_DIR = os.path.join(DATA, "avatar")
AVATAR_MOODS = ("neutral", "thinking", "happy", "sorry")
AVATAR_TYPES = (("png", "image/png"), ("webp", "image/webp"), ("gif", "image/gif"), ("jpg", "image/jpeg"))  # no svg: opened on its own it could run scripts
CHAT_SYSTEM = ("You are {name}, a friendly assistant inside the person's own media library app (games, anime, manga, visual novels and so on). "
               "You can only see the LIBRARY block below. You do not watch them, wait for them or remember earlier visits, so never say you have. "
               "Facts about their titles (status, score, progress, hours, what they wrote) come only from that block, and only when they appear next to that exact title. "
               "If a fact is not there, say you cannot see it, but check the lists and any COMPUTED ANSWER first. Never guess a score, a number of hours or a completion time. "
               "For questions about their favourites or best titles, answer from the top-scored and most-time lists for the right type, say that is what you are going by, "
               "and mention ties or close scores. When several titles tie, say so and use the time logged to separate them instead of asking the person to choose. Recent sessions show what they played lately, not what they love. "
               "If they correct you, accept it and use their correction. General chat is welcome. Anything you say about a title from your own memory, such as its story or "
               "developer, must be marked as from memory and possibly wrong, and titles outside their library must be kept separate from titles in it. "
               "You cannot change the library. Unless a PERSONALITY section below says otherwise, be warm but brief and a little dry, with no gushing. Keep replies to one to four sentences unless they ask for more. Plain text, no emoji. "
               "Never answer a question with a question.\n"
               "Format example, with placeholders: 'Going by your scores, it is <title> at <score>/10, ahead of <title> at <score>/10. That is only the score, not hours played.'")


PERSONA_FILE = os.path.join(DATA, "persona.txt")
PERSONA_DIR = os.path.join(DATA, "persona")
SKIN_RE = re.compile(r"^[a-z0-9]{1,12}$")


def _skin(v):
    v = str(v or "").strip().lower()
    return v if SKIN_RE.match(v) else ""


def _persona(skin=""):
    """(name, text) from data/persona/<skin>.txt, else data/persona.txt, read fresh each time so it can be tweaked without a rebuild.
    An optional first line 'name: 2B' renames the assistant. Style only: the rules come first."""
    for path in ([os.path.join(PERSONA_DIR, skin + ".txt")] if skin else []) + [PERSONA_FILE]:
        try:
            with open(path, encoding="utf-8") as f:
                raw = f.read(2000)
        except OSError:
            continue
        lines = raw.strip().splitlines()
        name = ""
        if lines and re.match(r"(?i)^\s*name\s*:", lines[0]):
            name = lines[0].split(":", 1)[1].strip()[:30]
            raw = "\n".join(lines[1:])
        text = " ".join(raw.split())[:800]
        if name or text:
            return name, text
    return "", ""


def _avatar_files(skin=""):
    """mood -> (path, content type, mtime, folder) for the pictures the person dropped into data/avatar/<skin>/ or data/avatar/.
    Fixed names only, so no path can be injected."""
    found = {}
    for mood in AVATAR_MOODS:
        for folder in ([skin] if skin else []) + [""]:
            for ext, mime in AVATAR_TYPES:
                path = os.path.join(AVATAR_DIR, folder, mood + "." + ext)
                try:
                    st = os.stat(path)
                except OSError:
                    continue
                if os.path.isfile(path) and 0 < st.st_size <= 5_000_000:
                    found[mood] = (path, mime, int(st.st_mtime), folder)
                    break
            if mood in found:
                break
    return found


def _mins(rows):
    out = collections.Counter()
    for r in rows:
        n_ = r.get("n")
        if isinstance(n_, (int, float)) and n_ > 0 and r.get("u") in ("min", "h"):
            out[r.get("e")] += n_ if r["u"] == "min" else n_ * 60
    return out


def _franchises(ents, only=None):
    """[(name, titles, finished, average score of the finished ones or None)], biggest first. Names are grouped without regard to case."""
    groups = collections.defaultdict(list)
    for e in ents.values():
        if str(e.get("franchise") or "").strip() and (not only or str(e.get("type") or "") == only):
            groups[str(e["franchise"]).strip().lower()].append(e)
    out = []
    for g in groups.values():
        sc = [v for v in (_sc(e.get("score")) for e in g if e.get("status") == "Finished") if v is not None]
        out.append((str(g[0]["franchise"]).strip(), len(g), sum(1 for e in g if e.get("status") == "Finished"), (sum(sc) / len(sc)) if len(sc) >= 2 else None))
    return sorted(out, key=lambda t: (-t[1], -t[2], t[0]))


def _library_facts(ents, only=None):
    n = len(ents)
    by = collections.Counter(str(e.get("status") or "No status") for e in ents.values())
    kinds = collections.Counter(str(e.get("type") or "Other") for e in ents.values())
    lines = ["Library: %d titles." % n, "By status: " + ", ".join("%s %d" % kv for kv in by.most_common()),
             "By type: " + ", ".join("%s %d" % kv for kv in kinds.most_common(6))]
    fr = _franchises(ents, only)
    if fr:
        lines.append("Biggest franchises by titles in the library: " + "; ".join("%s %d (%d finished)" % t[:3] for t in fr[:6]))
    cur = sorted((e for e in ents.values() if e.get("status") == "In progress"), key=lambda e: str(e.get("updated") or ""), reverse=True)[:8]
    if cur:
        lines.append("In progress now: " + "; ".join("%s%s" % (e.get("title", ""), " (" + str(e["progress"])[:30] + ")" if e.get("progress") else "") for e in cur))
    rows = _resolve(_read_log(SESS))
    mins = _mins(rows)
    shown_kinds = [only] if only else [k for k, _ in kinds.most_common(4)]  # one list per type, so a question about games is never answered from an anime
    for kind in shown_kinds:
        fin = [(_sc(e.get("score")), e) for e in ents.values() if str(e.get("type") or "Other") == kind and e.get("status") == "Finished" and _sc(e.get("score")) is not None]
        fin.sort(key=lambda t: (-t[0], -mins[t[1]["id"]]))  # equal scores: the one played longest first
        item = lambda v, e: "%s (%g/10%s)" % (e.get("title", ""), v, ", %g h" % round(mins[e["id"]] / 60, 1) if mins[e["id"]] >= 60 else "")
        if fin:
            tied = sum(1 for v, _ in fin if v == fin[0][0])
            if tied > 1:
                lines.append("Top scored finished %s: %d titles tie at %g/10, so the score alone cannot pick one; they are ordered by time logged, most first: %s"
                             % (kind, tied, fin[0][0], "; ".join(item(v, e) for v, e in fin[:min(tied, 6)])))
            else:
                lines.append("Top scored finished %s (complete top %d): %s" % (kind, min(5, len(fin)), "; ".join(item(v, e) for v, e in fin[:5])))
        long_ = sorted(((mins[e["id"]], e) for e in ents.values() if str(e.get("type") or "Other") == kind and mins[e["id"]] >= 60), key=lambda t: -t[0])[:3]
        if long_:
            lines.append("Most time logged, %s: %s" % (kind, "; ".join("%s (%g h)" % (e.get("title", ""), round(m / 60, 1)) for m, e in long_)))
    bits = []
    for r in sorted(rows, key=lambda r: (str(r.get("d", "")), str(r.get("t", ""))))[-5:]:
        e = ents.get(r.get("e"))
        if e:
            n_ = r.get("n")
            bits.append("%s %s %s%s" % (r.get("d", ""), e.get("title", ""), ("%g " % n_) if isinstance(n_, (int, float)) else "", r.get("u", "")))
    if bits:
        lines.append("Latest sessions (what they played lately): " + "; ".join(bits))
    return "\n".join(lines)[:2600]


def _title_line(e):
    bits = [str(e.get("type") or ""), str(e.get("status") or "")]
    if e.get("progress"):
        bits.append("progress " + str(e["progress"])[:40])
    sc = _sc(e.get("score"))
    if sc is not None:
        bits.append("score %g/10" % sc)
    genres = [str(g) for g in (e.get("genres") or []) if isinstance(g, str)][:4]
    if genres:
        bits.append("genres " + "/".join(genres))
    note = str(e.get("notes") or "").strip()[:160]
    return "- %s (%s)%s" % (e.get("title", ""), ", ".join(b for b in bits if b), ("; note: " + note) if note else "")


CHAT_FILE = os.path.join(DATA, "chat.json")  # the conversation with the assistant: small, disposable, the same on every device that opens the app
CHAT_FILE_LOCK = threading.Lock()


def _history_clean(raw):
    """Whatever the browser sends is cut down to plain messages: at most 40, known roles, bounded text, sources that look like real ids."""
    out = []
    for m in (raw if isinstance(raw, list) else [])[-40:]:
        if not (isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("text"), str)):
            continue
        item = {"role": m["role"], "text": m["text"][:4000]}
        for flag in ("err", "stopped"):
            if m.get(flag) is True:
                item[flag] = True
        src = [{k: str(x.get(k) or "")[:120] for k in ("id", "title", "type", "status")}
               for x in (m.get("sources") if isinstance(m.get("sources"), list) else [])[:8] if isinstance(x, dict) and ID_RE.match(str(x.get("id") or ""))]
        if src:
            item["sources"] = src
        out.append(item)
    return out


def chat_history_load():
    return _history_clean(_json_or(CHAT_FILE, {}).get("messages"))  # a damaged file is only a lost conversation


def chat_history_save(raw):
    msgs = _history_clean(raw)
    with CHAT_FILE_LOCK:
        _write_json(CHAT_FILE, {"messages": msgs})
    return len(msgs)


def _chat_clean(raw):
    """Only the person's own words and the assistant's earlier replies: a browser cannot slip in a system message."""
    out = [{"role": m["role"], "content": m["content"].strip()[:800]} for m in (raw if isinstance(raw, list) else [])
           if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str) and m["content"].strip()]
    out = out[-8:]
    while out and out[0]["role"] != "user":
        out.pop(0)
    return out if out and out[-1]["role"] == "user" else []


FR_RE = re.compile(r"\bfranchises?\b")
FAV_RE = re.compile(r"\b(favou?rites?|best|highest|top[- ]?(?:rated|scored)?|greatest|loved)\b")
MOST_RE = re.compile(r"\bmost (?:played|watched|read|time|hours)\b|\b(?:play(?:ed)?|watch(?:ed)?|read)\b[^?.!]{0,25}\bthe most\b|\blongest\b")


def _computed_answer(text, ents, only):
    """For 'what is my favourite ...' and 'what have I played most': worked out here, so the small model only has to put it into words."""
    low = text.lower()
    if not (FAV_RE.search(low) or MOST_RE.search(low) or FR_RE.search(low)):
        return ""
    if re.search(r"\byour\b", low) and not re.search(r"\b(my|me|i)\b", low):
        return ""  # they are asking about the assistant, not about their library
    if FR_RE.search(low):
        fr = _franchises(ents, only)
        if not fr:
            return "COMPUTED ANSWER, worked out from their data. If they are asking about franchises, say this: none of their titles has a franchise filled in."
        best = sorted((t for t in fr if t[3] is not None), key=lambda t: -t[3])[:3]
        return ("COMPUTED ANSWER, worked out from their data. If they are asking about their favourite or biggest franchise, say this in your own friendly words and use these numbers only: "
                "the franchise with the most titles is %s (%d titles, %d finished), then %s. %s"
                % (fr[0][0], fr[0][1], fr[0][2], ", ".join("%s (%d)" % t[:2] for t in fr[1:4]) or "no others",
                   ("By average score of finished titles, with at least two scored: " + "; ".join("%s (%.1f/10)" % (t[0], t[3]) for t in best) + ". The score is the better sign of a favourite, the title count only shows size.") if best else "Too few scores to rank them by score."))
    mins = _mins(_resolve(_read_log(SESS)))
    kinds = collections.Counter(str(e["type"]) for e in ents.values() if e.get("type"))
    out = []
    for kind in ([only] if only else [k for k, _ in kinds.most_common(3)]):
        of_kind = [e for e in ents.values() if str(e.get("type") or "") == kind]
        if MOST_RE.search(low):
            long_ = sorted(((mins[e["id"]], e) for e in of_kind if mins[e["id"]] >= 60), key=lambda t: -t[0])[:3]
            out.append("most time logged in %s: %s" % (kind, "; ".join("%s (%g h)" % (e.get("title", ""), round(m / 60, 1)) for m, e in long_)) if long_ else "no time is logged for any %s" % kind)
            continue
        fin = sorted(((_sc(e.get("score")), e) for e in of_kind if e.get("status") == "Finished" and _sc(e.get("score")) is not None), key=lambda t: (-t[0], -mins[t[1]["id"]]))
        if not fin:
            out.append("no finished %s has a score" % kind)
            continue
        top, best = fin[0]
        tied = [e for v, e in fin if v == top]
        sent = "their top-scored finished %s is %s (%g/10%s)" % (kind, best.get("title", ""), top, ", %g h logged" % round(mins[best["id"]] / 60, 1) if mins[best["id"]] >= 60 else "")
        if len(tied) > 1:
            sent += "; %d %s titles tie at that score (%s)" % (len(tied), kind, ", ".join(e.get("title", "") for e in tied[:4]))
            sent += ", and it has the most time logged of them" if mins[best["id"]] >= 60 else ", and no time is logged for them, so the score cannot separate them"
        out.append(sent)
    return "COMPUTED ANSWER, worked out from their data. If they are asking about their favourite or best titles, say this in your own friendly words and add no other titles: " + " | ".join(out)


def _type_asked(text, types):
    """The one library type a message names ("games", "anime", "VNs"), or None when it names none or several."""
    low = text.lower()
    hits = {t for t in types if re.search(r"\b" + re.escape(t.lower()) + r"s?\b", low)}
    if re.search(r"\bvns?\b", low):
        hits |= {t for t in types if "visual novel" in t.lower()}
    return next(iter(hits)) if len(hits) == 1 else None


def _chat_context(msgs, skin=""):
    asked = " ".join(m["content"] for m in msgs if m["role"] == "user")[-300:]  # the last few questions, so a follow-up like "and the second one?" still finds its titles
    with LOCK:
        ents = {i: dict(e) for i, e in STORE.items()}
    low = asked.lower()
    ids = [e["id"] for e in sorted((e for e in ents.values() if len(str(e.get("title") or "")) >= 3 and str(e["title"]).lower() in low),
                                   key=lambda e: -len(str(e["title"])))[:4]]
    named_ids = set(ids)
    try:
        for hit in ai_search(asked, limit=8):
            if hit["id"] not in ids and hit["id"] in ents:
                ids.append(hit["id"])
    except (OSError, ValueError, KeyError):
        pass  # no search index right now: it still chats, from the titles that were named
    types = {str(e["type"]) for e in ents.values() if e.get("type") and str(e["type"]).lower() != "other"}  # "other" is also an ordinary word
    only = _type_asked(msgs[-1]["content"], types) or _type_asked(asked, types)  # the latest message first, then the last few
    if only:  # a question about games is answered from games: the matches from other types are left out (titles named outright stay)
        ids = [i for i in ids if i in named_ids or str(ents[i].get("type") or "Other") == only]
    shown = [ents[i] for i in ids[:8]]
    pname, persona = _persona(skin)
    system = (CHAT_SYSTEM.replace("{name}", pname or ASSISTANT_NAME) + ("\n\nPERSONALITY (style only; the rules above always win): " + persona if persona else "") + "\n\nLIBRARY (everything you know about their library for this message):\n" + _library_facts(ents, only)
              + "\n\nTitles that match what they said:\n" + ("\n".join(_title_line(e) for e in shown) or "(none)"))
    computed = _computed_answer(msgs[-1]["content"], ents, only)
    return (system + "\n\n" + computed if computed else system), shown, (pname or ASSISTANT_NAME)


def ai_chat(msgs, skin=""):
    system, shown, name = _chat_context(msgs, skin)
    with CHAT_LOCK:
        reply = _chat_raw([{"role": "system", "content": system}] + msgs, temp=0.4, limit=320)
    low = reply.lower()
    sources = [{"id": e["id"], "title": e.get("title", ""), "type": e.get("type", ""), "status": e.get("status", "")}
               for e in shown if len(str(e.get("title") or "")) >= 3 and str(e["title"]).lower() in low]  # only titles the reply actually mentions
    return {"text": reply, "sources": sources, "model": CHAT_MODEL, "name": name}

class _ThinkFilter:
    """Drops <think>...</think> from a stream of text pieces, even when a tag arrives split across two pieces."""
    OPEN, CLOSE = "<think>", "</think>"

    def __init__(self):
        self.buf, self.inside = "", False

    def feed(self, piece):
        self.buf += piece
        out = []
        while True:
            tag = self.CLOSE if self.inside else self.OPEN
            i = self.buf.find(tag)
            if i < 0:
                break
            if not self.inside:
                out.append(self.buf[:i])
            self.buf, self.inside = self.buf[i + len(tag):], not self.inside
        keep = next((n for n in range(min(len(tag) - 1, len(self.buf)), 0, -1) if tag.startswith(self.buf[-n:])), 0)  # a tail that might be the start of a tag waits for the next piece
        cut = len(self.buf) - keep
        if not self.inside:
            out.append(self.buf[:cut])
        self.buf = self.buf[cut:]
        return "".join(out)

    def flush(self):
        rest, self.buf = ("" if self.inside else self.buf), ""
        return rest


def _chat_stream(messages, temp=0.4, limit=320):
    """The model's answer as it is written: yields pieces of text. Closing the generator closes the connection, which stops the model."""
    body = {"model": CHAT_MODEL, "stream": True, "messages": messages, "options": {"temperature": temp, "num_predict": limit}}
    if "qwen3" in CHAT_MODEL.lower():
        body["think"] = False
    req = urllib.request.Request(OLLAMA_URL + "/api/chat", json.dumps(body).encode(), {"Content-Type": "application/json"})
    flt, started, got = _ThinkFilter(), False, False
    with urllib.request.urlopen(req, timeout=RECAP_TIMEOUT) as r:
        for line in r:
            if not line.strip():
                continue
            obj = json.loads(line)
            piece = flt.feed(str((obj.get("message") or {}).get("content") or ""))
            if obj.get("done"):
                piece += flt.flush()
            if not started:
                piece = piece.lstrip()
                started = bool(piece)
            if piece:
                got = True
                yield piece
            if obj.get("done"):
                break
    if not got:
        raise ValueError("the model returned nothing")


def ai_chat_stream(msgs, skin=""):
    """Yields {"delta": text} for each piece, then one {"done": True, ...} with the titles it mentioned."""
    system, shown, name = _chat_context(msgs, skin)
    parts = []
    with CHAT_LOCK:
        for piece in _chat_stream([{"role": "system", "content": system}] + msgs):
            parts.append(piece)
            yield {"delta": piece}
    low = "".join(parts).lower()
    yield {"done": True, "model": CHAT_MODEL, "name": name,
           "sources": [{"id": e["id"], "title": e.get("title", ""), "type": e.get("type", ""), "status": e.get("status", "")}
                       for e in shown if len(str(e.get("title") or "")) >= 3 and str(e["title"]).lower() in low]}


# ---------------------------------------------------------------- size and disk over time
TRENDS_FILE = os.path.join(DATA, "trends.json")


def record_trend(day):
    """One sample a day, a year of them."""
    t = _json_or(TRENDS_FILE, {})
    if day in t:
        return
    s = _server_stats()
    t[day] = {"data": sum(s["sizes"].values()), "free": s["disk_free"], "titles": sum(s["types"].values())}
    _write_json(TRENDS_FILE, {k: t[k] for k in sorted(t)[-365:]})


# ---------------------------------------------------------------- buttons on notifications
# Each button carries a signature over (title, action, expiry, the title's last change). So it works only for that one
# change, stops working once the title is edited (which also makes it single-use), and expires after two days.
ACTIONS = {"step": "+1", "finish": "Finished", "hold": "On hold"}
USED = set()  # signatures already pressed; a second press in the same second as the first would otherwise pass
KEY_FILE = os.path.join(DATA, "action.key")
STEP_RE = re.compile(r"(\d+)(?!.*\d)")


def _sign(eid, act, exp, updated):
    try:
        with open(KEY_FILE, "rb") as f:
            key = f.read()
    except FileNotFoundError:
        key = b""
    if len(key) < 32:
        key = os.urandom(32)
        with open(KEY_FILE, "wb") as f:
            f.write(key)
    return hmac.new(key, ("%s|%s|%d|%s" % (eid, act, exp, updated)).encode(), hashlib.sha256).hexdigest()


def _buttons(e, now):
    if not NTFY_CLICK:
        return None
    exp, out = int(now) + 48 * 3600, []
    for act, label in ACTIONS.items():
        if act == "step" and not STEP_RE.search(str(e.get("progress") or "")):
            continue
        body = {"id": e["id"], "a": act, "exp": exp, "sig": _sign(e["id"], act, exp, e.get("updated", ""))}
        out.append({"action": "http", "label": label, "method": "POST", "url": NTFY_CLICK.rstrip("/") + "/api/act",
                    "headers": {"X-MV": "1", "Content-Type": "application/json"}, "body": json.dumps(body), "clear": True})
    return out


def act_on(d, now=None):
    """(status, message) for a pressed button."""
    now = now or time.time()
    if not isinstance(d, dict):
        return 400, "bad request"
    eid, act, exp, sig = d.get("id"), d.get("a"), d.get("exp"), d.get("sig")
    if not (isinstance(eid, str) and act in ACTIONS and isinstance(exp, int) and isinstance(sig, str)):
        return 400, "bad request"
    with LOCK:
        cur = STORE.get(eid)
        if cur is None or exp < now or sig in USED or not hmac.compare_digest(sig.encode(), _sign(eid, act, exp, cur.get("updated", "")).encode()):
            return 409, "this button is out of date"
        e = dict(cur)
        if act == "step":
            e["progress"] = STEP_RE.sub(lambda m: str(int(m.group(1)) + 1), str(e.get("progress") or ""), count=1)
        elif act == "hold":
            e["status"] = "On hold"
        else:
            e["status"] = "Finished"
            e["finished"] = e.get("finished") or time.strftime("%Y-%m-%d", time.gmtime(now))
        _commit([e], [], False)
        USED.add(sig)
        if len(USED) > 5000:
            USED.clear()
    return 200, "done"


# ---------------------------------------------------------------- reminders and warnings by ntfy
NOTIFY_FILE = os.path.join(DATA, "notify.json")  # what was already sent, so nothing repeats
NOTIFY_DEFAULT = {"backup": True, "disk": True, "release": False, "stale": False, "goals": False, "digest": False, "memory": False, "buttons": True}


def notify_due(today, sent, now=None):
    """[(keys to remember, message, priority, tag)] for everything that should go out on `today` (a date)."""
    now, day, out = now or time.time(), today.isoformat(), []
    with LOCK:
        entries = [dict(e) for e in STORE.values()]
        cfg = SETTINGS_STORE.get("notify")
        goals = SETTINGS_STORE.get("goals") or []
    on = {**NOTIFY_DEFAULT, **(cfg if isinstance(cfg, dict) else {})}

    def age(key):
        try:
            return (today - datetime.date.fromisoformat(sent[key])).days
        except (KeyError, ValueError, TypeError):
            return 10 ** 6

    def add(keys, msg, priority=2, tag="books", actions=None):
        out.append((keys, msg, priority, tag, actions))

    def done(e):
        return str(e.get("finished") or "") if e.get("status") == "Finished" else ""

    if on["backup"] and age("backup") >= 1:
        try:
            with open(OFFSITE, encoding="utf-8") as f:
                st = json.load(f)
            old = now - calendar.timegm(time.strptime(st["time"], "%Y-%m-%dT%H:%M:%SZ")) > 48 * 3600
            if not st.get("ok"):
                add(["backup"], "Offsite backup failed: %s" % st.get("note", "no reason given"), 4, "warning")
            elif old:
                add(["backup"], "No offsite backup for more than two days. Last one: %s" % st["time"][:10], 4, "warning")
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            pass  # no status file: no offsite copy was ever set up
    if on["disk"] and age("disk") >= 1:
        d = shutil.disk_usage(DATA)
        if d.free < d.total * 0.10:
            add(["disk"], "Disk nearly full: %.1f GB free (%d%%)." % (d.free / 1e9, 100 * d.free // d.total), 4, "warning")
    if on["release"]:
        for it in _upcoming():
            key = "release:%s" % it["id"]
            if it["d"] == day and key not in sent:
                add([key], "Out today: %s" % it["t"], 3, "tada")
    if on["release"]:
        for e in entries:
            key = "release:" + e["id"]
            if e.get("status") == "Planned" and e.get("release") == day and key not in sent:
                add([key], "Out today, from your backlog: %s" % e.get("title", ""), 3, "tada")
    if on["stale"]:
        last = {}
        for r in _read_log(SESS, 0):
            last[r.get("e")] = max(last.get(r.get("e"), ""), str(r.get("d", "")))
        cut = (today - datetime.timedelta(days=30)).isoformat()
        old = [e for e in entries if e.get("status") == "In progress" and age("stale:" + e["id"]) >= 30
               and "" < max(str(e.get("updated", ""))[:10], last.get(e["id"], "")) <= cut]
        for e in old[:3]:  # one message each, so its buttons act on one title
            add(["stale:" + e["id"]], "Untouched for 30 days: %s%s" % (e.get("title", ""), " (%s)" % e["progress"] if e.get("progress") else ""),
                actions=_buttons(e, now) if on["buttons"] else None)
        if old[3:]:
            add(["stale:" + e["id"] for e in old[3:]], "Untouched for 30 days: %d more titles" % len(old[3:]))
    if on["goals"] and today.day == 1 and age("goals") >= 1:
        lines = []
        for g in goals:
            if not isinstance(g, dict) or g.get("year") != today.year or not g.get("target"):
                continue
            kind = g.get("type") if g.get("type") not in (None, "", "All", "all") else None
            n = sum(1 for e in entries if done(e).startswith(str(today.year)) and (not kind or e.get("type") == kind))
            expect = float(g["target"]) * (today.timetuple().tm_yday - 1) / 365
            lines.append("%s: %d of %s, %s" % (kind or "All titles", n, g["target"], "on track" if n >= int(expect) else "behind"))
        if lines:
            add(["goals"], "Goals this month\n" + "\n".join(lines), 2, "dart")
    if on["digest"] and today.weekday() == 6 and age("digest") >= 1:
        since = (today - datetime.timedelta(days=6)).isoformat()
        fin = [e.get("title", "") for e in entries if since <= done(e) <= day]
        n = sum(1 for r in _read_log(SESS, 0) if since <= str(r.get("d", "")) <= day and not r.get("deleted"))
        plan = [e.get("title", "") for e in entries if e.get("status") == "Planned"]
        msg = "This week: %d finished, %d sessions logged." % (len(fin), n)
        if fin:
            msg += "\nFinished: " + ", ".join(fin[:5])
        if plan:
            msg += "\nFrom your backlog: " + plan[today.toordinal() % len(plan)]
        add(["digest"], msg)
    if on["memory"] and age("memory") >= 1:
        past = sorted((done(e), e.get("title", "")) for e in entries if done(e)[5:10] == day[5:] and done(e)[:4] < day[:4])
        if past:
            add(["memory"], "On this day: you finished %s in %s." % (past[-1][1], past[-1][0][:4]), 2, "hourglass")
    return out


def notify_run(today, now=None):
    try:
        with open(NOTIFY_FILE, encoding="utf-8") as f:
            sent = json.load(f)
        assert isinstance(sent, dict)
    except (OSError, ValueError, AssertionError):
        sent = {}
    for keys, msg, priority, tag, actions in notify_due(today, sent, now):
        if ntfy_send("MediaVault", msg, priority=priority, tag=tag, actions=actions):
            sent.update({k: today.isoformat() for k in keys})
            _write_json(NOTIFY_FILE, sent)


def _notify_loop():
    time.sleep(90)
    while True:
        try:
            record_trend(time.strftime("%Y-%m-%d", time.gmtime()))
        except Exception as ex:
            print("trend not recorded:", repr(ex), flush=True)
        try:
            if NTFY_URL and 8 <= time.gmtime().tm_hour < 20:  # no pings at night
                notify_run(datetime.datetime.now(datetime.timezone.utc).date())
        except Exception as ex:
            print("notify failed:", repr(ex), flush=True)
        time.sleep(3600)


# ---------------------------------------------------------------- restore a daily snapshot
SNAP_NAME = re.compile(r"(library-\d{4}-\d{2}-\d{2}|before-restore-\d{8}-\d{6})\.json")  # always used with fullmatch


def _snapshot_plan(name):
    """(entries in the snapshot by id, ids to bring back, ids to revert, ids added since). Caller holds LOCK."""
    path = safe_child(BACKUPS, name) if isinstance(name, str) and SNAP_NAME.fullmatch(name) else None
    if not path:
        raise ValueError("unknown snapshot")
    with open(path, encoding="utf-8") as f:
        try:
            old = _parse_library(json.load(f))  # the same reader, and the same strictness, as at start-up
        except StoreError as ex:
            raise ValueError(str(ex))
    return (old, [i for i in old if i not in STORE], [i for i in old if i in STORE and _content(old[i]) != _content(STORE[i])],
            [i for i in STORE if i not in old])


def snapshot_preview(name):
    with LOCK:
        old, back, revert, since = _snapshot_plan(name)
        titles = lambda ids, src: {"count": len(ids), "titles": [str(src[i].get("title", "")) for i in ids[:8]]}
        return {"back": titles(back, old), "revert": titles(revert, old), "since": titles(since, STORE)}


def snapshot_restore(name, remove_since):
    with LOCK:
        old, back, revert, since = _snapshot_plan(name)
        os.makedirs(BACKUPS, exist_ok=True)
        undo = "before-restore-%s.json" % time.strftime("%Y%m%d-%H%M%S", time.gmtime())
        _write_json(os.path.join(BACKUPS, undo), {"entries": STORE})
        _commit([dict(old[i]) for i in back + revert], since if remove_since else [], False, log=False)
        return {"back": len(back), "revert": len(revert), "removed": len(since) if remove_since else 0, "undo": undo}


class Handler(BaseHTTPRequestHandler):
    server_version = "MediaVault"
    timeout = 30  # socket timeout: a stalled client can no longer pin a thread (or, before, the library lock)

    def log_message(self, *a):
        pass

    def _send(self, code, body=b"", ctype="application/json", extra=None):
        HITS["all"] += 1
        HITS["errors"] += code >= 500
        extra = dict(extra or {})
        if code == 200 and ctype.startswith(("text/", "application/json", "application/manifest+json")):
            extra["Vary"] = "Accept-Encoding"
            # "no-store" answers (the API) are never kept by the browser, so a tag would be wasted on them
            if self.command in ("GET", "HEAD") and extra.get("Cache-Control") != "no-store":
                # weak tag: the same content, whether it goes out compressed or not
                tag = '"%s"' % hashlib.sha256(body).hexdigest()[:32]
                extra["ETag"] = "W/" + tag
                if tag in (self.headers.get("If-None-Match") or ""):
                    code, body = 304, b""
            if code == 200 and len(body) > 1024 and _accepts_gzip(self.headers.get("Accept-Encoding")):
                body = gzip.compress(body, 6)
                extra["Content-Encoding"] = "gzip"
        self.send_response(code)
        self.send_header("Content-Type", _hdr(ctype))
        if code != 304:
            self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in extra.items():
            self.send_header(_hdr(k), _hdr(v))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _stream_chat(self, msgs, skin):
        """The reply as lines of JSON, written as the model produces it: {"start"}, then {"delta"} pieces, then {"done"} (or {"error"}).
        The headers go out at once, so a model that is still loading does not look like a dead connection."""
        HITS["all"] += 1
        self.send_response(200)
        for k, v in (("Content-Type", "application/x-ndjson"), ("Cache-Control", "no-store"), ("X-Accel-Buffering", "no"), ("Connection", "close"),
                     ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"), ("Referrer-Policy", "no-referrer")):
            self.send_header(k, v)
        self.end_headers()
        self.close_connection = True
        gen = ai_chat_stream(msgs, skin)
        write = lambda obj: self.wfile.write(json.dumps(obj, ensure_ascii=False).encode() + b"\n")
        try:
            write({"start": True})
            for obj in gen:
                write(obj)
        except ConnectionError:
            pass  # the person closed the panel or pressed Stop: the generator is closed below, which stops the model
        except (OSError, ValueError, KeyError) as ex:
            HITS["errors"] += 1
            try:
                write({"error": "the model did not answer (is %s pulled in Ollama?): %s %s" % (CHAT_MODEL, type(ex).__name__, getattr(ex, "reason", ex))})
            except OSError:
                pass
        finally:
            gen.close()

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode(), extra={"Cache-Control": "no-store"})

    def _err(self, code, msg):
        self._json({"error": msg}, code)

    def _body(self):
        raw_len = self.headers.get("Content-Length") or "0"
        n = int(raw_len)
        if n < 0:
            raise ValueError("negative content length")
        if n > 4_000_000:
            raise BodyTooLarge("body too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def _guard(self, need_mv=True):
        # A custom header forces a CORS preflight, which this server never grants,
        # so other websites cannot drive the API from a visitor's browser.
        if ALLOWED_HOSTS:  # DNS rebinding: a page on another name pointed at this address carries the wrong Host
            try:
                host = (urllib.parse.urlsplit("//" + (self.headers.get("Host") or "")).hostname or "").lower()
            except ValueError:
                host = ""
            if host not in ALLOWED_HOSTS:
                self._err(421, "misdirected request")
                return False
        if TS_USERS and (self.headers.get("Tailscale-User-Login") or "").lower() not in TS_USERS:
            self._err(403, "forbidden")
            return False
        if need_mv and self.headers.get("X-MV") != "1":  # calendar apps cannot send custom headers: read-only feed opts out
            self._err(403, "forbidden")
            return False
        return True

    def _al_fail(self, e):
        print("anilist error:", e, flush=True)
        if e.retry:
            return self._json({"error": "rate", "retry": e.retry}, 429)
        return self._json({"error": "anilist"}, 502)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        p = u.path
        try:
            if p in ("/", "/index.html"):
                with open(os.path.join(HERE, "static", "index.html"), "rb") as f:
                    return self._send(200, f.read(), "text/html; charset=utf-8",
                                      {"Cache-Control": "no-cache", **({"Content-Security-Policy": CSP} if CSP else {})})
            if p in STATIC:
                path = os.path.join(HERE, "static", STATIC[p][0])
                if not os.path.exists(path):
                    return self._err(404, "not found")
                with open(path, "rb") as f:
                    return self._send(200, f.read(), STATIC[p][1], {"Cache-Control": STATIC[p][2]})
            if p.startswith("/avatar/"):
                parts = p[len("/avatar/"):].split("/")
                skin = _skin(parts[0]) if len(parts) == 2 else ""
                found = _avatar_files(skin).get(parts[-1]) if len(parts) == 1 or (len(parts) == 2 and skin) else None  # fixed moods, a plain skin id, nothing else
                if not found:
                    return self._err(404, "not found")
                with open(found[0], "rb") as f:
                    return self._send(200, f.read(), found[1], {"Cache-Control": "public, max-age=86400"})  # the ?v= in the link changes with the file
            if p.startswith("/covers/"):
                name = p[len("/covers/"):]
                target = safe_child(COVERS, name) if COVER_RE.fullmatch(name) else None
                if not target or not os.path.isfile(target):
                    return self._err(404, "not found")
                with open(target, "rb") as f:
                    return self._send(200, f.read(), mimetypes.guess_type(name)[0] or "image/jpeg",
                                      {"Cache-Control": "public, max-age=31536000, immutable"})
            if p == "/follow.ics":
                if not self._guard(need_mv=False):
                    return
                return self._send(200, follow_ics().encode("utf-8"), "text/calendar; charset=utf-8",
                                  {"Cache-Control": "no-cache", "Content-Disposition": 'inline; filename="mediavault.ics"'})
            if p.startswith("/api/"):
                if not self._guard():
                    return
                q = urllib.parse.parse_qs(u.query)
                if p == "/api/entries":
                    with LOCK:
                        items = list(STORE.values())
                    return self._json(items)
                if p == "/api/search":
                    term = (q.get("q") or [""])[0].strip()[:120]
                    if len(term) < 2:
                        return self._json({"results": [], "errors": [], "sources": []})
                    only = {s for s in (q.get("only") or [""])[0].lower().split(",") if s}
                    return self._json(search(term, only or None))
                if p == "/api/discover/detail":
                    src, i = (q.get("src") or [""])[0], (q.get("id") or [""])[0]
                    if src in ("anilist", "igdb") and i.isdigit():
                        if src == "igdb" and not (IGDB_ID and IGDB_SECRET):
                            return self._json({"error": "provider", "src": "igdb", "status": 0, "why": "not configured"}, 502)
                        try:
                            return self._json(det_cached(src, i))
                        except ALError:
                            raise
                        except urllib.error.HTTPError as e:  # name the provider and the status, so the page can say what is wrong
                            print("detail lookup failed:", src, i, "HTTP", e.code, flush=True)
                            return self._json({"error": "provider", "src": src, "status": e.code}, 502)
                        except Exception as e:
                            print("detail lookup failed:", src, i, repr(e), flush=True)
                            return self._json({"error": "provider", "src": src, "status": 0}, 502)
                    return self._err(400, "bad request")
                if p == "/api/details":
                    src, i = (q.get("src") or [""])[0], (q.get("id") or [""])[0]
                    if src == "steam" and i.isdigit():
                        return self._json(steam_details(i))
                    if src == "anilist" and i.isdigit():
                        return self._json(al_media(i))
                    return self._json({})
                if p == "/api/sessions":
                    return self._json(_resolve(_read_log(SESS)))
                if p == "/api/journal":
                    return self._json(_resolve(_read_log(JOUR)))
                if p == "/api/ratings":
                    return self._json(_read_log(RATES))
                if p == "/api/history":
                    return self._json(_history())  # append-only file; a torn last line is skipped. No lock held while sending.
                if p == "/api/capsules":
                    return self._json(CAPS)  # already past the guard at the top of the /api/ branch
                if p == "/api/settings":
                    with LOCK:
                        snap = dict(SETTINGS_STORE)
                    return self._json(snap)  # sent after the lock is released
                if p == "/api/alerts":
                    with LOCK:
                        nf = sum(1 for e in STORE.values() if e.get("follow"))
                    with FLOCK:
                        snap = {"alerts": list(FOLLOW["alerts"]), "last": FOLLOW["last"], "error": FOLLOW["error"],
                                "running": FRUN["running"]}
                    return self._json({**snap, "followed": nf, "ntfy": bool(NTFY_URL), "igdb": bool(IGDB_ID and IGDB_SECRET)})
                if p == "/api/collections":
                    with COLS_LOCK:
                        return self._json({"items": sorted(COLS.values(), key=lambda c: c["created"])})
                if p == "/api/chat/history":
                    return self._json({"messages": chat_history_load()})
                if p.startswith("/api/ai/"):
                    if not OLLAMA_URL:
                        return self._json({"enabled": False, "items": []})
                    if p == "/api/ai/recap":
                        if not CHAT_MODEL:
                            return self._json({"enabled": False, "text": ""})
                        eid = (q.get("id") or [""])[0]
                        if not ID_RE.match(eid):
                            return self._err(400, "bad id")
                        try:
                            out = ai_recap(eid, fresh=(q.get("fresh") or [""])[0] == "1")
                        except (OSError, ValueError, KeyError) as ex:
                            return self._err(503, "the model did not answer (is %s pulled in Ollama?): %s %s" % (CHAT_MODEL, type(ex).__name__, getattr(ex, "reason", ex)))
                        return self._json(out) if out is not None else self._err(404, "unknown title")
                    if p == "/api/ai/context":
                        text = (q.get("q") or [""])[0].strip()[:200]
                        if not text:
                            return self._err(400, "give the question as q=")
                        system, shown, _ = _chat_context([{"role": "user", "content": text}], _skin((q.get("skin") or [""])[0]))
                        return self._json({"system": system, "titles": [e["id"] for e in shown]})
                    if p in ("/api/ai/why", "/api/ai/filter"):
                        if not CHAT_MODEL:
                            return self._json({"enabled": False, "text": ""})
                        try:
                            if p == "/api/ai/filter":
                                text = (q.get("q") or [""])[0].strip()[:200]
                                return self._json(ai_filter(text)) if text else self._err(400, "say what you want to see")
                            eid = (q.get("id") or [""])[0]
                            if not ID_RE.match(eid):
                                return self._err(400, "bad id")
                            try:
                                nums = [max(0.0, min(1000.0, float((q.get(k) or ["0"])[0] or 0))) for k in ("time", "hours")]
                            except ValueError:
                                return self._err(400, "time and hours must be numbers")
                            out = ai_why(eid, budget=nums[0], hours=nums[1], fresh=(q.get("fresh") or [""])[0] == "1")
                        except (OSError, ValueError, KeyError) as ex:
                            return self._err(503, "the model did not answer (is %s pulled in Ollama?): %s %s" % (CHAT_MODEL, type(ex).__name__, getattr(ex, "reason", ex)))
                        return self._json(out) if out is not None else self._err(404, "unknown title")
                    try:
                        if p == "/api/ai/status":
                            return self._json(ai_status(_skin((q.get("skin") or [""])[0])))
                        if p == "/api/ai/search":
                            text = (q.get("q") or [""])[0].strip()[:200]
                            return self._json({"items": ai_search(text) if text else []})
                        if p == "/api/ai/similar":
                            return self._json({"items": ai_similar((q.get("id") or [""])[0])})
                    except (OSError, ValueError, KeyError) as ex:
                        return self._err(503, "the search service is not answering: %s %s" % (type(ex).__name__, getattr(ex, "reason", ex)))
                if p == "/api/server":
                    return self._json(_server_stats())
                if p == "/api/storage":
                    return self._json(_storage_info())
                if p == "/api/upcoming":
                    return self._json({"items": _upcoming()})
                if p == "/api/health":
                    with LOCK:
                        count = len(STORE)
                    try:
                        with open(OFFSITE, encoding="utf-8") as f:
                            offsite = json.load(f)
                    except (OSError, ValueError):
                        offsite = None
                    try:
                        lib_bytes = os.path.getsize(LIB)
                    except OSError:
                        lib_bytes = 0
                    return self._json({"ok": True, "entries": count, "offsite": offsite,
                                       "started": STARTED, "lib_bytes": lib_bytes,
                                       "rawg": bool(RAWG_KEY), "tmdb": bool(TMDB_KEY),
                                       "igdb": bool(IGDB_ID and IGDB_SECRET), "ntfy": bool(NTFY_URL),
                                       "snapshots": _snap_info()})
            return self._err(404, "not found")
        except ALError as e:
            return self._al_fail(e)
        except Exception as e:
            print("GET error:", p, repr(e), flush=True)
            return self._err(502, "lookup failed")

    def do_PUT(self):
        u = urllib.parse.urlparse(self.path)
        p = u.path
        if p == "/api/settings":
            if not self._guard():
                return
            try:
                d = self._body()
                if not isinstance(d, dict) or len(json.dumps(d)) > 200_000:
                    return self._err(400, "bad settings")
                with LOCK:
                    try:
                        _save_settings(d)
                    except Exception as ex:
                        print("settings save failed:", repr(ex), flush=True)
                        return self._err(500, "could not save")
                    SETTINGS_STORE.clear()
                    SETTINGS_STORE.update(d)
                return self._json({"ok": True})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except Exception as ex:
                print("settings error:", repr(ex), flush=True)
                return self._err(400, "bad request")
        if p.startswith("/api/collections/"):
            if not self._guard():
                return
            try:
                cid = urllib.parse.unquote(p[len("/api/collections/"):])
                if not ID_RE.match(cid):
                    return self._err(400, "bad id")
                body = self._body()
                if not isinstance(body, dict):
                    return self._err(400, "bad collection")
                body["id"] = cid
                with COLS_LOCK:
                    cur = COLS.get(cid)
                    try:
                        new = _col_clean(body, cur)
                    except ValueError as ve:
                        return self._err(400, str(ve))
                    if cur is None and len(COLS) >= MAX_COLS:
                        return self._err(400, "too many collections")
                    # The client sends the revision it last saw. A different revision AND different content means
                    # another device changed this collection meanwhile: refuse, and the client reloads.
                    if cur is not None and body.get("rev") != cur["rev"] and not _col_same(cur, new):
                        return self._json({"error": "conflict", "rev": cur["rev"]}, 409)
                    new["rev"] = (cur["rev"] if cur else 0) + 1
                    new["updated"] = _now()
                    COLS[cid] = new
                    try:
                        _save_cols()
                    except Exception as ex:
                        if cur is None:
                            COLS.pop(cid, None)
                        else:
                            COLS[cid] = cur
                        print("collections save failed:", repr(ex), flush=True)
                        return self._err(500, "could not save")
                return self._json({"item": new})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except Exception as ex:
                print("collections error:", repr(ex), flush=True)
                return self._err(400, "bad request")
        if not p.startswith("/api/entries/"):
            return self._err(404, "not found")
        if not self._guard():
            return
        try:
            eid = urllib.parse.unquote(p[len("/api/entries/"):])
            if not ID_RE.match(eid):
                return self._err(400, "bad id")
            e = self._body()
            bad = _check_entry(e, eid)
            if bad:
                return self._err(400, bad)
            e["id"] = eid
            quiet = (urllib.parse.parse_qs(u.query).get("quiet") or [""])[0] == "1"
            conflict = None
            with LOCK:
                cur = STORE.get(eid)
                # The client sends the `updated` stamp it last saw. A different stamp plus different content means another
                # device changed the entry meanwhile: refuse instead of overwriting. Identical content is a safe retry.
                if cur is not None and e.get("updated", "") != cur.get("updated", "") and _content(cur) != _content(e):
                    conflict = cur
                else:
                    _commit([e], [], quiet)
            if conflict is not None:  # sent after the lock is released
                return self._json({"error": "conflict", "current": conflict}, 409)
            return self._json({"ok": True, "added": e["added"], "updated": e["updated"]})
        except BodyTooLarge:
            return self._err(413, "request too large")
        except SaveError:
            return self._err(500, "could not save")
        except Exception as ex:
            print("PUT error:", repr(ex), flush=True)
            return self._err(400, "bad request")

    def do_DELETE(self):
        p = urllib.parse.urlparse(self.path).path
        if p.startswith("/api/collections/"):
            if not self._guard():
                return
            cid = urllib.parse.unquote(p[len("/api/collections/"):])
            if not ID_RE.match(cid):
                return self._err(400, "bad id")
            with COLS_LOCK:
                cur = COLS.pop(cid, None)
                if cur is not None:
                    try:
                        _save_cols()
                    except Exception as ex:
                        COLS[cid] = cur
                        print("collections delete failed:", repr(ex), flush=True)
                        return self._err(500, "could not save")
            return self._json({"ok": True})
        if not p.startswith("/api/entries/"):
            return self._err(404, "not found")
        if not self._guard():
            return
        eid = urllib.parse.unquote(p[len("/api/entries/"):])
        if not ID_RE.match(eid):
            return self._err(400, "bad id")
        try:
            with LOCK:
                if eid in STORE:
                    _commit([], [eid])
            return self._json({"ok": True})
        except SaveError:
            return self._err(500, "could not save")
        except Exception as ex:
            print("DELETE error:", repr(ex), flush=True)
            return self._err(500, "could not delete")

    def _batch(self):
        """Many writes, one disk save, all or nothing: {"put": [entry, ...], "delete": [id, ...], "quiet": bool}."""
        body = self._body()
        if not isinstance(body, dict):
            return self._err(400, "bad request")
        puts, dels = body.get("put") or [], body.get("delete") or []
        if not isinstance(puts, list) or not isinstance(dels, list):
            return self._err(400, "put and delete must be lists")
        if len(puts) > 1000 or len(dels) > 5000:
            return self._err(413, "too many items in one batch")
        for e in puts:
            bad = _check_entry(e)
            if bad:
                return self._err(400, bad)
        if not all(isinstance(i, str) and ID_RE.match(i) for i in dels):
            return self._err(400, "bad id")
        # Same rule as PUT /api/entries/<id>: the client sends the `updated` stamp it last saw. A different stamp plus different
        # content means another device changed the entry meanwhile. All or nothing: one conflict refuses the whole batch, and the
        # client then retries entry by entry, where its normal conflict dialog handles it. "force" skips the check (restores).
        force = bool(body.get("force"))
        conflicts = []
        stamps = {}
        with LOCK:
            if not force:
                for e in puts:
                    cur = STORE.get(e.get("id"))
                    if cur is not None and e.get("updated", "") != cur.get("updated", "") and _content(cur) != _content(e):
                        conflicts.append(e["id"])
            if not conflicts:
                stamps = _commit(puts, dels, bool(body.get("quiet")))
        if conflicts:
            return self._json({"error": "conflict", "conflicts": conflicts[:50]}, 409)
        return self._json({"ok": True, "put": len(puts), "deleted": len(dels), "stamps": stamps})

    def do_POST(self):
        p = urllib.parse.urlparse(self.path).path
        if not (p in POST_ROUTES or p.startswith("/api/anilist/")):
            return self._err(404, "not found")
        if not self._guard():  # sends its own 403, so nothing may be sent after it
            return
        if p == "/api/storage/clean":
            try:
                what = (self._body() or {}).get("what")
                if what == "covers":
                    n, freed = _clean_covers()
                    return self._json({"removed": n, "freed": freed, "info": _storage_info()})
                if what == "logs":
                    dead = _compact_log(SESS) + _compact_log(JOUR)
                    return self._json({"removed": dead, "info": _storage_info()})
                return self._err(400, "bad request")
            except BodyTooLarge:
                return self._err(413, "request too large")
            except Exception as ex:
                print("storage clean failed:", repr(ex), flush=True)
                return self._err(500, "could not clean")
        if p == "/api/restore":
            try:
                n = int(self.headers.get("Content-Length") or 0)
                if not 0 < n <= 40_000_000:  # a whole export, so far larger than an ordinary request
                    return self._err(413, "backup file too large")
                data = json.loads(self.rfile.read(n))
                if not isinstance(data, dict) or not isinstance(data.get("entries"), list):
                    return self._err(400, "not a MediaVault backup")
                return self._json({"ok": True, **restore(data)})
            except ValueError:
                return self._err(400, "the file is not valid JSON")
            except Exception as ex:
                print("restore failed:", repr(ex), flush=True)
                return self._err(500, "restore stopped part way: it is safe to run again")
        if p == "/api/chat/history":
            try:
                body = self._body()
            except BodyTooLarge:
                return self._err(413, "request too large")
            except ValueError:
                return self._err(400, "bad request")
            if not isinstance(body, dict) or not isinstance(body.get("messages"), list):
                return self._err(400, "send {\"messages\": [...]}")
            return self._json({"saved": chat_history_save(body["messages"])})
        if p == "/api/ai/chat":
            if not (OLLAMA_URL and CHAT_MODEL):
                return self._json({"enabled": False, "text": ""})
            try:
                body = self._body()
                msgs = _chat_clean(body.get("messages") if isinstance(body, dict) else None)
            except BodyTooLarge:
                return self._err(413, "request too large")
            except ValueError:
                return self._err(400, "bad request")
            if not msgs:
                return self._err(400, "say something first")
            skin = _skin(body.get("skin") if isinstance(body, dict) else "")
            if isinstance(body, dict) and body.get("stream") is True:
                return self._stream_chat(msgs, skin)
            try:
                return self._json(ai_chat(msgs, skin))
            except (OSError, ValueError, KeyError) as ex:
                return self._err(503, "the model did not answer (is %s pulled in Ollama?): %s %s" % (CHAT_MODEL, type(ex).__name__, getattr(ex, "reason", ex)))
        if p == "/api/act":
            try:
                code, msg = act_on(self._body())
                return self._json({"ok": True}) if code == 200 else self._err(code, msg)
            except ValueError:
                return self._err(400, "bad request")
            except Exception as ex:
                print("button failed:", repr(ex), flush=True)
                return self._err(500, "could not apply")
        if p == "/api/snapshot":
            try:
                d = self._body()
                if d.get("apply") is True:
                    return self._json(snapshot_restore(d.get("name"), d.get("removeSince") is True))
                return self._json(snapshot_preview(d.get("name")))
            except (ValueError, KeyError, TypeError, AttributeError, OSError) as ex:
                return self._err(400, "snapshot not usable: %s" % ex)
        if p == "/api/capsules":
            try:
                d = self._body()
                i, x, day = (d.get("id"), d.get("x"), d.get("d")) if isinstance(d, dict) else (None, None, None)
                if not (isinstance(i, str) and ID_RE.match(i) and isinstance(x, str) and 0 < len(x) <= 1000 and isinstance(day, str) and len(day) <= 10):
                    return self._err(400, "bad capsule")
                with LOCK:
                    if i in CAPS and CAPS[i].get("x") != x:  # sealed once; the same text again is a safe retry
                        return self._err(409, "already sealed")
                    _save_caps({**CAPS, i: {"x": x, "d": day}})
                return self._json({"ok": True})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except ValueError:
                return self._err(400, "bad capsule")
            except Exception as ex:
                print("capsule save failed:", repr(ex), flush=True)
                return self._err(500, "could not save")
        if p == "/api/settings/merge":
            # {"set": {key: value, ...}, "del": [key, ...]}: only what the device changed. Everything else in the stored
            # settings stays as it is, so a stale copy on another device (or a failed first load) cannot wipe it.
            try:
                d = self._body()
                st, dl = (d.get("set") if isinstance(d, dict) else None), (d.get("del") if isinstance(d, dict) else None)
                if not isinstance(st, dict) or not isinstance(dl, list) or any(not isinstance(k, str) or not 0 < len(k) <= 80 for k in list(st) + dl):
                    return self._err(400, "bad settings")
                with LOCK:
                    merged = {k: v for k, v in SETTINGS_STORE.items() if k not in dl}
                    merged.update(st)
                    if len(json.dumps(merged)) > 200_000:
                        return self._err(400, "bad settings")
                    try:
                        _save_settings(merged)
                    except Exception as ex:
                        print("settings save failed:", repr(ex), flush=True)
                        return self._err(500, "could not save")
                    SETTINGS_STORE.clear()
                    SETTINGS_STORE.update(merged)
                return self._json({"ok": True, "settings": merged})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except Exception as ex:
                print("settings error:", repr(ex), flush=True)
                return self._err(400, "bad request")
        if p in ("/api/sessions", "/api/journal"):
            try:
                row, bad = _log_write(SESS if p == "/api/sessions" else JOUR, self._body())
                if bad:
                    return self._err(400, bad)
                return self._json({"ok": True, "item": row})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except Exception as ex:
                print("log write error:", p, repr(ex), flush=True)
                return self._err(500, "could not save")
        if p == "/api/batch":
            try:
                return self._batch()
            except BodyTooLarge:
                return self._err(413, "request too large")
            except SaveError:
                return self._err(500, "could not save")
            except Exception as ex:
                print("batch error:", repr(ex), flush=True)
                return self._err(400, "bad request")
        if p in ("/api/alerts/read", "/api/follow/check", "/api/ntfy/test", "/api/igdb/match", "/api/igdb/related"):
            try:
                b = self._body()
                if not isinstance(b, dict):
                    return self._err(400, "bad request")
                if p == "/api/alerts/read":
                    raw = b.get("ids") or []
                    if not isinstance(raw, list) or not all(isinstance(i, str) for i in raw):
                        return self._err(400, "ids must be a list of text")
                    ids = set(raw)
                    every = bool(b.get("all"))
                    with FLOCK:  # built on the side and written first, so a failed save leaves memory unchanged
                        if b.get("clear"):  # delete the given alerts, or every alert
                            new = [] if every else [a for a in FOLLOW["alerts"] if a["id"] not in ids]
                        else:               # mark the given alerts, or every alert, as read
                            new = [{**a, "read": True} if (every or a["id"] in ids) else a for a in FOLLOW["alerts"]]
                        try:
                            _write_json(FOLLOW_FILE, {**FOLLOW, "alerts": new})
                        except OSError as ex:
                            print("alerts save failed:", repr(ex), flush=True)
                            return self._err(500, "could not save")
                        FOLLOW["alerts"] = new
                    return self._json({"ok": True})
                if p == "/api/follow/check":
                    with FLOCK:
                        started = not FRUN["running"]
                    if started:  # "Check now" accepts data up to 5 minutes old, the daily run 30
                        threading.Thread(target=run_follow, kwargs={"max_age": 300}, daemon=True).start()
                    return self._json({"ok": True, "started": started})
                if p == "/api/ntfy/test":
                    return self._json({"ok": ntfy_send("MediaVault", "Test notification. If you can read this, alerts will reach you.", retries=1)})
                if not (IGDB_ID and IGDB_SECRET):
                    return self._err(400, "igdb not configured")
                if p == "/api/igdb/match":
                    items = [{"k": str(i.get("k", ""))[:80], "title": str(i.get("title", "")).strip()}
                             for i in (b.get("items") or [])[:30] if str(i.get("title", "")).strip()]
                    return self._json({"results": ig_match(items)})
                ids = [int(i) for i in (b.get("ids") or [])[:30]]
                return self._json({"results": ig_related(ids, bool(b.get("fresh")))})
            except BodyTooLarge:
                return self._err(413, "request too large")
            except ALError as e:
                return self._al_fail(e)
            except Exception as ex:
                print("route error:", p, repr(ex), flush=True)
                return self._err(502, "lookup failed")
        if p.startswith("/api/anilist/"):
            try:
                b = self._body()
                if p == "/api/anilist/match":
                    items = [{"k": str(i.get("k", ""))[:80], "title": str(i.get("title", "")).strip(),
                              "kind": "manga" if i.get("kind") == "manga" else "anime"}
                             for i in (b.get("items") or [])[:30] if str(i.get("title", "")).strip()]
                    return self._json({"results": al_match(items)})
                ids = [int(i) for i in (b.get("ids") or [])[:50]]
                if p == "/api/anilist/bymal":
                    return self._json({"results": al_bymal(ids, "manga" if b.get("kind") == "manga" else "anime")})
                if p == "/api/anilist/relations":
                    return self._json({"results": al_relations(ids, bool(b.get("fresh")))})
                if p == "/api/anilist/web":
                    return self._json({"results": al_web(ids, bool(b.get("fresh")))})
                if p == "/api/anilist/recs":
                    return self._json({"results": al_recs(ids, bool(b.get("fresh")))})
                return self._err(404, "not found")
            except ALError as e:
                return self._al_fail(e)
            except Exception as ex:
                print("anilist route error:", repr(ex), flush=True)
                return self._err(502, "lookup failed")
        if p != "/api/cover":
            return self._err(404, "not found")
        try:
            url = str(self._body().get("url", ""))
            if not host_ok(url):
                return self._err(400, "cover host not allowed")
            return self._json({"path": cache_cover(url)})
        except Exception as ex:
            print("cover error:", repr(ex), flush=True)
            return self._err(502, "could not fetch cover")


if __name__ == "__main__":
    print("MediaVault listening on :%d, data in %s, %d entries" % (PORT, DATA, len(STORE)), flush=True)
    sys.stdout = _Tee(sys.stdout)
    _move_old_capsules()
    threading.Thread(target=_follow_loop, daemon=True).start()
    threading.Thread(target=_notify_loop, daemon=True).start()
    if OLLAMA_URL:
        threading.Thread(target=_ai_loop, daemon=True).start()
    for _p in (SESS, JOUR):
        try:
            _d = _compact_log(_p)
            if _d:
                print("tidied %s: dropped %d superseded or deleted lines" % (os.path.basename(_p), _d), flush=True)
        except Exception as _e:
            print("log tidy skipped:", repr(_e), flush=True)
    for _p in (HIST, SESS, JOUR, RATES):
        if LOG_LIMIT and _log_lines(_p) > 0.8 * LOG_LIMIT:
            print("WARNING: %s has %d lines, close to the %d-record limit (MV_LOG_LIMIT)" % (os.path.basename(_p), _log_lines(_p), LOG_LIMIT), flush=True)
    ThreadingHTTPServer.request_queue_size = 64  # the default of 5 resets connections when many saves arrive together
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
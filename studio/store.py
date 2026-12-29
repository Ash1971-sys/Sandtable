"""Private workspace records and create-only daily quota slots."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException

DSN = os.getenv("STUDIO_DATABASE_URL")
CLOUD = not DSN and bool(os.getenv("BLOB_READ_WRITE_TOKEN"))
DB = os.getenv("STUDIO_DB", str(Path.home() / ".sandtable-studio.sqlite"))
SECRET = os.getenv("STUDIO_SESSION_SECRET") or ("" if os.getenv("VERCEL") else secrets.token_hex(32))
LIMIT = 12


def now():
    return datetime.now(timezone.utc)


def db():
    if os.getenv("VERCEL"):
        raise HTTPException(503, "Private storage is unavailable.")
    c = sqlite3.connect(DB, timeout=10)
    c.execute("CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY, body BLOB NOT NULL)")
    return c


def pg():
    import psycopg
    return psycopg.connect(DSN, connect_timeout=6)


def delete(key):
    if DSN:
        with pg() as c:
            c.execute("DELETE FROM studio_records WHERE key=%s", (key,))
    elif CLOUD:
        from vercel.blob import sync
        if key in keys(key):
            sync.delete_blob("studio/" + key)
    else:
        with db() as c:
            c.execute("DELETE FROM records WHERE key=?", (key,))


def get(key):
    if DSN:
        with pg() as c:
            row = c.execute("SELECT body FROM studio_records WHERE key=%s", (key,)).fetchone()
            return json.loads(row[0]) if row else None
    if CLOUD:
        from vercel.blob import BlobNotFoundError, sync
        try:
            raw = sync.get_blob("studio/" + key, access="private").body
        except BlobNotFoundError:
            return None
    else:
        with db() as c:
            row = c.execute("SELECT body FROM records WHERE key=?", (key,)).fetchone()
            if not row:
                return None
            raw = row[0]
    return json.loads(raw)


def keys(prefix):
    if DSN:
        with pg() as c:
            return [r[0] for r in c.execute("SELECT key FROM studio_records WHERE starts_with(key,%s)", (prefix,))]
    if CLOUD:
        from vercel.blob import sync
        return [b.pathname[7:] for b in sync.query_blobs(prefix="studio/" + prefix)]
    with db() as c:
        return [r[0] for r in c.execute("SELECT key FROM records WHERE key LIKE ?", (prefix + "%",))]


def write(key, value, replace=False):
    raw = json.dumps(value, ensure_ascii=False, allow_nan=False).encode()
    if len(raw) > 900_000:
        raise HTTPException(413, "Workspace is full. Export and remove older runs.")
    if DSN:
        conflict = "UPDATE SET body=excluded.body" if replace else "NOTHING"
        with pg() as c:
            return c.execute("INSERT INTO studio_records VALUES(%s,%s) ON CONFLICT(key) DO "+conflict,
                             (key,raw)).rowcount == 1
    if CLOUD:
        from vercel.blob import BlobError, sync
        try:
            sync.put_blob("studio/" + key, raw, access="private", allow_overwrite=replace,
                          content_type="application/json", cache_control_max_age=60)
        except BlobError:
            if not replace and key in keys(key):
                return False
            raise
        return True
    with db() as c:
        stmt = "INSERT OR REPLACE" if replace else "INSERT OR IGNORE"
        return c.execute(stmt + " INTO records VALUES(?,?)", (key, raw)).rowcount == 1


def quota(bucket="ai"):
    return f"limits/{bucket}/{now().date()}/"


def reserve(bucket="ai", limit=LIMIT):
    # The provider is called only after a successful create. No read-modify-write counter.
    prefix = quota(bucket)
    taken = set(keys(prefix))
    for i in range(limit):
        key = prefix + str(i)
        if key not in taken and write(key, {"at": now().isoformat()}):
            return
    raise HTTPException(429, "Daily limit reached. Resets at midnight UTC.")


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**15,
                          r=8, p=3, maxmem=64*1024*1024).hex()


def signature(text):
    if not SECRET:
        raise HTTPException(503, "Sign-in is unavailable.")
    return hmac.new(SECRET.encode(), text.encode(), hashlib.sha256).hexdigest()


def current(req, required=True):
    token = req.cookies.get("st_session", "")
    try:
        payload, sig = token.rsplit(".", 1)
        parts = payload.split(".")
        if len(parts) == 2:
            parts.append("1")  # Sessions issued before Studio 3.
        name, expires, version = parts
        if int(expires) > time.time() and hmac.compare_digest(signature(payload), sig):
            record = get("users/" + digest(name))
            if record and not record.get("deleted") and version == record.get("version","1"):
                return name
    except (TypeError, ValueError):
        pass
    if required:
        raise HTTPException(401, "Sign in again to sync this workspace.")


def login(req, response, name, password, register):
    uid = digest(name)
    account = get("users/" + uid)
    if (register and name.startswith("oidc-")) or (account and (account.get("deleted") or account.get("google"))):
        raise HTTPException(403, "This username is unavailable.")
    if register:
        if account:
            raise HTTPException(409, "Choose another username.")
        reserve("signup", 20)
        salt = secrets.token_hex(16)
        account = {"salt": salt, "verifier": password_hash(password, salt)}
        if not write("users/" + uid, account):
            raise HTTPException(409, "Choose another username.")
    else:
        address = req.headers.get("x-vercel-forwarded-for", "") if os.getenv("VERCEL") else "local"
        bucket = "login/" + digest(address + name) + "/" + str(int(time.time()) // 900)
        if len(keys(quota(bucket))) >= 8:
            raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
        candidate = password_hash(password, account["salt"] if account else "00"*16)
        if not account or not hmac.compare_digest(candidate, account["verifier"]):
            reserve(bucket, 8)
            raise HTTPException(401, "Check your username and passphrase.")
    return issue(response, name, account)


def issue(response, name, account):
    payload = name + "." + str(int(time.time()) + 7*86400) + "." + account.get("version","1")
    response.set_cookie("st_session", payload+"."+signature(payload), httponly=True,
                        samesite="strict", secure=bool(os.getenv("VERCEL")), max_age=7*86400)
    return {"name": name}

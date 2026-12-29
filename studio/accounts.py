"""Credential rotation and optional Google OpenID sign-in."""
import hmac
import os
import secrets
import time
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
import httpx
import store

router = APIRouter(prefix="/api")
CLIENT = os.getenv("GOOGLE_CLIENT_ID")
SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
ORIGIN = os.getenv("STUDIO_ORIGIN", "").rstrip("/")
CALLBACK = ORIGIN + "/api/google/callback"
GOOGLE = bool(CLIENT and SECRET and ORIGIN.startswith("https://"))


class Confirmation(BaseModel):
    password: str = Field(max_length=128)


class Reset(BaseModel):
    name: str = Field(pattern=r"^[a-z0-9_-]{3,32}$")
    password: str = Field(min_length=12, max_length=128)
    code: str = Field(min_length=1, max_length=128)


@router.post("/account/kit")
def kit(req: Request, data: Confirmation):
    name = store.current(req)
    store.login(req, Response(), name, data.password, False)
    key = "recovery/" + store.digest(name)
    code = secrets.token_urlsafe(24)
    store.write(key, store.digest(code), True)
    return {"code": code}


@router.post("/account/reset")
def reset(data: Reset):
    uid = store.digest(data.name)
    key = "recovery/" + uid
    expected = store.get(key)
    account = store.get("users/" + uid)
    if (not expected or not account or account.get("deleted") or data.name.startswith("oidc-")
            or not hmac.compare_digest(expected, store.digest(data.code))
            or not store.write("consumed/" + expected, True)):
        raise HTTPException(400, "Check your username and unused recovery code.")
    salt = secrets.token_hex(16)
    store.write("users/" + uid, {"salt": salt, "verifier": store.password_hash(data.password, salt),
                                 "version": secrets.token_hex(16)}, True)
    store.delete(key)
    return {"ok": True}


@router.post("/account/delete")
def erase(req: Request, response: Response, data: Confirmation):
    name = store.current(req)
    uid = store.digest(name)
    if name.startswith("oidc-"):
        record = store.get("users/" + uid)
        if time.time() - record.get("verified", 0) > 300 or data.password != "DELETE":
            raise HTTPException(403, "Sign in with Google again and type DELETE within five minutes.")
    else:
        store.login(req, Response(), name, data.password, False)
    for prefix in ("schedules/", "queue/", "latest/", "work/", "recovery/"):
        store.delete(prefix + uid)
    # Reserve the username to prevent a later signup from inheriting a stale write.
    store.write("users/" + uid, {"deleted": True}, True)
    response.delete_cookie("st_session")
    return {"ok": True}


@router.get("/google/start")
def google_start():
    if not GOOGLE:
        raise HTTPException(503, "Google sign-in has not been connected.")
    state = secrets.token_urlsafe(32)
    params = {"client_id": CLIENT, "redirect_uri": CALLBACK, "response_type": "code",
              "scope": "openid email", "state": state, "prompt": "select_account"}
    res = RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params))
    res.set_cookie("__Host-google", state, httponly=True, secure=True, samesite="lax", max_age=300)
    return res


@router.get("/google/callback")
def google_callback(req: Request, state: str = "", code: str = ""):
    if not GOOGLE or not state or not code or not hmac.compare_digest(
            state.encode(), req.cookies.get("__Host-google", "").encode()):
        return RedirectResponse("/login?failed=1")
    try:
        token = httpx.post("https://oauth2.googleapis.com/token", data={
            "client_id": CLIENT, "client_secret": SECRET, "redirect_uri": CALLBACK,
            "grant_type": "authorization_code", "code": code}, timeout=8).raise_for_status().json()
        user = httpx.get("https://openidconnect.googleapis.com/v1/userinfo", headers={
            "Authorization": "Bearer " + token["access_token"]}, timeout=8).raise_for_status().json()
        if user.get("email_verified") is not True or not user.get("sub"):
            raise ValueError()
    except (httpx.HTTPError, ValueError, KeyError):
        return RedirectResponse("/login?failed=1")
    name = "oidc-" + store.digest(user["sub"])[:26]
    key = "users/" + store.digest(name)
    record = store.get(key)
    if record and not record.get("google"):
        return RedirectResponse("/login?failed=1")
    if not record:
        store.reserve("signup", 20)
    record = {"google": True, "version": secrets.token_hex(16), "verified": time.time()}
    store.write(key, record, True)
    res = RedirectResponse("/dashboard")
    res.delete_cookie("__Host-google", secure=True)
    store.issue(res, name, record)
    return res

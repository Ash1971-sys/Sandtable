"""Sandtable Studio. Run locally with uvicorn app:app."""
from pathlib import Path
import hmac
import os
from fastapi.exceptions import RequestValidationError
import accounts
import worker

from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

import json
import jobs as job_search
import builder
import documents
import engine
import store

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(builder.router)
app.include_router(job_search.router)
app.include_router(accounts.router)


@app.exception_handler(RequestValidationError)
async def invalid(req: Request, error: RequestValidationError):
    return JSONResponse({"detail": "Check the fields and try again. Passphrases need 12 to 128 characters."
                         if req.url.path in ("/api/login", "/api/account/reset")
                         else "Check the required fields and their lengths."}, 422)

ROOT = Path(__file__).parent
PUBLIC = {"jobs", "github", "research"}


@app.middleware("http")
async def security(req: Request, call_next):
    if req.method == "POST":
        origin = req.headers.get("origin")
        if origin and origin not in {"https://"+req.headers["host"], "http://"+req.headers["host"]}:
            return JSONResponse({"detail":"Origin refused."},403)
        if req.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail":"Cross-site request refused."},403)
        size = req.headers.get("content-length","")
        if not size.isdigit() or int(size)>3_700_000:
            return JSONResponse({"detail":"Use a request under 3.7 MB."},413)
    try:
        res = await call_next(req)
    except Exception as exc:
        print("Studio request failed",req.url.path[:64],type(exc).__name__)
        return JSONResponse({"detail":"The service is temporarily unavailable. Please retry."},503)
    res.headers["Content-Security-Policy"] = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    res.headers["X-Content-Type-Options"]="nosniff"
    res.headers["Referrer-Policy"]="no-referrer"
    res.headers["Permissions-Policy"]="camera=(), microphone=(), geolocation=()"
    res.headers["Cache-Control"]="no-store" if req.url.path.startswith("/api") else "no-cache"
    return res


@app.get("/health")
@app.get("/api/v1/health")
def health():
    return {"status":"healthy","version":"3.0","storage":"postgres" if store.DSN else "private" if store.CLOUD else "local"}


@app.get("/api/session")
def session(req:Request):
    return {"name":store.current(req,False),"google":accounts.GOOGLE,"providers":engine.providers(),"limit":store.LIMIT,
            "used":len(store.keys(store.quota())),"day":str(store.now().date())}


class Account(BaseModel):
    name:str=Field(pattern=r"^[a-z0-9_-]{3,32}$")
    password:str=Field(min_length=12,max_length=128)
    signup:bool=False


@app.post("/api/login")
def login(req:Request,response:Response, a:Account):
    return store.login(req,response,a.name,a.password,a.signup)


@app.post("/api/logout")
def logout(response:Response):
    response.delete_cookie("st_session")
    return {"ok":True}


@app.get("/api/workspace")
def workspace(req:Request):
    uid=store.digest(store.current(req))
    state=store.get("work/"+uid) or {}
    jobs=store.get("schedules/"+uid) or []
    return {"state":state,"jobs":jobs,"last":store.get("latest/"+uid) if jobs else None}


@app.post("/api/workspace")
def save(req:Request, state:dict):
    name=store.current(req)
    if state.get("owner") != name:
        raise HTTPException(409, "Account changed. Reload before saving.")
    uid=store.digest(name)
    selected={k:state[k] for k in ("runs","templates","memory","profile","connectors","guide","folders","board","resume") if k in state}
    store.write("work/"+uid,selected,True)
    return {"ok":True}


class Schedule(BaseModel):
    tool:str
    goal:str=Field(min_length=1,max_length=160)
    enabled:bool=True


@app.post("/api/schedule")
def schedule(req:Request, item:Schedule):
    uid=store.digest(store.current(req))
    if not item.goal.strip():
        raise HTTPException(422, "Enter a search term or repository.")
    if item.tool not in PUBLIC:
        raise HTTPException(422,"Only read-only public data tools can run unattended.")
    jobs=[item.model_dump()] if item.enabled else []
    store.write("schedules/"+uid,jobs,True)
    return {"jobs":jobs}


@app.get("/api/cron")
def daily(req:Request):
    secret=os.getenv("CRON_SECRET")
    if not secret or not hmac.compare_digest(req.headers.get("authorization",""),"Bearer "+secret):
        raise HTTPException(401,"Scheduled service only.")
    if (store.CLOUD or store.DSN) and os.getenv("VERCEL_ENV")!="production":
        raise HTTPException(403,"Production only.")
    return {"processed":worker.drain()}


@app.post("/api/run")
async def execute(req:Request):
    form=await req.form(max_files=1,max_fields=10,max_part_size=600_000)
    tool=str(form.get("tool","chat"))
    goal=str(form.get("goal","")).strip()
    if not goal or len(goal)>12000:
        raise HTTPException(422,"Enter a task of 1 to 12,000 characters.")
    upload=form.get("file")
    data, rows, image="",[],None
    if upload:
        if not hasattr(upload, "read") or tool not in {"clean","jobs","chat"}:
            raise HTTPException(422, "Choose a compatible file tool.")
        raw=await upload.read(3_000_001)
        await upload.close()
        data,rows,image=await run_in_threadpool(documents.parse,upload.filename or "",raw)
    elif tool=="clean":
        data,rows,image=documents.parse("data.csv",goal.encode())
    if image and tool!="chat":
        raise HTTPException(422,"Choose AI chat to analyze an image.")
    if tool=="chat" and form.get("approval")!="yes":
        raise HTTPException(403,"Approve sharing this task with the selected model.")
    filters = None
    if tool=="jobs" and "filters" in form:
        try:
            filters = json.loads(str(form["filters"]))
            if not isinstance(filters,dict):
                raise ValueError
        except ValueError:
            raise HTTPException(422,"Check your job search filters.")
    return await run_in_threadpool(engine.run,tool,goal,data,rows,str(form.get("context",""))[:16000],
        str(form.get("provider","Auto")),image,str(form.get("field",""))[:120],filters)


class Report(BaseModel):
    title:str=Field(max_length=150)
    text:str=Field(max_length=50000)
    rows:list[dict]=Field(max_length=1500)


@app.post("/api/export/{kind}")
def download(kind:str, report:Report):
    if kind not in {"csv","json","docx","xlsx","pptx","pdf"}:
        raise HTTPException(404)
    content=documents.export(kind,report.title,report.text,report.rows)
    if len(content)>4_000_000:
        raise HTTPException(413,"File too large. Try CSV or JSON.")
    return Response(content,media_type="application/octet-stream",
                    headers={"Content-Disposition":'attachment; filename="sandtable.'+kind+'"'})


@app.get("/{page:path}")
def shell(page:str):
    if page in ("studio.js","stack.js","studio.css","desk.js","planner.js","v3.css","icon.svg","landscape.svg"):
        return FileResponse(ROOT/page)
    if page=="favicon.ico":
        return FileResponse(ROOT/"icon.svg",media_type="image/svg+xml")
    if page.strip("/") in ("","dashboard","mcp-builder","builder","chat","demo","planner","login","signup","workflows","integrations","files",
                            "activity","schedules","settings","agents","usage","docs","about","features","faq","get-started","quickstart"):
        return FileResponse(ROOT/"index.html")
    raise HTTPException(404)


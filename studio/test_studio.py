import io
from concurrent.futures import ThreadPoolExecutor
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app import app
import engine
import store


@pytest.fixture(autouse=True)
def local(monkeypatch, tmp_path):
    monkeypatch.setattr(store, "CLOUD", False)
    monkeypatch.setattr(store, "DSN", None)
    monkeypatch.setattr(store, "DB", str(tmp_path / "studio.sqlite"))
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.setattr(store, "SECRET", "temporary-local-test")
    monkeypatch.setenv("CRON_SECRET", "test-cron")


def test_quota():
    def attempt(_):
        try:
            store.reserve()
            return 1
        except HTTPException as e:
            assert e.status_code == 429
            return 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        assert sum(pool.map(attempt, range(24))) == 12
    assert TestClient(app).get("/api/session").json()["used"] == 12


def test_ai(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-only")
    class Model:
        def raise_for_status(self):
            pass
        def json(self):
            return {"candidates":[{"content":{"parts":[{"text":"hello"}]}}]}
    monkeypatch.setattr(engine.httpx, "post", lambda *args, **kwargs: Model())
    c = TestClient(app)
    args = {"tool":"chat","goal":"greet me"}
    assert c.post("/api/run",data=args).status_code == 403
    assert not store.keys(store.quota())
    assert c.post("/api/run",data=dict(args,approval="yes")).json()["text"]=="hello"
    assert len(store.keys(store.quota())) == 1


def test_login_and_cron(monkeypatch):
    a,b=TestClient(app),TestClient(app)
    credentials={"name":"test-a","password":"private test password"}
    assert a.post("/api/login",json=dict(credentials, signup=True)).status_code==200
    assert a.post("/api/workspace",json={"profile":"A","owner":"test-a"}).status_code==200
    assert b.get("/api/workspace").status_code==401
    assert a.post("/api/schedule",json={"tool":"chat","goal":"hello"}).status_code==422
    assert a.post("/api/schedule",json={"tool":"research","goal":"AI"}).status_code==200
    assert b.get("/api/cron").status_code==401
    monkeypatch.setattr(engine,"research",lambda x: ("example",[]))
    for count in (1,0):
        assert b.get("/api/cron",headers={"authorization":"Bearer test-cron"}).json()["processed"]==count
    a.post("/api/logout",json={})
    assert a.get("/api/workspace").status_code==401
    assert b.post("/api/login",json=credentials).status_code==200
    data=b.get("/api/workspace").json()
    assert data["state"]["profile"]=="A" and data["last"]["text"]=="example"


def test_file():
    c=TestClient(app)
    args={"tool":"clean","goal":"file","field":"ID"}
    res=c.post("/api/run",data=args,files={"file":("input.csv", b"ID,Name\n 1,=5+5\n1,B\n2,C\n")})
    rows=res.json()["rows"]
    assert rows==[{"ID":"1","Name":"=5+5"},{"ID":"2","Name":"C"}]
    for kind,prefix in (("docx",b"PK"),("pptx",b"PK"),("xlsx",b"PK"),("pdf",b"%PDF"),("csv",b"\xef"),("json",b"[")):
        out=c.post("/api/export/"+kind,json={"title":"Cleaned","text":"Result","rows":rows})
        assert out.status_code==200 and out.content.startswith(prefix)
        if kind=="xlsx":
            from openpyxl import load_workbook
            assert load_workbook(io.BytesIO(out.content)).active["B2"].data_type=="s"
        if kind=="csv":
            assert b"'=5+5" in out.content
    assert not store.keys(store.quota())


def test_boundaries():
    c=TestClient(app)
    assert c.post("/api/run",data={"goal":"hello"}, headers={"Origin":"https://unrelated.example"}).status_code==403
    assert c.post("/api/run",data={"tool":"clean","goal":"a,a\nx,y"}).status_code==422
    assert c.get("/app.py").status_code==404
    assert c.get("/chat").status_code==200


@pytest.mark.parametrize(("prompt","source","query"), [
    ("Find remote Python jobs", "jobs", "Python"),
    ("Create an MCP that finds Python jobs for me", "jobs", "Python"),
    ("Show me Delhi weather", "weather", "Delhi"),
    ("Find solar energy papers", "research", "solar energy"),
    ("Find papers on solar energy", "research", "solar energy"),
    ("Check https://github.com/Ash1971-sys/Sandtable", "github", "Ash1971-sys/Sandtable"),
    ("What's the weather in Jaipur?", "weather", "Jaipur"),
])
def test_builder(prompt,source,query):
    c=TestClient(app)
    r=c.post("/api/builder/preview",json={"request":prompt})
    assert r.status_code==200 and r.json()["source"]==source and r.json()["query"]==query
    assert r.json()["summary"].startswith("I’ll ")
    code=c.post("/api/builder/download",json={"request":prompt}).content
    compile(code,"tool.py","exec")
    assert b"FastMCP" in code and b"API_KEY" not in code


def test_builder_english_and_limits(monkeypatch):
    c=TestClient(app)
    for s in ("Post a job","weather","Find jobs","https://unknown.example","Check GitHub","Delete a GitHub issue"):
        r=c.post("/api/builder/preview",json={"request":s})
        assert r.status_code==422 and isinstance(r.json()["detail"],str)
    monkeypatch.setattr(engine,"jobs",lambda *_: ("ignored",[{"Company":"ACME","Role":"Designer","URL":"https://example.org"}]))
    r=c.post("/api/builder/test",json={"source":"jobs","query":"design"})
    assert r.json()["answer"].startswith("I found") and "ACME" in r.json()["answer"]
    assert not store.keys(store.quota())


def test_recovery_deletion():
    a, b = TestClient(app), TestClient(app)
    auth = {"name":"sample","password":"unique test passphrase"}
    assert a.post("/api/login",json=dict(auth,signup=True)).is_success
    assert a.post("/api/workspace",json={"owner":"sample","guide":[1]}).is_success
    code = a.post("/api/account/kit",json=auth).json()["code"]
    reset = dict(auth, password="another long passphrase",code=code)
    assert b.post("/api/account/reset", json=reset).is_success
    assert not b.post("/api/account/reset", json=reset).is_success
    assert a.get("/api/workspace").status_code == 401
    assert not b.post("/api/login",json=auth).is_success
    assert b.post("/api/login",json=reset).is_success
    assert not b.post("/api/account/delete",json=auth).is_success
    assert b.post("/api/account/delete",json=reset).is_success
    assert b.get("/api/workspace").status_code == 401
    assert not store.keys("work/")
    assert not b.post("/api/login",json=dict(auth,signup=True)).is_success


def test_retries(monkeypatch):
    import worker
    attempts = []
    def run(*args):
        attempts.append(1)
        if len(attempts)<3:
            raise TimeoutError
        return {"text":"ok"}
    monkeypatch.setattr(engine,"run",run)
    store.write("schedules/sample",[{"tool":"jobs","goal":"remote"}])
    assert worker.drain() == 1 and worker.drain() == 0
    assert store.get("latest/sample")["job"]["attempt"] == 3


def test_errors():
    c=TestClient(app)
    assert "test-secret" not in c.post("/api/login",json={"password":"test-secret"}).text
    assert c.get("/api/google/callback?code=x&state=y",follow_redirects=False).headers["location"]=="/login?failed=1"
    for path in ("about","docs","quickstart","planner.js","desk.js","v3.css"):
        assert c.get("/"+path).status_code == 200

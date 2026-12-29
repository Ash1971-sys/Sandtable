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

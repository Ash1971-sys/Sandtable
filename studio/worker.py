"""Process one daily public-data job per workspace, with durable attempts."""
from concurrent.futures import ThreadPoolExecutor
import time
import uuid

import engine
import store


def work(key):
    uid = key.split("/")[-1]
    jobs = store.get(key)
    if not jobs or jobs[0]["tool"] not in {"research", "github", "jobs"}:
        return 0
    job = jobs[0]
    day = str(store.now().date())
    record = "queue/" + uid
    for attempt in range(3):
        claim = f"claims/{day}/{uid}/{attempt}"
        if not store.write(claim, {"started": time.time()}):
            status = store.get(record) or {}
            if status.get("day") == day and status["state"] == "complete":
                return 0
            stamp = (store.get(claim) or {}).get("started", time.time())
            if time.time() - stamp < 180:
                return 0
            continue
        meta = {"day": day, "attempt": attempt+1, "state": "running"}
        store.write(record, meta, True)
        try:
            result = engine.run(job["tool"], job["goal"])
            meta["state"] = "complete"
        except Exception:
            if attempt < 2:
                store.write(record, dict(meta, state="retrying"), True)
                time.sleep(.25 * (attempt+1))
                continue
            result = {"text":"Data source unavailable after three attempts. Retry from the workspace.",
                      "rows":[],"steps":[],"tool":job["tool"]}
            meta["state"] = "failed"
        if store.get(key) != jobs:
            store.delete(record)
            return 0
        result.update(goal=job["goal"],at=store.now().isoformat(),id=uuid.uuid4().hex, job=meta)
        store.write("latest/"+uid,result,True)
        store.write(record, meta, True)
        return 1
    return 0


def drain():
    with ThreadPoolExecutor(max_workers=3) as pool:
        return sum(pool.map(work, store.keys("schedules/")))


if __name__ == "__main__":
    print(drain(), "jobs processed")

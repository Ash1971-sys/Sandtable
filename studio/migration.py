"""Offline backup and transactional restore. Run with the application paused."""
import argparse
import os
import json
from pathlib import Path

import store


def backup(path):
    if Path(__file__).resolve().parent in path.resolve().parents:
        raise ValueError("Choose a private path outside the deployed directory.")
    with open(path, "x", encoding="utf8", opener=lambda p, flags: os.open(p, flags, 0o600)) as f:
        json.dump({"format":"sandtable-3", "records":{k:store.get(k) for k in store.keys("")}}, f)


def restore(path):
    data = json.loads(path.read_text(encoding="utf8"))
    if data.get("format") != "sandtable-3" or not store.DSN:
        raise ValueError("Check the backup and destination database.")
    records = data["records"]
    with store.pg() as c:
        c.execute("CREATE TABLE IF NOT EXISTS studio_records (key TEXT PRIMARY KEY, body BYTEA NOT NULL)")
        c.execute("LOCK TABLE studio_records IN ACCESS EXCLUSIVE MODE")
        if c.execute("SELECT 1 FROM studio_records LIMIT 1").fetchone():
            raise ValueError("Destination must be empty.")
        with c.cursor() as cur:
            cur.executemany("INSERT INTO studio_records VALUES (%s,%s)",
                            [(k,json.dumps(v, allow_nan=False).encode()) for k,v in records.items()])
        if {k:json.loads(v) for k,v in c.execute("SELECT key,body FROM studio_records")} != records:
            raise ValueError("Verification failed. Rolling back.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=["backup","restore"])
    cli.add_argument("path", type=Path)
    args = cli.parse_args()
    (backup if args.action == "backup" else restore)(args.path)
    print(args.action, "complete")

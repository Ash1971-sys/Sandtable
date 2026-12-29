# Sandtable Studio

Personal edition of Sandtable, based on the AgentOS project preserved at the repository root. This directory contains the complete deployment. It serves a responsive workspace and a FastAPI service from the same origin.

## Local setup

Use Python 3.12 and run these commands from the studio directory.

```sh
python -m venv .venv
# Activate the environment
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload
```

Visit http://localhost:8000. Local accounts use SQLite and a temporary signing secret by default. Set STUDIO_DB and STUDIO_SESSION_SECRET to control persistence. Run tests with `python -m pip install pytest` and `python -m pytest -q`. Tests use temporary storage and a mock model.

## Vercel

Use the FastAPI preset, root directory `studio`, and the install command in vercel.json. Exclude source files outside the root directory. Connect a private Blob store (BLOB_READ_WRITE_TOKEN) and set random secrets for STUDIO_SESSION_SECRET and CRON_SECRET. Configure GEMINI_API_KEY and optionally GEMINI_MODEL in the server environment. Never commit secret values.

Additional optional model configurations are GROQ_API_KEY, OPENAI_API_KEY, HF_TOKEN and an administrator-controlled OLLAMA_URL. Auto tries up to two configured providers. Images require Gemini. Each model attempt consumes one create-only quota slot. The shared pool is 12 calls per UTC day across all visitors and accounts. File conversion and data tools work without model keys.

## Capabilities and limits

- Try the job tracker sample, clean uploaded tables and export XLSX, PDF, DOCX, PPTX, CSV or JSON. Spreadsheet-like formulas are kept as text. PDF output uses a Latin font.
- Look up public GitHub issues, job listings or Crossref papers. Availability and coverage depend on the source. Job matching counts shared words.
- Draft up to five steps with AI or manually chain up to six steps. Review the queries before running a workflow. AI steps receive recent results as context. All interactive work runs while the tab is open. Stopping the client may leave a provider request running.
- Guest history uses local storage. Account history uses private storage, with a 900 KB workspace limit and 60 recent results. Original files are discarded. Results may contain file contents. Concurrent edits use the latest successful save. There is no account recovery.
- One daily public-data check per account is available via the authenticated cron endpoint. The latest scheduled result is replaced each day. Save it in Files to keep a copy. The scheduler is designed for small personal workloads, with no separate worker fleet.
- Email drafts and calendar downloads require review in your own applications. No mailbox, private GitHub or calendar credentials are requested.

## MCP builder

Open /mcp-builder, describe a public search, and choose Build tool. Review the search, select Try it now, and save it for reuse. The builder supports job listings, papers, public GitHub issues and current city weather. It uses rules and plain-English templates, so these requests use no AI quota. It never follows a user-supplied address or writes to a connected service.

Use in another app downloads a standalone Python launcher with the reviewed query as its default. In a local MCP client, use the command `uv` with separate arguments `run`, `--script` and the downloaded file's absolute path. This launches a read-only tool over standard input/output. Each lookup contacts Sandtable's public service. No account or key is embedded.

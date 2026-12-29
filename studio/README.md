# Sandtable Studio 3.0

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
- Draft up to five steps with AI or build a graph of up to 24 boxes using the canvas or planning table. Review the queries before running a workflow. AI steps receive recent results as context. All interactive work runs while the tab is open. Stopping the client may leave a provider request running.
- Guest history uses local storage. Account history uses private storage, with a 900 KB workspace limit and 60 recent results. Original files are discarded. Results may contain file contents. Concurrent edits use the latest successful save. Generate a one-time recovery code in Settings before losing your password. Resetting your password invalidates existing sessions. Deletion removes account contents and retains a username reservation and anonymous rate-limit records.
- One daily public-data check per account is available via the authenticated cron endpoint. The latest scheduled result is replaced each day. Save it in Files to keep a copy. The scheduler is designed for small personal workloads, with no separate worker fleet.
- Email drafts and calendar downloads require review in your own applications. No mailbox, private GitHub or calendar credentials are requested.

## MCP builder

Open /mcp-builder, describe a public search, and choose Build tool. Review the search, select Try it now, and save it for reuse. The builder supports job listings, papers, public GitHub issues and current city weather. It uses rules and plain-English templates, so these requests use no AI quota. It never follows a user-supplied address or writes to a connected service.

Use in another app downloads a standalone Python launcher with the reviewed query as its default. In a local MCP client, use the command `uv` with separate arguments `run`, `--script` and the downloaded file's absolute path. This launches a read-only tool over standard input/output. Each lookup contacts Sandtable's public service. No account or key is embedded.

## Working with the editor

Open /quickstart for eight hands-on lessons or /docs for searchable help. In /workflows, drag from the shelf to place unconnected boxes. Click a tool to append it. Drag from an output circle to an input circle, or double-click a box and select its inputs. Table rows can be dragged or moved with arrows. Reordering a simple chain reconnects it. Branches keep their connections. Switch to 3D view to inspect stages.

Run the sample job tracker for a local-data example. Approve the cleaned rows, then choose View and Download. A condition routes on a text match. Independent steps run in groups of three. Repeat search accepts four queries. AI calls require approval and never retry at the box level. Resume uses completed results in history until a step changes. Keep the tab open for interactive work. Save version retains a named copy. Workflow JSON can include private instructions or pasted data.

Daily jobs persist a claim and attempt status. Up to three public lookups run in parallel, with up to three attempts per job. The production cron invokes the worker daily. A separate operator may run python worker.py in the same environment to resume interrupted attempts after three minutes. Only the first selected public search is scheduled. No background model calls or unattended writes to third-party services are supported.

## Optional connections

Google sign-in appears when GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and STUDIO_ORIGIN are set on the server. Register the HTTPS origin followed by /api/google/callback as the redirect URL. Google identities and password accounts are separate. The sign-in flow requests openid and email. It stores no Google access tokens. Gmail and Calendar actions open drafts for review. Drive and Notion use manual export or copy.

## Backup and PostgreSQL

Pause all writers including cron first. Run python migration.py backup /private/path/studio.json against the source. Keep this unencrypted file outside the repository and protect it as production data. It includes account verifiers, workspaces and quota slots. Set STUDIO_DATABASE_URL in an isolated shell to a new PostgreSQL database and run python migration.py restore /private/path/studio.json. The restore creates the schema, rejects nonempty destinations and compares every restored value inside the transaction. Use TLS for remote connections. Test the result before switching production. Keep the session secret stable. For rollback before writes resume, revert the database setting and redeploy the previous build. After new writes, pause and reconcile data before rollback. Keep preview storage separate from production.

## Browser checks

With the local server running and Playwright for Node and Chromium installed, run node smoke.cjs. PORT defaults to 8000. This exercises the sample export, checkpoint recovery, drag and drop, inline edits, branching, 3D overview, model menu, guide progress, builder and responsive routes. The tests require no model key.

## Job tracker

Open /chat?tool=jobs. Enter a role or skill and a city, or type a request such as “Find Python jobs in Jaipur”. The City field is the most reliable way to search a location. Use Set filters with Gemini to convert a sentence into editable criteria after approval. This uses the existing server-side GEMINI_API_KEY and one shared call. The model receives the request text only. Review suggestions before searching. The attached résumé is processed on the server for word overlap, separate from external requests.

Search checks location metadata and role terms against live public feeds. Active sources include the iCapital Greenhouse board, Accor via SmartRecruiters, DianApps, Phoenix, Remotive and Arbeitnow. Availability depends on the location and work mode. A city match can be one of several locations on a listing. Missing evidence for requested experience, salary or work mode excludes the listing. Source outages are reported, results are limited to 30, and availability can change. Links to LinkedIn and Indeed start separate searches.

The optional India Adzuna feed requires both ADZUNA_APP_ID and ADZUNA_APP_KEY in the server environment. Leave both unset to use the public sources alone. Only disclosed salary minimums are used. Salary estimates and conditional offers do not qualify. Workflows, the MCP builder and scheduled checks use the same local matching logic without automatic model requests.

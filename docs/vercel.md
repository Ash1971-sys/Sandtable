# Sandtable on Vercel

Deploy the `frontend` folder with the Next.js preset and Node 24. Use `npm ci` and `npm run build`. The same build works in Docker with standalone output.

## Public demo

When Vercel builds without `NEXT_PUBLIC_API_URL`, the site shows the recorded workflow, bundled posts and an interactive scheduler at `/demo`. The scheduler exports a JSON preview. It does not execute jobs. Workspace and authentication links redirect to the demo.

## Connect live services

1. Deploy the FastAPI service, storage and workers using [the Google Cloud guide](deploy-gcp.md). Check the service's `/health` response and configure CORS for the exact frontend origin.
2. For AI Studio, set `GEMINI_API_KEY` in the backend secret store or the project root's ignored `.env` for local development. Keep it out of the frontend and version control. Vertex is an alternative described in the deployment guide.
3. Set `NEXT_PUBLIC_API_URL` to the HTTPS service URL ending in `/api/v1` in Vercel. Set `NEXT_PUBLIC_SITE_URL` to the public site origin if using a custom domain. Redeploy.
4. Check guest access, authentication and a saved workflow before enabling external tools. Configure Google OAuth and email delivery separately if needed.

Run `npm run typecheck`, `npm run lint` and `npm test` in `frontend` to check changes.

## Private planner

The optional /planner page needs two server-only Vercel variables. Store GEMINI_API_KEY as sensitive and PLANNER_ACCESS_CODE as a separate random secret of at least 20 characters. Use only the access code in the form. The API accepts one goal at a time, drafts a plan and never executes it. Override GEMINI_MODEL to select another available Flash model. Restrict provider quotas before sharing access.

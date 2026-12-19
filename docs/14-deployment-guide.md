# 14 — Deployment Guide

> Do not deploy this app publicly until authentication and authorization exist ([12](12-security-fundamentals.md)).

## Development vs production

|               | Development                                         | Production                                                     |
| ------------- | --------------------------------------------------- | -------------------------------------------------------------- |
| API runs with | `tsx watch` (TypeScript directly, restarts on save) | `node dist/server.js` (compiled JS)                            |
| Web           | Vite dev server with hot reload                     | static files from `apps/web/dist/` served by a CDN/static host |
| Logs          | pretty, human-readable                              | JSON lines (machine-searchable)                                |
| `NODE_ENV`    | `development`                                       | `production`                                                   |
| Migrations    | `prisma migrate dev` (creates + applies)            | `prisma migrate deploy` (applies only)                         |
| Config        | `.env` files                                        | platform environment variables / secret store                  |
| DB            | Docker on your laptop                               | managed PostgreSQL with backups                                |

## Build artifacts

```bash
npm run build      # contracts → api (dist/) → web (dist/)
```

- The API = `apps/api/dist/` + `apps/api/package.json` + production `node_modules` + `prisma/` and `prisma.config.ts` (for migrations) + the built `packages/contracts` workspace (`dist/` + `package.json`), because `@ems/contracts` is a workspace link, not an npm download.
- `apps/web/dist/` = static HTML/JS/CSS. `VITE_API_URL` is baked in **at build time**.

## Migrations during deployment

Order matters:

1. Build.
2. Run `npm run db:deploy -w @ems/api` against the production DB (a one-off "release" step).
3. Start/replace API instances.

Make migrations **backwards compatible** so old and new API versions can run side by side during a rollout. Example: to rename a column, add the new one → write to both → backfill → switch reads → drop the old one in a later release. Never edit a migration that has already run anywhere.

## Environment variables in production

`NODE_ENV=production`, `HOST=0.0.0.0` (inside a container), `PORT` (often given by the platform), `DATABASE_URL` (from the secret store, with `sslmode=require` for managed DBs), `CORS_ORIGIN=https://your-app-domain`, `WEB_DIST_DIR=../web/dist`, `TRUST_PROXY=1` (behind the platform's load balancer, so rate limiting sees real client IPs and `Secure` cookies work), `LOG_LEVEL=info`. Never set `SEED_*_PASSWORD` in production; create the first admin with `npm run user:create -w @ems/api` from the platform's shell.

## One service, one origin (D-23)

The API serves the built React app (`WEB_DIST_DIR`). The browser therefore talks to a single origin and the session cookie is first-party (`__Host-ems_session; Secure; HttpOnly; SameSite=Lax`). Splitting the SPA onto a separate static host would make the cookie third-party, which browsers increasingly block — only do that behind a reverse proxy that keeps one origin (e.g. a rewrite of `/api/*`).

## Our deployment: Render (app) + Neon (database), free

[`render.yaml`](../render.yaml) describes the service (a Render "Blueprint"). One web service builds everything, applies migrations, then runs the API, which also serves the React app.

| Piece             | Where                            | Free-plan catch                                                                                 |
| ----------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| App (API + React) | Render web service, `plan: free` | sleeps after 15 min idle; the next visit takes ~1 min to wake. 750 instance-hours/month         |
| PostgreSQL        | Neon free plan                   | 1 GB storage, compute scales to zero when idle (first query after a pause is slower); no expiry |

### Step by step

1. **Neon:** sign up at neon.tech → create a project (region **AWS Europe Central / Frankfurt**, same as `region: frankfurt` in `render.yaml`) → _Connect_ → copy the connection string. Keep `?sslmode=require`; remove `&channel_binding=require` if present (keeps Prisma's migration engine happy).
2. **GitHub:** push the repository (private).
3. **Render:** sign up at render.com with GitHub → _New → Blueprint_ → pick the repository → Render reads `render.yaml` and asks for:
   - `DATABASE_URL` = the Neon string from step 1
   - `CORS_ORIGIN` = `https://<service-name>.onrender.com` (the URL Render shows; you can fix it later under _Environment_)
4. **First deploy** runs `npm ci --include=dev && npm run build && npm run db:deploy -w @ems/api`, then `npm run start -w @ems/api`. Render waits for `/api/v1/health` to answer 200.
5. **First admin** (there is no sign-up), from your laptop, pointing the CLI at Neon for this one command:
   ```bash
   DATABASE_URL='<neon connection string>' npm run user:create -w @ems/api -- --email you@example.com --name "Your Name" --role ADMIN
   ```
   A variable set on the command line wins over `apps/api/.env`, so this writes to Neon, not to your local database.
6. Open the site, sign in. Optional demo data: `DATABASE_URL='<neon>' npm run db:seed -w @ems/api` (never set `SEED_*_PASSWORD` for production).

### Every later change

Commit → `git push` → Render rebuilds and redeploys automatically (`autoDeploy: true`), applying any new migration first. If a build fails, the previous version keeps running.

## Hosting options

| Option                                                          | Fits when                   | Notes                                                   |
| --------------------------------------------------------------- | --------------------------- | ------------------------------------------------------- |
| PaaS (Render, Railway, Fly.io, Heroku-like)                     | small team, fast start      | Git push → build → run; managed Postgres add-on         |
| Containers (Docker image on ECS/Cloud Run/Kubernetes)           | org already uses containers | write a Dockerfile; `SIGTERM` handling already in place |
| VPS (one Linux server)                                          | learning ops                | you manage OS updates, TLS (Caddy/Nginx), backups       |
| Static host for web (Netlify, Vercel, S3+CDN, Cloudflare Pages) | always for the SPA          | configure SPA fallback to `index.html`                  |

## Production checklist (remaining work)

- [x] Authentication + authorization (Phase 11)
- [x] Secure cookies, login rate limiting (HTTPS comes from the host)
- [ ] Managed Postgres with automated backups; restore tested
- [ ] Secrets in a secret manager
- [ ] CI pipeline: `npm run check` on every pull request
- [ ] Health check wired to the platform (`/api/v1/health`)
- [ ] Error monitoring (e.g. Sentry) and log aggregation
- [ ] Audit log for HR changes
- [ ] Dockerfile (if using containers)

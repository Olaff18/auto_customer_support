# Deploying on free tiers

A portfolio-friendly stack that costs nothing: **Neon** (Postgres), **Render** (API in Docker) and **Cloudflare** (admin and customer chat, static). Free tiers change, so check each provider's pricing page before relying on them.

| Part | Where | Free-tier behaviour |
|---|---|---|
| Database | Neon | Scales to zero when idle and wakes on the next query. Small storage cap and a monthly compute-hours cap. |
| API | Render web service (Docker) | Sleeps after about 15 minutes without traffic; the next request takes roughly a minute. |
| Admin + chat | Cloudflare Workers static assets | Never sleeps. |

The admin shows a "waking up the server" notice when the first request is slow.

> Do not add an uptime pinger that hits `/health` around the clock. `/health` queries the database, so it keeps Neon awake and can use up the free compute hours.

## 1. Secrets (never commit or paste them anywhere public)

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"   # ADMIN_PASSWORD
```

- **Groq:** console.groq.com, API Keys, create a key. Set `GROQ_MODEL` only if the default model is retired (the API logs `model_not_found`; list models with `GET https://api.groq.com/openai/v1/models`).
- **Resend:** resend.com, create an API key. Without a verified domain use `MAIL_FROM=Support <onboarding@resend.dev>`, which can only deliver to your own Resend signup address.

## 2. Database (Neon)

Create a project, open **Connect**, choose the **direct** (non-pooled) connection and copy the string. It looks like `postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`. Leave `DB_SSL` unset so strict TLS stays on. If the string has `&channel_binding=require` and the API cannot connect, remove that part.

## 3. API (Render)

New, Web Service, pick the repo, then:

- Language: Docker, branch `main`
- Dockerfile path: `server/Dockerfile`, Docker build context: `server`
- Instance type: Free, health check path: `/health` (not `/healt`)

Environment variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | the Neon string |
| `GROQ_API_KEY` | Groq key |
| `JWT_SECRET` | 32+ random characters |
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | a strong password |
| `ADMIN_ORIGIN` | the exact admin URL, `https://...` with no trailing slash |
| `RESEND_API_KEY` | Resend key |
| `MAIL_FROM` | `Support <onboarding@resend.dev>` or your verified sender |

Do not set `PORT`. Migrations run automatically when the container starts. `render.yaml` in the repo describes the same service if you prefer a Blueprint.

Check it: `https://YOUR-API.onrender.com/health` should return `{"ok":true}` (the first call may take a minute).

## 4. Admin and chat (Cloudflare)

Workers and Pages, create from Git, pick the repo. The build settings that work:

| Field | Value |
|---|---|
| Root directory | `admin` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy --assets=./dist --name YOUR-NAME --compatibility-date=2026-12-01` |
| Build variables | `NODE_VERSION` = `22` |

`VITE_API_URL` must be known at build time. The repo's `admin/.env.production` holds it (the API address is public, not a secret). Edit that file for your own API URL, or set `VITE_API_URL` as a **build** variable. A "runtime" variable has no effect on a static site.

Set `ADMIN_ORIGIN` on Render to the resulting URL and let it redeploy.

Pages of the one site: `/` (admin sign-in), `/#/chat` (customer chat), `/#/demo` (sandbox with fake data).

## 5. Verify

1. `/health` returns `{"ok":true}`.
2. Sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
3. Add two short knowledge base articles (refunds, shipping).
4. Open `/#/chat`, ask about refunds, then ask about a specific order and use the handoff form with your own email.
5. In the inbox open the message, generate an AI reply, and send it. The email arrives only if the address is allowed by your Resend setup.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Browser console shows a CORS error | `ADMIN_ORIGIN` does not match the admin URL exactly (scheme, host, no trailing slash) |
| Login says it cannot reach the server | the API is waking up (wait a minute), or `VITE_API_URL` is wrong and the admin needs a rebuild |
| Render logs `Missing required environment variables` | the log names the variable |
| Render logs a database SSL or connection error | check the Neon string; keep `sslmode=require` |
| AI replies say "AI service unavailable" | wrong or deleted `GROQ_API_KEY`, or the model was retired (`model_not_found`); set `GROQ_MODEL` |
| Reply saved but "email failed" | Resend sender or domain not verified, or the recipient is not your own address on the test sender |
| Cloudflare serves a page that loads `/src/main.jsx` | the build command did not run: root directory must be `admin` and the build command `npm run build` |

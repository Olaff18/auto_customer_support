# 🤖 AI Customer Support System

A full-stack AI-powered customer support dashboard that allows administrators to manage customer messages and generate automated replies using a Large Language Model (LLM).

This project demonstrates backend API development, database modeling, frontend integration, and external AI service integration.

---

## 🚀 Tech Stack

### Backend
- Node.js
- Express.js
- PostgreSQL (NeonDB)
- Sequelize ORM
- Groq API (LLama 3.3 70B)
- dotenv

### Frontend
- React
- Fetch API

### AI Model
- `openai/gpt-oss-120b` by default, configurable with `GROQ_MODEL` (via Groq SDK)

---

## 📦 Features

### Admin Dashboard
- View all customer messages
- See message status (new / resolved)
- Open message details
- Write manual reply
- Generate AI-powered reply
- Save reply to database

### Backend API
- RESTful routes for messages
- Database synchronization
- AI reply generation endpoint
- Error handling & validation

---

## 🧠 AI Integration

AI replies are generated using Groq’s SDK:

```js
import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function generateReply(messageText) {
  try {
    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "You are a helpful customer support assistant. Answer briefly and professionally."
        },
        {
          role: "user",
          content: messageText
        }
      ],
      model: "openai/gpt-oss-120b"
    });

    return completion.choices[0]?.message?.content || "";
  } catch (error) {
    console.error("Groq error:", error);
    throw new Error("AI generation failed");
  }
}
```

---

## 🗂 Project Structure

```
auto_customer_support/
│
├── server/
│   ├── src/
│   │   ├── routes/
│   │   ├── models/
│   │   ├── ai.js
│   │   └── app.js
│   ├── package.json
│   └── .env
│
└── admin/
    ├── src/
    └── package.json
```

---

## ⚙️ Setup Instructions

### 1️⃣ Clone the repository

```
git clone <your-repo-url>
cd auto_customer_support
```

---

### 2️⃣ Backend Setup

```
cd server
npm install
```

Create `server/.env` (see `server/.env.example` for every option):

```
DATABASE_URL=your_postgres_connection_string
GROQ_API_KEY=your_groq_api_key
JWT_SECRET=at_least_32_random_characters
ADMIN_USERNAME=admin
ADMIN_PASSWORD=choose_a_strong_password
ADMIN_ORIGIN=http://localhost:3100
RESEND_API_KEY=your_resend_api_key
MAIL_FROM=Support <support@your-verified-domain.com>
```

Apply database migrations, then start the backend:

```
npm run migrate
npm start
```

For a local database without TLS, add `DB_SSL=false`. Run tests with `npm test`.

---

### 3️⃣ Frontend Setup

```
cd admin
npm install
npm start        # Vite dev server
```

Optional: copy `admin/.env.example` to `admin/.env` and set `VITE_API_URL` if the API is not on http://localhost:4000. Node 20+ is required.

App runs on:

```
http://localhost:3100
```

Backend runs on:

```
http://localhost:4000
```

---

## 🔌 API Endpoints

All `/messages` routes except `POST /messages` require `Authorization: Bearer <token>`.

| Method & path | Auth | Description |
|---|---|---|
| `GET /health` | no | `{ok:true}`, or 503 when the database is unreachable |
| `POST /auth/login` | no | Body `{username, password}` → `{token}` (valid 1h). 5 failures per IP + username lock that pair for 15 min (429) |
| `POST /auth/logout` | yes | Revokes the presented token (204) |
| `POST /messages` | no | Customer submits `{customerEmail, text}` → `201 {id, status, statusToken}`; keep `statusToken` to check progress |
| `GET /messages/status/:token` | no | Customer view: `{status, createdAt, repliedAt, reply}` (reply only once resolved). Rate limited, nothing else is exposed |
| `GET /messages?q=&status=&category=&priority=&assignedTo=&unassigned=true&page=&limit=` | yes | `{data, page, limit, total}`, newest first. `q` searches email, message and reply (case-insensitive, literal); `limit` max 100 |
| `GET /messages/:id` | yes | One message, or 404 |
| `POST /messages/:id/ai-reply` | yes | `{reply, sources}`: an AI draft grounded in matching knowledge base articles (`sources` lists them); not saved or sent |
| `POST /messages/:id/triage` | yes | AI suggests `category` and `priority`, saves them, returns the message |
| `GET /messages/export.csv?<same filters>` | yes | CSV download (max 5000 rows); cells that could run as spreadsheet formulas are quoted |
| `PATCH /messages/:id` | yes | Human override: `{category?, priority?, assignedTo?}` (`assignedTo: null` unassigns) |
| `GET/POST /canned`, `PUT/DELETE /canned/:id` | yes | Canned reply snippets `{title, body}` shown in the reply panel |
| `GET /messages/:id/audit` | yes | Audit events for one message, oldest first |
| `GET /audit?messageId=&page=&limit=` | yes | Full audit trail, newest first (who replied, resent, requested AI drafts, changed the KB) |
| `GET/POST /kb`, `GET/PUT/DELETE /kb/:id` | yes | Knowledge base articles `{title, body}`; `GET /kb?q=` is full-text search |
| `POST /messages/:id/reply` | yes | Body `{reply}`: saves it, marks the message resolved and emails the customer. Returns the message with `deliveryStatus` (`sent` or `failed`). 409 if already replied |
| `POST /messages/:id/resend` | yes | Retries email delivery when `deliveryStatus` is `failed` (otherwise 409) |

---

## 🎯 Learning Outcomes

This project demonstrates:

- Designing REST APIs
- Database schema modeling
- ORM usage with Sequelize
- Integrating external AI APIs
- Handling asynchronous operations
- Building a full-stack React + Node application
- Managing environment variables securely

---

## 📈 Future Improvements

- Add authentication (admin login)
- Add pagination
- Add message search
- Add AI confidence score
- Add logging & monitoring
- Deploy to cloud (Render / Railway / Vercel)

---

## 🧑‍💻 Author

Built as a portfolio project to demonstrate backend, database, and AI integration skills.

---

## 📜 License

MIT License


---

## Tests, lint and CI

```
cd server
TEST_DATABASE_URL=postgres://postgres:pw@localhost:5432/support_test npm test   # needs a Postgres; db name must contain "test"
npm run lint && npm run format:check
npm run test:coverage                                                              # same run with a coverage report
cd ../admin && npm run lint && npm test && npm run build
```

Tests apply migrations to the test database, then run vitest + supertest with Groq and email mocked.
GitHub Actions (`.github/workflows/ci.yml`) runs lint, format check, server tests with coverage (Postgres service),
`npm audit --audit-level=high`, admin tests and build, and both Docker builds on every push/PR.
`.github/workflows/security.yml` runs gitleaks on new commits and CodeQL.

## Docker

```
cp docker.env.example .env      # fill in secrets
docker compose up --build       # Postgres + API (migrates on start) + admin on :3100
```

The admin bundle bakes in the API URL (`PUBLIC_API_URL`, default http://localhost:4000).
For a real deployment set `PUBLIC_API_URL` and `ADMIN_ORIGIN` to your public URLs and use a TLS database.

## Search, triage and knowledge base

- **Categories:** billing, shipping, product, account, technical, other. **Priorities:** low, normal, high, urgent.
  Triage is never automatic (the public endpoint can't spend AI credits); an admin clicks "AI suggest" or sets them by hand.
- **Knowledge base:** add short policy articles in the admin UI. AI drafts are given the best-matching articles and told to
  state policies only if an article says so. Matching is Postgres full-text (English stemming, OR of the message's words).
  When an article matches two or more distinct words, articles sharing only one word are dropped. It is still lexical, so a loosely related article can be included. Drafts are still reviewed by a human before sending.
- **Audit log:** every reply, resend, AI draft, triage/override and KB change is recorded with the admin username.
  Run `npm run migrate` to create the new tables.

## Operations

- Logs are JSON (pino) on stdout; `LOG_LEVEL` sets the level. Authorization headers and customer text/emails are redacted and
  request logs carry only method, path and status.
- The API drains requests and closes the database pool on SIGTERM/SIGINT. The Docker image has a healthcheck on `/health`.
- Replies lock the message row, so two admins answering at once cannot both send an email.
- Run `npm run migrate` after pulling: migrations 003 (revoked tokens) and 004 (canned replies, assignment, status tokens).

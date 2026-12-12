# Teardown (MERN version)

Teardown takes apart why a LinkedIn post performs, turns the post's structure into a reusable template matched to your voice ("taste profile"), writes an original post from your idea, and publishes it to LinkedIn, either right away or on a schedule.

**Stack:** **M**ongoDB (Atlas) · **E**xpress · **R**eact (Vite) · **N**ode.js. Installs with **npm**.

## Folder structure
```
server/                Express + Node API
  src/index.js         starts Express, connects MongoDB, starts the scheduler, serves the built React app
  src/db.js            MongoDB connection (database "teardown") and indexes
  src/auth.js          password hashing (PBKDF2) and signed session cookie
  src/ai.js            calls an OpenAI-compatible AI API, returns JSON
  src/shared.js        post formats, taste prompt, LinkedIn post-link scraper (extraction)
  src/linkedin.js      LinkedIn OAuth, encrypted token storage, publishing (connection)
  src/scheduler.js     every 30s publishes scheduled posts that are due
  src/routes/api.js    all REST endpoints under /api
client/                React app (Vite + React Router)
  src/main.jsx         routes and sidebar layout
  src/api.js           fetch helper
  src/pages/*.jsx      Auth, Taste profile, Dashboard, Analyze, Templates, Composer, Integrations
```

## Setup
1. Install Node.js 20+.
2. `npm install && npm run install:all`
3. `cp server/.env.example server/.env`, then fill in:
   - `MONGODB_URI`: your Atlas connection string (Network Access must allow your IP)
   - `SESSION_SECRET` and `LINKEDIN_TOKEN_ENCRYPTION_SECRET`: any long random strings
   - `AI_API_KEY` (+ optionally `AI_BASE_URL`, `AI_MODEL`): any OpenAI-compatible provider
   - `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`: from your LinkedIn developer app (products: *Share on LinkedIn* and *Sign In with LinkedIn using OpenID Connect*)
4. In the LinkedIn app's **Auth** tab, add the redirect URL `http://localhost:5000/api/linkedin/callback`.
5. `npm run dev`, then open http://localhost:5173

## Production (e.g. Render)
`npm run install:all && npm run build`, then `npm start`. Express serves the API and the built React app from one URL. Set `CLIENT_URL` and `LINKEDIN_REDIRECT_URI` to the deployed address, add `NODE_ENV=production`, and register the new redirect URL in LinkedIn.

## API
| Method | Path | Purpose |
|---|---|---|
| POST | /api/auth/signup, /signin, /signout · GET /api/auth/me | accounts |
| GET/POST/DELETE | /api/tastes | taste profiles |
| POST | /api/import | scrape a public LinkedIn post link (also lnkd.in) |
| POST | /api/analyze | AI "why it performs" breakdown |
| POST | /api/templates/generate · GET/POST/DELETE /api/templates | templates |
| POST | /api/drafts | generate or revise a draft |
| GET/POST/DELETE | /api/posts · POST /api/posts/:id/publish | drafts, scheduling, Post now |
| GET | /api/linkedin/status, /connect, /callback · POST /disconnect | LinkedIn |

## Scheduling
`server/src/scheduler.js` runs inside the Node server. Scheduled posts go out automatically within about 30 seconds of their time, with no browser open, as long as the server is running. Each post is claimed atomically, so it is never sent twice. A post whose result can't be confirmed stays "publishing" and is not resent.

## Limitations
Only public posts can be imported. Carousel/Video formats shape the writing only; Post now publishes text, with no PDF or video attached.

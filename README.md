# DesignProof – Client Design Review & Approval Portal

Design agencies share files with clients, collect feedback, track revisions, keep every version and record sign-off.

## Features
- Three roles (Admin, Team Member, Client), enforced by the API on every request.
- Clients, projects, team assignment and archived (read-only) projects.
- JPG, PNG, WEBP and PDF upload with extension, MIME, content and size checks.
- Immutable version history with per-version status, comments and decisions.
- Approve, reject or request changes; revision requests move Open → In Progress → Resolved.
- Activity timeline, in-app notifications, dashboard charts, CSV and PDF reports.

## Technology stack
- Frontend: React 18, TypeScript, Vite, Tailwind CSS 4, React Router 7, Recharts.
- Backend: Node.js, Express 4, TypeScript, Zod, JWT, bcrypt.
- Data: PostgreSQL and Prisma 6 (using the `pg` driver adapter).
- Files: local disk (development), Cloudinary or Supabase Storage.

## Folder structure
```
DesignProof/
  backend/
    prisma/            schema and migrations
    src/config/        environment validation
    src/controllers/   request parsing and responses
    src/routes/        route table with role guards
    src/middleware/    auth, upload validation, errors
    src/services/      business rules and transactions
    src/storage/       local, Cloudinary and Supabase drivers
    src/scripts/       admin and demo seeds
    tests/             API tests
  frontend/
    src/api/           API client and types
    src/context/       authentication
    src/components/    reusable UI
    src/layouts/       app shell per role
    src/pages/         screens
  render.yaml
```

## Installation
You need Node.js 22.12 or newer and PostgreSQL 14 or newer.
```bash
cd backend && npm install
cd ../frontend && npm install
```

## Environment variables
```bash
cp backend/.env.example backend/.env
cp backend/.env.test.example backend/.env.test
cp frontend/.env.example frontend/.env
```
- `DATABASE_URL`: PostgreSQL connection string (required).
- `JWT_SECRET`: 32 or more random characters (required).
- `JWT_EXPIRES_IN`: session length, default `8h`.
- `CORS_ORIGIN`: allowed frontend origins, comma-separated.
- `MAX_FILE_MB`: upload limit, default `10`.
- `STORAGE_DRIVER`: `local`, `cloudinary` or `supabase`.
- `VITE_API_URL` (frontend): empty locally, backend URL in production.

## Database setup
```bash
createdb designproof
createdb designproof_test
```

## Prisma migrations
```bash
cd backend
npm run db:deploy                        # apply committed migrations
npm run db:migrate -- --name my_change   # create a new one after editing the schema
```

## Seed commands
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed` to create the first admin.
- Optional local sample data: set `DEMO_PASSWORD`, then run `npm run seed:demo`.
- Demo logins: `admin@demo.test`, `team@demo.test`, `priya@demo.test`, `arjun@demo.test`.
- Passwords need 8+ characters with at least one letter and one number.

## Running locally
```bash
cd backend && npm run dev     # http://localhost:4000
cd frontend && npm run dev    # http://localhost:5173
```
- As admin, create a client, then a client user and a team member, then a project.

## Testing
```bash
cd backend
npm test            # uses TEST_DATABASE_URL only; the database is wiped
npm run typecheck
cd ../frontend && npm run build
```
- Tests refuse to run unless the database name contains `test`, and store files in the system temp folder.

Output of the test run:
```
 ✓ tests/workflow.test.ts > feedback > records author, date, version and comment, and team responses
 ✓ tests/workflow.test.ts > revision tracking > moves Open → In Progress → Resolved and keeps the response history
 ✓ tests/workflow.test.ts > revision tracking > can be created from an earlier client comment, only once
 ✓ tests/workflow.test.ts > approval workflow > allows only the client, requires a reason and keeps history across versions
 ✓ tests/workflow.test.ts > approval workflow > makes archived projects read-only
 ✓ tests/workflow.test.ts > notifications > reaches the right people and can be marked read by the owner only
 ✓ tests/auth.test.ts > authentication > returns a token and never the password hash
 ✓ tests/auth.test.ts > authentication > rejects a wrong password, a missing token and a forged token
 ✓ tests/auth.test.ts > authentication > revokes the token on logout
 ✓ tests/auth.test.ts > authentication > changes the password and invalidates the old token
 ✓ tests/auth.test.ts > role-based authorization > limits user, client and project management to admins
 ✓ tests/auth.test.ts > role-based authorization > locks out users of a deactivated client
 ✓ tests/projects.test.ts > project creation > creates the project with members and an activity entry
 ✓ tests/projects.test.ts > project creation > validates input and rejects duplicate names per client
 ✓ tests/projects.test.ts > client project isolation > hides another client's projects, designs, files and reports
 ✓ tests/projects.test.ts > client project isolation > hides unassigned projects from team members
 ✓ tests/projects.test.ts > client project isolation > lets the owning client read it without leaking the storage key
 ✓ tests/projects.test.ts > reports > exports CSV and PDF from database records
 ✓ tests/uploads.test.ts > file upload validation > accepts a PNG and a PDF
 ✓ tests/uploads.test.ts > file upload validation > rejects wrong types, spoofed content, oversize and empty files
 ✓ tests/uploads.test.ts > file upload validation > rejects uploads from clients and unassigned team members
 ✓ tests/uploads.test.ts > version management > keeps every version, numbers them and marks the newest
 ✓ tests/uploads.test.ts > version management > blocks client downloads when disabled but allows preview
 Test Files  4 passed (4)
      Tests  23 passed (23)
```

## GitHub setup
```bash
git init && git add . && git commit -m "DesignProof"
git branch -M main
git remote add origin https://github.com/<your-username>/designproof.git
git push -u origin main
```
- `.gitignore` already excludes `.env` files and uploads.

## Render deployment (backend and database)
- Create a PostgreSQL database (Render or any host) and copy its connection string.
- In Render choose New → Blueprint and select the repository; `render.yaml` defines the service.
- Fill in `DATABASE_URL`, `CORS_ORIGIN` (your Vercel URL) and the three Cloudinary values.
- Create the first admin from your computer, pointing at the hosted database:
```bash
cd backend
DATABASE_URL="<hosted url>" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="<strong password>" npm run seed
```
- Do not use `STORAGE_DRIVER=local` on Render, because its disk is wiped on redeploy.
- For Supabase instead, create a private bucket and set `STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`.

## Vercel deployment (frontend)
- Import the repository and set the root directory to `frontend`.
- Add `VITE_API_URL` with the Render URL, no trailing slash, then deploy.
- Put the resulting Vercel URL into the backend's `CORS_ORIGIN`.

## Security notes and limits
- Files are private and are only served through the authorised API.
- Logout and password changes revoke all of that user's tokens.
- The session token is kept in `localStorage`; no application data is stored there.
- Disabling download removes the button and blocks the download request, but anything previewed can still be saved by a determined client.
- There is no public sign-up, email delivery or self-service password reset; admins create and reset accounts.
- Notifications refresh every 30 seconds rather than in real time.
- The login limit is held in memory, so it applies per server instance.
- `npm audit` reports advisories in Prisma 6's command-line dependencies (`effect`, `deepmerge-ts`); fixing them needs a Prisma major upgrade.

## Troubleshooting
- "Invalid environment configuration": the message names the missing variable.
- Browser shows a CORS error: `CORS_ORIGIN` must exactly match the frontend origin.
- "Cannot reach the server": start the backend, or check `VITE_API_URL` and redeploy.
- `P1001` from Prisma: the database is not running or the URL is wrong; hosted databases often need `?sslmode=require`.
- First request on a free Render plan is slow: the service is waking up.
- Cloudinary PDF or image will not load: check the API credentials and the account's delivery security settings.

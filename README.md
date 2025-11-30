# momentum-app

momentum-app is a small habit-tracking / cohort-based check-in application built with the Next.js App Router. Users join or create cohorts, check in daily/weekly with proof (checkbox, link, or file), and track team progress and streaks.

**Architecture**

- **Frontend:** Next.js App Router with a mix of server and client components. Server components fetch and compose data for fast, SEO-friendly pages; client components handle interactive flows (check-ins, forms, toasts).
- **Backend / Data:** Supabase (Postgres) used for persistent storage of `cohorts`, `cohort_members`, `checkins`, and `users` rows. DB access and composed queries live in `src/lib/db-api.ts` (server helpers). A thin wrapper `src/lib/db.ts` is used by client code to call server APIs when running in the browser.
- **Database note:** The database is expected to be already set up for the app. If you need to recreate the database schema from scratch, an SQL script is provided at `scripts/sql/db_setup.sql`.
- **Auth:** Clerk handles authentication (server-side auth checks via `auth()` in API routes). Some routes perform additional authorization checks (membership checks) before returning sensitive data.

**Tech Stack**

- **Next.js (App Router)** — React server + client components
- **Supabase (Postgres)** — primary datastore and auth-capable client for server routes
- **Clerk** — user authentication (server-side checks and client SDK)
- **Tailwind CSS** — styling
- **pnpm** — package manager

**Environment**
Create a `.env.local` in the project root with at least the following values. These names match how the code references them in server routes and helpers.

- `SUPABASE_URL` — your Supabase project URL (e.g. `https://xxxxx.supabase.co`)
- `SUPABASE_KEY` — a Supabase service role or anon key used by the server (set appropriately for server-side use)
- Clerk environment variables — the Clerk integration requires its dashboard keys and frontend config. Follow Clerk docs; common vars include the publishable and secret keys (set via the Clerk dashboard).

Example `.env.local` (do not commit):

```powershell
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-service-key

# Clerk (replace with values from Clerk dashboard)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

**Local Setup & Build**

1. Install dependencies:

```powershell
pnpm install
```

2. Run the development server (hot reload):

```powershell
pnpm run dev
```

3. Build for production:

```powershell
pnpm build
```

**API Notes & Security**
Many API routes require server-side Clerk auth via `auth()` — verify requests to protected routes come from authenticated users. Below is a list of the API routes in this codebase and the type of authorization each enforces (or should enforce):

- `GET /api/dashboard` (`src/app/api/dashboard/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: scoped to the authenticated user via `listMyCohorts(userId)` — returns only cohorts where the user is a member.

- `GET /api/cohorts` (`src/app/api/cohorts/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: uses `listMyCohorts(userId)` to return cohorts for the authenticated user.

- `POST /api/cohorts` (`src/app/api/cohorts/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: creates a new cohort with `creatorId` set to the authenticated user; the creator is automatically added as a member.

- `POST /api/cohorts/join` (`src/app/api/cohorts/join/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: checks existing membership and inserts a `cohort_members` row for the authenticated user; returns 409 if already a member.

- `GET /api/cohorts/[id]` (`src/app/api/cohorts/[id]/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: **Member required** — route enforces that the authenticated user must be a cohort member before returning member-sensitive details (members, checkins, etc.).

- `GET /api/cohorts/[id]/activity` (`src/app/api/cohorts/[id]/activity/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: **Member required** — route verifies membership and only then returns recent activity for the cohort.

- `POST /api/checkins` (`src/app/api/checkins/route.ts`)

  - Auth: **Logged-in** (calls `auth()`)
  - Authorization: **Member required for write** — `submitCheckin` verifies the user is a member before inserting a checkin; it also deduplicates per period (returns 409 for duplicate check-ins).

Note: profile fields are managed by Clerk.
  - Authorization: Uses the authenticated user id for the upsert/insert to prevent unauthenticated spoofing.

- `POST /api/clerk/update-profile` (`src/app/api/clerk/update-profile/route.ts`)

  - Auth: **Logged-in** (calls `auth()` server-side)
  - Authorization: **User-only** — this endpoint verifies the authenticated Clerk `userId` matches the `id` provided in the request and will return `401` or `403` otherwise. It accepts `{ id, fullName }` and PATCHes the Clerk user record using the server-side `CLERK_SECRET_KEY`.
  - Note: Clients should avoid sending arbitrary user ids; the endpoint enforces the id belongs to the authenticated user.

Notes about helpers and server-side checks:

- Many server helpers in `src/lib/db-api.ts` accept a `userId` parameter (e.g., `getCohort(cohortId, userId)`, `listMyCohorts(userId)`). Those helpers assume the caller has already authenticated the request and should be used from server routes that call `auth()`.
- Avoid exposing raw helpers directly to unauthenticated clients; always gate data that depends on membership with server-side checks.

Important: Do NOT import or use the Supabase client (`src/lib/supabase.ts`) from browser/client code. The project provides `src/lib/db.ts` which routes client calls to server API endpoints; all direct database access must remain server-side to keep secrets and service keys safe.

**Auth & Onboarding**

- The app centralizes user profile truth in Clerk. A server-only endpoint `POST /api/clerk/update-profile` allows safely updating Clerk profile fields and also creates a minimal `users` row in the database when onboarding completes.
- To preserve return-to URLs (including query strings) across Clerk sign-in / SSO redirects, the app uses a small prepare+restore flow:
  - Server pages that require sign-in now redirect unauthenticated requests to `/sign-in/prepare?redirectTo=<encodedPath>`.
  - The `/sign-in/prepare` page stores the decoded `redirectTo` into `localStorage.postSignInRedirect` and forwards the user to Clerk's sign-in page. After a successful sign-in a top-level client handler (`PostSignInRedirectHandler` mounted in `src/components/Providers.tsx`) reads that localStorage key and navigates the browser back to the original URL.

**Sign-in prepare flow & gated pages**

- The server uses `OnboardGate` (server component in `src/components/OnboardGate.tsx`) to protect pages and to redirect unauthenticated users to `/sign-in/prepare?redirectTo=...`.
- Example guarded routes include:
  - `/dashboard`
  - `/cohorts/join` (preserves `?jc=` join codes)
  - `/cohorts/[id]`
  - `/cohorts/new`
  - `/checkin/[id]`

If you add more pages that must be gated, compute a `returnTo` string (including query) and pass it into `<OnboardGate returnTo={returnTo}>…</OnboardGate>` from a server wrapper.

## Join codes

Join codes provide a simple way to invite users to an existing cohort. There are two common usage patterns:

- **Manual join via Dashboard:** share a short join code (for example `ABC-123`) with a user. The user signs in, opens the dashboard, selects "Join existing cohort", and pastes the join code to become a member.

- **Direct join link:** generate a link that embeds the join code as a query parameter so a user can open the join flow directly. Example:

  `http://example.com/cohorts/join?jc=ABC-123`

Keep join codes short and unambiguous. If you need additional security, pair the code with an expiration or one-time token on the server side.

**Useful Commands**

- Start dev server: `pnpm run dev`
- Run build: `pnpm build`
- (Optional) Project-specific scripts may exist in `scripts/`.
- Lint / type-check: `pnpm build` (Next's TypeScript step runs during build)

**Production Deployment**

When you're ready to publish the application, follow these steps to wire up your production domain and Clerk keys, then redeploy:

1. Register the production domain in Vercel
  - In your Vercel project settings, add the domain you will use (for example `app.example.com`) so Vercel can provision certificates and route traffic.

2. Create a production instance in Clerk
  - In the Clerk dashboard create a new production application (or switch your existing app to production mode) and generate the production publishable and secret keys.

3. Update Vercel environment variables
  - In the Vercel project settings, add or replace the following environment variables with the production values from Clerk:
    - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — Clerk publishable key
    - `CLERK_SECRET_KEY` — Clerk secret key (server only)
  - Ensure these variables are added to the `Production` environment in Vercel, not just `Preview` or `Development`.

4. Redeploy the Vercel project
  - Trigger a new deployment (for example, by pushing a commit or using Vercel's "Redeploy" action). Vercel will build with the new environment variables and your production Clerk keys will take effect.


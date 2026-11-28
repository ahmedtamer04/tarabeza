# Tarabeza · طربيزة

Restaurant, café and bar discovery + table reservations for Egypt.
Arabic / English with full right-to-left layout, interactive map, rich filters,
owner dashboard and admin panel.

**Stack:** Next.js 16 (React 19) · SQLite/libSQL database · Leaflet + OpenStreetMap · no paid services needed.

> Note: your spec suggested React + Express/FastAPI. I built it as a single Next.js app
> (React front end + API routes) because that is what deploys to Vercel in one click, with one codebase and one command to run locally.

---

## 1. Run it on your computer (VS Code)

You need **Node.js 20.9 or newer** (https://nodejs.org).

```bash
npm install
cp .env.example .env.local      # Windows PowerShell: copy .env.example .env.local
npm run dev
```

Open http://localhost:3000.

**The database sets itself up.** On the first request the app creates `data/tarabeza.db`
(SQLite), builds all tables, and loads demo data (21 fictional venues, reviews, reservations).
Nothing to install, no database server.

Before real use, open `.env.local` and change `AUTH_SECRET` to a long random string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Reset to a clean demo database any time: `npm run db:reset`

### Demo accounts

| Role  | Email | Password |
|-------|-------|----------|
| Admin | admin@tarabeza.app | Admin@12345 |
| Venue owner | owner@tarabeza.app | Owner@12345 |
| Venue owner 2 | owner2@tarabeza.app | Owner@12345 |
| Guest | user@tarabeza.app | User@12345 |

(Admin email/password come from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in your env file.)

---

## 2. Deploy to Vercel

Vercel's servers have no permanent disk, so production needs a hosted database.
Use **Turso** (free tier, same SQLite engine, ~5 minutes). This is the only external service required.

**A. Create the database**

```bash
# install the Turso CLI: https://docs.turso.tech/cli/installation
turso auth signup
turso db create tarabeza
turso db show tarabeza --url          # -> TURSO_DATABASE_URL  (libsql://...)
turso db tokens create tarabeza       # -> TURSO_AUTH_TOKEN
```

(Or do the same in the Turso web dashboard.)

**B. Push the code to GitHub**, then on https://vercel.com choose **Add New → Project** and import the repo.
No build settings need changing.

**C. Add these Environment Variables in Vercel** (Project → Settings → Environment Variables):

| Name | Value |
|------|-------|
| `AUTH_SECRET` | a long random string (see command above) |
| `TURSO_DATABASE_URL` | `libsql://…` from step A |
| `TURSO_AUTH_TOKEN` | token from step A |
| `ADMIN_EMAIL` | your admin login email |
| `ADMIN_PASSWORD` | a strong password |
| `SEED_DEMO` | `false` for an empty real site, `true` to keep the demo venues |
| `NEXT_PUBLIC_SHOW_DEMO_LOGINS` | `false` |

**D. Deploy.** The first visit creates the tables and the admin account in Turso automatically.
(Optional: run `npm run db:setup` locally with the Turso values in `.env.local` to do it ahead of time.)

> If you forget Turso, the site still starts but uses a temporary database that is wiped regularly. The server log warns you.
> Always set the Turso variables for a real site.

---

## 3. Using the app

- **Guests**: search, filter, switch list/map, open a venue, reserve a table, save favorites, review (one review per venue), see reservation history.
- **Owners**: sign up with "I own a venue", add a venue (it appears after admin approval), manage reservations
  (confirm / decline / suggest another time), set capacity per slot, block dates, reply to reviews, see stats.
- **Admin** (`/admin`): approve/reject venues, mark Featured / Verified, edit or delete anything,
  manage users and reported reviews, edit the category / cuisine / area / feature lists, see the overview.

Images are stored inside the database (JPG/PNG/WebP/PDF, max 3 MB, resized in the browser), so no extra storage service is needed.

---

## 4. Optional extras

**Email notifications** - free account at https://resend.com, then set `RESEND_API_KEY` and `EMAIL_FROM`.
Without them, notifications still appear in the in-app bell.

**Google Maps instead of OpenStreetMap** - set `NEXT_PUBLIC_MAP_PROVIDER=google`, add a Maps JavaScript API key, and fill in
`src/components/map/GoogleVenueMap.jsx` and `GoogleLocationPicker.jsx` (stubs with the same props as the Leaflet versions).
Nothing else in the app changes. "Get directions" already opens Google Maps and needs no key.

**Add text / translations** - all UI text is in `src/i18n/en.js` and `src/i18n/ar.js`. Run `npm run check:i18n` to catch missing keys.

---

## 5. Good to know

- All demo venues, people, phone numbers and reviews are **fictional** sample data.
- "Open now" uses Cairo time. Places that close after midnight (e.g. 18:00-02:00) are handled.
- Booking rules: slots follow opening hours, last seating 60 minutes before close, up to 90 days ahead, capacity per slot, blocked dates.
- Check the API end to end: start the app, then `node scripts/smoke.mjs http://localhost:3000` (95 checks; run it on a freshly reset database).
- Commands: `npm run dev` · `npm run build` · `npm start` · `npm run db:setup` · `npm run db:reset` · `npm run check:i18n`

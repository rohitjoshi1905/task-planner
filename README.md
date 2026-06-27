# JRS Innovation — Task Planner (Next.js)

A production-ready, full-stack rebuild of the JRS Innovation Task Planner. Daily
task tracking for team members plus an admin dashboard for assigning work,
reviewing tasks, managing users, and exporting to Excel.

This is a self-contained Next.js app — it replaces both the old static
HTML/JS frontend **and** the FastAPI backend. It talks directly to the same
MongoDB database, so existing users and tasks keep working.

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui** (Base UI) components
- **MongoDB** (official Node driver) — same `task_planner` database as before
- **jose** for JWT session tokens stored in an **httpOnly cookie**
- **exceljs** for `.xlsx` export
- **sonner** for toasts

## Features

**User**
- Email/password login (role-based redirect)
- Daily task form: status, pages done, task updates, additional work, notes
- "Today" / "Previous" day toggle
- Admin-assigned fields shown read-only
- "Missed entry" reminder for the previous work day
- Filterable task history

**Admin**
- Task dashboard across all users with user + date-range filters
- Live total-pages counter
- Inline edit of any task
- Excel export respecting the active filters
- Manage users: create, delete, reset password, assign daily work

## Getting started

### 1. Configure environment

Copy the example and fill in your values:

```bash
cp .env.example .env.local
```

```ini
MONGO_URI=mongodb+srv://USER:PASS@cluster.xxxx.mongodb.net/task_planner?appName=...
JWT_SECRET=a-long-random-string
```

> `MONGO_URI` **must** include the database name in the path (`/task_planner`).

### 2. Install & run

```bash
npm install
npm run dev      # http://localhost:3000
```

### 3. Production build

```bash
npm run build
npm run start
```

## Project structure

```
src/
├── app/
│   ├── login/                 # login page
│   ├── dashboard/             # user task form (+ client component)
│   ├── history/               # user task history
│   ├── admin/                 # admin task dashboard
│   │   └── users/             # manage users & assignments
│   └── api/                   # Route Handlers (all backend endpoints)
│       ├── login, logout, me
│       ├── tasks/{today,previous,save,history}
│       └── admin/{tasks,users,create-user,task/[userId]/[date],user/[uid],user/[uid]/password,export/tasks}
├── components/
│   ├── ui/                    # shadcn/ui components
│   ├── app-header.tsx         # top nav + logout
│   └── status-badge.tsx
├── lib/
│   ├── mongodb.ts             # cached Mongo client + typed collections
│   ├── session.ts             # jose encrypt/decrypt (edge-safe)
│   ├── auth.ts                # session cookie + route guards
│   ├── dates.ts               # date helpers (UTC, matches legacy data)
│   ├── api.ts                 # client fetch helper
│   └── types.ts
└── proxy.ts                   # route protection (Next 16's "middleware")
```

## API endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/login` | – | Log in, set session cookie |
| POST | `/api/logout` | – | Clear session |
| GET | `/api/me` | user | Current session user |
| GET | `/api/tasks/today?date=` | user | Today's (or a date's) task |
| GET | `/api/tasks/previous?before_date=` | user | Most recent earlier task |
| POST | `/api/tasks/save` | user | Upsert a task |
| GET | `/api/tasks/history?limit=` | user | Task history |
| GET | `/api/admin/tasks?date=&user=&limit=` | admin | All tasks |
| PUT/DELETE | `/api/admin/task/{userId}/{date}` | admin | Edit / delete a task |
| GET | `/api/admin/users` | admin | List non-admin users |
| POST | `/api/admin/create-user` | admin | Create a user |
| DELETE | `/api/admin/user/{uid}` | admin | Delete a user |
| PUT | `/api/admin/user/{uid}/password` | admin | Reset password |
| GET | `/api/admin/export/tasks?date=&from=&to=&users=` | admin | Excel export |

## Deployment (Vercel)

1. Push this folder to a Git repo and import it on [Vercel](https://vercel.com).
2. Add the env vars **`MONGO_URI`** and **`JWT_SECRET`** in the project settings.
3. In MongoDB Atlas → **Network Access**, allow Vercel egress (or `0.0.0.0/0`).
4. Deploy. Vercel serves over HTTPS, so the `Secure` session cookie works.

## Security notes

- **Passwords are stored in plaintext** to stay compatible with the legacy data
  and the admin "view password" feature. For a hardening pass, switch to bcrypt
  (this breaks existing logins until passwords are reset). See `api/login` and
  `api/admin/create-user`.
- The session cookie is `httpOnly`, `sameSite=lax`, and `Secure` in production —
  it therefore requires **HTTPS** in production (provided by Vercel/Render). Over
  plain HTTP with a production build, the browser will not return the cookie.
- Keep `JWT_SECRET` long and secret; rotating it logs everyone out.

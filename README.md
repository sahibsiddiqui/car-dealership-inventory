# Car Dealership Inventory System

A dealership inventory app for searching vehicles, tracking stock, and processing purchases and restocks.

## Features
- Register/login with JWT auth; roles USER and ADMIN
- Vehicle CRUD, search (make, model, category, price range), purchase and restock with atomic stock updates
- React SPA: dashboard, live search/filters, Purchase button (disabled at quantity 0), admin add/edit/delete/restock

## Tech stack
- Backend: Node.js, TypeScript, Express, Prisma (SQLite), JWT, bcryptjs, zod
- Tests: Jest, Supertest
- Frontend: React, Vite, Tailwind CSS, HTML5/CSS3

## API
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| POST | /api/vehicles | logged in |
| GET | /api/vehicles, /api/vehicles/search | logged in |
| PUT | /api/vehicles/:id | logged in |
| DELETE | /api/vehicles/:id | admin |
| POST | /api/vehicles/:id/purchase | logged in |
| POST | /api/vehicles/:id/restock | admin |

## Getting started
**Backend** (Node 20+)
```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env  (then edit values)
npx prisma db push
npm run seed:admin        # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev               # http://localhost:3000
```
**Frontend**
```bash
cd frontend
npm install
npm run dev               # http://localhost:5173 (proxies /api to :3000)
```

## Running tests
```bash
cd backend && npm test            # 73 tests; npm run test:coverage for coverage
cd frontend && npm test
```

## Design decisions
- **Roles:** `User.role` is `USER` or `ADMIN`. Registration always creates `USER`; the admin is seeded by a script using env vars.
- **Listing:** `GET /api/vehicles` returns all vehicles, including quantity 0, so the UI can show a disabled Purchase button.
- **Purchase:** optional `quantity` (default 1); decrement is atomic and returns 409 when stock is insufficient.
- **Restock:** positive integer quantity, admin only.
- **Search:** `make`, `model`, `category`, `minPrice`, `maxPrice`; case-insensitive partial match.
- **Errors:** consistent `{ "error": "message" }` shape.

## Screenshots
![Login](docs/screenshots/login.png)
![User dashboard](docs/screenshots/user_dashboard.png)
![Admin dashboard](docs/screenshots/admin_dashboard.png)

## Test coverage
Run `npm run test:coverage` from `backend` to generate the latest coverage report.

Known gaps: some error-handler branches (malformed JSON, 500s) are untested; no frontend end-to-end tests.

## Known limitations / next steps
- POST and PUT on vehicles allow any logged-in user (the spec only requires admin for delete and restock); the UI only exposes them to admins.
- The JWT lives in localStorage (simple, but exposed to XSS); no refresh tokens.
- No pagination; the UI purchases one unit per click (the API supports a quantity).
- Not deployed.

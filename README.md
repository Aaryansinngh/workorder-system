# AI-Powered Digital Work Order & Job Card Management System

Monorepo: `backend/` (Express + Prisma + PostgreSQL + Socket.io) and `frontend/` (React + Vite).
Built against the project SRS — see `Section 4` for the module list and `Appendix B` for the data model this schema implements.

## Status
- [x] Project scaffold, Prisma schema (all 6 entities + audit log)
- [x] Auth module: register (admin-only), login, JWT, role middleware (REQ-AUTH-1–7)
- [x] Work Order module: create (auto-generates Job Card), update, list/filter, rule-based priority score, real-time push, audit trail (REQ-WO-1–7, REQ-AI-P-1)
- [x] Equipment (supporting endpoint, needed before creating work orders)
- [ ] Job Card module
- [ ] Material Request module
- [ ] Inventory module
- [ ] Dashboard/Reporting module
- [ ] AI priority scoring (rule-based)
- [ ] Semantic search / automated reports (stretch)

## Local setup

### 1. Database
```bash
docker-compose up -d
```
This starts Postgres 16 on `localhost:5432` (user/pass: `postgres`/`postgres`, db: `workorder_db`).

### 2. Backend
```bash
cd backend
cp .env.example .env        # edit JWT_SECRET at minimum
npm install
npx prisma migrate dev --name init   # creates tables from schema.prisma
npm run dev                 # starts on http://localhost:4000
```

Create your first Admin account (one-time — this route locks itself after the first user exists):
```bash
curl -X POST http://localhost:4000/api/auth/bootstrap-admin \
  -H "Content-Type: application/json" \
  -d '{"name":"Admin","email":"admin@example.com","password":"changeme123"}'
```
All further users must be created by an Admin via `POST /api/auth/register` (send the Admin's JWT as `Authorization: Bearer <token>`).

### 3. Frontend
```bash
cd frontend
cp .env.example .env        # VITE_API_URL, defaults to localhost:4000/api
npm install
npm run dev                 # starts on http://localhost:5173
```

Log in at `http://localhost:5173/login` with the admin account you bootstrapped.

### Trying the Work Order API
With the Admin token from `/api/auth/login`, register a Supervisor and a Worker via
`POST /api/auth/register`, then as the Supervisor:
```bash
# 1. Register equipment (Supervisor/Admin only)
curl -X POST http://localhost:4000/api/equipment \
  -H "Authorization: Bearer <supervisor_token>" -H "Content-Type: application/json" \
  -d '{"name":"Pump A-12","location":"Building 3"}'

# 2. Create a work order (auto-generates its Job Card)
curl -X POST http://localhost:4000/api/work-orders \
  -H "Authorization: Bearer <supervisor_token>" -H "Content-Type: application/json" \
  -d '{"equipmentId":"<equipment_id>","assignedToId":"<worker_id>","taskDescription":"Replace seal","priority":"HIGH","deadline":"2026-08-10T12:00:00Z"}'

# 3. List work orders (Workers see only their own; other roles see all)
curl http://localhost:4000/api/work-orders -H "Authorization: Bearer <token>"
```

## Deployment

**Frontend → Vercel.** Import this repo, set the project root to `frontend/`, and add an environment variable `VITE_API_URL` pointing at your deployed backend (e.g. `https://your-backend.onrender.com/api`).

**Backend → Render or Railway (not Vercel).** Vercel's serverless functions can't hold the persistent WebSocket connections Socket.io needs for real-time job card/status updates (SRS Section 3.4). Render/Railway both run Node as a long-lived process and have a Postgres add-on:
1. Create a Postgres instance, copy its connection string into `DATABASE_URL`.
2. Create a Web Service pointing at `backend/`, build command `npm install && npx prisma generate`, start command `npx prisma migrate deploy && npm start`.
3. Set `JWT_SECRET` and `CLIENT_ORIGIN` (your Vercel URL) as environment variables.

## Repo structure
```
backend/
  prisma/schema.prisma   # data model — matches SRS Appendix B ER diagram
  src/
    config/prisma.js
    middleware/auth.js    # requireAuth, requireRole
    controllers/authController.js
    routes/auth.js
    server.js
frontend/
  src/
    api/client.js         # axios instance, attaches JWT
    context/AuthContext.jsx
    pages/Login.jsx, Dashboard.jsx
    components/ProtectedRoute.jsx
docker-compose.yml         # local Postgres
```

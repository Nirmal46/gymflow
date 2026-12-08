# GymFlow — Gym Management System

GymFlow is a full-stack, browser-based gym management application. The project uses **JavaScript throughout the application**: React + Vite for the web interface and Node.js + Express for the API. MySQL stores the application data. The former C terminal client has been removed; all day-to-day management is performed in the web application.

**Team:** Nirmal Basyal · Arjun Reshmi Magar · Bigya Mahat  
**Currency:** NPR (Nepalese rupees)

## Features

### Administrator
- Dashboard with member, membership, trainer, revenue, attendance and expiry metrics
- Create, view, update and deactivate member accounts
- Create and manage membership plans and renew memberships
- Record and review payments
- Record member check-ins and check-outs (active membership required)
- Create trainers and assign trainers to members
- Manage workout plans and member assignments
- Track fitness progress
- Manage gym equipment and maintenance records
- Review membership, payment, revenue and attendance reports

### Trainer
- View assigned members
- Create workout plans and assign them to members
- Record fitness progress
- Review assigned workout plans

### Member
- Register a member account and sign in
- View available membership plans and personal memberships
- View payment history
- View assigned workout plans
- Record and review personal fitness progress

Role-based API authorization prevents public registration from creating administrator or trainer accounts.

## Technology

| Layer | Technology |
|---|---|
| Frontend | JavaScript, React 18, Vite, Lucide React |
| Backend | JavaScript, Node.js 20+, Express |
| Authentication | JWT and bcrypt password hashing |
| Database | MySQL 8+ with InnoDB and foreign keys |

## Project structure

```text
gymflow/
├── database/
│   └── schema.sql
├── backend/
│   ├── src/
│   │   ├── server.js
│   │   ├── db.js
│   │   ├── middleware.js
│   │   └── seed.js
│   ├── .env.example
│   └── package.json
├── web/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

## Requirements

- Node.js 20 or later and npm
- MySQL 8.0 or later
- A modern browser

## Setup (macOS, Windows or Linux)

### 1. Create the database

Start MySQL, open a terminal in the project root, and import the schema:

```bash
mysql -u root -p < database/schema.sql
```

If the `mysql` command is not available, use MySQL Workbench or your preferred MySQL client to run `database/schema.sql`.

### 2. Configure the API

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and configure your local MySQL connection. Replace `JWT_SECRET` with a long, random secret. Do not commit `.env` or share it publicly.

```env
PORT=4000
NODE_ENV=development
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=gymflow
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
```

Install backend packages, create the sample records, and start the API:

```bash
npm install
npm run seed
npm run dev
```

The API runs at `http://localhost:4000`. Its health endpoint is `http://localhost:4000/api/health`.

### 3. Start the web application

Open a **second terminal** from the project root:

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. The frontend uses `http://localhost:4000/api` by default.

If your API runs at a different address, create `web/.env`:

```env
VITE_API_URL=http://localhost:4000/api
```

### 4. Build for production

From the `web/` directory:

```bash
npm run build
npm run preview
```

The optimized static frontend is generated in `web/dist`. Deploy that directory to a static host and deploy the Express API separately. Configure the API's `CLIENT_ORIGIN` to the exact frontend origin and use HTTPS in production.

## Demo accounts

Run `npm run seed` in `backend/` to create these local demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@gymflow.local` | `ChangeMe123!` |
| Trainer | `trainer@gymflow.local` | `ChangeMe123!` |
| Member | `member@gymflow.local` | `ChangeMe123!` |

These are development-only credentials. Change them before any shared or public deployment. Do not expose demo accounts or a seeded database to the public internet.

## API overview

All API routes use the `/api` prefix. Except for health, login and member registration, routes require `Authorization: Bearer <token>`.

| Feature | Routes | Access |
|---|---|---|
| Authentication | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/change-password` | Public login/register; authenticated profile/password |
| Dashboard | `GET /dashboard` | Authenticated |
| Members | `GET/POST /members`, `PUT/DELETE /members/:id` | Admin |
| Plans | `GET/POST /plans`, `PUT /plans/:id` | Authenticated read; admin write |
| Memberships | `GET/POST /memberships`, `POST /memberships/:id/renew` | Member reads own; admin manages |
| Payments | `GET/POST /payments` | Member own; admin all |
| Attendance | `GET /attendance`, `POST /attendance/check-in`, `POST /attendance/:id/check-out` | Admin |
| Trainers | `GET/POST /trainers`, `GET/POST /trainer-assignments` | Admin manages; role-filtered reads |
| Workouts | `GET/POST /workouts`, `POST /workouts/:id/assign` | Trainer/admin manage; member reads own |
| Progress | `GET/POST /progress` | Member own; trainer/admin can record |
| Equipment | `GET/POST /equipment`, `PUT /equipment/:id` | Admin |
| Maintenance | `GET/POST /maintenance` | Admin |
| Reports | `GET /reports` | Admin |

## Important implementation notes

- Passwords are hashed with bcrypt; passwords are never stored in plain text.
- Public registration always creates a member role.
- SQL queries use parameterized statements.
- Membership check-in validates that the member has an active membership and prevents a second open check-in on the same day.
- Member deactivation preserves historical records.
- The web application communicates with the API; it does not connect directly to MySQL.

## Before real-world deployment

This is a coursework/development baseline, not a certified production system. Before using it for a real gym:

1. Replace demo credentials and use a strong, unique JWT secret.
2. Create a dedicated least-privilege MySQL user; do not run the application as MySQL root.
3. Configure HTTPS, exact CORS origins, backups and tested restore procedures.
4. Add rate limiting, password reset/account recovery, audit logs and stronger session management.
5. Review payment/refund rules, receipts, taxes and any payment-gateway integration.
6. Add pagination and server-side filtering for large datasets.
7. Test all workflows, authorization rules, concurrency and database recovery with real gym policies.

## Team contribution

Suggested areas of ownership (adjust to match the actual sprint plan):

- **Nirmal Basyal:** member management, payments and integration
- **Arjun Reshmi Magar:** membership plans, renewals, trainers and equipment
- **Bigya Mahat:** attendance, workouts, fitness progress and reports

All team members should participate in database review, testing, documentation and the final demonstration.

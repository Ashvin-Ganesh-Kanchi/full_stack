# RailConnect India — Full-Stack Railway Ticket Booking Platform

A complete, responsive, full-stack Indian Railway ticket booking demonstration platform built with:

- **Frontend:** React 18, Tailwind CSS, React Router, Axios (zero-build UMD setup — runs immediately with no Node.js required!)
- **Backend:** Python Flask 3.1 REST API, JWT authentication (`PyJWT`), password hashing (`Werkzeug`), ReportLab PDF e-ticket generation, Razorpay test-mode integration (with built-in simulated payment fallback)
- **Database:** **Supabase (PostgreSQL)** with 12 normalized tables + atomic RPC functions (`SELECT ... FOR UPDATE` to prevent double-booking) and automatic local SQLite preview fallback when `.env` credentials are not yet set.

> **Disclaimer:** RailConnect India is a demonstration platform. All train schedules, fares, seat availability counts, payments, and PNR numbers are **simulated** and are NOT official Indian Railways / IRCTC records.

---

## Quick Start (Local Demo — Runs Immediately)

1. Install Python dependencies:
   ```powershell
   pip install -r requirements.txt
   ```
2. Start the server:
   ```powershell
   python app.py
   ```
3. Open **http://localhost:8080** in your browser.

---

## Connecting Your Supabase (PostgreSQL) Database

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run these three scripts **in order**:
   1. `database/supabase_schema.sql` — Creates all 12 normalized tables (`users`, `admins`, `stations`, `trains`, `train_routes`, `train_schedules`, `travel_classes`, `seat_availability`, `bookings`, `passengers`, `payments`, `cancellations`) plus `search_history`, `support_tickets`, and indexes.
   2. `database/supabase_rpc.sql` — Creates atomic PostgreSQL RPC functions (`confirm_booking_payment`, `cancel_booking_atomic`) using row-level locking.
   3. `database/supabase_seed.sql` — Seeds 34 Indian railway stations, 18 trains with routes & class fares, demo users, and a sample PNR (`9876543210`).
3. Copy `.env.example` to `.env` and fill in your Supabase credentials (**backend `service_role` key only — never expose it to the frontend**):
   ```env
   DB_MODE=supabase
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_KEY=your-service-role-key
   JWT_SECRET=a-long-random-secret
   ```
4. Restart `python app.py`. Visit `/api/health` to verify `"mode": "supabase"` and `"connected": true`.

### Optional Integrations (`.env`)
- **Razorpay Test Mode:** Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Without them, the built-in simulated gateway (UPI, Card, Net Banking, Wallet + failure simulation) is used automatically.
- **Email Confirmations:** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`. Without them, confirmation emails are safely simulated and logged.
- **Google Maps API:** Set `GOOGLE_MAPS_API_KEY` if desired.

---

## Demo Accounts & Sample PNRs

| Role | Email | Mobile | Password |
|---|---|---|---|
| Admin | `admin@railconnect.demo` | `9000000001` | `Admin@123` |
| Traveller | `priya@railconnect.demo` | `9876543210` | `User@123` |

Sample simulated PNRs: **`9876543210`** (Confirmed MAS→SBC), **`9123456789`** (Completed NDLS→MMCT), **`9456123789`** (Cancelled MAS→NDLS).

---

## Key REST API Endpoints

| Area | Method & Endpoint |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| Stations & Trains | `GET /api/stations?q=`, `GET /api/popular-routes`, `GET /api/trains/featured`, `GET /api/trains/list?q=`, `GET /api/trains/search`, `GET /api/trains/:ref`, `GET /api/trains/:ref/availability`, `POST /api/fare/calculate` |
| Bookings & PNR | `POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `GET /api/bookings/:id/ticket.pdf`, `POST /api/bookings/:id/email`, `GET /api/pnr/:pnr`, `GET /api/search-history` |
| Payments | `GET /api/payments/config`, `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/fail` |
| Admin (JWT Admin) | `GET /api/admin/analytics`, `GET/POST/PUT/DELETE /api/admin/trains`, `POST/PUT/DELETE /api/admin/stations`, `PUT /api/admin/fares/:trainId/:classCode`, `GET /api/admin/bookings?pnr=`, `GET/PUT /api/admin/cancellations` |
| Support | `GET /api/support/faqs`, `POST /api/support/contact` |

---

## Project Structure

```
3-fullstack-railway-vending/
├── app.py                     # Flask entry point & SPA server
├── config.py                  # Environment configuration
├── requirements.txt           # Python dependencies
├── .env.example               # Config template
├── Dockerfile & render.yaml   # Deployment configs
├── database/
│   ├── supabase_schema.sql    # 12 normalized tables + helpers + indexes
│   ├── supabase_rpc.sql       # Atomic booking & cancellation RPCs
│   └── supabase_seed.sql      # Indian Railways demo dataset
├── backend/
│   ├── db.py                  # Supabase primary + SQLite preview adapter
│   ├── auth.py                # Hashing, JWT & decorators
│   ├── seed_data.py           # Canonical demo dataset
│   ├── services/              # fare, payment, email_service, pdf_ticket
│   └── routes/                # auth, train, booking, payment, admin, support
└── public/
    ├── index.html             # React 18 + Tailwind + React Router + Axios
    ├── assets/css/styles.css  # Custom styles, animations & print layout
    └── js/                    # api, utils, context, components/, pages/, app.js
```

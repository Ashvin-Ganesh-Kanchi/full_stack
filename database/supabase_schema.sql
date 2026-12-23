-- =====================================================================
-- RailConnect India — Supabase (PostgreSQL) Normalized Database Schema
-- 12 Core Tables + Search History & Support Tickets
-- Run this first in the Supabase SQL Editor, then run supabase_rpc.sql
-- and supabase_seed.sql.
-- =====================================================================

-- Enable UUID helper if needed
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    user_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name      VARCHAR(120) NOT NULL,
    email          VARCHAR(160) NOT NULL UNIQUE,
    mobile         VARCHAR(20)  NOT NULL UNIQUE,
    dob            DATE,
    gender         VARCHAR(20)  CHECK (gender IN ('Male', 'Female', 'Other', 'Prefer not to say')),
    password_hash  TEXT         NOT NULL,
    role           VARCHAR(20)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    reset_token    VARCHAR(120),
    reset_expires  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Admins
CREATE TABLE IF NOT EXISTS admins (
    admin_id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT       NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
    employee_code  VARCHAR(40)  NOT NULL UNIQUE,
    department     VARCHAR(80)  NOT NULL DEFAULT 'Operations',
    permissions    JSONB        NOT NULL DEFAULT '["trains","stations","fares","bookings","analytics"]'::jsonb,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. Stations
CREATE TABLE IF NOT EXISTS stations (
    station_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    station_code   VARCHAR(10)  NOT NULL UNIQUE,
    station_name   VARCHAR(120) NOT NULL,
    city           VARCHAR(80)  NOT NULL,
    state          VARCHAR(80)  NOT NULL,
    zone           VARCHAR(40)  NOT NULL DEFAULT 'IR',
    platforms      INT          NOT NULL DEFAULT 6 CHECK (platforms > 0),
    latitude       DOUBLE PRECISION,
    longitude      DOUBLE PRECISION,
    is_major       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 4. Trains
CREATE TABLE IF NOT EXISTS trains (
    train_id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    train_number           VARCHAR(10)  NOT NULL UNIQUE,
    train_name             VARCHAR(140) NOT NULL,
    train_type             VARCHAR(40)  NOT NULL DEFAULT 'Superfast',
    source_station_id      BIGINT       NOT NULL REFERENCES stations(station_id),
    destination_station_id BIGINT       NOT NULL REFERENCES stations(station_id),
    departure_time         VARCHAR(8)   NOT NULL, -- HH:MM
    arrival_time           VARCHAR(8)   NOT NULL, -- HH:MM
    duration_minutes       INT          NOT NULL CHECK (duration_minutes > 0),
    distance_km            INT          NOT NULL CHECK (distance_km > 0),
    running_days           VARCHAR(40)  NOT NULL DEFAULT 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
    is_featured            BOOLEAN      NOT NULL DEFAULT FALSE,
    is_active              BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (source_station_id <> destination_station_id)
);

-- 5. Train_Routes (ordered stops including source and destination)
CREATE TABLE IF NOT EXISTS train_routes (
    route_id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    train_id                BIGINT     NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
    station_id              BIGINT     NOT NULL REFERENCES stations(station_id),
    stop_sequence           INT        NOT NULL CHECK (stop_sequence > 0),
    arrival_time            VARCHAR(8), -- NULL or '--' at origin
    departure_time          VARCHAR(8), -- NULL or '--' at destination
    halt_minutes            INT        NOT NULL DEFAULT 0 CHECK (halt_minutes >= 0),
    day_number              INT        NOT NULL DEFAULT 1 CHECK (day_number >= 1),
    distance_from_source_km INT        NOT NULL DEFAULT 0 CHECK (distance_from_source_km >= 0),
    platform_no             INT        NOT NULL DEFAULT 1,
    UNIQUE (train_id, stop_sequence),
    UNIQUE (train_id, station_id)
);

-- 6. Train_Schedules (date-specific running status & chart state)
CREATE TABLE IF NOT EXISTS train_schedules (
    schedule_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    train_id        BIGINT      NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
    journey_date    DATE        NOT NULL,
    status          VARCHAR(30) NOT NULL DEFAULT 'On Time'
                    CHECK (status IN ('On Time', 'Delayed', 'Cancelled', 'Rescheduled')),
    chart_prepared  BOOLEAN     NOT NULL DEFAULT FALSE,
    delay_minutes   INT         NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0),
    remarks         TEXT,
    UNIQUE (train_id, journey_date)
);

-- 7. Travel_Classes (per train class configuration & pricing)
CREATE TABLE IF NOT EXISTS travel_classes (
    class_id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    train_id            BIGINT        NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
    class_code          VARCHAR(4)    NOT NULL CHECK (class_code IN ('1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S')),
    class_name          VARCHAR(50)   NOT NULL,
    coach_prefix        VARCHAR(6)    NOT NULL,
    num_coaches         INT           NOT NULL DEFAULT 2 CHECK (num_coaches > 0),
    seats_per_coach     INT           NOT NULL DEFAULT 64 CHECK (seats_per_coach > 0),
    base_fare           NUMERIC(10,2) NOT NULL CHECK (base_fare >= 0),
    fare_per_km         NUMERIC(8,2)  NOT NULL DEFAULT 1.0 CHECK (fare_per_km >= 0),
    reservation_charge  NUMERIC(8,2)  NOT NULL DEFAULT 40.0,
    superfast_charge    NUMERIC(8,2)  NOT NULL DEFAULT 30.0,
    gst_percent         NUMERIC(5,2)  NOT NULL DEFAULT 5.0,
    has_rac             BOOLEAN       NOT NULL DEFAULT TRUE,
    UNIQUE (train_id, class_code)
);

-- 8. Seat_Availability (date + train + class inventory)
CREATE TABLE IF NOT EXISTS seat_availability (
    availability_id  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    train_id         BIGINT      NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
    class_code       VARCHAR(4)  NOT NULL CHECK (class_code IN ('1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S')),
    journey_date     DATE        NOT NULL,
    total_seats      INT         NOT NULL CHECK (total_seats >= 0),
    available_seats  INT         NOT NULL CHECK (available_seats >= 0),
    rac_seats        INT         NOT NULL DEFAULT 0 CHECK (rac_seats >= 0),
    waitlist_count   INT         NOT NULL DEFAULT 0 CHECK (waitlist_count >= 0),
    status           VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE'
                     CHECK (status IN ('AVAILABLE', 'LIMITED', 'RAC', 'WL', 'NOT_AVAILABLE')),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (train_id, class_code, journey_date)
);

-- 9. Bookings
CREATE TABLE IF NOT EXISTS bookings (
    booking_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_ref             VARCHAR(32)   NOT NULL UNIQUE,
    pnr_number              VARCHAR(16)   NOT NULL UNIQUE,
    user_id                 BIGINT        NOT NULL REFERENCES users(user_id),
    train_id                BIGINT        NOT NULL REFERENCES trains(train_id),
    from_station_id         BIGINT        NOT NULL REFERENCES stations(station_id),
    to_station_id           BIGINT        NOT NULL REFERENCES stations(station_id),
    journey_date            DATE          NOT NULL,
    class_code              VARCHAR(4)    NOT NULL CHECK (class_code IN ('1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S')),
    quota                   VARCHAR(24)   NOT NULL DEFAULT 'General'
                            CHECK (quota IN ('General', 'Tatkal', 'Ladies', 'Senior Citizen')),
    num_passengers          INT           NOT NULL CHECK (num_passengers BETWEEN 1 AND 6),
    base_fare_total         NUMERIC(10,2) NOT NULL DEFAULT 0,
    reservation_charge_total NUMERIC(10,2) NOT NULL DEFAULT 0,
    superfast_charge_total  NUMERIC(10,2) NOT NULL DEFAULT 0,
    quota_charge_total      NUMERIC(10,2) NOT NULL DEFAULT 0,
    tax_amount              NUMERIC(10,2) NOT NULL DEFAULT 0,
    discount_amount         NUMERIC(10,2) NOT NULL DEFAULT 0,
    total_amount            NUMERIC(10,2) NOT NULL DEFAULT 0,
    booking_status          VARCHAR(24)   NOT NULL DEFAULT 'PENDING_PAYMENT'
                            CHECK (booking_status IN ('PENDING_PAYMENT', 'CONFIRMED', 'RAC', 'WAITLISTED', 'CANCELLED', 'FAILED', 'COMPLETED')),
    payment_status          VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                            CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    chart_status            VARCHAR(40)   NOT NULL DEFAULT 'Chart Not Prepared',
    is_demo                 BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- 10. Passengers
CREATE TABLE IF NOT EXISTS passengers (
    passenger_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id        BIGINT        NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    name              VARCHAR(120)  NOT NULL,
    age               INT           NOT NULL CHECK (age BETWEEN 1 AND 120),
    gender            VARCHAR(20)   NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
    berth_preference  VARCHAR(24)   NOT NULL DEFAULT 'No Preference',
    is_senior_citizen BOOLEAN       NOT NULL DEFAULT FALSE,
    assigned_coach    VARCHAR(10),
    assigned_berth    VARCHAR(12),
    berth_type        VARCHAR(20),
    current_status    VARCHAR(30)   NOT NULL DEFAULT 'PENDING',
    fare_share        NUMERIC(10,2) NOT NULL DEFAULT 0
);

-- 11. Payments
CREATE TABLE IF NOT EXISTS payments (
    payment_id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id         BIGINT        NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    user_id            BIGINT        NOT NULL REFERENCES users(user_id),
    gateway            VARCHAR(24)   NOT NULL DEFAULT 'simulated', -- 'razorpay' | 'simulated'
    order_id           VARCHAR(80)   NOT NULL UNIQUE,
    gateway_payment_id VARCHAR(80),
    gateway_signature  TEXT,
    payment_method     VARCHAR(40), -- UPI, Credit Card, Debit Card, Net Banking, Wallet
    amount             NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    currency           VARCHAR(8)    NOT NULL DEFAULT 'INR',
    status             VARCHAR(20)   NOT NULL DEFAULT 'CREATED'
                       CHECK (status IN ('CREATED', 'PAID', 'FAILED', 'REFUNDED')),
    idempotency_key    VARCHAR(100)  NOT NULL UNIQUE,
    failure_reason     TEXT,
    raw_response       JSONB,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- 12. Cancellations
CREATE TABLE IF NOT EXISTS cancellations (
    cancellation_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id          BIGINT        NOT NULL UNIQUE REFERENCES bookings(booking_id) ON DELETE CASCADE,
    user_id             BIGINT        NOT NULL REFERENCES users(user_id),
    reason              TEXT,
    cancellation_charge NUMERIC(10,2) NOT NULL DEFAULT 0,
    refund_amount       NUMERIC(10,2) NOT NULL DEFAULT 0,
    status              VARCHAR(24)   NOT NULL DEFAULT 'PROCESSED'
                        CHECK (status IN ('REQUESTED', 'APPROVED', 'PROCESSED', 'REJECTED')),
    admin_remarks       TEXT,
    cancelled_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    processed_at        TIMESTAMPTZ
);

-- Helpful supplementary tables for Search History & Support Contact
CREATE TABLE IF NOT EXISTS search_history (
    history_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    from_code      VARCHAR(10) NOT NULL,
    to_code        VARCHAR(10) NOT NULL,
    journey_date   DATE        NOT NULL,
    class_code     VARCHAR(8),
    quota          VARCHAR(24),
    passengers     INT         NOT NULL DEFAULT 1,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_tickets (
    ticket_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL,
    mobile      VARCHAR(20),
    subject     VARCHAR(160) NOT NULL,
    message     TEXT         NOT NULL,
    status      VARCHAR(24)  NOT NULL DEFAULT 'OPEN',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Indexes for fast searching and joins
CREATE INDEX IF NOT EXISTS idx_stations_code ON stations(station_code);
CREATE INDEX IF NOT EXISTS idx_stations_city ON stations(city);
CREATE INDEX IF NOT EXISTS idx_train_routes_train ON train_routes(train_id, stop_sequence);
CREATE INDEX IF NOT EXISTS idx_train_routes_station ON train_routes(station_id);
CREATE INDEX IF NOT EXISTS idx_travel_classes_train ON travel_classes(train_id);
CREATE INDEX IF NOT EXISTS idx_seat_avail_lookup ON seat_availability(train_id, class_code, journey_date);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_pnr ON bookings(pnr_number);
CREATE INDEX IF NOT EXISTS idx_bookings_train_date ON bookings(train_id, journey_date);
CREATE INDEX IF NOT EXISTS idx_passengers_booking ON passengers(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id, created_at DESC);

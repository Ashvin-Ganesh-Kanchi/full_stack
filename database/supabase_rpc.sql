-- =====================================================================
-- RailConnect India — Supabase Atomic Transaction RPC Functions
-- Prevents double-booking and race conditions via SELECT ... FOR UPDATE.
-- Run this AFTER supabase_schema.sql in the Supabase SQL Editor.
-- =====================================================================

-- Helper: recompute availability status label
CREATE OR REPLACE FUNCTION _compute_avail_status(
    p_available INT,
    p_rac INT,
    p_waitlist INT,
    p_has_rac BOOLEAN
) RETURNS VARCHAR AS $$
BEGIN
    IF p_available > 15 THEN
        RETURN 'AVAILABLE';
    ELSIF p_available > 0 THEN
        RETURN 'LIMITED';
    ELSIF p_has_rac AND p_rac > 0 THEN
        RETURN 'RAC';
    ELSIF p_waitlist < 60 THEN
        RETURN 'WL';
    ELSE
        RETURN 'NOT_AVAILABLE';
    END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Atomically finalize payment + allocate seats + assign coach/berths
CREATE OR REPLACE FUNCTION confirm_booking_payment(
    p_booking_id BIGINT,
    p_order_id VARCHAR,
    p_gateway_payment_id VARCHAR,
    p_gateway_signature TEXT,
    p_payment_method VARCHAR,
    p_raw_response JSONB DEFAULT '{}'::jsonb
) RETURNS JSONB AS $$
DECLARE
    v_booking bookings%ROWTYPE;
    v_payment payments%ROWTYPE;
    v_class   travel_classes%ROWTYPE;
    v_avail   seat_availability%ROWTYPE;
    v_pax     RECORD;
    v_idx     INT := 0;
    v_coach   VARCHAR(10);
    v_berth   VARCHAR(12);
    v_btype   VARCHAR(20);
    v_pstatus VARCHAR(30);
    v_bstatus VARCHAR(24);
    v_seat_no INT;
    v_new_avail INT;
    v_new_rac   INT;
    v_new_wl    INT;
BEGIN
    -- Lock booking row
    SELECT * INTO v_booking FROM bookings WHERE booking_id = p_booking_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Booking not found';
    END IF;

    -- Idempotency: if already paid/confirmed, return immediately
    IF v_booking.payment_status = 'PAID' AND v_booking.booking_status IN ('CONFIRMED', 'RAC', 'WAITLISTED') THEN
        RETURN jsonb_build_object(
            'already_processed', TRUE,
            'booking_id', v_booking.booking_id,
            'pnr_number', v_booking.pnr_number,
            'booking_status', v_booking.booking_status
        );
    END IF;

    SELECT * INTO v_payment FROM payments WHERE order_id = p_order_id AND booking_id = p_booking_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment order not found';
    END IF;

    SELECT * INTO v_class FROM travel_classes
    WHERE train_id = v_booking.train_id AND class_code = v_booking.class_code;

    -- Ensure availability row exists and lock it
    INSERT INTO seat_availability (train_id, class_code, journey_date, total_seats, available_seats, rac_seats, waitlist_count, status)
    VALUES (
        v_booking.train_id,
        v_booking.class_code,
        v_booking.journey_date,
        GREATEST(1, COALESCE(v_class.num_coaches, 2) * COALESCE(v_class.seats_per_coach, 64)),
        GREATEST(1, COALESCE(v_class.num_coaches, 2) * COALESCE(v_class.seats_per_coach, 64) / 2),
        CASE WHEN COALESCE(v_class.has_rac, TRUE) THEN 12 ELSE 0 END,
        0,
        'AVAILABLE'
    )
    ON CONFLICT (train_id, class_code, journey_date) DO NOTHING;

    SELECT * INTO v_avail FROM seat_availability
    WHERE train_id = v_booking.train_id
      AND class_code = v_booking.class_code
      AND journey_date = v_booking.journey_date
    FOR UPDATE;

    v_new_avail := v_avail.available_seats;
    v_new_rac   := v_avail.rac_seats;
    v_new_wl    := v_avail.waitlist_count;
    v_bstatus   := 'CONFIRMED';

    FOR v_pax IN
        SELECT * FROM passengers WHERE booking_id = p_booking_id ORDER BY passenger_id ASC
    LOOP
        v_idx := v_idx + 1;
        IF v_new_avail > 0 THEN
            v_new_avail := v_new_avail - 1;
            v_seat_no := GREATEST(1, (v_avail.total_seats - v_new_avail));
            v_coach := COALESCE(v_class.coach_prefix, 'B') || (1 + ((v_seat_no - 1) / GREATEST(1, COALESCE(v_class.seats_per_coach, 64))));
            v_berth := (1 + ((v_seat_no - 1) % GREATEST(1, COALESCE(v_class.seats_per_coach, 64))))::text;
            v_btype := CASE WHEN v_pax.berth_preference <> 'No Preference' THEN v_pax.berth_preference ELSE 'Lower Berth' END;
            v_pstatus := 'CNF/' || v_coach || '/' || v_berth;
        ELSIF COALESCE(v_class.has_rac, TRUE) AND v_new_rac > 0 THEN
            v_new_rac := v_new_rac - 1;
            v_coach := COALESCE(v_class.coach_prefix, 'S') || '1';
            v_berth := 'RAC-' || (12 - v_new_rac);
            v_btype := 'Side Lower';
            v_pstatus := 'RAC/' || (12 - v_new_rac);
            v_bstatus := 'RAC';
        ELSE
            v_new_wl := v_new_wl + 1;
            v_coach := 'WL';
            v_berth := 'WL-' || v_new_wl;
            v_btype := 'Waitlist';
            v_pstatus := 'GNWL/' || v_new_wl;
            v_bstatus := 'WAITLISTED';
        END IF;

        UPDATE passengers
        SET assigned_coach = v_coach,
            assigned_berth = v_berth,
            berth_type = v_btype,
            current_status = v_pstatus
        WHERE passenger_id = v_pax.passenger_id;
    END LOOP;

    UPDATE seat_availability
    SET available_seats = v_new_avail,
        rac_seats = v_new_rac,
        waitlist_count = v_new_wl,
        status = _compute_avail_status(v_new_avail, v_new_rac, v_new_wl, COALESCE(v_class.has_rac, TRUE)),
        updated_at = NOW()
    WHERE availability_id = v_avail.availability_id;

    UPDATE payments
    SET gateway_payment_id = p_gateway_payment_id,
        gateway_signature = p_gateway_signature,
        payment_method = p_payment_method,
        status = 'PAID',
        raw_response = p_raw_response,
        updated_at = NOW()
    WHERE payment_id = v_payment.payment_id;

    UPDATE bookings
    SET booking_status = v_bstatus,
        payment_status = 'PAID',
        updated_at = NOW()
    WHERE booking_id = p_booking_id;

    RETURN jsonb_build_object(
        'already_processed', FALSE,
        'booking_id', v_booking.booking_id,
        'pnr_number', v_booking.pnr_number,
        'booking_status', v_bstatus,
        'remaining_seats', v_new_avail
    );
END;
$$ LANGUAGE plpgsql;

-- Atomically cancel a booking and restore inventory
CREATE OR REPLACE FUNCTION cancel_booking_atomic(
    p_booking_id BIGINT,
    p_user_id BIGINT,
    p_reason TEXT,
    p_cancellation_charge NUMERIC,
    p_refund_amount NUMERIC
) RETURNS JSONB AS $$
DECLARE
    v_booking bookings%ROWTYPE;
    v_avail   seat_availability%ROWTYPE;
    v_class   travel_classes%ROWTYPE;
    v_cnf_cnt INT := 0;
BEGIN
    SELECT * INTO v_booking FROM bookings WHERE booking_id = p_booking_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Booking not found';
    END IF;
    IF v_booking.booking_status = 'CANCELLED' THEN
        RAISE EXCEPTION 'Booking is already cancelled';
    END IF;

    SELECT COUNT(*) INTO v_cnf_cnt
    FROM passengers
    WHERE booking_id = p_booking_id AND current_status LIKE 'CNF/%';

    UPDATE bookings
    SET booking_status = 'CANCELLED',
        payment_status = CASE WHEN payment_status = 'PAID' THEN 'REFUNDED' ELSE payment_status END,
        updated_at = NOW()
    WHERE booking_id = p_booking_id;

    UPDATE passengers
    SET current_status = 'CAN'
    WHERE booking_id = p_booking_id;

    UPDATE payments
    SET status = CASE WHEN status = 'PAID' THEN 'REFUNDED' ELSE status END,
        updated_at = NOW()
    WHERE booking_id = p_booking_id;

    IF v_cnf_cnt > 0 THEN
        SELECT * INTO v_class FROM travel_classes
        WHERE train_id = v_booking.train_id AND class_code = v_booking.class_code;

        SELECT * INTO v_avail FROM seat_availability
        WHERE train_id = v_booking.train_id
          AND class_code = v_booking.class_code
          AND journey_date = v_booking.journey_date
        FOR UPDATE;

        IF FOUND THEN
            UPDATE seat_availability
            SET available_seats = LEAST(total_seats, available_seats + v_cnf_cnt),
                status = _compute_avail_status(
                    LEAST(total_seats, available_seats + v_cnf_cnt),
                    rac_seats, waitlist_count, COALESCE(v_class.has_rac, TRUE)
                ),
                updated_at = NOW()
            WHERE availability_id = v_avail.availability_id;
        END IF;
    END IF;

    INSERT INTO cancellations (booking_id, user_id, reason, cancellation_charge, refund_amount, status, processed_at)
    VALUES (p_booking_id, p_user_id, p_reason, p_cancellation_charge, p_refund_amount, 'PROCESSED', NOW())
    ON CONFLICT (booking_id) DO NOTHING;

    RETURN jsonb_build_object(
        'booking_id', p_booking_id,
        'status', 'CANCELLED',
        'restored_seats', v_cnf_cnt,
        'refund_amount', p_refund_amount,
        'cancellation_charge', p_cancellation_charge
    );
END;
$$ LANGUAGE plpgsql;

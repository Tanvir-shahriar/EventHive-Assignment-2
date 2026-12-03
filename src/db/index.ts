import { pool } from './pool.js';

export { pool };

const createSchemaQuery = `
    -- Keep simultaneous app starts from updating the schema at the same time.
    SELECT pg_advisory_xact_lock(hashtext('eventhive:init-schema'));

    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL CHECK (TRIM(name) <> ''),
        email TEXT NOT NULL UNIQUE CHECK (TRIM(email) <> ''),
        password TEXT NOT NULL CHECK (password <> ''),
        role TEXT NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL CHECK (TRIM(title) <> ''),
        description TEXT NOT NULL CHECK (TRIM(description) <> ''),
        category TEXT NOT NULL CHECK (TRIM(category) <> ''),
        date TIMESTAMPTZ NOT NULL,
        location TEXT NOT NULL CHECK (TRIM(location) <> ''),
        total_seats INT NOT NULL CHECK (total_seats > 0),
        available_seats INT NOT NULL CHECK (available_seats BETWEEN 0 AND total_seats),
        price NUMERIC(1000, 2) NOT NULL CHECK (price >= 0 AND price <> CAST('NaN' AS NUMERIC)),
        organizer_id INT NOT NULL REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INT NOT NULL REFERENCES users(id),
        tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(1000, 2) NOT NULL CHECK (total_price >= 0 AND total_price <> CAST('NaN' AS NUMERIC)),
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS bookings_event_status_idx ON bookings (event_id, status);
    CREATE INDEX IF NOT EXISTS bookings_attendee_created_idx ON bookings (attendee_id, created_at DESC, id DESC);

    -- Block event deletion while confirmed bookings exist.
    CREATE OR REPLACE FUNCTION prevent_confirmed_event_deletion()
    RETURNS trigger AS $$
    BEGIN
        IF EXISTS (
            SELECT id FROM bookings
            WHERE event_id = OLD.id AND status = 'confirmed'
        ) THEN
            RAISE check_violation USING MESSAGE = 'Cannot delete an event with confirmed bookings';
        END IF;
        RETURN OLD;
    END;
    $$ LANGUAGE plpgsql;

    CREATE OR REPLACE TRIGGER events_protect_confirmed_bookings
        BEFORE DELETE ON events
        FOR EACH ROW EXECUTE FUNCTION prevent_confirmed_event_deletion();
`;

export const initDB = async () => {
    await pool.query(createSchemaQuery);
    console.log('Database connected successfully');
};

let initialized = false;
let initializing: Promise<void> | undefined;

export const ensureDB = async () => {
    if (initialized) return;

    initializing ??= initDB()
        .then(() => {
            initialized = true;
        })
        .finally(() => {
            initializing = undefined;
        });

    await initializing;
};

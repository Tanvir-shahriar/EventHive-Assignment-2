import { Pool, type PoolClient } from 'pg';
import config from '../config/index.js';

export const pool = new Pool({
    connectionString: config.connectionString
});

pool.on('error', (error) => {
    console.error('Idle database connection error:', error.message);
});

// A transaction uses the same database connection for every query.
export const withTransaction = async <T>(runQueries: (client: PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    let rollbackFailed = false;

    try {
        await client.query('BEGIN');
        const result = await runQueries(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch (rollbackError) {
            rollbackFailed = true;
            console.error('Could not roll back transaction:', rollbackError);
        }

        throw error;
    } finally {
        // Return the connection to the pool, or discard it if rollback failed.
        client.release(rollbackFailed);
    }
};

export const initDB = async () => {
    await withTransaction((client) => client.query(createSchemaQuery));
    console.log('Database connected successfully');
};

let initPromise: Promise<void> | null = null;

export const ensureDB = () => {
    if (!initPromise) {
        initPromise = initDB().catch((error) => {
            initPromise = null;
            throw error;
        });
    }

    return initPromise;
};

const createSchemaQuery = `
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL CHECK (btrim(name) <> ''),
        email TEXT NOT NULL UNIQUE CHECK (btrim(email) <> ''),
        password TEXT NOT NULL CHECK (password <> ''),
        role TEXT NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL CHECK (btrim(title) <> ''),
        description TEXT NOT NULL CHECK (btrim(description) <> ''),
        category TEXT NOT NULL CHECK (btrim(category) <> ''),
        date TIMESTAMPTZ NOT NULL,
        location TEXT NOT NULL CHECK (btrim(location) <> ''),
        total_seats INT NOT NULL CHECK (total_seats > 0),
        available_seats INT NOT NULL CHECK (available_seats BETWEEN 0 AND total_seats),
        price NUMERIC(1000, 2) NOT NULL CHECK (price >= 0 AND price <> 'NaN'::numeric),
        organizer_id INT NOT NULL REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INT NOT NULL REFERENCES users(id),
        tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(1000, 2) NOT NULL CHECK (total_price >= 0 AND total_price <> 'NaN'::numeric),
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
        IF EXISTS (SELECT 1 FROM bookings WHERE event_id = OLD.id AND status = 'confirmed') THEN
            RAISE check_violation USING MESSAGE = 'Cannot delete an event with confirmed bookings';
        END IF;
        RETURN OLD;
    END;
    $$ LANGUAGE plpgsql;

    CREATE OR REPLACE TRIGGER events_protect_confirmed_bookings
        BEFORE DELETE ON events
        FOR EACH ROW EXECUTE FUNCTION prevent_confirmed_event_deletion();
`;

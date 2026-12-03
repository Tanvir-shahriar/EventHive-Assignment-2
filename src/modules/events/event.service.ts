import type { PoolClient } from 'pg';
import { pool, withTransaction } from '../../db/index.js';
import { USER_ROLE, type IAuthUser } from '../../types/index.js';
import AppError from '../../utils/AppError.js';
import type { IEvent, IEventDetails, IEventInput } from './event.interface.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const createEvent = async (body: unknown, organizerId: number) => {
    const { title, description, category, date, location, total_seats, price } = readEventFields(body, 'create');

    // Use total_seats for both seat counts when the event is created.
    const result = await pool.query<IEvent>(`
        INSERT INTO events (
            title, description, category, date, location,
            total_seats, available_seats, price, organizer_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
        RETURNING *
    `, [title, description, category, date, location, total_seats, price, organizerId]);

    return result.rows[0]!;
};

const getAllEvents = async (search?: unknown) => {
    if (search !== undefined && (typeof search !== 'string' || search.includes('\0'))) {
        throw invalidEventField('search', 'Must be a search string');
    }

    // Treat any % or _ typed by the user as part of the search text.
    const pattern = search === undefined ? null : `%${search.replace(/([!%_])/g, '!$1')}%`;
    const result = await pool.query<IEvent>(`
        SELECT * FROM events
        WHERE $1::text IS NULL
            OR title ILIKE $1 ESCAPE '!'
            OR description ILIKE $1 ESCAPE '!'
        ORDER BY created_at DESC, id DESC
    `, [pattern]);

    return result.rows;
};

const getSingleEvent = async (eventId: unknown) => {
    const id = readEventId(eventId);

    // Join the organizer account and include its public fields in one object.
    const result = await pool.query<IEventDetails>(`
        SELECT events.*, json_build_object(
            'id', users.id,
            'name', users.name,
            'email', users.email
        ) AS organizer
        FROM events
        JOIN users ON users.id = events.organizer_id
        WHERE events.id = $1
    `, [id]);

    const event = result.rows[0];
    if (!event) {
        throw new AppError(404, 'Event not found');
    }

    return event;
};

const updateSingleEvent = async (eventId: unknown, body: unknown, user: IAuthUser) => {
    const id = readEventId(eventId);
    return withTransaction(async (client) => {
        await lockOwnedEvent(client, id, user);
        const { title, description, category, date, location, total_seats, price } = readEventFields(body, 'update');

        let availableSeats: number | null = null;
        if (total_seats !== undefined) {
            availableSeats = await calculateAvailableSeats(client, id, total_seats);
        }

        // Missing fields use NULL so COALESCE keeps their current values.
        const result = await client.query<IEvent>(`
            UPDATE events
            SET title = COALESCE($1, title),
                description = COALESCE($2, description),
                category = COALESCE($3, category),
                date = COALESCE($4, date),
                location = COALESCE($5, location),
                total_seats = COALESCE($6, total_seats),
                price = COALESCE($7, price),
                available_seats = COALESCE($8, available_seats),
                updated_at = clock_timestamp()
            WHERE id = $9
            RETURNING *
        `, [
            title ?? null,
            description ?? null,
            category ?? null,
            date ?? null,
            location ?? null,
            total_seats ?? null,
            price ?? null,
            availableSeats,
            id
        ]);

        return result.rows[0]!;
    });
};

const deleteEvent = async (eventId: unknown, user: IAuthUser) => {
    const id = readEventId(eventId);
    await withTransaction(async (client) => {
        await lockOwnedEvent(client, id, user);

        const confirmedBooking = await client.query(`
            SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1
        `, [id]);
        if (confirmedBooking.rows.length > 0) {
            throw new AppError(400, 'Events with confirmed bookings cannot be deleted');
        }

        // Deleting the event also removes its cancelled bookings through the foreign key.
        await client.query('DELETE FROM events WHERE id = $1', [id]);
    });
};

const readEventFields = (body: unknown, action: 'create' | 'update') => {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw invalidEventField('body', 'Must be a JSON object');
    }

    const input = body as Record<string, unknown>;
    const shouldRead = (field: keyof IEventInput) => action === 'create' || Object.hasOwn(input, field);
    const fields = {
        title: shouldRead('title') ? readEventText('title', input.title) : undefined,
        description: shouldRead('description') ? readEventText('description', input.description) : undefined,
        category: shouldRead('category') ? readEventText('category', input.category) : undefined,
        date: shouldRead('date') ? normalizeEventDate(input.date) : undefined,
        location: shouldRead('location') ? readEventText('location', input.location) : undefined,
        total_seats: shouldRead('total_seats') ? readTotalSeats(input.total_seats) : undefined,
        price: shouldRead('price') ? readPrice(input.price) : undefined
    };

    if (Object.values(fields).every((value) => value === undefined)) {
        throw invalidEventField('body', 'Provide at least one updatable event field');
    }

    return fields;
};

const readEventText = (field: string, value: unknown) => {
    if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
        throw invalidEventField(field, 'Must be a non-empty string without null characters');
    }

    return value;
};

const normalizeEventDate = (value: unknown) => {
    if (typeof value !== 'string' || value.includes('\0')) {
        throw invalidEventField('date', 'Must be a valid ISO date');
    }

    const date = new Date(value);
    const calendarDate = value.slice(0, 10);
    const midnight = new Date(`${calendarDate}T00:00:00.000Z`);

    // JavaScript can roll impossible calendar dates into the next month.
    const validCalendarDate = Number.isFinite(midnight.getTime()) && midnight.toISOString().slice(0, 10) === calendarDate;
    if (!validCalendarDate || !Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1) {
        throw invalidEventField('date', 'Must be a valid ISO date');
    }

    return date.toISOString();
};

const readTotalSeats = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_POSTGRES_INTEGER) {
        throw invalidEventField('total_seats', `Must be an integer between 1 and ${MAX_POSTGRES_INTEGER}`);
    }

    return value;
};

const readPrice = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw invalidEventField('price', 'Must be a number greater than or equal to 0');
    }
    if (Number(value.toFixed(2)) !== value) {
        throw invalidEventField('price', 'Must have at most 2 decimal places');
    }

    return value;
};

const readEventId = (param: unknown) => {
    const hasOnlyDigits = typeof param === 'string' && /^\d+$/.test(param);
    if (hasOnlyDigits) {
        const id = Number(param);
        if (id >= 1 && id <= MAX_POSTGRES_INTEGER) {
            return id;
        }
    }

    throw invalidEventField('id', 'Must be a positive event ID');
};

const lockOwnedEvent = async (client: PoolClient, id: number, user: IAuthUser) => {
    // Hold the event row while checking ownership or changing seat counts.
    const result = await client.query<{ organizer_id: number }>(
        'SELECT organizer_id FROM events WHERE id = $1 FOR UPDATE',
        [id]
    );

    const event = result.rows[0];
    if (!event) {
        throw new AppError(404, 'Event not found');
    }
    if (user.role !== USER_ROLE.organizer || event.organizer_id !== user.id) {
        throw new AppError(403, 'Only the event organizer can manage this event');
    }
};

const calculateAvailableSeats = async (client: PoolClient, eventId: number, totalSeats: number) => {
    const result = await client.query<{ sold: number }>(`
        SELECT COALESCE(SUM(tickets_booked), 0)::integer AS sold
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
    `, [eventId]);

    const availableSeats = totalSeats - result.rows[0]!.sold;
    if (availableSeats < 0) {
        throw new AppError(400, 'Total seats cannot be lower than the number of tickets already sold');
    }

    return availableSeats;
};

const invalidEventField = (field: string, message: string) => {
    return new AppError(400, 'Validation Error', [{ field, message }]);
};

export const eventService = {
    createEvent,
    getAllEvents,
    getSingleEvent,
    updateSingleEvent,
    deleteEvent
};

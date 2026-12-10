import { pool } from '../../db/index.js';
import type { IAuthUser } from '../../types/index.js';
import AppError from '../../utils/AppError.js';
import type { IEvent, payload } from './event.interface.js';

const createEvent = async (
    payload: payload,
    organizerId: number
) => {
    const { title, description, category, date, location, total_seats, price } = payload;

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

const getAllEvents = async () => {
    const result = await pool.query<IEvent>('SELECT * FROM events ORDER BY created_at DESC, id DESC');

    return result.rows;
};

const getSingleEvent = async (id: number) => {
    const result = await pool.query<IEvent & {
        organizer_name: string;
        organizer_email: string;
    }>(`
        SELECT events.*, users.name AS organizer_name, users.email AS organizer_email
        FROM events
        JOIN users ON users.id = events.organizer_id
        WHERE events.id = $1
    `, [id]);

    const row = result.rows[0];
    if (!row) {
        throw new AppError(404, 'Event not found');
    }

    const { organizer_name, organizer_email, ...event } = row;
    return {
        ...event,
        organizer: { id: event.organizer_id, name: organizer_name, email: organizer_email }
    };
};

const updateSingleEvent = async (id: number, payload: Partial<Parameters<typeof createEvent>[0]>, user: IAuthUser) => {
    const { title, description, category, date, location, total_seats, price } = payload;
    const client = await pool.connect();
    let discardClient = false;

    try {
        await client.query('BEGIN');
        const eventResult = await client.query<{ organizer_id: number }>(
            'SELECT organizer_id FROM events WHERE id = $1 FOR UPDATE',
            [id]
        );
        requireEventOwner(eventResult.rows[0], user);

        let availableSeats: number | null = null;
        if (total_seats !== undefined) {
            const tickets = await client.query<{ sold: string | null }>(`
                SELECT SUM(tickets_booked) AS sold
                FROM bookings
                WHERE event_id = $1 AND status = 'confirmed'
            `, [id]);

            const sold = Number(tickets.rows[0]?.sold ?? 0);
            availableSeats = total_seats - sold;
            if (availableSeats < 0) {
                throw new AppError(400, 'Total seats cannot be lower than the number of tickets already sold');
            }
        }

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

        await client.query('COMMIT');
        return result.rows[0]!;
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {
            discardClient = true;
        });
        throw error;
    } finally {
        client.release(discardClient);
    }
};

const checkEventOwner = async (id: number, user: IAuthUser) => {
    const result = await pool.query<{ organizer_id: number }>(
        'SELECT organizer_id FROM events WHERE id = $1',
        [id]
    );

    requireEventOwner(result.rows[0], user);
};

const deleteEvent = async (id: number, user: IAuthUser) => {
    await checkEventOwner(id, user);

    try {
        const result = await pool.query('DELETE FROM events WHERE id = $1 AND organizer_id = $2', [id, user.id]);
        if (!result.rowCount) {
            throw new AppError(404, 'Event not found');
        }
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === '23514' &&
            error.message === 'Cannot delete an event with confirmed bookings') {
            throw new AppError(400, 'Events with confirmed bookings cannot be deleted');
        }
        throw error;
    }
};

const requireEventOwner = (event: { organizer_id: number } | undefined, user: IAuthUser) => {
    if (!event) {
        throw new AppError(404, 'Event not found');
    }
    if (user.role !== 'organizer' || event.organizer_id !== user.id) {
        throw new AppError(403, 'Only the event organizer can manage this event');
    }
};

export const eventService = {
    createEvent,
    getAllEvents,
    getSingleEvent,
    updateSingleEvent,
    deleteEvent,
    checkEventOwner
};

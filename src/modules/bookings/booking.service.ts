import { pool } from '../../db/index.js';
import AppError from '../../utils/AppError.js';
import type { IBooking } from './booking.interface.js';

const createBooking = async (payload: { event_id: number; tickets_booked: number }, attendeeId: number) => {
    const { event_id, tickets_booked } = payload;
    const client = await pool.connect();
    let committed = false;

    try {
        await client.query('BEGIN');

        // Lock the event so only one request can change its seats at a time.
        const eventResult = await client.query<{
            organizer_id: number;
            date: Date;
            available_seats: number;
            price: string;
        }>(`
            SELECT organizer_id, date, available_seats, price
            FROM events
            WHERE id = $1
            FOR UPDATE
        `, [event_id]);
        const event = eventResult.rows[0];

        if (!event) {
            throw new AppError(404, 'Event not found');
        }
        if (event.organizer_id === attendeeId) {
            throw new AppError(403, 'Organizers cannot book tickets for their own events');
        }
        if (event.date.getTime() <= Date.now()) {
            throw new AppError(400, 'This event has already started');
        }
        if (event.available_seats < tickets_booked) {
            throw new AppError(400, 'Insufficient available seats for this event');
        }

        await client.query(`
            UPDATE events
            SET available_seats = $1, updated_at = clock_timestamp()
            WHERE id = $2
        `, [event.available_seats - tickets_booked, event_id]);

        const result = await client.query<IBooking>(`
            INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
            VALUES ($1, $2, $3, CAST($4 AS numeric) * CAST($3 AS integer))
            RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at
        `, [event_id, attendeeId, tickets_booked, event.price]);

        await client.query('COMMIT');
        committed = true;
        return result.rows[0]!;
    } finally {
        const reusable = committed || await client.query('ROLLBACK').then(() => true, () => false);
        client.release(!reusable);
    }
};

const getAllBookings = async (attendeeId: number) => {
    const result = await pool.query<Omit<IBooking, 'attendee_id' | 'updated_at'> & {
        title: string;
        date: Date;
        location: string;
    }>(`
        SELECT bookings.id, bookings.event_id, events.title, events.date, events.location,
               bookings.tickets_booked, bookings.total_price, bookings.status, bookings.created_at
        FROM bookings
        JOIN events ON events.id = bookings.event_id
        WHERE bookings.attendee_id = $1
        ORDER BY bookings.created_at DESC, bookings.id DESC
    `, [attendeeId]);

    return result.rows.map((row) => {
        const { id, event_id, title, date, location, ...booking } = row;

        return {
            id,
            event: { id: event_id, title, date, location },
            ...booking
        };
    });
};

const cancelBooking = async (id: number, attendeeId: number) => {
    const client = await pool.connect();
    let committed = false;

    try {
        await client.query('BEGIN');

        const eventResult = await client.query<{ id: number; date: Date }>(`
            SELECT events.id, events.date
            FROM events
            JOIN bookings ON bookings.event_id = events.id
            WHERE bookings.id = $1 AND bookings.attendee_id = $2
            FOR UPDATE OF events
        `, [id, attendeeId]);
        const event = eventResult.rows[0];

        // Read the booking after locking its event to see any earlier cancellation.
        const bookingResult = await client.query<IBooking>('SELECT * FROM bookings WHERE id = $1', [id]);
        const booking = bookingResult.rows[0];

        if (!booking) {
            throw new AppError(404, 'Booking not found');
        }
        if (booking.attendee_id !== attendeeId) {
            throw new AppError(403, 'You can only cancel your own bookings');
        }
        if (booking.status === 'cancelled') {
            throw new AppError(409, 'Booking is already cancelled');
        }
        if (!event || event.date.getTime() <= Date.now()) {
            throw new AppError(400, 'Bookings cannot be cancelled after the event has started');
        }

        const result = await client.query<IBooking>(`
            UPDATE bookings
            SET status = 'cancelled', updated_at = clock_timestamp()
            WHERE id = $1
            RETURNING *
        `, [id]);

        await client.query(`
            UPDATE events
            SET available_seats = available_seats + $1, updated_at = clock_timestamp()
            WHERE id = $2
        `, [booking.tickets_booked, event.id]);

        await client.query('COMMIT');
        committed = true;
        return result.rows[0]!;
    } finally {
        const reusable = committed || await client.query('ROLLBACK').then(() => true, () => false);
        client.release(!reusable);
    }
};

export const bookingService = {
    createBooking,
    getAllBookings,
    cancelBooking
};

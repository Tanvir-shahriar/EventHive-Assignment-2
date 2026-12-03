import type { PoolClient } from 'pg';
import { pool, withTransaction } from '../../db/index.js';
import AppError from '../../utils/AppError.js';
import type { IBooking, IBookingHistoryRow } from './booking.interface.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

interface IEventForBooking {
    organizer_id: number;
    date: Date;
    available_seats: number;
    price: string;
}

interface IEventForCancellation {
    id: number;
    date: Date;
}

const createBooking = async (attendeeId: number, payload: unknown) => {
    const { eventId, ticketsBooked } = readBookingPayload(payload);

    return withTransaction(async (client) => {
        // The lock makes other requests wait before changing the event's seats.
        const eventResult = await client.query<IEventForBooking>(`
            SELECT organizer_id, date, available_seats, price
            FROM events WHERE id = $1 FOR UPDATE
        `, [eventId]);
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
        if (event.available_seats < ticketsBooked) {
            throw new AppError(400, 'Insufficient available seats for this event');
        }

        await changeAvailableSeats(client, eventId, -ticketsBooked);

        // Calculate the total in PostgreSQL to keep the price exact.
        const result = await client.query<IBooking>(`
            INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
            VALUES ($1, $2, $3, $4::numeric * $3::integer)
            RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                      status, created_at, updated_at
        `, [eventId, attendeeId, ticketsBooked, event.price]);

        const booking = result.rows[0];
        if (!booking) {
            throw new Error('Could not save the booking');
        }

        return booking;
    });
};

const getAllBookings = async (attendeeId: number) => {
    const result = await pool.query<IBookingHistoryRow>(`
        SELECT bookings.id, bookings.event_id, events.title, events.date, events.location,
               bookings.tickets_booked, bookings.total_price, bookings.status, bookings.created_at
        FROM bookings
        JOIN events ON events.id = bookings.event_id
        WHERE bookings.attendee_id = $1
        ORDER BY bookings.created_at DESC, bookings.id DESC
    `, [attendeeId]);

    // Put the event fields inside the event object for each booking.
    return result.rows.map((booking) => ({
        id: booking.id,
        event: {
            id: booking.event_id,
            title: booking.title,
            date: booking.date,
            location: booking.location
        },
        tickets_booked: booking.tickets_booked,
        total_price: booking.total_price,
        status: booking.status,
        created_at: booking.created_at
    }));
};

const cancelBooking = async (bookingId: unknown, attendeeId: number) => {
    const id = readBookingId(bookingId);
    return withTransaction(async (client) => {
        // Lock the event first, just like when booking tickets.
        const eventResult = await client.query<IEventForCancellation>(`
            SELECT id, date FROM events
            WHERE id = (SELECT event_id FROM bookings WHERE id = $1)
            FOR UPDATE
        `, [id]);
        const event = eventResult.rows[0];

        if (!event) {
            throw new AppError(404, 'Booking not found');
        }

        // Read the booking after the lock in case another request cancelled it.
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
        if (event.date.getTime() <= Date.now()) {
            throw new AppError(400, 'Bookings cannot be cancelled after the event has started');
        }

        const result = await client.query<IBooking>(`
            UPDATE bookings SET status = 'cancelled', updated_at = clock_timestamp()
            WHERE id = $1
            RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                      status, created_at, updated_at
        `, [id]);

        const cancelledBooking = result.rows[0];
        if (!cancelledBooking) {
            throw new Error('Could not cancel the booking');
        }

        await changeAvailableSeats(client, event.id, booking.tickets_booked);
        return cancelledBooking;
    });
};

const changeAvailableSeats = async (client: PoolClient, eventId: number, seatChange: number) => {
    const result = await client.query(`
        UPDATE events
        SET available_seats = available_seats + $1, updated_at = clock_timestamp()
        WHERE id = $2
    `, [seatChange, eventId]);

    if (result.rowCount !== 1) {
        throw new Error('Could not update the event seats');
    }
};

const readBookingPayload = (payload: unknown) => {
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
        throw invalidBookingField('body', 'Must be a JSON object');
    }

    const { event_id, tickets_booked } = payload as Record<string, unknown>;
    return {
        eventId: readBookingInteger(event_id, 'event_id'),
        ticketsBooked: readBookingInteger(tickets_booked, 'tickets_booked')
    };
};

const readBookingId = (value: unknown) => {
    if (typeof value === 'string' && /^\d+$/.test(value)) {
        const id = Number(value);
        if (id >= 1 && id <= MAX_POSTGRES_INTEGER) {
            return id;
        }
    }

    throw invalidBookingField('id', 'Must be a positive integer');
};

const readBookingInteger = (value: unknown, field: string) => {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw invalidBookingField(field, 'Must be an integer');
    }
    if (value < 1) {
        throw invalidBookingField(field, 'Must be at least 1');
    }
    if (value > MAX_POSTGRES_INTEGER) {
        throw invalidBookingField(field, `Must be at most ${MAX_POSTGRES_INTEGER}`);
    }

    return value;
};

const invalidBookingField = (field: string, message: string) => {
    return new AppError(400, 'Validation Error', [{ field, message }]);
};

export const bookingService = {
    createBooking,
    getAllBookings,
    cancelBooking
};

import type { RequestHandler } from 'express';
import AppError from '../../utils/AppError.js';
import { bookingService } from './booking.service.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const createBooking: RequestHandler = async (req, res, next) => {
    try {
        const payload = readBookingInput(req.body);
        const result = await bookingService.createBooking(payload, req.user!.id);

        res.status(201).send({
            success: true,
            message: 'Tickets booked successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const getAllBookings: RequestHandler = async (req, res, next) => {
    try {
        const result = await bookingService.getAllBookings(req.user!.id);

        res.status(200).send({
            success: true,
            message: 'Bookings retrieved successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const cancelBooking: RequestHandler = async (req, res, next) => {
    try {
        const id = readBookingId(req.params.id);
        const result = await bookingService.cancelBooking(id, req.user!.id);

        res.status(200).send({
            success: true,
            message: 'Booking cancelled successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const readBookingInput = (body: unknown) => {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw invalidBookingField('body', 'Must be a JSON object');
    }

    const { event_id, tickets_booked } = body as { event_id?: unknown; tickets_booked?: unknown };

    if (typeof event_id !== 'number' || !Number.isInteger(event_id)) {
        throw invalidBookingField('event_id', 'Must be an integer');
    }
    if (event_id < 1) {
        throw invalidBookingField('event_id', 'Must be at least 1');
    }
    if (event_id > MAX_POSTGRES_INTEGER) {
        throw invalidBookingField('event_id', `Must be at most ${MAX_POSTGRES_INTEGER}`);
    }

    if (typeof tickets_booked !== 'number' || !Number.isInteger(tickets_booked)) {
        throw invalidBookingField('tickets_booked', 'Must be an integer');
    }
    if (tickets_booked < 1) {
        throw invalidBookingField('tickets_booked', 'Must be at least 1');
    }
    if (tickets_booked > MAX_POSTGRES_INTEGER) {
        throw invalidBookingField('tickets_booked', `Must be at most ${MAX_POSTGRES_INTEGER}`);
    }

    return { event_id, tickets_booked };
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

const invalidBookingField = (field: string, message: string) => {
    return new AppError(400, 'Validation Error', [{ field, message }]);
};

export const bookingController = { createBooking, getAllBookings, cancelBooking };

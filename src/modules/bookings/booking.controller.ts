import type { RequestHandler } from 'express';
import AppError from '../../utils/AppError.js';
import sendResponse from '../../utils/sendResponse.js';
import { bookingService } from './booking.service.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const createBooking: RequestHandler = async (req, res) => {
    const payload = req.body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
        throw invalidBookingField('body', 'Must be a JSON object');
    }

    const bookingInput = {
        event_id: readBookingInteger(payload.event_id, 'event_id'),
        tickets_booked: readBookingInteger(payload.tickets_booked, 'tickets_booked')
    };
    const booking = await bookingService.createBooking(bookingInput, req.user!.id);

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: 'Tickets booked successfully',
        data: booking
    });
};

const getAllBookings: RequestHandler = async (req, res) => {
    const rows = await bookingService.getAllBookings(req.user!.id);
    const bookings = rows.map((booking) => ({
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

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Bookings retrieved successfully',
        data: bookings
    });
};

const cancelBooking: RequestHandler = async (req, res) => {
    const { id } = req.params;
    const bookingId = Number(id);
    if (typeof id !== 'string' || !/^\d+$/.test(id) || bookingId < 1 || bookingId > MAX_POSTGRES_INTEGER) {
        throw invalidBookingField('id', 'Must be a positive integer');
    }

    const booking = await bookingService.cancelBooking(bookingId, req.user!.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Booking cancelled successfully',
        data: booking
    });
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

export const bookingController = {
    createBooking,
    getAllBookings,
    cancelBooking
};

import type { RequestHandler } from 'express';
import sendResponse from '../../utils/sendResponse.js';
import { bookingService } from './booking.service.js';

const createBooking: RequestHandler = async (req, res) => {
    const booking = await bookingService.createBooking(req.user!.id, req.body);

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: 'Tickets booked successfully',
        data: booking
    });
};

const getAllBookings: RequestHandler = async (req, res) => {
    const bookings = await bookingService.getAllBookings(req.user!.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Bookings retrieved successfully',
        data: bookings
    });
};

const cancelBooking: RequestHandler = async (req, res) => {
    const booking = await bookingService.cancelBooking(req.params.id, req.user!.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Booking cancelled successfully',
        data: booking
    });
};

export const bookingController = {
    createBooking,
    getAllBookings,
    cancelBooking
};

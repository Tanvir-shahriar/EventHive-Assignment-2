import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.js';
import { bookingController } from './booking.controller.js';

export const bookingRoute = Router();

bookingRoute.post('/', authMiddleware.verifyToken, bookingController.createBooking);
bookingRoute.get('/', authMiddleware.verifyToken, bookingController.getAllBookings);
bookingRoute.patch('/:id/cancel', authMiddleware.verifyToken, bookingController.cancelBooking);

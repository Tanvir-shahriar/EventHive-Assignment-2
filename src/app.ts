import express, { type Application } from 'express';
import { authRoute } from './modules/auth/auth.route.js';
import { eventRoute } from './modules/events/event.route.js';
import { bookingRoute } from './modules/bookings/booking.route.js';
import logger from './middleware/logger.js';
import globalErrorHandler from './middleware/globalErrorHandler.js';
import { ensureDB } from './db/index.js';
import AppError from './utils/AppError.js';
import sendResponse from './utils/sendResponse.js';

const app: Application = express();

// Read JSON request bodies and log incoming requests.
app.use(logger);
app.use(express.json());

app.get('/', (_req, res) => {
    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'EventHive API is running',
    });
});

// Ensure database schema is initialized once before handling API routes.
app.use('/api/v1', async (_req, _res, next) => {
    await ensureDB();
    next();
});

// Connect each module to its base URL.
app.use('/api/v1/auth', authRoute);
app.use('/api/v1/events', eventRoute);
app.use('/api/v1/bookings', bookingRoute);

app.use(() => {
    throw new AppError(404, 'Route not found');
});

app.use(globalErrorHandler);

export default app;

import type { ErrorRequestHandler } from 'express';
import AppError from '../utils/AppError.js';
import sendResponse from '../utils/sendResponse.js';

const globalErrorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof AppError && error.statusCode < 500) {
        return sendResponse(res, {
            statusCode: error.statusCode,
            success: false,
            message: error.message,
            errors: error.errors
        });
    }

    if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
        return sendResponse(res, {
            statusCode: 400,
            success: false,
            message: 'Request body must be valid JSON'
        });
    }

    console.error(error instanceof Error ? error.stack ?? error.message : error);

    sendResponse(res, {
        statusCode: 500,
        success: false,
        message: 'Internal Server Error'
    });
};

export default globalErrorHandler;

import type { Response } from 'express';
import type { IValidationError } from './AppError.js';

type TResponse = {
    statusCode: number;
    success: boolean;
    message: string;
    data?: unknown;
    errors?: IValidationError[] | undefined;
};

const sendResponse = (res: Response, response: TResponse) => {
    const { statusCode, success, message, data, errors } = response;
    res.status(statusCode).json({ success, message, data, errors });
};

export default sendResponse;

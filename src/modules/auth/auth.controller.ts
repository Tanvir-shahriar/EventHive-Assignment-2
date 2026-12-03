import type { RequestHandler } from 'express';
import AppError from '../../utils/AppError.js';
import sendResponse from '../../utils/sendResponse.js';
import { authService } from './auth.service.js';

const signupUser: RequestHandler = async (req, res) => {
    const { name, email, password, role = 'attendee' } = req.body ?? {};

    if (typeof name !== 'string' || !name.trim() || name.includes('\0')) {
        throw new AppError(400, 'Enter a valid name');
    }
    if (typeof email !== 'string' || email.includes('\0')) {
        throw new AppError(400, 'Invalid email format');
    }
    if (typeof password !== 'string' || !password.trim()) {
        throw new AppError(400, 'Password must be a non-empty string');
    }
    if (role !== 'attendee' && role !== 'organizer') {
        throw new AppError(400, 'Role must be attendee or organizer');
    }

    const result = await authService.register({ name, email, password, role });

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: 'User registered successfully',
        data: result
    });
};

const loginUser: RequestHandler = async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || email.includes('\0')) {
        throw new AppError(400, 'Invalid email format');
    }
    if (typeof password !== 'string' || !password.trim()) {
        throw new AppError(400, 'Password must be a non-empty string');
    }

    const result = await authService.login(email, password);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Login successful',
        data: result
    });
};

export const authController = {
    signupUser,
    loginUser
};

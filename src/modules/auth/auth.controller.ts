import type { RequestHandler } from 'express';
import AppError from '../../utils/AppError.js';
import { authService } from './auth.service.js';

const readCredentials = (email: unknown, password: unknown) => {
    const emailPattern = /^[^\s@.]+(\.[^\s@.]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

    if (typeof email !== 'string' || email.includes('\0') || !emailPattern.test(email)) {
        throw new AppError(400, 'Enter a valid email address');
    }

    if (typeof password !== 'string' || !password.trim()) {
        throw new AppError(400, 'Password must be a non-empty string');
    }

    return { email, password };
};

const register: RequestHandler = async (req, res) => {
    const body = req.body ?? {};
    const { name, role = 'attendee' } = body;

    if (typeof name !== 'string' || !name.trim() || name.includes('\0')) {
        throw new AppError(400, 'Enter a valid name');
    }

    if (role !== 'attendee' && role !== 'organizer') {
        throw new AppError(400, 'Role must be attendee or organizer');
    }

    const { email, password } = readCredentials(body.email, body.password);
    const user = await authService.register({ name, email, password, role });

    res.status(201).send({
        success: true,
        message: 'User registered successfully',
        data: user
    });
};

const login: RequestHandler = async (req, res) => {
    const body = req.body ?? {};
    const { email, password } = readCredentials(body.email, body.password);
    const result = await authService.login(email, password);

    res.status(200).send({
        success: true,
        message: 'Login successful',
        data: result
    });
};

export const authController = { register, login };

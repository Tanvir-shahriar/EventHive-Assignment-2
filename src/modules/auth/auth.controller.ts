import type { RequestHandler } from 'express';
import AppError from '../../utils/AppError.js';
import { authService } from './auth.service.js';

const register: RequestHandler = async (req, res, next) => {
    try {
        const { name, email, password, role = 'attendee' } = req.body;

        if (role !== 'attendee' && role !== 'organizer') {
            throw new AppError(400, 'Role must be attendee or organizer');
        }

        const result = await authService.register({ name, email, password, role });

        res.status(201).send({
            success: true,
            message: 'User registered successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const login: RequestHandler = async (req, res, next) => {
    try {
        const { email, password } = req.body ?? {};

        const { user, token } = await authService.login(email, password);

        res.status(200).send({
            success: true,
            message: 'Login successful',
            data: { token, user }
        });
    } catch (error) {
        next(error);
    }
};

export const authController = { register, login };

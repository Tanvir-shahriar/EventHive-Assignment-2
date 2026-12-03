import type { RequestHandler } from 'express';
import sendResponse from '../../utils/sendResponse.js';
import { authService } from './auth.service.js';

const signupUser: RequestHandler = async (req, res) => {
    const result = await authService.signupUser(req.body ?? {});

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: 'User registered successfully',
        data: result
    });
};

const loginUser: RequestHandler = async (req, res) => {
    const result = await authService.loginUser(req.body ?? {});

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

import { Router } from 'express';
import { authController } from './auth.controller.js';

export const authRoute = Router();

authRoute.post('/signup', authController.register);
authRoute.post('/login', authController.login);

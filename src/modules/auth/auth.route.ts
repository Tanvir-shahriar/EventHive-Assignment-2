import { Router } from 'express';
import { authController } from './auth.controller.js';

export const authRoute = Router();

authRoute.post('/signup', authController.signupUser);
authRoute.post('/login', authController.loginUser);

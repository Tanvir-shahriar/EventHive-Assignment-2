import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { DatabaseError } from 'pg';
import config from '../../config/index.js';
import { pool } from '../../db/index.js';
import AppError from '../../utils/AppError.js';
import type { IUser } from './auth.interface.js';

const register = async (payload: Omit<IUser, 'id'>) => {
    const { name, email, password, role } = payload;
    const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(`
            INSERT INTO users (name, email, password, role)
            VALUES ($1, $2, $3, $4)
            RETURNING id, name, email, role, created_at, updated_at
        `, [name, email, hashedPassword, role]);
        return result.rows[0]!;
};

const login = async (loginEmail: string, password: string) => {
    const result = await pool.query(`
        SELECT id, name, email, role, password FROM users WHERE email = $1
    `, [loginEmail]);

    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new AppError(401, 'Invalid email or password');
    }

    const { id, name, email, role } = user;
    const token = jwt.sign({ id, role }, config.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: config.jwtExpiresIn
    });

    return { token, user: { id, name, email, role } };
};

export const authService = {
    register,
    login
};

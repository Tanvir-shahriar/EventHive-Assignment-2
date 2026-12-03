import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import { pool } from '../../db/index.js';
import { USER_ROLE } from '../../types/index.js';
import AppError from '../../utils/AppError.js';
import type { IRegisteredUser, IUserCredentials, IUserWithPassword } from './auth.interface.js';

const signupUser = async (body: Record<string, unknown>) => {
    const { name, email, password, role } = readSignupFields(body);
    const hashedPassword = await bcrypt.hash(password, 10);

    // PostgreSQL skips the insert if the email is already registered.
    const result = await pool.query<IRegisteredUser>(`
        INSERT INTO users (name, email, password, role)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO NOTHING
        RETURNING id, name, email, role, created_at, updated_at
    `, [name, email, hashedPassword, role]);

    const user = result.rows[0];
    if (!user) {
        throw new AppError(409, 'Email already registered');
    }

    return user;
};

const loginUser = async (body: Record<string, unknown>) => {
    const { email: loginEmail, password } = readCredentials(body);
    const result = await pool.query<IUserWithPassword>(`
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

const readSignupFields = (body: Record<string, unknown>) => {
    const { name, role = USER_ROLE.attendee } = body;
    if (typeof name !== 'string' || !name.trim() || name.includes('\0')) {
        throw invalidAuthField('name', 'Must be a non-empty string without null characters');
    }

    const { email, password } = readCredentials(body);
    if (role !== USER_ROLE.attendee && role !== USER_ROLE.organizer) {
        throw invalidAuthField('role', 'Must be attendee or organizer');
    }

    return { name, email, password, role };
};

const readCredentials = (body: Record<string, unknown>): IUserCredentials => {
    const { email, password } = body;

    if (typeof email !== 'string' || email.includes('\0')) {
        throw invalidAuthField('email', 'Invalid email format');
    }

    if (typeof password !== 'string' || !password.trim()) {
        throw invalidAuthField('password', 'Must be a non-empty string');
    }

    // bcrypt only uses the first 72 bytes of a password.
    if (Buffer.byteLength(password, 'utf8') > 72) {
        throw invalidAuthField('password', 'Must be at most 72 bytes');
    }

    return { email: email.trim().toLowerCase(), password };
};

const invalidAuthField = (field: string, message: string) => {
    return new AppError(400, 'Validation Error', [{ field, message }]);
};

export const authService = {
    signupUser,
    loginUser
};

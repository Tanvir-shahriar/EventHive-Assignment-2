import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import config from '../config/index.js';
import { USER_ROLE, type Role } from '../types/index.js';
import AppError from '../utils/AppError.js';

const verifyToken: RequestHandler = (req, _res, next) => {
    var token;
    var authHeader = req.headers.authorization;

    if (authHeader != undefined && authHeader != null) {
        var cleanedHeader = authHeader.trim();
        if (cleanedHeader.toLowerCase().startsWith("bearer ")) {
            token = cleanedHeader.substring(7).trim();
        } else {
            token = cleanedHeader;
        }
    }

    if (!token) {
        throw new AppError(401, 'Unauthorized access');
    }

    let decoded: string | JwtPayload;
    try {
        decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
        throw new AppError(401, 'Unauthorized access');
    }

    if (typeof decoded !== 'object' || decoded === null) {
        throw new AppError(401, 'Unauthorized access');
    }

    const { id, role } = decoded;
    const validId = typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
    const validRole = role === USER_ROLE.attendee || role === USER_ROLE.organizer;
    if (!validId || !validRole) {
        throw new AppError(401, 'Unauthorized access');
    }

    req.user = { id, role };
    next();
};

const authorizedRoles = (...roles: Role[]): RequestHandler => {
    return (req, _res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            throw new AppError(403, 'Forbidden');
        }
        next();
    };
};

export const authMiddleware = { verifyToken, authorizedRoles };

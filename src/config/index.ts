import dotenv from 'dotenv';
import path from 'path';
import type { SignOptions } from 'jsonwebtoken';

type JwtDuration = SignOptions['expiresIn'] & string;

dotenv.config({
    path: path.join(process.cwd(), '.env')
});

const config = {
    port: process.env.PORT || 3000,
    connectionString: process.env.DATABASE_URL as string,
    jwtSecret: process.env.JWT_SECRET as string,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN as JwtDuration
};

export default config;

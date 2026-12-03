import type { IAuthUser } from '../types/index.js';

declare global {
    namespace Express {
        interface Request {
            user?: IAuthUser;
        }
    }
}

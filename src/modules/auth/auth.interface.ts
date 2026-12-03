import type { IAuthUser } from '../../types/index.js';

export interface IUser extends IAuthUser {
    name: string;
    email: string;
}

import type { IAuthUser } from '../../types/index.js';

export interface IUserCredentials {
    email: string;
    password: string;
}

interface IUserDetails extends IAuthUser {
    name: string;
    email: string;
}

export interface IRegisteredUser extends IUserDetails {
    created_at: Date;
    updated_at: Date;
}

export interface IUserWithPassword extends IUserDetails {
    password: string;
}

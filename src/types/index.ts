export type Role = 'attendee' | 'organizer';

export const USER_ROLE = {
    attendee: 'attendee',
    organizer: 'organizer'
} as const;

export interface IAuthUser {
    id: number;
    role: Role;
}

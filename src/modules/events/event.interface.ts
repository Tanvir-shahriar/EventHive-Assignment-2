export interface IEventInput {
    title: string;
    description: string;
    category: string;
    date: string;
    location: string;
    total_seats: number;
    price: number;
}

export interface IEvent {
    id: number;
    title: string;
    description: string;
    category: string;
    date: Date;
    location: string;
    total_seats: number;
    available_seats: number;
    // pg reads decimal prices as strings to keep all the digits.
    price: string;
    organizer_id: number;
    created_at: Date;
    updated_at: Date;
}

export interface IEventDetails extends IEvent {
    organizer: {
        id: number;
        name: string;
        email: string;
    };
}

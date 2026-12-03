type BookingStatus = 'confirmed' | 'cancelled';

export interface IBooking {
    id: number;
    event_id: number;
    attendee_id: number;
    tickets_booked: number;
    total_price: string;
    status: BookingStatus;
    created_at: Date;
    updated_at: Date;
}

export interface IBookingHistoryRow {
    id: number;
    event_id: number;
    title: string;
    date: Date;
    location: string;
    tickets_booked: number;
    total_price: string;
    status: BookingStatus;
    created_at: Date;
}

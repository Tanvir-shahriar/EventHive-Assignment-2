import type { RequestHandler } from 'express';
import type { IAuthUser } from '../../types/index.js';
import AppError from '../../utils/AppError.js';
import { eventService } from './event.service.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const createEvent: RequestHandler = async (req, res, next) => {
    try {
        const payload = readEventInput(req.body);
        const result = await eventService.createEvent(payload, req.user!.id);

        res.status(201).send({
            success: true,
            message: 'Event created successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const getAllEvents: RequestHandler = async (req, res, next) => {
    try {
        const search = req.query.search;
        if (search !== undefined && (typeof search !== 'string' || search.includes('\0'))) {
            throw invalidEventField('search', 'Must be a search string');
        }

        const result = await eventService.getAllEvents(search);

        res.status(200).send({
            success: true,
            message: 'Events retrieved successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const getSingleEvent: RequestHandler = async (req, res, next) => {
    try {
        const id = readEventId(req.params.id);
        const result = await eventService.getSingleEvent(id);

        res.status(200).send({
            success: true,
            message: 'Event retrieved successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const updateSingleEvent: RequestHandler = async (req, res, next) => {
    try {
        const id = readEventId(req.params.id);
        const user = req.user!;
        const payload = await readEventUpdate(req.body, id, user);
        const result = await eventService.updateSingleEvent(id, payload, user);

        res.status(200).send({
            success: true,
            message: 'Event updated successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

const deleteEvent: RequestHandler = async (req, res, next) => {
    try {
        const id = readEventId(req.params.id);
        await eventService.deleteEvent(id, req.user!);

        res.status(200).send({
            success: true,
            message: 'Event deleted successfully',
            data: null
        });
    } catch (error) {
        next(error);
    }
};

const readEventInput = (body: unknown) => {
    const input = readEventBody(body);

    return {
        title: readEventText('title', input.title),
        description: readEventText('description', input.description),
        category: readEventText('category', input.category),
        date: readEventDate(input.date),
        location: readEventText('location', input.location),
        total_seats: readTotalSeats(input.total_seats),
        price: readPrice(input.price)
    };
};

const readEventUpdate = async (body: unknown, id: number, user: IAuthUser) => {
    try {
        return readUpdatedFields(body);
    } catch (error) {
        // Report missing events or denied access before reporting invalid fields.
        if (error instanceof AppError) {
            await eventService.checkEventOwner(id, user);
        }
        throw error;
    }
};

const readUpdatedFields = (body: unknown) => {
    const input = readEventBody(body);
    const payload: Parameters<typeof eventService.updateSingleEvent>[1] = {};

    if (Object.hasOwn(input, 'title')) {
        payload.title = readEventText('title', input.title);
    }
    if (Object.hasOwn(input, 'description')) {
        payload.description = readEventText('description', input.description);
    }
    if (Object.hasOwn(input, 'category')) {
        payload.category = readEventText('category', input.category);
    }
    if (Object.hasOwn(input, 'date')) {
        payload.date = readEventDate(input.date);
    }
    if (Object.hasOwn(input, 'location')) {
        payload.location = readEventText('location', input.location);
    }
    if (Object.hasOwn(input, 'total_seats')) {
        payload.total_seats = readTotalSeats(input.total_seats);
    }
    if (Object.hasOwn(input, 'price')) {
        payload.price = readPrice(input.price);
    }

    if (Object.keys(payload).length === 0) {
        throw invalidEventField('body', 'Provide at least one updatable event field');
    }

    return payload;
};

const readEventBody = (body: unknown) => {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw invalidEventField('body', 'Must be a JSON object');
    }

    return body as {
        title?: unknown;
        description?: unknown;
        category?: unknown;
        date?: unknown;
        location?: unknown;
        total_seats?: unknown;
        price?: unknown;
    };
};

const readEventText = (field: string, value: unknown) => {
    if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
        throw invalidEventField(field, 'Must be a non-empty string without null characters');
    }

    return value;
};

const readEventDate = (value: unknown) => {
    if (typeof value !== 'string' || value.includes('\0')) {
        throw invalidEventField('date', 'Must be a valid ISO date');
    }

    const date = new Date(value);
    const calendarDate = value.slice(0, 10);
    const midnight = new Date(`${calendarDate}T00:00:00.000Z`);

    // JavaScript can roll impossible calendar dates into the next month.
    const validCalendarDate = Number.isFinite(midnight.getTime()) && midnight.toISOString().slice(0, 10) === calendarDate;
    if (!validCalendarDate || !Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1) {
        throw invalidEventField('date', 'Must be a valid ISO date');
    }

    return date.toISOString();
};

const readTotalSeats = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_POSTGRES_INTEGER) {
        throw invalidEventField('total_seats', `Must be an integer between 1 and ${MAX_POSTGRES_INTEGER}`);
    }

    return value;
};

const readPrice = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw invalidEventField('price', 'Must be a number greater than or equal to 0');
    }
    if (Number(value.toFixed(2)) !== value) {
        throw invalidEventField('price', 'Must have at most 2 decimal places');
    }

    return value;
};

const readEventId = (param: unknown) => {
    if (typeof param === 'string' && /^\d+$/.test(param)) {
        const id = Number(param);
        if (id >= 1 && id <= MAX_POSTGRES_INTEGER) {
            return id;
        }
    }

    throw invalidEventField('id', 'Must be a positive event ID');
};

const invalidEventField = (field: string, message: string) => {
    return new AppError(400, 'Validation Error', [{ field, message }]);
};

export const eventController = {
    createEvent,
    getAllEvents,
    getSingleEvent,
    updateSingleEvent,
    deleteEvent
};

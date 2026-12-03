import type { RequestHandler } from 'express';
import sendResponse from '../../utils/sendResponse.js';
import { eventService } from './event.service.js';

const createEvent: RequestHandler = async (req, res) => {
    const organizerId = req.user!.id;
    const event = await eventService.createEvent(req.body, organizerId);

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: 'Event created successfully',
        data: event
    });
};

const getAllEvents: RequestHandler = async (req, res) => {
    const events = await eventService.getAllEvents(req.query.search);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Events retrieved successfully',
        data: events
    });
};

const getSingleEvent: RequestHandler = async (req, res) => {
    const event = await eventService.getSingleEvent(req.params.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Event retrieved successfully',
        data: event
    });
};

const updateSingleEvent: RequestHandler = async (req, res) => {
    const event = await eventService.updateSingleEvent(req.params.id, req.body, req.user!);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Event updated successfully',
        data: event
    });
};

const deleteEvent: RequestHandler = async (req, res) => {
    await eventService.deleteEvent(req.params.id, req.user!);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: 'Event deleted successfully',
        data: null
    });
};

export const eventController = {
    createEvent,
    getAllEvents,
    getSingleEvent,
    updateSingleEvent,
    deleteEvent
};

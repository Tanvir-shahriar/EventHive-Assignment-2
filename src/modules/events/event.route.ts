import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.js';
import { USER_ROLE } from '../../types/index.js';
import { eventController } from './event.controller.js';

const eventRouter = Router();

eventRouter.post(
    '/',
    authMiddleware.verifyToken,
    authMiddleware.authorizedRoles(USER_ROLE.organizer),
    eventController.createEvent
);
eventRouter.get('/', eventController.getAllEvents);
eventRouter.get('/:id', eventController.getSingleEvent);
eventRouter.patch('/:id', authMiddleware.verifyToken, eventController.updateSingleEvent);
eventRouter.delete('/:id', authMiddleware.verifyToken, eventController.deleteEvent);

export const eventRoute = eventRouter;

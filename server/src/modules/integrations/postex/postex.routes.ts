import { Router } from 'express';
import { requireAdmin } from '../../../middleware/requireAdmin.js';
import { validateBody } from '../../../middleware/validate.js';
import * as postexController from './postex.controller.js';
import { cancelBookingSchema, loadSheetSchema, matchCitySchema, postexSettingsSchema, shipperAdviceSchema } from './postex.validation.js';

// Admin: /api/admin/integrations/postex
export const postexAdminRoutes = Router();

postexAdminRoutes.use(requireAdmin);

postexAdminRoutes.get('/', postexController.status);
postexAdminRoutes.post('/check', postexController.check);
postexAdminRoutes.patch('/settings', validateBody(postexSettingsSchema), postexController.updateSettings);
postexAdminRoutes.post('/sync-cities', postexController.syncCities);
postexAdminRoutes.patch('/cities/:cityId', validateBody(matchCitySchema), postexController.matchCity);
postexAdminRoutes.get('/logs', postexController.logs);
postexAdminRoutes.get('/city-suggestions', postexController.citySuggestions);

// Bookings (20B). :id = database ID or order number
postexAdminRoutes.post('/orders/:id/book', postexController.book);
postexAdminRoutes.post('/orders/:id/cancel-booking', validateBody(cancelBookingSchema), postexController.cancelBooking);
postexAdminRoutes.get('/orders/:id/airway-bill', postexController.airwayBill);
postexAdminRoutes.post('/load-sheet', validateBody(loadSheetSchema), postexController.loadSheet);


// Tracking (20C)
postexAdminRoutes.get('/attention', postexController.attention);
postexAdminRoutes.post('/sync-tracking', postexController.syncTracking);
postexAdminRoutes.post('/orders/:id/track', postexController.track);
postexAdminRoutes.post('/orders/:id/shipper-advice', validateBody(shipperAdviceSchema), postexController.shipperAdvice);

// Payments (20D)
postexAdminRoutes.post('/sync-payments', postexController.syncPayments);
postexAdminRoutes.post('/orders/:id/payment-status', postexController.paymentStatus);
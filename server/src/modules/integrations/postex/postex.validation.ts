import { z } from 'zod';
import { INTEGRATION_ACTIONS } from '../../../models/IntegrationLog.js';
import { paginationQuery } from '../../../utils/zodHelpers.js';

const addressCode = z.string().trim().min(1).max(40);

export const postexSettingsSchema = z
  .strictObject({
    pickupAddressCode: addressCode.optional(),
    returnAddressCode: addressCode.nullable().optional(), // null = use PostEx's default return address
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

// Match one of our cities to PostEx's spelling by hand; null = undo the hand match
export const matchCitySchema = z.strictObject({
  postexCityName: z.string().trim().min(1).max(80).nullable(),
});

export const integrationLogQuerySchema = z.strictObject({
  action: z.enum(INTEGRATION_ACTIONS).optional(),
  status: z.enum(['success', 'failed']).optional(),
  order: z.string().trim().max(30).optional(), // order number
  ...paginationQuery,
});
// After a failed delivery attempt: tell PostEx to try again or send the parcel back (20C)
export const shipperAdviceSchema = z.strictObject({
  decision: z.enum(['retry', 'return'], 'Decision must be retry or return'),
  remarks: z.string('Write a short note for PostEx').trim().min(3, 'Write a short note for PostEx').max(300),
});

export type ShipperAdviceInput = z.infer<typeof shipperAdviceSchema>;

// Cancel a PostEx booking before pickup (20B)
export const cancelBookingSchema = z.strictObject({
  reason: z.string().trim().min(3, 'Write a short reason').max(300),
});

// Load sheet for the rider. No list = every booked parcel still in Packing.
export const loadSheetSchema = z.strictObject({
  orders: z.array(z.string().trim().min(1).max(30)).max(100).optional(),
});

export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;
export type LoadSheetInput = z.infer<typeof loadSheetSchema>;
export type PostexSettingsInput = z.infer<typeof postexSettingsSchema>;
export type MatchCityInput = z.infer<typeof matchCitySchema>;
export type IntegrationLogQuery = z.infer<typeof integrationLogQuerySchema>;
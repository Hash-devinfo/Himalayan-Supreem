import { z } from 'zod';
import { checkRange, dateRangeQuery } from '../reports/report.validation.js';
import { objectId } from '../../utils/zodHelpers.js';

// GET /api/admin/audit?from=&to=&action=&entityType=&entityId=&order=&adminId=&page=&limit=&format=
// Dates are Pakistan days ("to" includes the whole day); no dates = the last 30 days.
export const auditQuerySchema = checkRange(
  z.object({
    ...dateRangeQuery,
    // One action ("order.ship"), or all actions of one area by ending with a dot ("order.")
    action: z
      .string()
      .trim()
      .max(60)
      .regex(/^[a-z_]+(\.[a-z_]*)?$/, 'Action looks like order.ship (or order. for every order action)')
      .optional(),
    entityType: z.string().trim().max(40).regex(/^[A-Za-z]+$/, 'Entity type is one word, like Order or Product').optional(),
    entityId: objectId('Entity').optional(),
    order: z.string().trim().max(30).optional(), // an order number: everything done to that order
    adminId: objectId('Admin').optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
);

export type AuditQuery = z.infer<typeof auditQuerySchema>;

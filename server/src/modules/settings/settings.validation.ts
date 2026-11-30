import { z } from 'zod';
import { optionalText, rupees } from '../../utils/zodHelpers.js';
import { normalizePkMobile } from '../../utils/phone.js';

export const pkMobile = (label: string) =>
  z
    .string(`${label} is required`)
    .trim()
    .transform((value, ctx) => {
      const normalized = normalizePkMobile(value);
      if (!normalized) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a Pakistani mobile number, e.g. 0300 1234567` });
        return z.NEVER;
      }
      return normalized;
    });

// A store detail the admin can remove: null or an empty box both mean "clear it".
const clearable = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? null : value), schema.nullable());

const wholeDays = (label: string, min: number, max: number) =>
  z
    .number(`${label} must be a number`)
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} cannot be more than ${max}`);

export const updateSettingsSchema = z
  .strictObject({
    store: z
      .strictObject({
        name: z.string().trim().min(2, 'Store name must be at least 2 characters').max(80).optional(),
        email: clearable(z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'))).optional(),
        whatsappNumber: clearable(pkMobile('WhatsApp number')).optional(),
        supportHours: clearable(optionalText('Support hours', 120)).optional(),
      })
      .optional(),
    orderPrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,6}$/, 'Order prefix must be 2 to 6 letters')
      .optional(),
    // null turns free delivery off
    freeDeliveryThreshold: rupees('Free delivery threshold').nullable().optional(),
    defaultPackagingCost: rupees('Default packaging cost').optional(),
    inventory: z
      .strictObject({
        sellByCutoffDays: wholeDays('Stop-selling days before expiry', 0, 90).optional(),
        expiryWarningDays: wholeDays('Expiry warning days', 1, 365).optional(),
        defaultLowStockThreshold: wholeDays('Default low-stock threshold', 0, 100_000).optional(),
      })
      .optional(),
          risk: z
      .strictObject({
        refusalThreshold: wholeDays('Refusals for high risk', 1, 100).optional(),
        dailyOrderLimit: wholeDays('Orders per phone per day', 1, 100).optional(),
      })
      .optional(),
  })
  
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one setting to update',
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
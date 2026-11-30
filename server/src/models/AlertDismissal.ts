import { Schema, model, type Types } from 'mongoose';

// B4: an inventory alert the admin has dismissed ("seen, dealt with").
// It stays hidden while the same alert exists; when the situation changes (the batch runs out,
// stock is topped up) the dismissal is removed, so a new problem shows up again.
export const ALERT_KINDS = ['expiry', 'low_stock'] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export interface IAlertDismissal {
  alertId: string;
  kind: AlertKind;
  note?: string;
  until?: Date; // snoozed: shows again after this moment
  dismissedBy: Types.ObjectId;
  createdAt: Date;
}

const alertDismissalSchema = new Schema<IAlertDismissal>(
  {
    alertId: { type: String, required: true, unique: true, maxlength: 80 },
    kind: { type: String, enum: ALERT_KINDS, required: true },
    note: { type: String, trim: true, maxlength: 300 },
    until: { type: Date },
    dismissedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

const AlertDismissal = model<IAlertDismissal>('AlertDismissal', alertDismissalSchema);
export default AlertDismissal;

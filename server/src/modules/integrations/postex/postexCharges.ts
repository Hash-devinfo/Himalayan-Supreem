import Order from '../../../models/Order.js';
import type { Types } from 'mongoose';

// Phase 20D: PostEx's own charges for a parcel come with every tracking answer.
// They replace the courier fee typed by hand, so the profit report uses what PostEx really charged.
export type PostexChargeFields = {
  transactionFee?: number | string;
  transactionTax?: number | string;
  reversalFee?: number | string;
  reversalTax?: number | string;
};

function amount(value: number | string | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Returns the new courier fee, or null when PostEx has not charged anything yet
export async function applyPostexCharges(orderId: Types.ObjectId, dist: PostexChargeFields | undefined): Promise<number | null> {
  const charges = {
    fee: amount(dist?.transactionFee),
    tax: amount(dist?.transactionTax),
    reversalFee: amount(dist?.reversalFee),
    reversalTax: amount(dist?.reversalTax),
  };
  const total = Math.round(charges.fee + charges.tax + charges.reversalFee + charges.reversalTax);
  if (total <= 0) return null; // nothing charged yet: keep what the admin typed

  await Order.updateOne(
    { _id: orderId },
    {
      $set: {
        'fulfillment.courierCharges': { ...charges, checkedAt: new Date() },
        // PostEx's fee covers COD collection too, so no separate COD charge
        'fulfillment.courierFee': total,
        'fulfillment.codCharge': 0,
      },
    }
  );
  return total;
}

import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import {
  CANCELLATION_REQUEST_STATUSES,
  CANCELLATION_SOURCES,
  CONTACT_OUTCOMES,
  COURIERS,
  ORDER_CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PROVINCES,
  REMITTANCE_STATUSES,
  RETURN_DECISIONS,
  type CancellationRequestStatus,
  type CancellationSource,
  type ContactOutcome,
  type Courier,
  type OrderStatus,
  type OrderChannel,
  type PaymentMethod,
  type PaymentStatus,
  type Province,
  type RemittanceStatus,
  type ReturnDecision,
} from "../constants/enums.js";
import {
  TRACKING_EVENTS,
  type TrackingEvent,
} from "../constants/postexTracking.js";
// ── Types ─────────────────────────────────────────────

export interface OrderAddress {
  line1: string;
  line2?: string;
  area?: string;
  city: string;
  cityRef?: Types.ObjectId; // the City record (also set for typed cities, once saved)
  cityUnlisted: boolean; // typed by the customer under "My city isn't listed"
  province: Province;
}

export interface CustomerSnapshot {
  name: string;
  phone: string;
  email?: string;
  address: OrderAddress;
}

export interface BatchAllocation {
  batch: Types.ObjectId;
  batchNumber: string;
  expiryDate: Date;
  qty: number;
}

// Names and prices are COPIED at order time, so later product edits never change an old order
export interface OrderItem {
  product: Types.ObjectId;
  variant: Types.ObjectId;
  name: string;
  variantLabel: string;
  sku: string;
  unitPrice: number;
  unitCost?: number;
  qty: number;
  discount: number;
  lineTotal: number;
  promotion?: Types.ObjectId; // the promotion that gave this item its discount
  promotionName?: string;
  batchAllocations: BatchAllocation[]; // filled at packing
}

// The discount code used on the order (automatic promotions are recorded on each item)
export interface OrderPromotion {
  promotion: Types.ObjectId;
  code: string;
  name: string;
  discount: number;
}

export interface OrderPricing {
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  total: number;
}

export interface OrderDeliveryZone {
  zone: Types.ObjectId;
  name: string;
  estimateText: string;
}

export interface OrderPayment {
  method: PaymentMethod;
  status: PaymentStatus;
  amountCollected?: number;
  collectedAt?: Date;
  remittanceStatus?: RemittanceStatus;
  remittedAt?: Date;
  remittanceRef?: string;
  provider?: string;
  providerRef?: string;
}

export interface StatusChange {
  status: OrderStatus;
  at: Date;
  by?: Types.ObjectId; // admin; empty when the customer placed the order
  note?: string;
}

export interface ContactAttempt {
  attemptNo: number;
  at: Date;
  outcome: ContactOutcome;
  note?: string;
  by?: Types.ObjectId;
}

export interface OrderCancellation {
  requestStatus?: CancellationRequestStatus;
  requestedVia?: CancellationSource;
  requestedAt?: Date;
  reason?: string;
  confirmedOnCall?: boolean;
  decidedAt?: Date;
  decidedBy?: Types.ObjectId;
}
// A parcel booked through a courier's API (Phase 20B: PostEx). The order's own trackingNumber
// is only set when the order is shipped; until then the booked number lives here.
export const BOOKING_STATUSES = [
  "booking",
  "booked",
  "failed",
  "unknown",
  "cancelled",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface OrderBooking {
  provider: "postex";
  status: BookingStatus; // unknown = PostEx did not answer, so we don't know if the parcel was created
  trackingNumber?: string;
  weightKg?: number;
  attemptAt: Date;
  bookedAt?: Date;
  cancelledAt?: Date;
  error?: string;
}
// What PostEx last said about the parcel (Phase 20C)
export interface CourierTracking {
  status?: string; // PostEx's own words, e.g. "Out For Delivery"
  event?: TrackingEvent; // what it means for us
  history: string[]; // PostEx's status messages, oldest first
  checkedAt?: Date;
  changedAt?: Date; // when the status last changed
  error?: string; // the last check failed
  advice?: { decision: "retry" | "return"; remarks: string; at: Date }; // shipper advice sent to PostEx
}
// PostEx's own charges for the parcel, read from tracking (Phase 20D)
export interface CourierCharges {
  fee: number;
  tax: number;
  reversalFee: number; // charged when a parcel comes back
  reversalTax: number;
  checkedAt: Date;
}

// Whether PostEx has paid the COD for this parcel to the store (Phase 20D)
export interface CourierSettlement {
  settled: boolean;
  settlementDate?: Date;
  upfrontDate?: Date;
  reserveDate?: Date;
  receipts: string[]; // PostEx cash payment receipt numbers
  checkedAt: Date;
  error?: string; // the last check failed
}

export interface OrderFulfillment {
  courier?: Courier;
  trackingNumber?: string;
  dispatchedAt?: Date;
  deliveredAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  booking?: OrderBooking;
  courierTracking?: CourierTracking;
  courierCharges?: CourierCharges;
  courierSettlement?: CourierSettlement;
  returnedAt?: Date;
  returnDecision?: ReturnDecision;
  courierFee?: number;
  codCharge?: number;
  packagingCost?: number;
}

export interface OrderFlags {
  stockShortfall: boolean;
  unlistedCity: boolean;
}

export interface OrderSource {
  sessionId?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  channel: OrderChannel; // website, or how a manual order reached the admin
  createdBy?: Types.ObjectId;
}

export interface IOrder {
  orderNumber: string;
  customer: Types.ObjectId;
  customerSnapshot: CustomerSnapshot;
  items: OrderItem[];
  pricing: OrderPricing;
  deliveryZone: OrderDeliveryZone;
  payment: OrderPayment;
  status: OrderStatus;
  statusHistory: StatusChange[];
  contactAttempts: ContactAttempt[];
  cancellation: OrderCancellation;
  fulfillment: OrderFulfillment;
  flags: OrderFlags;
  adminNotes?: string;
  source: OrderSource;
  reviewLinkUsedAt?: Date;
  promotion?: OrderPromotion;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderDocument = HydratedDocument<IOrder>;

// ── Schemas ───────────────────────────────────────────

const wholeNumber = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number",
};
const rupees = { type: Number, min: 0, validate: wholeNumber };

const addressSchema = new Schema<OrderAddress>(
  {
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200 },
    area: { type: String, trim: true, maxlength: 100 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    cityRef: { type: Schema.Types.ObjectId, ref: "City" },
    cityUnlisted: { type: Boolean, default: false },
    province: { type: String, enum: PROVINCES, required: true },
  },
  { _id: false },
);

const customerSnapshotSchema = new Schema<CustomerSnapshot>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    address: { type: addressSchema, required: true },
  },
  { _id: false },
);

const batchAllocationSchema = new Schema<BatchAllocation>(
  {
    batch: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    batchNumber: { type: String, required: true },
    expiryDate: { type: Date, required: true },
    qty: { type: Number, required: true, min: 1, validate: wholeNumber },
  },
  { _id: false },
);

const orderItemSchema = new Schema<OrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variant: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
    name: { type: String, required: true },
    variantLabel: { type: String, required: true },
    sku: { type: String, required: true },
    unitPrice: { ...rupees, required: true },
    unitCost: rupees,
    qty: { type: Number, required: true, min: 1, validate: wholeNumber },
    discount: { ...rupees, default: 0 },
    lineTotal: { ...rupees, required: true },
    promotion: { type: Schema.Types.ObjectId, ref: "Promotion" },
    promotionName: { type: String },
    batchAllocations: { type: [batchAllocationSchema], default: [] },
  },
  { _id: false },
);

const pricingSchema = new Schema<OrderPricing>(
  {
    subtotal: { ...rupees, required: true },
    discountTotal: { ...rupees, default: 0 },
    deliveryCharge: { ...rupees, required: true },
    total: { ...rupees, required: true },
  },
  { _id: false },
);

const deliveryZoneSchema = new Schema<OrderDeliveryZone>(
  {
    zone: { type: Schema.Types.ObjectId, ref: "DeliveryZone", required: true },
    name: { type: String, required: true },
    estimateText: { type: String, required: true },
  },
  { _id: false },
);

const paymentSchema = new Schema<OrderPayment>(
  {
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      default: "cod",
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: "pending",
    },
    amountCollected: rupees,
    collectedAt: { type: Date },
    remittanceStatus: { type: String, enum: REMITTANCE_STATUSES },
    remittedAt: { type: Date },
    remittanceRef: { type: String, trim: true, maxlength: 100 },
    provider: { type: String, trim: true },
    providerRef: { type: String, trim: true },
  },
  { _id: false },
);

const statusChangeSchema = new Schema<StatusChange>(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: "Admin" },
    note: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const contactAttemptSchema = new Schema<ContactAttempt>(
  {
    attemptNo: { type: Number, required: true, min: 1 }, // the service allows at most 3 unanswered calls
    at: { type: Date, required: true, default: Date.now },
    outcome: { type: String, enum: CONTACT_OUTCOMES, required: true },
    note: { type: String, trim: true, maxlength: 500 },
    by: { type: Schema.Types.ObjectId, ref: "Admin" },
  },
  { _id: false },
);

const cancellationSchema = new Schema<OrderCancellation>(
  {
    requestStatus: { type: String, enum: CANCELLATION_REQUEST_STATUSES },
    requestedVia: { type: String, enum: CANCELLATION_SOURCES },
    requestedAt: { type: Date },
    reason: { type: String, trim: true, maxlength: 500 },
    confirmedOnCall: { type: Boolean },
    decidedAt: { type: Date },
    decidedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
  },
  { _id: false },
);
const bookingSchema = new Schema<OrderBooking>(
  {
    provider: { type: String, enum: ["postex"], required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    trackingNumber: { type: String, trim: true, maxlength: 60 },
    weightKg: { type: Number, min: 0 },
    attemptAt: { type: Date, required: true },
    bookedAt: { type: Date },
    cancelledAt: { type: Date },
    error: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const courierTrackingSchema = new Schema<CourierTracking>(
  {
    status: { type: String, trim: true, maxlength: 100 },
    event: { type: String, enum: TRACKING_EVENTS },
    history: { type: [String], default: [] },
    checkedAt: { type: Date },
    changedAt: { type: Date },
    error: { type: String, maxlength: 500 },
    advice: {
      type: new Schema(
        {
          decision: { type: String, enum: ["retry", "return"], required: true },
          remarks: { type: String, maxlength: 300, required: true },
          at: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
  },
  { _id: false },
);

const courierChargesSchema = new Schema<CourierCharges>(
  {
    fee: { type: Number, min: 0, default: 0 },
    tax: { type: Number, min: 0, default: 0 },
    reversalFee: { type: Number, min: 0, default: 0 },
    reversalTax: { type: Number, min: 0, default: 0 },
    checkedAt: { type: Date, required: true },
  },
  { _id: false }
);

const courierSettlementSchema = new Schema<CourierSettlement>(
  {
    settled: { type: Boolean, default: false },
    settlementDate: { type: Date },
    upfrontDate: { type: Date },
    reserveDate: { type: Date },
    receipts: { type: [String], default: [] },
    checkedAt: { type: Date, required: true },
    error: { type: String, maxlength: 500 },
  },
  { _id: false }
);

const fulfillmentSchema = new Schema<OrderFulfillment>(
  {
    courier: { type: String, enum: COURIERS },
    trackingNumber: { type: String, trim: true, maxlength: 60 },
    dispatchedAt: { type: Date },
    deliveredAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, trim: true, maxlength: 500 },
    returnedAt: { type: Date },
    returnDecision: { type: String, enum: RETURN_DECISIONS },
    courierFee: rupees,
    booking: { type: bookingSchema },
    courierTracking: { type: courierTrackingSchema },
    courierCharges: { type: courierChargesSchema },
    courierSettlement: { type: courierSettlementSchema },
    codCharge: rupees,
    packagingCost: rupees,
  },
  { _id: false },
);

const flagsSchema = new Schema<OrderFlags>(
  {
    stockShortfall: { type: Boolean, default: false },
    unlistedCity: { type: Boolean, default: false },
  },
  { _id: false },
);

const sourceSchema = new Schema<OrderSource>(
  {
    channel: { type: String, enum: ORDER_CHANNELS, default: "website" },
    createdBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    sessionId: { type: String },
    referrer: { type: String, trim: true, maxlength: 500 },
    utmSource: { type: String, trim: true, maxlength: 100 },
    utmMedium: { type: String, trim: true, maxlength: 100 },
    utmCampaign: { type: String, trim: true, maxlength: 100 },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    customerSnapshot: { type: customerSnapshotSchema, required: true },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items: OrderItem[]) => items.length > 0,
        message: "An order needs at least one item",
      },
    },
    pricing: { type: pricingSchema, required: true },
    deliveryZone: { type: deliveryZoneSchema, required: true },
    payment: { type: paymentSchema, default: () => ({}) },
    status: { type: String, enum: ORDER_STATUSES, default: "new" },
    statusHistory: { type: [statusChangeSchema], default: [] },
    contactAttempts: { type: [contactAttemptSchema], default: [] },
    cancellation: { type: cancellationSchema, default: () => ({}) },
    fulfillment: { type: fulfillmentSchema, default: () => ({}) },
    flags: { type: flagsSchema, default: () => ({}) },
    adminNotes: { type: String, trim: true, maxlength: 2000 },
    source: { type: sourceSchema, default: () => ({}) },
    reviewLinkUsedAt: { type: Date },
    promotion: {
      type: new Schema<OrderPromotion>(
        {
          promotion: {
            type: Schema.Types.ObjectId,
            ref: "Promotion",
            required: true,
          },
          code: { type: String, required: true },
          name: { type: String, required: true },
          discount: { ...rupees, required: true },
        },
        { _id: false },
      ),
    },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ "customerSnapshot.phone": 1 });
orderSchema.index({ "fulfillment.trackingNumber": 1 }, { sparse: true });
orderSchema.index(
  { "fulfillment.booking.trackingNumber": 1 },
  { sparse: true },
);

const Order = model<IOrder>("Order", orderSchema);

export default Order;

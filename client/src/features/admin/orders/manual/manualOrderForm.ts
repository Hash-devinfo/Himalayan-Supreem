import type { ManualOrderInput, OrderChannel } from '../../../../api/manualOrders';
import type { ApiError } from '../../../../api/client';
import type { Province } from '../../../../lib/pakistan';
import { looksLikePkMobile } from '../../../../lib/phone';

// One size the admin added to the order
export interface OrderLine {
  variantId: string;
  productName: string;
  label: string;
  sku: string;
  price: number;
  available: number; // what can still be sold now
  qty: number;
}

export const NOT_LISTED = '__typed__'; // the "my city is not in the list" choice

export interface FormValues {
  channel: OrderChannel;
  name: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  area: string;
  cityId: string; // a city ID, NOT_LISTED, or '' (not chosen)
  cityName: string;
  province: Province | '';
  discountAmount: string;
  discountReason: string;
  note: string;
  confirmed: boolean;
}

export const EMPTY_FORM: FormValues = {
  channel: 'whatsapp',
  name: '',
  phone: '',
  email: '',
  line1: '',
  line2: '',
  area: '',
  cityId: '',
  cityName: '',
  province: '',
  discountAmount: '',
  discountReason: '',
  note: '',
  confirmed: false,
};

export const CHANNELS: { value: OrderChannel; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone', label: 'Phone call' },
  { value: 'other', label: 'Other' },
];

export type FieldKey = 'name' | 'phone' | 'email' | 'line1' | 'city' | 'cityName' | 'province' | 'items' | 'discountAmount' | 'discountReason';
export type FieldErrors = Partial<Record<FieldKey, string>>;

export const itemsTotal = (lines: OrderLine[]) => lines.reduce((sum, l) => sum + l.price * l.qty, 0);

export function discountValue(v: FormValues): number {
  const amount = Number(v.discountAmount);
  return v.discountAmount.trim() && Number.isFinite(amount) ? Math.round(amount) : 0;
}

// The same rules as the server, checked before sending so the admin sees them next to each field
export function validate(v: FormValues, lines: OrderLine[]): FieldErrors {
  const e: FieldErrors = {};
  if (v.name.trim().length < 2) e.name = 'Enter the customer name';
  if (!looksLikePkMobile(v.phone)) e.phone = 'Enter a Pakistani mobile number, e.g. 0300 1234567';
  if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address, or leave it empty';
  if (v.line1.trim().length < 5) e.line1 = 'Enter the full address (house, street)';
  if (!v.cityId) e.city = 'Choose the city';
  if (v.cityId === NOT_LISTED) {
    if (v.cityName.trim().length < 2) e.cityName = 'Type the city name';
    if (!v.province) e.province = 'Choose the province';
  }
  if (lines.length === 0) e.items = 'Add at least one item';

  if (v.discountAmount.trim()) {
    const amount = Number(v.discountAmount);
    if (!Number.isInteger(amount) || amount < 1) e.discountAmount = 'Enter a whole number of rupees, at least 1';
    else if (amount > itemsTotal(lines)) e.discountAmount = 'The discount cannot be more than the items total';
    if (v.discountReason.trim().length < 3) e.discountReason = 'Write why the discount is given';
  }
  return e;
}

export function buildBody(v: FormValues, lines: OrderLine[]): ManualOrderInput {
  const typed = v.cityId === NOT_LISTED;
  const discount = discountValue(v);
  return {
    channel: v.channel,
    name: v.name.trim(),
    phone: v.phone.trim(),
    ...(v.email.trim() ? { email: v.email.trim().toLowerCase() } : {}),
    address: {
      line1: v.line1.trim(),
      ...(v.line2.trim() ? { line2: v.line2.trim() } : {}),
      ...(v.area.trim() ? { area: v.area.trim() } : {}),
      ...(typed ? { cityName: v.cityName.trim(), province: v.province } : { cityId: v.cityId }),
    },
    items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
    confirmedWithCustomer: v.confirmed,
    ...(discount > 0 ? { discount: { amount: discount, reason: v.discountReason.trim() } } : {}),
    ...(v.note.trim() ? { note: v.note.trim() } : {}),
  };
}

// Puts the server's field messages next to the matching boxes; the rest stay in the top alert
const SERVER_FIELDS: Record<string, FieldKey> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  'address.line1': 'line1',
  'address.cityId': 'city',
  'address.cityName': 'cityName',
  'address.province': 'province',
  items: 'items',
  'discount.amount': 'discountAmount',
  'discount.reason': 'discountReason',
};

export function serverFieldErrors(error: ApiError): { fields: FieldErrors; other: string[] } {
  const fields: FieldErrors = {};
  const other: string[] = [];
  for (const d of error.details) {
    const key = SERVER_FIELDS[d.field] ?? (d.field.startsWith('items') ? 'items' : undefined);
    if (key && !fields[key]) fields[key] = d.message;
    else other.push(d.message);
  }
  return { fields, other };
}

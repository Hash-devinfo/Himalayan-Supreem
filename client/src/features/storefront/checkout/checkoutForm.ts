import type { ErrorDetail } from '../../../api/client';
import type { CheckoutInput } from '../../../api/checkout';
import { looksLikePkMobile } from '../../../lib/phone';
import type { Province } from '../../../lib/pakistan';

export const NOT_LISTED = '__typed__'; // "My city isn't in the list"

export interface CheckoutValues {
  name: string;
  phone: string;
  email: string;
  cityId: string; // a city ID, NOT_LISTED or ''
  cityName: string;
  province: Province | '';
  line1: string;
  line2: string;
  area: string;
}

export type FieldKey = keyof CheckoutValues;
export type FieldErrors = Partial<Record<FieldKey, string>>;

export const EMPTY_VALUES: CheckoutValues = {
  name: '',
  phone: '',
  email: '',
  cityId: '',
  cityName: '',
  province: '',
  line1: '',
  line2: '',
  area: '',
};

// Kept for this browser tab only, so going back to the cart doesn't lose what was typed
const DRAFT_KEY = 'checkout-draft';

export function loadDraft(): CheckoutValues {
  try {
    const saved = sessionStorage.getItem(DRAFT_KEY);
    return saved ? { ...EMPTY_VALUES, ...(JSON.parse(saved) as Partial<CheckoutValues>) } : EMPTY_VALUES;
  } catch {
    return EMPTY_VALUES;
  }
}

export function saveDraft(values: CheckoutValues): void {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch {
    // storage full or blocked: nothing to do
  }
}

export function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

// Quick checks before sending. The server checks everything again.
export function validate(v: CheckoutValues): FieldErrors {
  const e: FieldErrors = {};
  if (v.name.trim().length < 2) e.name = 'Please enter your name';
  if (!v.phone.trim()) e.phone = 'Please enter your mobile number';
  else if (!looksLikePkMobile(v.phone)) e.phone = 'Enter a Pakistani mobile number, e.g. 0300 1234567';
  if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address';
  if (!v.cityId) e.cityId = 'Choose your city';
  if (v.cityId === NOT_LISTED) {
    if (v.cityName.trim().length < 2) e.cityName = 'Type your city';
    if (!v.province) e.province = 'Choose your province';
  }
  if (v.line1.trim().length < 5) e.line1 = 'Please enter your full address (house, street)';
  return e;
}

export function cityChoice(v: CheckoutValues): { cityId: string } | { cityName: string; province: Province } | null {
  if (v.cityId === NOT_LISTED) {
    return v.cityName.trim().length >= 2 && v.province ? { cityName: v.cityName.trim(), province: v.province } : null;
  }
  return v.cityId ? { cityId: v.cityId } : null;
}

export function toCheckoutInput(v: CheckoutValues): CheckoutInput {
  return {
    name: v.name.trim(),
    phone: v.phone.trim(),
    email: v.email.trim() || undefined,
    address: {
      line1: v.line1.trim(),
      line2: v.line2.trim() || undefined,
      area: v.area.trim() || undefined,
      ...cityChoice(v),
    },
    paymentMethod: 'cod',
  };
}

// Server field names -> form fields
const SERVER_FIELDS: Record<string, FieldKey> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  'address.line1': 'line1',
  'address.line2': 'line2',
  'address.area': 'area',
  'address.cityId': 'cityId',
  'address.cityName': 'cityName',
  'address.province': 'province',
};

export function serverFieldErrors(details: ErrorDetail[]): FieldErrors {
  const e: FieldErrors = {};
  for (const d of details) {
    const key = SERVER_FIELDS[d.field];
    if (key && !e[key]) e[key] = d.message;
  }
  return e;
}

// Form fields in screen order, to move focus to the first problem
export const FIELD_ORDER: FieldKey[] = ['name', 'phone', 'email', 'cityId', 'cityName', 'province', 'line1', 'line2', 'area'];

// aria attributes that link a box to its error message (or its hint)
export function describedBy(id: string, error: string | undefined, hasHint: boolean): Record<string, unknown> {
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  };
}

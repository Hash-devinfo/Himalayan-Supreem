import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { PackageSearch } from 'lucide-react';
import { ApiError } from '../../api/client';
import type { CustomerOrder } from '../../api/orderTracking';
import FormAlert from '../../components/ui/FormAlert';
import { looksLikePkMobile } from '../../lib/phone';
import { STORE_NAME } from '../../lib/store';
import { useOrderLookup } from '../../features/storefront/queries';
import Field from '../../features/storefront/checkout/Field';
import { describedBy } from '../../features/storefront/checkout/checkoutForm';
import OrderStatusCard from '../../features/storefront/tracking/OrderStatusCard';
import { ORDER_NUMBER_PATTERN } from '../../features/storefront/tracking/trackingText';

// Order number + the phone used at checkout. The phone is never put in the page address.
export default function TrackOrderPage() {
  const [params] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('order') ?? '');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ orderNumber?: string; phone?: string }>({});
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [checkedPhone, setCheckedPhone] = useState('');
  const lookup = useOrderLookup();
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `Track your order – ${STORE_NAME}`;
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const number = orderNumber.trim().toUpperCase().replace(/\s+/g, '');
    const found: typeof errors = {};
    if (!ORDER_NUMBER_PATTERN.test(number)) found.orderNumber = 'Enter your order number as shown in your confirmation, e.g. ORD-261112-0001';
    if (!looksLikePkMobile(phone)) found.phone = 'Enter the mobile number you used for the order';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    lookup.mutate(
      { orderNumber: number, phone: phone.trim() },
      {
        onSuccess: (result) => {
          setOrder(result);
          setCheckedPhone(phone.trim());
          requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        },
        onError: () => setOrder(null),
      },
    );
  }

  const lookupError = lookup.error
    ? lookup.error instanceof ApiError
      ? lookup.error.message
      : 'We could not check your order. Please check your connection and try again.'
    : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:py-16">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage-soft text-sage">
          <PackageSearch className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">Track your order</h1>
        <p className="mt-2 text-muted">Enter your order number and the mobile number you ordered with.</p>
      </div>

      <form onSubmit={submit} noValidate className="mx-auto mt-8 max-w-xl space-y-5 rounded-3xl border border-line bg-surface p-5 sm:p-7">
        {lookupError && <FormAlert tone="danger" className="mb-0">{lookupError}</FormAlert>}
        <Field id="track-order" label="Order number" error={errors.orderNumber}>
          <input
            id="track-order"
            {...describedBy('track-order', errors.orderNumber, false)}
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="ORD-261112-0001"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={24}
            className="input-field uppercase tracking-wide"
          />
        </Field>
        <Field id="track-phone" label="Mobile number" error={errors.phone}>
          <input
            id="track-phone"
            {...describedBy('track-phone', errors.phone, false)}
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0300 1234567"
            autoComplete="tel"
            maxLength={16}
            className="input-field"
          />
        </Field>
        <button type="submit" disabled={lookup.isPending} className="btn-primary w-full py-3.5 text-base">
          {lookup.isPending ? 'Checking…' : 'Track order'}
        </button>
      </form>

      <div ref={resultRef} className="mt-10 scroll-mt-36" aria-live="polite">
        {order && <OrderStatusCard order={order} phone={checkedPhone} onUpdated={setOrder} />}
      </div>
    </div>
  );
}

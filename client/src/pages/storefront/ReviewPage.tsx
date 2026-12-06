import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CircleCheck, Star } from 'lucide-react';
import { ApiError } from '../../api/client';
import type { ReviewAccess, ReviewOptions } from '../../api/storeReviews';
import FormAlert from '../../components/ui/FormAlert';
import { looksLikePkMobile } from '../../lib/phone';
import { STORE_NAME } from '../../lib/store';
import { useReviewOptions } from '../../features/storefront/queries';
import Field from '../../features/storefront/checkout/Field';
import { describedBy } from '../../features/storefront/checkout/checkoutForm';
import ReviewForm from '../../features/storefront/reviews/ReviewForm';
import { ORDER_NUMBER_PATTERN } from '../../features/storefront/tracking/trackingText';

// /review?order=…&code=… (the link sent after delivery) or order number + phone
export default function ReviewPage() {
  const [params] = useSearchParams();
  const linkOrder = params.get('order') ?? '';
  const linkCode = params.get('code') ?? '';
  const [orderNumber, setOrderNumber] = useState(linkOrder);
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ orderNumber?: string; phone?: string }>({});
  const [access, setAccess] = useState<ReviewAccess | null>(null);
  const [options, setOptions] = useState<ReviewOptions | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  const check = useReviewOptions();
  const triedLink = useRef(false);

  useEffect(() => {
    document.title = `Review your order – ${STORE_NAME}`;
  }, []);

  function open(a: ReviewAccess) {
    check.mutate(a, {
      onSuccess: (result) => {
        setAccess(a);
        setOptions(result);
      },
    });
  }

  // The review link opens the form straight away
  useEffect(() => {
    if (triedLink.current || !linkOrder || !linkCode) return;
    triedLink.current = true;
    open({ orderNumber: linkOrder.toUpperCase(), code: linkCode });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the link in the address
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const number = orderNumber.trim().toUpperCase().replace(/\s+/g, '');
    const found: typeof errors = {};
    if (!ORDER_NUMBER_PATTERN.test(number)) found.orderNumber = 'Enter your order number, e.g. ORD-261112-0001';
    if (!looksLikePkMobile(phone)) found.phone = 'Enter the mobile number you used for the order';
    setErrors(found);
    if (Object.keys(found).length === 0) open({ orderNumber: number, phone: phone.trim() });
  }

  const checkError = check.error ? (check.error instanceof ApiError ? check.error.message : 'We could not check your order. Please try again.') : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-16">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-soft text-warning">
          <Star className="h-7 w-7 fill-current" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
          {options ? `How was your order, ${options.customerName}?` : 'Review your order'}
        </h1>
        <p className="mt-2 text-muted">
          {options ? `Order ${options.orderNumber}` : 'Reviews come only from customers whose order has been delivered.'}
        </p>
      </div>

      <div className="mt-8">
        {thanks ? (
          <div className="rounded-3xl bg-sage-soft p-8 text-center">
            <CircleCheck className="mx-auto h-10 w-10 text-sage" aria-hidden="true" />
            <p className="mt-3 text-lg font-semibold">{thanks}</p>
            <Link to="/shop" className="btn-primary mt-6">Continue shopping</Link>
          </div>
        ) : options && access ? (
          options.allReviewed ? (
            <div className="rounded-3xl bg-sage-soft p-8 text-center">
              <p className="font-semibold">You've already reviewed everything in this order. Thank you!</p>
              <Link to="/shop" className="btn-secondary mt-6">Continue shopping</Link>
            </div>
          ) : (
            <ReviewForm
              access={access}
              options={options}
              onDone={(message) => {
                setThanks(message);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )
        ) : linkCode && check.isPending ? (
          <p className="text-center text-muted">Opening your review form…</p>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl border border-line bg-surface p-5 sm:p-7">
            {checkError && <FormAlert tone="danger" className="mb-0">{checkError}</FormAlert>}
            <Field id="rv-order" label="Order number" error={errors.orderNumber}>
              <input
                id="rv-order"
                {...describedBy('rv-order', errors.orderNumber, false)}
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                placeholder="ORD-261112-0001"
                autoComplete="off"
                spellCheck={false}
                maxLength={24}
                className="input-field uppercase tracking-wide"
              />
            </Field>
            <Field id="rv-phone" label="Mobile number" error={errors.phone}>
              <input
                id="rv-phone"
                {...describedBy('rv-phone', errors.phone, false)}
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
            <button type="submit" disabled={check.isPending} className="btn-primary w-full py-3.5 text-base">
              {check.isPending ? 'Checking…' : 'Continue'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

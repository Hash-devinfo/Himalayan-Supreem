import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ChevronDown, Lock, Wallet } from 'lucide-react';
import { ApiError } from '../../api/client';
import FormAlert from '../../components/ui/FormAlert';
import Skeleton from '../../components/ui/Skeleton';
import { formatRs } from '../../lib/format';
import { PROVINCES } from '../../lib/pakistan';
import { STORE_NAME } from '../../lib/store';
import { trackCheckoutStart, visitSource } from '../../lib/analytics';
import {
  useCart,
  useCheckoutCities,
  useDeliveryQuote,
  usePlaceOrder,
  useStoreInfo,
  useStorePages,
} from '../../features/storefront/queries';
import Field from '../../features/storefront/checkout/Field';
import CityCombobox from '../../features/storefront/checkout/CityCombobox';
import CheckoutSummary from '../../features/storefront/checkout/CheckoutSummary';
import {
  cityChoice,
  clearDraft,
  describedBy,
  FIELD_ORDER,
  loadDraft,
  NOT_LISTED,
  saveDraft,
  serverFieldErrors,
  toCheckoutInput,
  validate,
  type CheckoutValues,
  type FieldErrors,
  type FieldKey,
} from '../../features/storefront/checkout/checkoutForm';
import type { OrderPlacedState } from './OrderConfirmedPage';

const sectionTitle = 'flex items-center gap-3 text-lg font-semibold';
const stepNumber = 'flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm text-canvas';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { data: cart, isPending: cartLoading } = useCart();
  const { data: store } = useStoreInfo();
  const { data: pages = [] } = useStorePages();
  const cities = useCheckoutCities();
  const placeOrder = usePlaceOrder();

  const [values, setValues] = useState<CheckoutValues>(loadDraft);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    document.title = `Checkout – ${STORE_NAME}`;
    trackCheckoutStart();
  }, []);

  useEffect(() => saveDraft(values), [values]);

  // Delivery quote for the cart's items to the chosen city
  const city = cityChoice(values);
  const quoteInput = useMemo(() => {
    const items = cart?.items.filter((l) => l.inStock).map((l) => ({ variantId: l.variantId, quantity: l.quantity })) ?? [];
    return city && items.length > 0 ? { ...city, items } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- city is rebuilt every render; its parts are the real inputs
  }, [cart, values.cityId, values.cityName, values.province]);
  const quote = useDeliveryQuote(quoteInput);

  function set<K extends FieldKey>(key: K, value: CheckoutValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function focusFirstError(e: FieldErrors) {
    const first = FIELD_ORDER.find((k) => e[k]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#co-${first}`)?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError(found);
      return;
    }
    if (!cart) return;

    const snapshot = { cart, quote: quote.data };
    placeOrder.mutate({ ...toCheckoutInput(values), source: visitSource() }, {
      onSuccess: (order) => {
        clearDraft();
        const state: OrderPlacedState = {
          orderNumber: order.orderNumber,
          name: values.name.trim(),
          phone: values.phone.trim(),
          items: snapshot.cart.items.filter((l) => l.inStock),
          itemsTotal: snapshot.cart.itemsTotal,
          discountTotal: snapshot.cart.discountTotal,
          subtotal: snapshot.cart.subtotal,
          delivery: snapshot.quote?.available ? snapshot.quote.charge : null,
          estimateText: snapshot.quote?.available ? snapshot.quote.estimateText : null,
        };
        navigate('/order/placed', { replace: true, state });
      },
      onError: (error) => {
        if (error instanceof ApiError) {
          const fieldErrors = serverFieldErrors(error.details);
          setErrors(fieldErrors);
          setFormError(error.message);
          focusFirstError(fieldErrors);
        } else {
          setFormError('Your order could not be sent. Please check your connection and try again.');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  if (cartLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="mt-8 h-96 rounded-3xl" />
      </div>
    );
  }

  // Nothing to buy: back to the cart (it explains why)
  if (!cart || cart.items.length === 0 || (!cart.canCheckout && !placeOrder.isPending)) {
    return <Navigate to="/cart" replace />;
  }

  const unavailable = quote.data !== undefined && !quote.data.available;
  const total = quote.data?.available ? cart.subtotal + quote.data.charge : null;
  const policyPages = pages.filter((p) => ['terms', 'refund', 'delivery', 'privacy'].includes(p.slug));
  const input = (key: FieldKey, hasHint = false) => ({ id: `co-${key}`, ...describedBy(`co-${key}`, errors[key], hasHint) });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Checkout</h1>
        <Link to="/cart" className="text-sm font-semibold text-sage underline-offset-4 hover:underline">
          Back to cart
        </Link>
      </div>

      {/* Phone: the order summary folds away above the form */}
      <details className="group mt-6 rounded-2xl border border-line bg-surface lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            Order summary
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </span>
          <span>{total !== null ? formatRs(total) : formatRs(cart.subtotal)}</span>
        </summary>
        <div className="border-t border-line p-4">
          <CheckoutSummary cart={cart} quote={quote.data} quoteLoading={quote.isFetching} whatsappLink={store?.whatsappLink} />
        </div>
      </details>

      {formError && (
        <FormAlert tone="danger" className="mt-6">
          {formError}
        </FormAlert>
      )}

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_24rem]">
        <form ref={formRef} onSubmit={submit} noValidate className="space-y-10">
          <section aria-labelledby="co-contact" className="space-y-5">
            <h2 id="co-contact" className={sectionTitle}>
              <span className={stepNumber} aria-hidden="true">1</span> Your details
            </h2>
            <Field id="co-name" label="Full name" error={errors.name}>
              <input {...input('name')} value={values.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" maxLength={80} className="input-field" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="co-phone" label="Mobile number" error={errors.phone} hint="We'll call this number to confirm your order.">
                <input
                  {...input('phone', true)}
                  type="tel"
                  inputMode="tel"
                  value={values.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  autoComplete="tel"
                  placeholder="0300 1234567"
                  maxLength={16}
                  className="input-field"
                />
              </Field>
              <Field id="co-email" label="Email" optional error={errors.email} hint="For your order updates.">
                <input
                  {...input('email', true)}
                  type="email"
                  inputMode="email"
                  value={values.email}
                  onChange={(e) => set('email', e.target.value)}
                  autoComplete="email"
                  maxLength={120}
                  className="input-field"
                />
              </Field>
            </div>
          </section>

          <section aria-labelledby="co-address" className="space-y-5">
            <h2 id="co-address" className={sectionTitle}>
              <span className={stepNumber} aria-hidden="true">2</span> Delivery address
            </h2>
            <Field id="co-cityId" label="City" error={errors.cityId ?? (cities.isError ? 'The city list could not be loaded. Choose "My city isn\'t listed".' : undefined)}>
              <CityCombobox
                id="co-cityId"
                cities={cities.data ?? []}
                loading={cities.isPending}
                value={values.cityId}
                onChange={(id) => set('cityId', id)}
                invalid={Boolean(errors.cityId)}
                describedById={errors.cityId ? 'co-cityId-error' : undefined}
              />
            </Field>
            {values.cityId === NOT_LISTED && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="co-cityName" label="Your city" error={errors.cityName}>
                  <input {...input('cityName')} value={values.cityName} onChange={(e) => set('cityName', e.target.value)} autoComplete="address-level2" maxLength={60} className="input-field" />
                </Field>
                <Field id="co-province" label="Province" error={errors.province}>
                  <select
                    {...input('province')}
                    value={values.province}
                    onChange={(e) => set('province', e.target.value as CheckoutValues['province'])}
                    autoComplete="address-level1"
                    className="input-field"
                  >
                    <option value="">Choose…</option>
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <Field id="co-line1" label="Address" error={errors.line1} hint="House number, street, block or sector">
              <input {...input('line1', true)} value={values.line1} onChange={(e) => set('line1', e.target.value)} autoComplete="address-line1" maxLength={200} className="input-field" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="co-area" label="Area or neighbourhood" optional error={errors.area}>
                <input {...input('area')} value={values.area} onChange={(e) => set('area', e.target.value)} maxLength={100} className="input-field" />
              </Field>
              <Field id="co-line2" label="Nearby landmark" optional error={errors.line2}>
                <input {...input('line2')} value={values.line2} onChange={(e) => set('line2', e.target.value)} autoComplete="address-line2" maxLength={200} className="input-field" />
              </Field>
            </div>
          </section>

          <section aria-labelledby="co-payment" className="space-y-4">
            <h2 id="co-payment" className={sectionTitle}>
              <span className={stepNumber} aria-hidden="true">3</span> Payment
            </h2>
            <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-ink bg-surface p-4">
              <input type="radio" name="payment" value="cod" checked readOnly className="h-4 w-4 accent-ink" />
              <Wallet className="h-5 w-5 text-sage" aria-hidden="true" />
              <span>
                <span className="block font-semibold">{store?.paymentMethods?.find((m) => m.method === 'cod')?.label ?? 'Cash on delivery'}</span>
                <span className="text-sm text-muted">Pay in cash when your order arrives.</span>
              </span>
            </label>
          </section>

          <div className="space-y-4 border-t border-line pt-8">
            {policyPages.length > 0 && (
              <p className="text-sm text-muted">
                By placing your order you agree to our{' '}
                {policyPages.map((p, i) => (
                  <span key={p.slug}>
                    {i > 0 && (i === policyPages.length - 1 ? ' and ' : ', ')}
                    <Link to={`/policies/${p.slug}`} target="_blank" className="font-medium text-ink underline underline-offset-2">
                      {p.title}
                    </Link>
                  </span>
                ))}
                .
              </p>
            )}
            <button type="submit" disabled={placeOrder.isPending || unavailable} className="btn-primary w-full gap-2 py-4 text-base">
              <Lock className="h-4 w-4" aria-hidden="true" />
              {placeOrder.isPending ? 'Placing your order…' : total !== null ? `Place order · ${formatRs(total)}` : 'Place order'}
            </button>
            {unavailable && <p className="text-center text-sm text-warning">We can't deliver to this city yet. See the note in the order summary.</p>}
          </div>
        </form>

        <aside className="hidden lg:block">
          <div className="sticky top-36 rounded-3xl border border-line bg-surface p-6">
            <h2 className="mb-5 text-lg font-semibold">Order summary</h2>
            <CheckoutSummary cart={cart} quote={quote.data} quoteLoading={quote.isFetching} whatsappLink={store?.whatsappLink} />
          </div>
        </aside>
      </div>
    </div>
  );
}

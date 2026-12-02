import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Minus, PackagePlus, Plus, Trash2 } from "lucide-react";
import { ApiError } from "../../../api/client";
import { deliveryApi, type DeliveryQuoteInput } from "../../../api/delivery";
import {
  MAX_ORDER_LINES,
  MAX_QTY_PER_ITEM,
  manualOrdersApi,
  type ManualOrderInput,
} from "../../../api/manualOrders";
import FormAlert from "../../../components/ui/FormAlert";
import Modal from "../../../components/ui/Modal";
import { Panel } from "../../../features/admin/dashboard/DashboardPanel";
import ItemPicker from "../../../features/admin/orders/manual/ItemPicker";
import {
  buildBody,
  CHANNELS,
  discountValue,
  EMPTY_FORM,
  itemsTotal,
  NOT_LISTED,
  serverFieldErrors,
  validate,
  type FieldErrors,
  type FieldKey,
  type FormValues,
  type OrderLine,
} from "../../../features/admin/orders/manual/manualOrderForm";
import OrderSummaryCard from "../../../features/admin/orders/manual/OrderSummaryCard";
import { ORDERS_KEY } from "../../../features/admin/orders/queries";
import { PRODUCTS_KEY } from "../../../features/admin/products/queries";
import { formatRs } from "../../../lib/format";
import { PROVINCES, type Province } from "../../../lib/pakistan";

function Field({
  id,
  label,
  optional,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}{" "}
        {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default function NewOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [topErrors, setTopErrors] = useState<{
    message: string;
    list: string[];
  } | null>(null);
  const [picking, setPicking] = useState(false);

  const cities = useQuery({
    queryKey: ["delivery", "cities"],
    queryFn: deliveryApi.publicCities,
    staleTime: 10 * 60_000,
  });

  const create = useMutation({
    mutationFn: (body: ManualOrderInput) => manualOrdersApi.create(body),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY }); // stock went down
      navigate(`/admin/orders/${data.order.orderNumber}`);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        const { fields, other } = serverFieldErrors(error);
        setErrors(fields);
        setTopErrors({ message: error.message, list: other });
      } else {
        setTopErrors({
          message:
            "Could not reach the server. Check your connection and try again.",
          list: [],
        });
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
  });

  // Typing in a box clears its error message straight away
  const ERROR_FOR: Partial<Record<keyof FormValues, FieldKey>> = {
    name: "name",
    phone: "phone",
    email: "email",
    line1: "line1",
    cityId: "city",
    cityName: "cityName",
    province: "province",
    discountAmount: "discountAmount",
    discountReason: "discountReason",
  };
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    const errorKey = ERROR_FOR[key];
    if (errorKey && errors[errorKey])
      setErrors((prev) => ({ ...prev, [errorKey]: undefined }));
  };
  const errorProps = (key: FieldKey) =>
    errors[key]
      ? {
          "aria-invalid": true as const,
          "aria-describedby": `mo-${key}-error`,
          className: "input-field border-danger",
        }
      : { className: "input-field" };

  function setQty(variantId: string, qty: number) {
    setLines((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, qty } : l)),
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setTopErrors(null);
    const found = validate(values, lines);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setTopErrors({ message: "Please fix the highlighted fields.", list: [] });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    create.mutate(buildBody(values, lines));
  }

  // The delivery charge needs the items and a complete city
  const typedCity = values.cityId === NOT_LISTED;
  const cityReady = typedCity
    ? values.cityName.trim().length >= 2 && Boolean(values.province)
    : Boolean(values.cityId);
  const quoteInput: DeliveryQuoteInput | null =
    lines.length > 0 && cityReady
      ? {
          items: lines.map((l) => ({
            variantId: l.variantId,
            quantity: l.qty,
          })),
          ...(typedCity
            ? {
                cityName: values.cityName.trim(),
                province: values.province as Province,
              }
            : { cityId: values.cityId }),
        }
      : null;

  const maxQty = (l: OrderLine) =>
    Math.max(1, Math.min(MAX_QTY_PER_ITEM, l.available));

  return (
    <>
      <form
        onSubmit={submit}
        noValidate
        className="mx-auto max-w-6xl space-y-6"
      >
        <div className="space-y-3">
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All orders
          </Link>
          <div>
            <h1 className="text-2xl font-medium">New order</h1>
            <p className="mt-1 text-sm text-muted">
              For customers who order by WhatsApp or phone. Same prices, stock
              and delivery rules as the website.
            </p>
          </div>
        </div>

        {topErrors && (
          <FormAlert tone="danger" className="">
            <span className="block">{topErrors.message}</span>
            {topErrors.list.length > 0 && (
              <ul className="mt-1 list-disc pl-4">
                {topErrors.list.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </FormAlert>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Items */}
            <Panel
              title="Items"
              subtitle={`Up to ${MAX_QTY_PER_ITEM} of each size.`}
              action={
                lines.length < MAX_ORDER_LINES ? (
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="btn-primary shrink-0 gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add item
                  </button>
                ) : undefined
              }
            >
              {lines.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                  <PackagePlus
                    className="h-6 w-6 text-muted"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-muted">No items yet.</p>
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="btn-secondary px-3 py-1.5 text-sm"
                  >
                    Add the first item
                  </button>
                  {errors.items && (
                    <p className="text-xs text-danger">{errors.items}</p>
                  )}
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-line">
                    {lines.map((l) => (
                      <li
                        key={l.variantId}
                        className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1 basis-48">
                          <p className="truncate text-sm font-medium">
                            {l.productName}
                          </p>
                          <p className="text-xs text-muted">
                            {l.label} · {formatRs(l.price)} each · {l.available}{" "}
                            available
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          role="group"
                          aria-label={`Quantity of ${l.productName} ${l.label}`}
                        >
                          <button
                            type="button"
                            onClick={() => setQty(l.variantId, l.qty - 1)}
                            disabled={l.qty <= 1}
                            aria-label="One less"
                            className="rounded-md border border-line p-1.5 disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span
                            className="w-8 text-center text-sm tabular-nums"
                            aria-live="polite"
                          >
                            {l.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQty(l.variantId, l.qty + 1)}
                            disabled={l.qty >= maxQty(l)}
                            aria-label="One more"
                            className="rounded-md border border-line p-1.5 disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="w-24 text-right text-sm tabular-nums">
                          {formatRs(l.price * l.qty)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) =>
                              prev.filter((x) => x.variantId !== l.variantId),
                            )
                          }
                          aria-label={`Remove ${l.productName} ${l.label}`}
                          className="rounded-md p-1.5 text-muted hover:bg-sage-soft hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  {errors.items && (
                    <p className="px-4 pb-3 text-xs text-danger">
                      {errors.items}
                    </p>
                  )}
                </>
              )}
            </Panel>

            {/* Customer */}
            <Panel title="Customer">
              <div className="space-y-4 p-4">
                <fieldset>
                  <legend className="text-sm font-medium">
                    How did they order?
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {CHANNELS.map((c) => (
                      <label
                        key={c.value}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage ${
                          values.channel === c.value
                            ? "border-ink bg-ink text-canvas"
                            : "border-line bg-surface text-muted hover:border-ink hover:text-ink"
                        }`}
                      >
                        <input
                          type="radio"
                          name="channel"
                          value={c.value}
                          checked={values.channel === c.value}
                          onChange={() => set("channel", c.value)}
                          className="sr-only"
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="mo-name" label="Name" error={errors.name}>
                    <input
                      id="mo-name"
                      value={values.name}
                      maxLength={80}
                      autoComplete="off"
                      onChange={(e) => set("name", e.target.value)}
                      {...errorProps("name")}
                    />
                  </Field>
                  <Field
                    id="mo-phone"
                    label="Mobile number"
                    error={errors.phone}
                    hint="Used for the confirmation call and WhatsApp updates."
                  >
                    <input
                      id="mo-phone"
                      type="tel"
                      inputMode="tel"
                      value={values.phone}
                      placeholder="0300 1234567"
                      autoComplete="off"
                      onChange={(e) => set("phone", e.target.value)}
                      {...errorProps("phone")}
                    />
                  </Field>
                </div>
                <Field
                  id="mo-email"
                  label="Email"
                  optional
                  error={errors.email}
                  hint="Add it only if the customer wants order emails."
                >
                  <input
                    id="mo-email"
                    type="email"
                    inputMode="email"
                    value={values.email}
                    autoComplete="off"
                    onChange={(e) => set("email", e.target.value)}
                    {...errorProps("email")}
                  />
                </Field>
              </div>
            </Panel>

            {/* Address */}
            <Panel title="Delivery address">
              <div className="space-y-4 p-4">
                <Field
                  id="mo-line1"
                  label="Address"
                  error={errors.line1}
                  hint="House number, street"
                >
                  <input
                    id="mo-line1"
                    value={values.line1}
                    maxLength={200}
                    autoComplete="off"
                    onChange={(e) => set("line1", e.target.value)}
                    {...errorProps("line1")}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="mo-line2" label="Address line 2" optional>
                    <input
                      id="mo-line2"
                      value={values.line2}
                      maxLength={200}
                      autoComplete="off"
                      onChange={(e) => set("line2", e.target.value)}
                      className="input-field"
                    />
                  </Field>
                  <Field id="mo-area" label="Area or sector" optional>
                    <input
                      id="mo-area"
                      value={values.area}
                      maxLength={100}
                      autoComplete="off"
                      onChange={(e) => set("area", e.target.value)}
                      className="input-field"
                    />
                  </Field>
                </div>
                <Field id="mo-city" label="City" error={errors.city}>
                  <select
                    id="mo-city"
                    value={values.cityId}
                    onChange={(e) => set("cityId", e.target.value)}
                    disabled={cities.isPending}
                    {...errorProps("city")}
                  >
                    <option value="">
                      {cities.isPending ? "Loading cities…" : "Choose a city"}
                    </option>
                    {cities.data?.cities.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                    <option value={NOT_LISTED}>City not in the list…</option>
                  </select>
                </Field>
                {typedCity && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      id="mo-cityName"
                      label="City name"
                      error={errors.cityName}
                    >
                      <input
                        id="mo-cityName"
                        value={values.cityName}
                        maxLength={60}
                        onChange={(e) => set("cityName", e.target.value)}
                        {...errorProps("cityName")}
                      />
                    </Field>
                    <Field
                      id="mo-province"
                      label="Province"
                      error={errors.province}
                    >
                      <select
                        id="mo-province"
                        value={values.province}
                        onChange={(e) =>
                          set("province", e.target.value as Province | "")
                        }
                        {...errorProps("province")}
                      >
                        <option value="">Choose a province</option>
                        {PROVINCES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}
                {cities.isError && (
                  <p className="text-xs text-danger">
                    The city list could not be loaded. Choose “City not in the
                    list” and type it.
                  </p>
                )}
              </div>
            </Panel>

            {/* Discount and note */}
            <Panel
              title="Discount and note"
              subtitle="Both optional. Discount codes and automatic sales don't apply to manual orders."
            >
              <div className="space-y-4 p-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field
                    id="mo-discountAmount"
                    label="Discount (Rs)"
                    optional
                    error={errors.discountAmount}
                  >
                    <input
                      id="mo-discountAmount"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={values.discountAmount}
                      onChange={(e) => set("discountAmount", e.target.value)}
                      {...errorProps("discountAmount")}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field
                      id="mo-discountReason"
                      label="Reason for the discount"
                      optional={!values.discountAmount.trim()}
                      error={errors.discountReason}
                      hint="Kept in the audit log."
                    >
                      <input
                        id="mo-discountReason"
                        value={values.discountReason}
                        maxLength={300}
                        onChange={(e) => set("discountReason", e.target.value)}
                        {...errorProps("discountReason")}
                      />
                    </Field>
                  </div>
                </div>
                <Field
                  id="mo-note"
                  label="Private note"
                  optional
                  hint="Only admins see it, on the order page."
                >
                  <textarea
                    id="mo-note"
                    rows={2}
                    value={values.note}
                    maxLength={1000}
                    onChange={(e) => set("note", e.target.value)}
                    className="input-field"
                  />
                </Field>
              </div>
            </Panel>
          </div>

          <div className="lg:sticky lg:top-20">
            <OrderSummaryCard
              itemsTotal={itemsTotal(lines)}
              discount={
                discountValue(values) > 0 &&
                discountValue(values) <= itemsTotal(lines)
                  ? discountValue(values)
                  : 0
              }
              quoteInput={quoteInput}
              confirmed={values.confirmed}
              onConfirmedChange={(v) => set("confirmed", v)}
              submitting={create.isPending}
            />
          </div>
        </div>
      </form>

      {/* Outside the form, so pressing Enter in its search box doesn't submit the order */}
      <Modal
        open={picking}
        onClose={() => setPicking(false)}
        title="Add an item"
      >
        <ItemPicker
          addedIds={lines.map((l) => l.variantId)}
          onAdd={(line) => {
            setLines((prev) => [...prev, line]);
            setErrors((prev) => ({ ...prev, items: undefined }));
            setPicking(false);
          }}
        />
      </Modal>
    </>
  );
}

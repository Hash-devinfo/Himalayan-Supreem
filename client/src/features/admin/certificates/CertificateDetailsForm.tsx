import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { certificatesApi, type AdminCertificate, type CertificateInput } from '../../../api/certificates';
import FormAlert from '../../../components/ui/FormAlert';
import { Panel } from '../dashboard/DashboardPanel';
import { useCertificateMutation } from './queries';

type Values = { title: string; issuer: string; certificateNumber: string; issueDate: string; expiryDate: string; notes: string };
type Errors = Partial<Record<keyof Values, string>>;

const TEXT_KEYS = ['title', 'issuer', 'certificateNumber', 'notes'] as const;
const DATE_KEYS = ['issueDate', 'expiryDate'] as const;

function startValues(c?: AdminCertificate): Values {
  return {
    title: c?.title ?? '',
    issuer: c?.issuer ?? '',
    certificateNumber: c?.certificateNumber ?? '',
    issueDate: c?.issueDate ?? '',
    expiryDate: c?.expiryDate ?? '',
    notes: c?.notes ?? '',
  };
}

function check(v: Values): Errors {
  const errors: Errors = {};
  if (v.title.trim().length < 3) errors.title = 'Give the certificate a title (at least 3 characters)';
  if (v.issueDate && v.expiryDate && v.expiryDate <= v.issueDate) errors.expiryDate = 'Expiry date must be after the issue date';
  return errors;
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-xs text-danger">{message}</p> : null;
}

interface Props {
  certificate?: AdminCertificate;
  onSaved: (id: string, created: boolean) => void;
}

// Title, issuer, number, dates and private notes
export default function CertificateDetailsForm({ certificate, onSaved }: Props) {
  const initial = startValues(certificate);
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const save = useCertificateMutation((body: CertificateInput) =>
    certificate ? certificatesApi.update(certificate.id, body) : certificatesApi.create(body as CertificateInput & { title: string }),
  );

  const set = (key: keyof Values, value: string) => setValues((prev) => ({ ...prev, [key]: value }));
  const dirty = (Object.keys(values) as (keyof Values)[]).some((k) => values[k] !== initial[k]);

  // Only what changed is sent; an emptied date is sent as null to clear it
  function buildBody(): CertificateInput {
    const body: CertificateInput = {};
    for (const key of TEXT_KEYS) {
      const value = values[key].trim();
      if (certificate ? value !== initial[key] : value) body[key] = value;
    }
    for (const key of DATE_KEYS) {
      const value = values[key];
      if (certificate ? value !== initial[key] : value) body[key] = value || null;
    }
    return body;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(buildBody(), { onSuccess: (data) => onSaved(data.certificate.id, !certificate) });
  }

  const serverError = save.error instanceof ApiError ? save.error : null;
  const inputClass = (key: keyof Values) => `input-field ${errors[key] ? 'border-danger' : ''}`;

  return (
    <Panel title="Details" subtitle="Title, issuer and dates are shown to customers. Notes are private.">
      <form onSubmit={submit} noValidate>
        <div className="space-y-4 p-4">
          {save.isError && (
            <FormAlert tone="danger" className="">
              <span className="block">{serverError?.message ?? 'Could not reach the server. Try again.'}</span>
              {serverError && serverError.details.length > 0 && (
                <ul className="mt-1 list-disc pl-4">
                  {serverError.details.map((d) => (
                    <li key={`${d.field}-${d.message}`}>{d.message}</li>
                  ))}
                </ul>
              )}
            </FormAlert>
          )}

          <div>
            <label htmlFor="cert-title" className="block text-sm font-medium">Title</label>
            <input
              id="cert-title"
              value={values.title}
              maxLength={150}
              onChange={(e) => set('title', e.target.value)}
              placeholder="e.g. Lab test report – heavy metals"
              className={inputClass('title')}
            />
            <FieldError message={errors.title} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cert-issuer" className="block text-sm font-medium">
                Issued by <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="cert-issuer" value={values.issuer} maxLength={150} onChange={(e) => set('issuer', e.target.value)} placeholder="Laboratory or authority" className={inputClass('issuer')} />
            </div>
            <div>
              <label htmlFor="cert-number" className="block text-sm font-medium">
                Certificate number <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="cert-number" value={values.certificateNumber} maxLength={100} onChange={(e) => set('certificateNumber', e.target.value)} className={inputClass('certificateNumber')} />
            </div>
            <div>
              <label htmlFor="cert-issue" className="block text-sm font-medium">
                Issue date <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="cert-issue" type="date" value={values.issueDate} onChange={(e) => set('issueDate', e.target.value)} className={inputClass('issueDate')} />
            </div>
            <div>
              <label htmlFor="cert-expiry" className="block text-sm font-medium">
                Expiry date <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="cert-expiry" type="date" value={values.expiryDate} onChange={(e) => set('expiryDate', e.target.value)} aria-describedby="cert-expiry-help" className={inputClass('expiryDate')} />
              <p id="cert-expiry-help" className="mt-1.5 text-xs text-muted">After this date it is hidden from customers automatically.</p>
              <FieldError message={errors.expiryDate} />
            </div>
          </div>

          <div>
            <label htmlFor="cert-notes" className="block text-sm font-medium">
              Private notes <span className="font-normal text-muted">(optional, never shown to customers)</span>
            </label>
            <textarea id="cert-notes" rows={3} value={values.notes} maxLength={1000} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. where the original is kept, who to contact for renewal" className={inputClass('notes')} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-line px-4 py-3">
          {certificate && dirty && <span className="mr-auto text-xs text-warning">Unsaved changes</span>}
          <button type="submit" disabled={save.isPending || (Boolean(certificate) && !dirty)} className="btn-primary gap-2 px-4 py-2">
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {certificate ? 'Save' : 'Create certificate'}
          </button>
        </div>
      </form>
    </Panel>
  );
}

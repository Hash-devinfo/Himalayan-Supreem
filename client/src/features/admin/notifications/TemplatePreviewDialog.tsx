import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Mail, MessageCircle, Search } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { notificationsApi, type MessageTemplate } from '../../../api/notifications';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import Skeleton from '../../../components/ui/Skeleton';

function Message({ icon: Icon, label, subject, body }: { icon: typeof Mail; label: string; subject?: string | null; body: string | null }) {
  return (
    <section aria-label={label} className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon className="h-4 w-4 text-muted" aria-hidden="true" />
        {label}
      </h3>
      {body === null ? (
        <p className="rounded-lg border border-dashed border-line p-3 text-sm text-muted">Not written yet, so this message is not sent.</p>
      ) : (
        <div className="rounded-lg border border-line bg-canvas p-3 text-sm">
          {subject !== undefined && (
            <p className="mb-2 border-b border-line pb-2 font-medium">{subject ?? <span className="text-muted">(no subject yet)</span>}</p>
          )}
          <p className="whitespace-pre-wrap break-words">{body}</p>
        </div>
      )}
    </section>
  );
}

function Preview({ template }: { template: MessageTemplate }) {
  const [orderText, setOrderText] = useState('');
  const [order, setOrder] = useState<string | undefined>();
  const preview = useQuery({
    queryKey: ['notifications', 'preview', template.key, order ?? null],
    queryFn: () => notificationsApi.previewTemplate(template.key, order),
    retry: false,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setOrder(orderText.trim().toUpperCase() || undefined);
  }

  const p = preview.data?.preview;
  return (
    <div className="space-y-4">
      <form onSubmit={submit} role="search">
        <label htmlFor="preview-order" className="block text-sm font-medium">
          Fill in with a real order <span className="font-normal text-muted">(optional)</span>
        </label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="preview-order"
              value={orderText}
              onChange={(e) => setOrderText(e.target.value)}
              placeholder="Order number"
              className="input-field mt-0 pl-10"
            />
          </div>
          <button type="submit" className="btn-secondary px-4">
            Show
          </button>
        </div>
      </form>

      {preview.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : preview.isError ? (
        <FormAlert tone="danger">
          {preview.error instanceof ApiError ? preview.error.message : 'Could not load the preview. Try again.'}
        </FormAlert>
      ) : (
        p && (
          <>
            <p className="text-xs text-muted">
              {p.usingSampleData
                ? 'Shown with made-up sample details. Real messages use each order’s own details.'
                : `Shown with the details of order ${order}. Nothing is sent.`}{' '}
              This is the saved wording: save your edits first to preview them.
            </p>
            {template.email && <Message icon={Mail} label="Email" subject={p.emailSubject} body={p.emailBody} />}
            {template.whatsapp && <Message icon={MessageCircle} label="WhatsApp" body={p.whatsappBody} />}
          </>
        )
      )}
    </div>
  );
}

export default function TemplatePreviewDialog({ template, onClose }: { template: MessageTemplate; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`Preview: ${template.label}`}>
      <Preview template={template} />
    </Modal>
  );
}

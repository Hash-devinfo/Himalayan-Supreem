import { useRef, useState, type ChangeEvent } from 'react';
import { ImageOff, Loader2, Trash2, Upload } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { MAX_LOGO_MB, type StoreLogo } from '../../../api/settings';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { Panel } from '../dashboard/DashboardPanel';
import { useRemoveLogo, useUploadLogo } from './queries';

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

// The logo is supplied by the business. It appears in the website header.
export default function StoreLogoPanel({ logo, storeName }: { logo?: StoreLogo; storeName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const upload = useUploadLogo();
  const remove = useRemoveLogo();
  const busy = upload.isPending || remove.isPending;

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again still works
    setFileError(null);
    setNotice(null);
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      setFileError('Please choose a PNG, JPG or WebP file. SVG is not accepted.');
      return;
    }
    if (file.size > MAX_LOGO_MB * 1024 * 1024) {
      setFileError(`This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The largest allowed is ${MAX_LOGO_MB} MB.`);
      return;
    }
    upload.mutate(file, { onSuccess: () => setNotice(logo ? 'Logo replaced.' : 'Logo added.') });
  }

  return (
    <Panel title="Logo" subtitle="Shown in the website header.">
      <div className="space-y-4 p-4">
        {upload.isError && <FormAlert tone="danger" className="">{errorText(upload.error)}</FormAlert>}
        {fileError && <FormAlert tone="danger" className="">{fileError}</FormAlert>}
        {notice && <FormAlert tone="success" className="">{notice}</FormAlert>}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-lg border border-line bg-canvas p-3 sm:w-48">
            {logo ? (
              <img src={logo.thumbUrl} alt={`${storeName} logo`} className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs text-muted">
                <ImageOff className="h-5 w-5" aria-hidden="true" />
                No logo yet
              </span>
            )}
          </div>

          <div className="min-w-0 space-y-3">
            <p className="text-xs text-muted">
              PNG with a transparent background works best, at least 400 px wide. Up to {MAX_LOGO_MB} MB.
              Until a logo is added, the website shows the store name instead.
            </p>
            <div className="flex flex-wrap gap-2">
              <input ref={inputRef} type="file" accept={LOGO_TYPES.join(',')} onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
              <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="btn-primary gap-2 px-3 py-1.5 text-sm">
                {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                {upload.isPending ? 'Uploading…' : logo ? 'Replace logo' : 'Upload logo'}
              </button>
              {logo && (
                <button type="button" onClick={() => setConfirmRemove(true)} disabled={busy} className="btn-secondary gap-2 px-3 py-1.5 text-sm">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal open={confirmRemove} onClose={() => setConfirmRemove(false)} title="Remove the logo?" description="The website will show the store name instead. The file is deleted from storage.">
        {remove.isError && <FormAlert tone="danger">{errorText(remove.error)}</FormAlert>}
        <div className="flex justify-end">
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess: () => {
                  setConfirmRemove(false);
                  setNotice('Logo removed.');
                },
              })
            }
            className="btn-danger gap-2"
          >
            {remove.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Remove logo
          </button>
        </div>
      </Modal>
    </Panel>
  );
}
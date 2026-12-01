import { useRef, useState, type ChangeEvent } from 'react';
import { ImageOff, Loader2, Upload } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { CERTIFICATE_MAX_MB, certificatesApi, type AdminCertificate } from '../../../api/certificates';
import FormAlert from '../../../components/ui/FormAlert';
import { Panel } from '../dashboard/DashboardPanel';
import { useCertificateMutation } from './queries';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// The scan or photo of the certificate. It is stored privately; this panel shows the
// watermarked copy exactly as customers will see it.
export default function CertificateImagePanel({ certificate }: { certificate: AdminCertificate }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failedVersion, setFailedVersion] = useState<string | null>(null);
  const upload = useCertificateMutation((file: File) => certificatesApi.uploadImage(certificate.id, file));

  const version = certificate.image?.uploadedAt ?? '';
  const previewFailed = failedVersion === version;

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setFileError(null);
    setNotice(null);
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setFileError('Please choose a JPG, PNG or WebP image. For a PDF, take a clear screenshot or scan of each page.');
      return;
    }
    if (file.size > CERTIFICATE_MAX_MB * 1024 * 1024) {
      setFileError(`This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The largest allowed is ${CERTIFICATE_MAX_MB} MB.`);
      return;
    }
    upload.mutate(file, { onSuccess: () => setNotice(certificate.hasImage ? 'Image replaced.' : 'Image uploaded.') });
  }

  return (
    <Panel title="Certificate image" subtitle="Customers see it with a “view only” watermark and can't download it.">
      <div className="space-y-4 p-4">
        {upload.isError && (
          <FormAlert tone="danger" className="">
            {upload.error instanceof ApiError ? upload.error.message : 'Something went wrong. Please try again.'}
          </FormAlert>
        )}
        {fileError && <FormAlert tone="danger" className="">{fileError}</FormAlert>}
        {notice && <FormAlert tone="success" className="">{notice}</FormAlert>}

        {certificate.hasImage ? (
          previewFailed ? (
            <p className="rounded-lg border border-line bg-canvas p-4 text-sm text-muted">
              The preview could not be loaded. Check that the server can reach Cloudinary, then reload the page.
            </p>
          ) : (
            <img
              key={version}
              src={certificatesApi.previewUrl(certificate.id, version)}
              alt={`${certificate.title}, as customers see it`}
              onError={() => setFailedVersion(version)}
              className="w-full rounded-lg border border-line bg-canvas object-contain"
            />
          )
        ) : (
          <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-line bg-canvas px-4 py-8 text-center text-sm text-muted">
            <ImageOff className="h-6 w-6" aria-hidden="true" />
            No image yet. Customers can't see this certificate until you upload one.
          </div>
        )}

        <p className="text-xs text-muted">
          A clear JPG, PNG or WebP scan, up to {CERTIFICATE_MAX_MB} MB. PDF files are not accepted: use a screenshot or scan of the page.
        </p>

        <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={upload.isPending || certificate.status === 'archived'}
          className="btn-primary w-full gap-2"
        >
          {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
          {upload.isPending ? 'Uploading…' : certificate.hasImage ? 'Replace image' : 'Upload image'}
        </button>
      </div>
    </Panel>
  );
}

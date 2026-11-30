import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Images, Loader2, Pencil, Star, Trash2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import {
  MAX_PRODUCT_IMAGE_MB,
  MAX_PRODUCT_IMAGES,
  productImagesApi,
  type AdminProduct,
  type ProductImage,
} from '../../../api/catalog';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { EmptyState, Panel } from '../dashboard/DashboardPanel';
import { usePhotoMutation } from './queries';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALT_MIN = 3;
const ALT_MAX = 150;

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

function altError(alt: string): string | null {
  const text = alt.trim();
  if (text.length < ALT_MIN) return 'Describe the photo in a few words, e.g. "250 g pouch, front"';
  if (text.length > ALT_MAX) return `Keep it under ${ALT_MAX} characters`;
  return null;
}

function AltHelp() {
  return (
    <p className="mt-1.5 text-xs text-muted">
      Read aloud to people who can't see the photo, and used by search engines.
    </p>
  );
}

// ── Add a photo ──────────────────────────────────────

function UploadForm({ product, onDone }: { product: AdminProduct; onDone: (note?: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState(product.name);
  const [fileError, setFileError] = useState<string | null>(null);
  const [altProblem, setAltProblem] = useState<string | null>(null);
  const upload = usePhotoMutation(product._id, (vars: { file: File; alt: string }) =>
    productImagesApi.add(product._id, vars.file, vars.alt),
  );

  // Free the preview from memory when it changes or the dialog closes
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0] ?? null;
    setFileError(null);
    if (!chosen) return;
    if (!PHOTO_TYPES.includes(chosen.type)) {
      setFileError('Please choose a JPG, PNG or WebP photo.');
      return;
    }
    if (chosen.size > MAX_PRODUCT_IMAGE_MB * 1024 * 1024) {
      setFileError(`This photo is ${(chosen.size / 1024 / 1024).toFixed(1)} MB. The largest allowed is ${MAX_PRODUCT_IMAGE_MB} MB.`);
      return;
    }
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setFileError('Choose a photo first.');
      return;
    }
    const problem = altError(alt);
    setAltProblem(problem);
    if (problem) return;
    upload.mutate({ file, alt: alt.trim() }, { onSuccess: (data) => onDone(data.note) });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {upload.isError && <FormAlert tone="danger">{errorText(upload.error)}</FormAlert>}

      <div>
        <label htmlFor="photo-file" className="block text-sm font-medium">Photo</label>
        <input
          id="photo-file"
          type="file"
          accept={PHOTO_TYPES.join(',')}
          onChange={pick}
          disabled={upload.isPending}
          aria-describedby="photo-file-help"
          className="mt-1.5 block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-sage-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-sage hover:file:opacity-90"
        />
        <p id="photo-file-help" className="mt-1.5 text-xs text-muted">
          JPG, PNG or WebP, up to {MAX_PRODUCT_IMAGE_MB} MB. Square photos at least 1000 px wide look best.
        </p>
        {fileError && <p className="mt-1.5 text-xs text-danger">{fileError}</p>}
      </div>

      {preview && (
        <img src={preview} alt="" className="mx-auto max-h-56 rounded-lg border border-line object-contain" />
      )}

      <div>
        <label htmlFor="photo-alt" className="block text-sm font-medium">Description (alt text)</label>
        <input
          id="photo-alt"
          value={alt}
          maxLength={ALT_MAX}
          onChange={(e) => setAlt(e.target.value)}
          className={`input-field ${altProblem ? 'border-danger' : ''}`}
        />
        <AltHelp />
        {altProblem && <p className="mt-1.5 text-xs text-danger">{altProblem}</p>}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="submit" disabled={upload.isPending} className="btn-primary gap-2">
          {upload.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {upload.isPending ? 'Uploading…' : 'Upload photo'}
        </button>
      </div>
    </form>
  );
}

// ── Change the description ───────────────────────────

function AltForm({ productId, image, onDone }: { productId: string; image: ProductImage; onDone: () => void }) {
  const [alt, setAlt] = useState(image.alt);
  const [problem, setProblem] = useState<string | null>(null);
  const save = usePhotoMutation(productId, (text: string) => productImagesApi.updateAlt(productId, image.publicId, text));

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = altError(alt);
    setProblem(found);
    if (found) return;
    save.mutate(alt.trim(), { onSuccess: () => onDone() });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {save.isError && <FormAlert tone="danger">{errorText(save.error)}</FormAlert>}
      <img src={image.thumbUrl ?? image.url} alt="" className="mx-auto max-h-40 rounded-lg border border-line object-contain" />
      <div>
        <label htmlFor="photo-alt-edit" className="block text-sm font-medium">Description (alt text)</label>
        <input
          id="photo-alt-edit"
          value={alt}
          maxLength={ALT_MAX}
          onChange={(e) => setAlt(e.target.value)}
          className={`input-field ${problem ? 'border-danger' : ''}`}
        />
        <AltHelp />
        {problem && <p className="mt-1.5 text-xs text-danger">{problem}</p>}
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={save.isPending} className="btn-primary gap-2">
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save
        </button>
      </div>
    </form>
  );
}

// ── Remove a photo ───────────────────────────────────

function RemoveConfirm({ productId, image, onDone }: { productId: string; image: ProductImage; onDone: () => void }) {
  const remove = usePhotoMutation(productId, () => productImagesApi.remove(productId, image.publicId));
  return (
    <div className="space-y-4">
      {remove.isError && <FormAlert tone="danger">{errorText(remove.error)}</FormAlert>}
      <img src={image.thumbUrl ?? image.url} alt="" className="mx-auto max-h-40 rounded-lg border border-line object-contain" />
      <p className="text-sm text-muted">The photo is deleted from storage too. This can't be undone.</p>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => remove.mutate(undefined, { onSuccess: () => onDone() })}
          disabled={remove.isPending}
          className="btn-danger gap-2"
        >
          {remove.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Remove photo
        </button>
      </div>
    </div>
  );
}

// ── The panel ────────────────────────────────────────

type DialogState = { mode: 'add' } | { mode: 'alt'; publicId: string } | { mode: 'remove'; publicId: string } | null;

const iconButton =
  'rounded-md p-1.5 text-muted transition-colors hover:bg-sage-soft hover:text-ink disabled:pointer-events-none disabled:opacity-40';

export default function ProductPhotosPanel({ product }: { product: AdminProduct }) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const reorder = usePhotoMutation(product._id, (publicIds: string[]) => productImagesApi.reorder(product._id, publicIds));

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const images = product.images;
  const archived = product.status === 'archived';
  const full = images.length >= MAX_PRODUCT_IMAGES;
  const selected = dialog && dialog.mode !== 'add' ? images.find((i) => i.publicId === dialog.publicId) : undefined;

  // Moves one photo; position 0 is the main photo
  function move(from: number, to: number) {
    const ids = images.map((i) => i.publicId);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    reorder.mutate(ids);
  }

  const addButton =
    archived || full ? undefined : (
      <button type="button" onClick={() => setDialog({ mode: 'add' })} className="btn-primary shrink-0 gap-1.5 px-3 py-1.5 text-xs">
        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
        Add photo
      </button>
    );

  return (
    <Panel title="Photos" subtitle={`${images.length} of ${MAX_PRODUCT_IMAGES}. The first photo is the main one.`} action={addButton}>
      {(notice || reorder.isError) && (
        <div className="px-4 pt-4">
          {reorder.isError ? (
            <FormAlert tone="danger" className="">{errorText(reorder.error)}</FormAlert>
          ) : (
            notice && <FormAlert tone={notice.tone} className="">{notice.text}</FormAlert>
          )}
        </div>
      )}
      {archived && (
        <div className="px-4 pt-4">
          <FormAlert tone="warning" className="">This product is archived, so photos can't be added.</FormAlert>
        </div>
      )}

      {images.length === 0 ? (
        <EmptyState icon={Images} title="No photos yet" text="Add at least one clear photo before publishing." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 p-4">
          {images.map((image, index) => (
            <li key={image.publicId} className="overflow-hidden rounded-lg border border-line">
              <div className="relative aspect-square bg-canvas">
                <img
                  src={image.thumbUrl ?? image.url}
                  alt={image.alt}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-medium">
                    <Star className="h-3 w-3 text-sage" aria-hidden="true" />
                    Main
                  </span>
                )}
              </div>
              <p className="truncate px-2 pt-1.5 text-xs text-muted" title={image.alt}>
                {image.alt}
              </p>
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="flex">
                  <button
                    type="button"
                    onClick={() => move(index, index - 1)}
                    disabled={index === 0 || reorder.isPending}
                    aria-label={`Move photo ${index + 1} earlier`}
                    className={iconButton}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, index + 1)}
                    disabled={index === images.length - 1 || reorder.isPending}
                    aria-label={`Move photo ${index + 1} later`}
                    className={iconButton}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </span>
                <span className="flex">
                  <button
                    type="button"
                    onClick={() => setDialog({ mode: 'alt', publicId: image.publicId })}
                    aria-label={`Edit description of photo ${index + 1}`}
                    className={iconButton}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog({ mode: 'remove', publicId: image.publicId })}
                    aria-label={`Remove photo ${index + 1}`}
                    className={`${iconButton} hover:text-danger`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {images.length > 1 && (
        <p className="border-t border-line px-4 py-3 text-xs text-muted">
          Use the arrows to change the order. Moving a photo to the first place makes it the main photo.
        </p>
      )}

      <Modal open={dialog?.mode === 'add'} onClose={() => setDialog(null)} title="Add a photo">
        <UploadForm
          product={product}
          onDone={(note) => {
            setDialog(null);
            setNotice(note ? { tone: 'warning', text: `Photo added. ${note}` } : { tone: 'success', text: 'Photo added.' });
          }}
        />
      </Modal>

      <Modal open={dialog?.mode === 'alt' && Boolean(selected)} onClose={() => setDialog(null)} title="Photo description">
        {selected && (
          <AltForm
            productId={product._id}
            image={selected}
            onDone={() => {
              setDialog(null);
              setNotice({ tone: 'success', text: 'Description saved.' });
            }}
          />
        )}
      </Modal>

      <Modal open={dialog?.mode === 'remove' && Boolean(selected)} onClose={() => setDialog(null)} title="Remove this photo?">
        {selected && (
          <RemoveConfirm
            productId={product._id}
            image={selected}
            onDone={() => {
              setDialog(null);
              setNotice({ tone: 'success', text: 'Photo removed.' });
            }}
          />
        )}
      </Modal>
    </Panel>
  );
}
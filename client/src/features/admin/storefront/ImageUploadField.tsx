import { useRef, useState, type ChangeEvent } from 'react';
import { ImageOff, Loader2, Trash2, Upload } from 'lucide-react';
import type { ContentImage } from '../../../api/storefrontContent';
import { checkImageFile, IMAGE_TYPES } from './imageFile';

// Choose a photo, type its description (needed for screen readers), then upload. Used for the banner and category tiles.
export default function ImageUploadField({
  image,
  maxMb,
  busy,
  hint,
  previewClass = 'aspect-[16/7] w-full sm:w-64',
  onUpload,
  onRemove,
}: {
  image: ContentImage | null | undefined;
  maxMb: number;
  busy: boolean;
  hint: string;
  previewClass?: string;
  onUpload: (file: File, alt: string) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [error, setError] = useState<string | null>(null);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    const problem = checkImageFile(chosen, maxMb);
    setError(problem);
    setFile(problem ? null : chosen);
  }

  function upload() {
    if (!file) return;
    if (alt.trim().length < 3) {
      setError('Describe the photo in a few words (for people using screen readers).');
      return;
    }
    onUpload(file, alt.trim());
    setFile(null);
    setAlt('');
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-canvas ${previewClass}`}>
        {image ? (
          <img src={image.thumbUrl} alt={image.alt} className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 p-3 text-xs text-muted">
            <ImageOff className="h-5 w-5" aria-hidden="true" /> No photo
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs text-muted">{hint}</p>
        {error && <p className="text-xs text-danger">{error}</p>}
        <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
        {file ? (
          <div className="space-y-2 rounded-lg border border-line p-3">
            <p className="truncate text-xs">Chosen: {file.name}</p>
            <label className="block text-xs font-medium">
              Photo description
              <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={150} placeholder="e.g. Jar of shilajit resin on a stone" className="input-field mt-1 py-1.5 text-sm" />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={upload} disabled={busy} className="btn-primary gap-2 px-3 py-1.5 text-sm">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                Upload
              </button>
              <button type="button" onClick={() => setFile(null)} disabled={busy} className="btn-secondary px-3 py-1.5 text-sm">Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="btn-secondary gap-2 px-3 py-1.5 text-sm">
              <Upload className="h-4 w-4" aria-hidden="true" /> {image ? 'Replace photo' : 'Choose photo'}
            </button>
            {image && (
              <button type="button" onClick={onRemove} disabled={busy} className="btn-secondary gap-2 px-3 py-1.5 text-sm">
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

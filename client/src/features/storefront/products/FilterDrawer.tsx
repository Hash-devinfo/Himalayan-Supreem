import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import FilterPanel from './FilterPanel';

// Phone filters: a panel that slides up from the bottom
export default function FilterDrawer({
  open,
  onClose,
  total,
  showCategories,
}: {
  open: boolean;
  onClose: () => void;
  total: number | undefined;
  showCategories: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Filters"
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-3xl bg-canvas p-0 text-ink backdrop:bg-ink/40 open:animate-[slide-up_0.25s_ease-out]"
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-lg font-semibold">Filters</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-sage-soft"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">
            <FilterPanel showCategories={showCategories} />
          </div>
          <div className="border-t border-line p-4">
            <button type="button" onClick={onClose} className="btn-primary w-full py-3">
              {total === undefined ? 'Show products' : `Show ${total} product${total === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

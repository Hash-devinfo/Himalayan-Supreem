import { ApiError } from '../../../api/client';
import { LIMITS, type CategoryWithImage } from '../../../api/storefrontContent';
import { toast } from '../../../lib/toast';
import { Panel } from '../dashboard/DashboardPanel';
import { useCategories } from '../products/queries';
import ImageUploadField from './ImageUploadField';
import { useCategoryImage } from './queries';

// One photo per category, for the category tiles on the home page
export default function CategoryPhotosPanel() {
  const { data } = useCategories();
  const { upload, remove } = useCategoryImage();
  const categories = (data?.categories ?? []).filter((c) => c.status === 'active') as CategoryWithImage[];
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');

  return (
    <Panel title="Category photos" subtitle="Shown on the category tiles of the home page. Square photos work best.">
      <ul className="divide-y divide-line">
        {categories.length === 0 && <li className="p-4 text-sm text-muted">No active categories yet.</li>}
        {categories.map((c) => (
          <li key={c._id} className="space-y-2 p-4">
            <p className="text-sm font-medium">{c.name}</p>
            <ImageUploadField
              image={c.image}
              maxMb={LIMITS.categoryImageMb}
              busy={(upload.isPending && upload.variables?.id === c._id) || (remove.isPending && remove.variables === c._id)}
              hint={`JPG, PNG or WebP, up to ${LIMITS.categoryImageMb} MB. At least 800 × 800 px.`}
              previewClass="aspect-square w-28"
              onUpload={(file, alt) => upload.mutate({ id: c._id, file, alt }, { onSuccess: (r) => toast.success(r.note ?? `Photo for ${c.name} saved.`), onError: fail })}
              onRemove={() => remove.mutate(c._id, { onSuccess: () => toast.success(`Photo for ${c.name} removed.`), onError: fail })}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

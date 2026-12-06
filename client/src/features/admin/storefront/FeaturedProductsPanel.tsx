import { Star } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { ProductWithFeatured } from '../../../api/storefrontContent';
import { toast } from '../../../lib/toast';
import { Panel } from '../dashboard/DashboardPanel';
import { useProductList } from '../products/queries';
import { useSetFeatured } from './queries';

// Starred products appear in the "Featured" row of the home page
export default function FeaturedProductsPanel() {
  const { data, isPending } = useProductList({ status: 'published', limit: 50 });
  const setFeatured = useSetFeatured();
  const products = (data?.items ?? []) as ProductWithFeatured[];
  const count = products.filter((p) => p.featured).length;

  return (
    <Panel title={`Featured products (${count})`} subtitle="Star the products to show first on the home page. Only published products are listed.">
      <ul className="divide-y divide-line">
        {isPending && <li className="p-4 text-sm text-muted">Loading…</li>}
        {!isPending && products.length === 0 && <li className="p-4 text-sm text-muted">No published products yet.</li>}
        {products.map((p) => {
          const on = Boolean(p.featured);
          const busy = setFeatured.isPending && setFeatured.variables?.id === p._id;
          return (
            <li key={p._id} className="flex items-center gap-3 px-4 py-2.5">
              {p.images[0] ? <img src={p.images[0].thumbUrl ?? p.images[0].url} alt="" className="h-10 w-10 rounded-md object-cover" /> : <span className="h-10 w-10 rounded-md bg-sage-soft" />}
              <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
              <button
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() =>
                  setFeatured.mutate(
                    { id: p._id, featured: !on },
                    { onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not change this. Try again.') },
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${on ? 'border-warning bg-warning-soft text-warning' : 'border-line text-muted hover:text-ink'}`}
              >
                <Star className={`h-3.5 w-3.5 ${on ? 'fill-current' : ''}`} aria-hidden="true" />
                {on ? 'Featured' : 'Feature'}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

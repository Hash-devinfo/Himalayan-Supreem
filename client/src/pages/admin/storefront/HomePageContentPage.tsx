import { ArrowUpRight } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { LIMITS } from '../../../api/storefrontContent';
import Skeleton from '../../../components/ui/Skeleton';
import { toast } from '../../../lib/toast';
import { PanelError } from '../../../features/admin/dashboard/DashboardPanel';
import ContentForm from '../../../features/admin/storefront/ContentForm';
import ImageUploadField from '../../../features/admin/storefront/ImageUploadField';
import CategoryPhotosPanel from '../../../features/admin/storefront/CategoryPhotosPanel';
import FeaturedProductsPanel from '../../../features/admin/storefront/FeaturedProductsPanel';
import { useHeroImage, useStorefrontContent } from '../../../features/admin/storefront/queries';

// /admin/storefront: what customers see on the home page
export default function HomePageContentPage() {
  const query = useStorefrontContent();
  const { upload, remove } = useHeroImage();
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium">Home page</h1>
          <p className="mt-1 text-sm text-muted">Banner, promises, story and questions. Empty sections are hidden on the website.</p>
        </div>
        <a href="/" target="_blank" rel="noopener noreferrer" className="btn-secondary gap-1.5 px-3 py-1.5 text-sm">
          View website <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </header>

      {query.isPending ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : query.isError ? (
        <PanelError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <ContentForm
          content={query.data}
          imageSlot={
            <ImageUploadField
              image={query.data.hero.image}
              maxMb={LIMITS.heroImageMb}
              busy={upload.isPending || remove.isPending}
              hint={`Wide photo, at least 1600 px wide. JPG, PNG or WebP, up to ${LIMITS.heroImageMb} MB.`}
              onUpload={(file, alt) => upload.mutate({ file, alt }, { onSuccess: (r) => toast.success(r.note ?? 'Banner photo saved.'), onError: fail })}
              onRemove={() => remove.mutate(undefined, { onSuccess: () => toast.success('Banner photo removed.'), onError: fail })}
            />
          }
        />
      )}

      <FeaturedProductsPanel />
      <CategoryPhotosPanel />
    </div>
  );
}

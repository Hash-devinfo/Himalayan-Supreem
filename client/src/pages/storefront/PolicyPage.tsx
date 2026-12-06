import { useEffect } from 'react';
import { NavLink, useParams } from 'react-router';
import { FileWarning } from 'lucide-react';
import { ApiError } from '../../api/client';
import PlainTextPage from '../../components/ui/PlainTextPage';
import Skeleton from '../../components/ui/Skeleton';
import { formatDate } from '../../lib/format';
import { STORE_NAME } from '../../lib/store';
import { useStorePage, useStorePages } from '../../features/storefront/queries';
import NotFoundPage from './NotFoundPage';

// /policies/refund, /policies/privacy, … The wording is written and approved by the business in the admin.
export default function PolicyPage() {
  const { slug } = useParams();
  const { data: page, isPending, error, refetch } = useStorePage(slug);
  const { data: pages = [] } = useStorePages();

  useEffect(() => {
    if (page) document.title = `${page.title} – ${STORE_NAME}`;
  }, [page]);

  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return <NotFoundPage />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-14">
      <div className="grid gap-10 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Store policies" className="order-last lg:order-first">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Policies</p>
          <ul className="mt-3 space-y-1">
            {pages.map((p) => (
              <li key={p.slug}>
                <NavLink
                  to={`/policies/${p.slug}`}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sage-soft ${isActive ? 'bg-sage-soft font-semibold' : ''}`
                  }
                >
                  {p.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <article className="min-w-0">
          {isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
            </div>
          ) : error || !page ? (
            <div className="rounded-3xl border border-line p-10 text-center">
              <p className="font-semibold">This page could not be loaded.</p>
              <button type="button" onClick={() => refetch()} className="btn-primary mt-4">Try again</button>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{page.title}</h1>
              <p className="mt-2 text-sm text-muted">Last updated {formatDate(page.updatedAt)}</p>

              {page.reviewPending && (
                <p className="mt-6 flex gap-3 rounded-2xl bg-warning-soft p-4 text-sm text-warning" role="note">
                  <FileWarning className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Draft.</strong> This page is still being reviewed by the business and may change.
                  </span>
                </p>
              )}

              <div className="mt-8 max-w-3xl text-[15px] [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&>div]:text-[15px]">
                <PlainTextPage text={page.content} />
              </div>
            </>
          )}
        </article>
      </div>
    </div>
  );
}

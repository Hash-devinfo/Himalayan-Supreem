import PostexAddressesCard from "../../../features/admin/postex/PostexAddressesCard";
import PostexAttentionCard from "../../../features/admin/postex/PostexAttentionCard";
import PostexCitiesCard from "../../../features/admin/postex/PostexCitiesCard";
import PostexLoadSheetCard from "../../../features/admin/postex/PostexLoadSheetCard";
import PostexLogCard from "../../../features/admin/postex/PostexLogCard";
import PostexConnectionCard from "../../../features/admin/postex/PostexConnectionCard";
import {
  usePostexCheck,
  usePostexStatus,
} from "../../../features/admin/postex/queries";
import {
  ListSkeleton,
  PanelError,
} from "../../../features/admin/dashboard/DashboardPanel";

export default function PostexPage() {
  const status = usePostexStatus();
  const check = usePostexCheck();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-medium">PostEx</h1>
        <p className="mt-1 text-sm text-muted">
          Book PostEx parcels from the order page, and let tracking and COD
          payments update by themselves. TCS and Leopards stay manual.
        </p>
      </header>

      {status.isPending ? (
        <div className="card">
          <ListSkeleton rows={4} />
        </div>
      ) : status.isError ? (
        <div className="card">
          <PanelError
            error={status.error}
            onRetry={() => void status.refetch()}
          />
        </div>
      ) : (
        <>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <PostexConnectionCard
              status={status.data.postex}
              check={{
                run: () => check.mutate(),
                pending: check.isPending,
                result: check.data,
                error: check.error,
              }}
            />
            <PostexAddressesCard
              status={status.data.postex}
              addresses={check.data?.addresses}
              onCheck={() => check.mutate()}
              checking={check.isPending}
            />
          </div>
          <PostexAttentionCard configured={status.data.postex.configured} />
          <PostexLoadSheetCard configured={status.data.postex.configured} />
          <PostexCitiesCard status={status.data.postex} />
          <PostexLogCard />
        </>
      )}
    </div>
  );
}

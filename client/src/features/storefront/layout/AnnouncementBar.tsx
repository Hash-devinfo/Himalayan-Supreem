import { Truck } from 'lucide-react';
import { formatRs } from '../../../lib/format';
import { useStoreInfo } from '../queries';

// Thin bar above the header. Shows only what the store has set (nothing is invented).
export default function AnnouncementBar() {
  const { data: store } = useStoreInfo();
  const threshold = store?.freeDeliveryThreshold;
  if (!threshold) return null;

  return (
    <div className="bg-sage px-4 py-2 text-center text-xs font-medium text-canvas sm:text-sm">
      <Truck className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
      Free delivery on orders over {formatRs(threshold)}
    </div>
  );
}

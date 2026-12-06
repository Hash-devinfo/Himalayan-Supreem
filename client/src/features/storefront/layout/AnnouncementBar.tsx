import { Megaphone, Truck } from 'lucide-react';
import { formatRs } from '../../../lib/format';
import { useStoreHome, useStoreInfo } from '../queries';

// Thin bar above the header: the admin's announcement, or else the free-delivery rule. Nothing invented.
export default function AnnouncementBar() {
  const { data: store } = useStoreInfo();
  const { data: home } = useStoreHome();
  const announcement = home?.announcement;
  const threshold = store?.freeDeliveryThreshold;
  if (!announcement && !threshold) return null;

  const Icon = announcement ? Megaphone : Truck;
  return (
    <div className="bg-sage px-4 py-2 text-center text-xs font-medium text-canvas sm:text-sm">
      <Icon className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
      {announcement || `Free delivery on orders over ${formatRs(threshold!)}`}
    </div>
  );
}

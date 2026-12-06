import { BadgeCheck, Headset, MessageCircle, ShieldCheck, Truck, Wallet, type LucideIcon } from 'lucide-react';
import type { StoreHome, TrustIcon } from '../../../api/storefront';

const ICONS: Record<TrustIcon, LucideIcon> = {
  cod: Wallet,
  delivery: Truck,
  certificate: BadgeCheck,
  whatsapp: MessageCircle,
  quality: ShieldCheck,
  support: Headset,
};

// The admin's promises (up to 4). Hidden when there are none.
export default function TrustStrip({ items }: { items: NonNullable<StoreHome['trustItems']> }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Why shop with us" className="border-b border-line bg-surface">
      <ul className={`mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 md:px-6 ${items.length >= 4 ? 'lg:grid-cols-4' : items.length === 3 ? 'lg:grid-cols-3' : ''}`}>
        {items.map((item, i) => {
          const Icon = ICONS[item.icon] ?? ShieldCheck;
          return (
            <li key={i} className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-sage">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold">{item.title}</span>
                {item.text && <span className="mt-0.5 block text-sm text-muted">{item.text}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

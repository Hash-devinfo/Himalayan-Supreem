import { Link } from 'react-router';
import { Clock, Mail, MessageCircle, Truck, Wallet } from 'lucide-react';
import { STORE_NAME } from '../../../lib/store';
import { useStoreCategories, useStoreInfo, useStorePages } from '../queries';

const heading = 'text-xs font-semibold uppercase tracking-wider text-muted';
const SOCIAL_NAMES = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' } as const;
const link = 'text-sm text-ink/85 transition-colors hover:text-sage';

export default function StoreFooter() {
  const { data: store } = useStoreInfo();
  const { data: categories = [] } = useStoreCategories();
  const { data: pages = [] } = useStorePages();
  const name = store?.name || STORE_NAME;
  const socials = Object.entries(store?.socialLinks ?? {}).filter((entry): entry is [keyof typeof SOCIAL_NAMES, string] => Boolean(entry[1]));
  const hasContact = Boolean(store?.whatsappLink || store?.email || store?.supportHours);

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      {/* How buying works: the store's own launch rules (COD, delivery across Pakistan) */}
      <div className="border-b border-line">
        <ul className="mx-auto grid max-w-7xl gap-4 px-4 py-6 text-sm sm:grid-cols-2 md:px-6">
          <li className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-semibold">Cash on delivery</span>
              <span className="text-muted">Pay when your order arrives</span>
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-semibold">Delivery across Pakistan</span>
              <span className="text-muted">Where our couriers deliver</span>
            </span>
          </li>
        </ul>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 md:px-6 lg:grid-cols-4">
        <div>
          <p className="text-lg font-semibold tracking-tight">{name}</p>
          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Follow us">
              {socials.map(([key, url]) => (
                <li key={key}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-full border border-line px-3 py-1.5 text-xs font-medium transition-colors hover:border-ink"
                  >
                    {SOCIAL_NAMES[key]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className={heading}>Shop</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/shop" className={link}>All products</Link>
            </li>
            {categories.map((c) => (
              <li key={c._id}>
                <Link to={`/category/${c.slug}`} className={link}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className={heading}>Help</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/track-order" className={link}>Track your order</Link>
            </li>
            {pages.map((p) => (
              <li key={p.slug}>
                <Link to={`/policies/${p.slug}`} className={link}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </div>

        {hasContact && (
          <div>
            <p className={heading}>Contact</p>
            <ul className="mt-4 space-y-3 text-sm">
              {store?.whatsappLink && (
                <li>
                  <a href={store.whatsappLink} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex items-center gap-2`}>
                    <MessageCircle className="h-4 w-4 text-sage" aria-hidden="true" />
                    WhatsApp {store.whatsappNumber}
                  </a>
                </li>
              )}
              {store?.email && (
                <li>
                  <a href={`mailto:${store.email}`} className={`${link} inline-flex items-center gap-2 break-all`}>
                    <Mail className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    {store.email}
                  </a>
                </li>
              )}
              {store?.supportHours && (
                <li className="inline-flex items-start gap-2 text-muted">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                  {store.supportHours}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-muted md:px-6">
          © {new Date().getFullYear()} {name}
        </p>
      </div>
    </footer>
  );
}

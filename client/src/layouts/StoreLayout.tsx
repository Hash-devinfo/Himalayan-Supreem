import { Outlet, ScrollRestoration } from 'react-router';
import AnnouncementBar from '../features/storefront/layout/AnnouncementBar';
import StoreHeader from '../features/storefront/layout/StoreHeader';
import StoreFooter from '../features/storefront/layout/StoreFooter';
import WhatsAppButton from '../features/storefront/layout/WhatsAppButton';
import Toaster from '../components/ui/Toaster';
import { usePageViews } from '../hooks/usePageViews';

// Storefront shell: top bar, header, page, footer, WhatsApp button.
// Pages set their own width, so the home page can use full-width sections.
export default function StoreLayout() {
  usePageViews();
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm text-canvas focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <StoreHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <StoreFooter />
      <WhatsAppButton />
      <Toaster />
      {/* New pages open at the top; Back returns to where you were */}
      <ScrollRestoration />
    </div>
  );
}

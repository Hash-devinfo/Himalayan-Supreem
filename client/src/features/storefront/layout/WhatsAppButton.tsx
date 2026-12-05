import { MessageCircle } from 'lucide-react';
import { useStoreInfo } from '../queries';

// Floating chat button, shown only when the store has a WhatsApp number in Settings
export default function WhatsAppButton() {
  const { data: store } = useStoreInfo();
  if (!store?.whatsappLink) return null;

  return (
    <a
      href={store.whatsappLink}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="group fixed bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full bg-sage p-3.5 text-canvas shadow-lg shadow-ink/15 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage md:px-5"
    >
      <MessageCircle className="h-6 w-6" aria-hidden="true" />
      <span className="hidden text-sm font-semibold md:inline">Chat on WhatsApp</span>
    </a>
  );
}

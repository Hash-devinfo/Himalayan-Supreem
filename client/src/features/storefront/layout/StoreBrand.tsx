import { Link } from 'react-router';
import { STORE_NAME } from '../../../lib/store';
import { useStoreInfo } from '../queries';

// The logo if the admin uploaded one, otherwise the store name
export default function StoreBrand({ onNavigate }: { onNavigate?: () => void }) {
  const { data: store } = useStoreInfo();
  const name = store?.name || STORE_NAME;

  return (
    <Link
      to="/"
      onClick={onNavigate}
      className="flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sage"
    >
      {store?.logo ? (
        <img src={store.logo.url} alt={name} className="h-9 w-auto max-w-40 object-contain md:h-10" />
      ) : (
        <span className="text-lg font-semibold tracking-tight md:text-xl">{name}</span>
      )}
    </Link>
  );
}

import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Search } from 'lucide-react';

// Sends the customer to /search?q=... (the search page comes in S2)
export default function SearchForm({
  autoFocus = false,
  onSearched,
  className = '',
}: {
  autoFocus?: boolean;
  onSearched?: () => void;
  className?: string;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');

  function submit(event: FormEvent) {
    event.preventDefault();
    const q = text.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    onSearched?.();
  }

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <label htmlFor={autoFocus ? 'store-search-mobile' : 'store-search'} className="sr-only">
        Search products
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id={autoFocus ? 'store-search-mobile' : 'store-search'}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search shilajit, almonds, oils…"
        autoFocus={autoFocus}
        maxLength={80}
        className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-sage focus:ring-2 focus:ring-sage/25"
      />
    </form>
  );
}

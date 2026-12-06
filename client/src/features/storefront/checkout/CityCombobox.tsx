import { useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import type { CityOption } from '../../../api/delivery';
import { NOT_LISTED } from './checkoutForm';

// Type to search the city list. The last choice is "My city isn't listed".
export default function CityCombobox({
  id,
  cities,
  loading,
  value,
  onChange,
  invalid,
  describedById,
}: {
  id: string;
  cities: CityOption[];
  loading: boolean;
  value: string;
  onChange: (cityId: string) => void;
  invalid: boolean;
  describedById?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = cities.find((c) => c._id === value);
  const shownText = open ? query : value === NOT_LISTED ? "My city isn't listed" : selected ? `${selected.name}, ${selected.province}` : '';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? cities.filter((c) => c.name.toLowerCase().includes(q)) : cities;
    // Names that start with the typed text first
    return q ? [...list].sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q))).slice(0, 50) : list.slice(0, 50);
  }, [cities, query]);

  const options = [...matches.map((c) => ({ id: c._id, label: c.name, sub: c.province })), { id: NOT_LISTED, label: "My city isn't listed", sub: 'Type it yourself' }];

  function choose(cityId: string) {
    onChange(cityId);
    setOpen(false);
    setQuery('');
  }

  return (
    <div className="relative mt-2">
      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedById}
        autoComplete="off"
        value={shownText}
        placeholder={loading ? 'Loading cities…' : 'Search your city'}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, options.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            const option = options[active];
            if (option) choose(option.id);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        className="input-field mt-0 pl-10 pr-10"
      />
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-xl shadow-ink/10"
        >
          {matches.length === 0 && query && <li className="px-3 py-2 text-sm text-muted">No city called “{query}” in our list.</li>}
          {options.map((o, i) => (
            <li
              key={o.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.id === value}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the box
              onClick={() => choose(o.id)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm ${i === active ? 'bg-sage-soft' : ''} ${
                o.id === NOT_LISTED ? 'mt-1 border-t border-line pt-3' : ''
              }`}
            >
              <span>
                <span className="font-medium">{o.label}</span>
                <span className="ml-2 text-xs text-muted">{o.sub}</span>
              </span>
              {o.id === value && <Check className="h-4 w-4 text-sage" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

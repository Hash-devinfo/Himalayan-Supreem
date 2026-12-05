import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebouncedValue } from './useDebouncedValue';

// A search box whose text is kept in the page address (?search=…), so Back, refresh and
// shared links show the same results. The address updates 0.4 s after typing stops,
// replacing the current history entry (Back doesn't step through each letter), and a new
// search starts again at page 1.
export function useUrlSearch(param = 'search', delay = 400) {
  const [params, setParams] = useSearchParams();
  const value = params.get(param) ?? ''; // what the list is filtered by
  const [text, setText] = useState(value); // what is in the box right now
  const debounced = useDebouncedValue(text.trim(), delay);

  // The address changed from outside (Back button, a link, "Clear filters"): show it in the box
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== text.trim()) setText(value); // not after our own update, so a space being typed is kept
  }

  // Typing settled: put it in the address. Only reacts to typing, never to address changes.
  const lastTyped = useRef(debounced);
  useEffect(() => {
    if (debounced === lastTyped.current) return;
    lastTyped.current = debounced;
    if (debounced === value) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debounced) next.set(param, debounced);
        else next.delete(param);
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debounced, value, param, setParams]);

  return { text, setText, value };
}

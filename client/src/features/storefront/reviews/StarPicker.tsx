import { useId, useState } from 'react';
import { Star } from 'lucide-react';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

// Five stars as radio buttons: works with a tap, a mouse or the arrow keys
export default function StarPicker({
  value,
  onChange,
  label,
  invalid,
}: {
  value: number;
  onChange: (rating: number) => void;
  label: string;
  invalid?: boolean;
}) {
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex items-center gap-3">
        <div className={`flex rounded-xl ${invalid ? 'ring-2 ring-danger/40' : ''}`} onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              onMouseEnter={() => setHover(n)}
              className="cursor-pointer p-1 has-[:focus-visible]:rounded-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sage"
            >
              <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
              <Star className={`h-8 w-8 transition-colors ${n <= shown ? 'fill-warning text-warning' : 'text-line'}`} aria-hidden="true" />
              <span className="sr-only">
                {n} star{n === 1 ? '' : 's'} – {WORDS[n]}
              </span>
            </label>
          ))}
        </div>
        <span className="text-sm font-medium text-muted" aria-hidden="true">{WORDS[shown]}</span>
      </div>
    </fieldset>
  );
}

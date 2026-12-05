import { Minus, Plus } from 'lucide-react';

export default function QuantityStepper({
  value,
  max,
  onChange,
  disabled = false,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const button =
    'inline-flex h-12 w-11 items-center justify-center text-ink transition-colors hover:bg-sage-soft disabled:opacity-40 disabled:hover:bg-transparent';
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-surface" role="group" aria-label="Quantity">
      <button type="button" onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="One less" className={`${button} rounded-l-full`}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="One more" className={`${button} rounded-r-full`}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

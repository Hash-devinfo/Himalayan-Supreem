import { useSyncExternalStore } from 'react';

// Short "Saved" messages shown in a corner for a few seconds (toasts).
// Call toast.success('…') or toast.error('…') from anywhere; <Toaster /> shows them.

export type ToastTone = 'success' | 'error';
export interface Toast {
  id: number;
  tone: ToastTone;
  text: string;
}

const SHOW_MS = { success: 5000, error: 9000 } as const; // errors stay longer: there is more to read
const MAX_SHOWN = 4;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function show(tone: ToastTone, text: string) {
  const id = nextId++;
  toasts = [...toasts, { id, tone, text }].slice(-MAX_SHOWN);
  emit();
  window.setTimeout(() => dismiss(id), SHOW_MS[tone]);
}

export const toast = {
  success: (text: string) => show('success', text),
  error: (text: string) => show('error', text),
  dismiss,
};

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );
}

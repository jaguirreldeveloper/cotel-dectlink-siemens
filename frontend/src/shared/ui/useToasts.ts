import { useCallback, useRef, useState } from 'react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

export type ToastInput = {
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
};

/** Duraciones por tipo de acción (ms). */
export const TOAST_DURATION = {
  edit: 4000,
  create: 4000,
  state: 5000,
  retire: 5500,
  assign: 3500,
  batch: 6000,
  error: 8000,
  default: 4000,
} as const;

const DEFAULT_DURATION_MS = TOAST_DURATION.default;

/** Gestiona una lista de toasts; la UI se renderiza con `<ToastViewport />`. */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const pushToast = useCallback((input: string | ToastInput) => {
    const message = typeof input === 'string' ? input : input.message;
    const variant: ToastVariant = typeof input === 'string' ? 'success' : (input.variant ?? 'success');
    const durationMs = typeof input === 'string' ? DEFAULT_DURATION_MS : (input.durationMs ?? DEFAULT_DURATION_MS);
    const id = ++idRef.current;

    setToasts(prev => {
      const sinDuplicado = prev.filter(toast => !(toast.message === message && toast.variant === variant));
      return [...sinDuplicado, { id, message, variant, durationMs }];
    });

    return id;
  }, []);

  return { toasts, pushToast, dismissToast };
}

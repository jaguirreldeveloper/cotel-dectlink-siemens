import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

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

const MAX_VISIBLE = 3;
const DEFAULT_DURATION_MS = TOAST_DURATION.default;

// Superficie sólida oscura + acento por variante; texto siempre alto contraste.
const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: 'border-emerald-500/40 text-slate-100',
  error: 'border-rose-500/40 text-slate-100',
  warning: 'border-amber-500/40 text-slate-100',
  info: 'border-slate-600 text-slate-100',
};

const VARIANT_ICON_STYLES: Record<ToastVariant, string> = {
  success: 'text-emerald-400',
  error: 'text-rose-400',
  warning: 'text-amber-400',
  info: 'text-slate-300',
};

const VARIANT_ICON: Record<ToastVariant, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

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

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const remainingMs = useRef(toast.durationMs);
  const startedAt = useRef(Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const schedule = useCallback((ms: number) => {
    clear();
    if (ms <= 0) {
      onDismiss(toast.id);
      return;
    }
    startedAt.current = Date.now();
    timer.current = setTimeout(() => onDismiss(toast.id), ms);
  }, [clear, onDismiss, toast.id]);

  useEffect(() => {
    if (paused) return clear;
    schedule(remainingMs.current);
    return clear;
  }, [paused, schedule, clear]);

  const pausar = () => {
    if (paused) return;
    clear();
    remainingMs.current = Math.max(0, remainingMs.current - (Date.now() - startedAt.current));
    setPaused(true);
  };

  const reanudar = () => {
    if (!paused) return;
    setPaused(false);
  };

  const Icono = VARIANT_ICON[toast.variant];
  const esError = toast.variant === 'error';

  return (
    <div
      role={esError ? 'alert' : 'status'}
      aria-live={esError ? 'assertive' : 'polite'}
      onMouseEnter={pausar}
      onMouseLeave={reanudar}
      onFocusCapture={pausar}
      onBlurCapture={reanudar}
      className={`pointer-events-auto rounded-lg border bg-slate-900/95 px-4 py-3 text-sm shadow-2xl shadow-black/40 ring-1 ring-white/5 backdrop-blur-sm transition duration-200 motion-reduce:transition-none ${VARIANT_STYLES[toast.variant]}`}
    >
      <div className='flex items-start gap-3'>
        <Icono className={`mt-0.5 h-4 w-4 shrink-0 ${VARIANT_ICON_STYLES[toast.variant]}`} aria-hidden='true' />
        <p className='flex-1 break-words'>{toast.message}</p>
        <button
          type='button'
          onClick={() => onDismiss(toast.id)}
          aria-label='Cerrar notificación'
          className='-mr-1 -mt-0.5 rounded p-0.5 opacity-70 transition hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current motion-reduce:transition-none'
        >
          <X className='h-4 w-4' aria-hidden='true' />
        </button>
      </div>
    </div>
  );
}

/** Contenedor fijo de toasts; apila máx. 3 y no bloquea el resto de la UI. */
export function ToastViewport({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  const visibles = toasts.slice(-MAX_VISIBLE);

  return createPortal(
    <div className='pointer-events-none fixed bottom-4 right-4 z-[120] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2 print:hidden max-sm:inset-x-4 max-sm:right-4 max-sm:w-auto'>
      {visibles.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body,
  );
}

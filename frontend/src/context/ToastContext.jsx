/**
 * ToastContext - small pop-up messages ("Asset saved", "Server error").
 * Usage in any component:
 *   const toast = useToast();
 *   toast.success('Saved!');   toast.error('Oops');
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';

const ToastContext = createContext(null);

const STYLES = {
  success: { box: 'border-green-200 bg-white', icon: 'check', iconColor: 'text-green-600' },
  error: { box: 'border-red-200 bg-white', icon: 'alert', iconColor: 'text-red-600' },
  info: { box: 'border-slate-200 bg-white', icon: 'info', iconColor: 'text-brand-600' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (type, message, duration = 4000) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, type, message }]); // keep max 4
      setTimeout(() => dismiss(id), type === 'error' ? duration + 2000 : duration);
    },
    [dismiss]
  );

  // useMemo: the same object every render, so effects depending on it don't re-run
  const api = useMemo(
    () => ({
      success: (msg) => show('success', msg),
      error: (msg) => show('error', msg),
      info: (msg) => show('info', msg),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* aria-live: screen readers announce new toasts */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
      >
        {toasts.map((t) => {
          const s = STYLES[t.type];
          return (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border p-3 shadow-lg ${s.box}`}
            >
              <Icon name={s.icon} className={`mt-0.5 h-5 w-5 shrink-0 ${s.iconColor}`} />
              <p className="flex-1 text-sm text-slate-700">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

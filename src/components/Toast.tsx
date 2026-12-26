import { useEffect } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

export function Toast() {
  const toast = useStudioStore((s) => s.toast);
  const clearToast = useStudioStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 2600);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="fixed bottom-7 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full glass-popover text-white text-xs font-medium flex items-center gap-2 toast-enter"
    >
      {toast.isError ? (
        <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" strokeWidth={1.9} />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={1.9} />
      )}
      <span>{toast.message}</span>
    </div>
  );
}

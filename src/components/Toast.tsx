import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { ToastMessage } from '../types.ts';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg transition-all duration-200 ${
        isSuccess
          ? 'border-[#D7C9B4] bg-[#141414] text-[#FAF8F5]'
          : 'border-[#D9A7A0] bg-[#FEF4F2] text-[#7A271A]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C5A059]" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 text-[#B42318]" aria-hidden="true" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className={`ml-1 rounded-full p-1 transition-colors ${
          isSuccess ? 'hover:bg-white/10 text-[#FAF8F5]/75' : 'hover:bg-[#7A271A]/10 text-[#7A271A]'
        }`}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

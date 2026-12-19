import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
}

export function AlertBanner({ variant, message, onDismiss }: AlertBannerProps) {
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
        isError
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        )}
        <span className="leading-5 font-medium">{message}</span>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={`rounded p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
            isError
              ? 'text-red-700 hover:bg-red-100 focus-visible:outline-red-600'
              : 'text-emerald-700 hover:bg-emerald-100 focus-visible:outline-emerald-600'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

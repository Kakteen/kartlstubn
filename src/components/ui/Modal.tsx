import React, {useEffect, useRef} from 'react';
import {X} from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  /** When false, backdrop/Escape do not dismiss (e.g. round result must be acknowledged). */
  dismissible?: boolean;
  title?: string;
  ariaLabel: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-2xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  dismissible = true,
  title,
  ariaLabel,
  size = 'md',
  children,
}) => {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const canDismiss = dismissible && Boolean(onClose);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && canDismiss) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, canDismiss, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onMouseDown={(e) => {
        if (canDismiss && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`oak-panel tabular-scroll w-full ${SIZE_CLASSES[size]} max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl text-stone-100 shadow-2xl`}
      >
        {title && (
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 bg-oak-900/95 backdrop-blur rounded-t-3xl">
            <h2 className="font-display text-lg font-bold text-white truncate">{title}</h2>
            {canDismiss && (
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="icon-btn shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

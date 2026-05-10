/**
 * ConfirmDialog — modal "are you sure?" used across delete flows.
 * Replaces the native browser confirm() which CEF doesn't support.
 *
 * Renders nothing when `open` is false.
 */
import { useEffect } from 'react';
import { FaTriangleExclamation } from 'react-icons/fa6';

interface Props {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open, title, message,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel',
  destructive, busy, onConfirm, onCancel,
}: Props) {
  // ESC closes; Enter confirms
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      if (e.key === 'Enter')  { e.preventDefault(); onConfirm(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onConfirm, onCancel]);

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center animate-fade-in"
         style={{ background: 'rgba(0,0,0,0.72)' }}
         onClick={onCancel}>
      <div className="ox-panel p-5 w-[420px] flex flex-col gap-4"
           onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="w-10 h-10 rounded-full bg-red-500/15 border border-red-400/40 flex items-center justify-center shrink-0">
              <FaTriangleExclamation size={18} className="text-red-300" />
            </div>
          )}
          <div className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[16px] font-bold text-ox-bright leading-tight">{title}</span>
            {message && (
              <span className="text-[13px] text-ox-text leading-snug">{message}</span>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" disabled={busy} onClick={onCancel}
                  className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
            {cancelLabel}
          </button>
          <button type="button" disabled={busy} onClick={onConfirm}
                  className={`px-4 py-2 rounded-md text-[13px] font-bold text-white transition-colors disabled:opacity-50 ${
                    destructive
                      ? 'bg-red-500 hover:bg-red-400'
                      : 'bg-blue-500 hover:bg-blue-400'
                  }`}>
            {busy ? '…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

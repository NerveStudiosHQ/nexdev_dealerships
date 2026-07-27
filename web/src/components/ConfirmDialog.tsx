/**
 * ConfirmDialog — modal "are you sure?" used across delete flows.
 * Replaces the native browser confirm() which CEF doesn't support.
 *
 * Renders nothing when `open` is false.
 */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FaTriangleExclamation } from 'react-icons/fa6';
import { t } from '@/locale';
import { useEscapeClose } from '@/utils/escape';
import { useModalLayer } from '@/utils/layers';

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
  confirmLabel, cancelLabel,
  destructive, busy, onConfirm, onCancel,
}: Props) {
  const confirmText = confirmLabel ?? t('common.confirm');
  const cancelText  = cancelLabel  ?? t('common.cancel');
  // ESC closes; Enter confirms
  useEscapeClose(open, onCancel);
  const { isTop } = useModalLayer(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); onConfirm(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onConfirm]);

  if (!open) return null;

  return createPortal(
    (
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
          isTop ? '' : '!opacity-0 pointer-events-none'}`}
        onClick={onCancel}
      >
          <div
            className="ox-panel ox-window w-[480px] flex flex-col animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ox-body flex items-start gap-4 px-6 py-6">
              <div className={`w-12 h-12 rounded-[12px] flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-red-500/12 border border-red-400/40 text-red-300'
                  : 'bg-[#25262b] border border-[#373a40] text-ox-bright'
              }`}>
                <FaTriangleExclamation size={19} />
              </div>
              <div className="flex flex-col gap-2 min-w-0">
                <span className="text-[18px] font-bold text-ox-bright leading-tight">{title}</span>
                {message && (
                  <span className="text-[14px] text-ox-muted leading-relaxed">{message}</span>
                )}
              </div>
            </div>

            <div className="ox-foot flex justify-end gap-2.5 px-6 py-4">
              <button type="button" disabled={busy} onClick={onCancel} className="ox-btn">
                {cancelText}
              </button>
              <button type="button" disabled={busy} onClick={onConfirm}
                      className={destructive ? 'ox-btn-danger' : 'ox-btn-blue'}>
                {busy ? '…' : confirmText}
              </button>
            </div>
          </div>
      </div>
    ),
    document.body
  );
}

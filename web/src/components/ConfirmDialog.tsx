/**
 * ConfirmDialog — modal "are you sure?" used across delete flows.
 * Replaces the native browser confirm() which CEF doesn't support.
 *
 * Renders nothing when `open` is false.
 */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaTriangleExclamation } from 'react-icons/fa6';
import { overlayFade, dialogPop } from '@/utils/motion';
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
  useModalLayer(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); onConfirm(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onConfirm]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="confirm-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.72)' }}
          onClick={onCancel}
          {...overlayFade}
        >
          <motion.div
            className="ox-panel relative overflow-hidden p-5 w-[420px] flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
            {...dialogPop}
          >
            <div className="flex items-start gap-3">
              {destructive && (
                <div className="w-11 h-11 rounded-full bg-red-500/15 border border-red-400/40 flex items-center justify-center shrink-0 shadow-glow-danger">
                  <FaTriangleExclamation size={18} className="text-red-300" />
                </div>
              )}
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="text-[17px] font-bold text-ox-bright leading-tight">{title}</span>
                {message && (
                  <span className="text-[14px] text-ox-text leading-snug">{message}</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" disabled={busy} onClick={onCancel}
                      className="ox-btn">
                {cancelText}
              </button>
              <button type="button" disabled={busy} onClick={onConfirm}
                      className={destructive ? 'ox-btn-danger' : 'ox-btn-blue'}>
                {busy ? '…' : confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

import { useEffect, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminImportPreview } from '@/types';
import { Modal, Field } from './AddVehicleModal';
import Select from '@/components/Select';
import { t } from '@/locale';

type Source = 'auto' | 'qb' | 'qbox' | 'esx';
type Mode   = 'append' | 'overwrite';

const SOURCES: Array<{ value: Source; labelKey: string }> = [
  { value: 'auto', labelKey: 'admin.import_src_auto' },
  { value: 'qb',   labelKey: 'admin.import_src_qb' },
  { value: 'qbox', labelKey: 'admin.import_src_qbox' },
  { value: 'esx',  labelKey: 'admin.import_src_esx' },
];

interface Props {
  framework: string;
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

export default function ImportModal({ framework, onClose, onImported }: Props) {
  const [source, setSource]   = useState<Source>('auto');
  const [mode, setMode]       = useState<Mode>('append');
  const [preview, setPreview] = useState<AdminImportPreview | null>(null);
  const [busy, setBusy]       = useState(false);
  const [result, setResult]   = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPreview(null); setResult(null);
    (async () => {
      const resp = await fetchNui<AdminImportPreview>('admin:importPreview', { source });
      if (!cancelled) setPreview(resp || { available: false });
    })();
    return () => { cancelled = true; };
  }, [source]);

  const onApply = async () => {
    setBusy(true);
    const n = await fetchNui<number>('admin:importApply', { source, mode });
    setBusy(false);
    setResult(n || 0);
    if (n && n > 0) await onImported();
  };

  // Just an info hint shown in the button label — the click is never gated.
  const willProcess = preview?.available
    ? (mode === 'overwrite' ? (preview.total ?? 0) : (preview.newCount ?? 0))
    : null;

  return (
    <Modal onClose={onClose} title={t('admin.import_title')} wide>
      <Field label={t('admin.import_from')}>
        <Select<Source>
          size="md" className="w-full"
          value={source} onChange={setSource}
          aria-label={t('admin.import_from')}
          options={SOURCES.map((s) => ({
            value: s.value,
            label: s.value === 'auto' && framework ? t('admin.import_current', t(s.labelKey), framework) : t(s.labelKey),
          }))}
        />
      </Field>

      <Field label={t('admin.import_behaviour')}>
        <div className="flex flex-col gap-2">
          <Radio label={t('admin.import_append')}
                 checked={mode === 'append'} onChange={() => setMode('append')} />
          <Radio label={t('admin.import_overwrite')}
                 checked={mode === 'overwrite'} onChange={() => setMode('overwrite')} />
        </div>
      </Field>

      {/* Preview summary */}
      {preview && !preview.available && (
        <div className="flex flex-col gap-1.5 text-[13px] font-semibold text-red-300 bg-red-500/10 border border-red-400/30 rounded-md px-3 py-2">
          <span className="font-bold">{t('admin.import_unavailable_title')}</span>
          {preview.reason && (
            <span className="font-normal text-red-200/90">
              <code className="text-ox-text font-mono">{preview.reason}</code>
            </span>
          )}
          <span className="font-normal text-red-200/70 leading-snug">
            {t('admin.import_unavailable_hint')}
          </span>
        </div>
      )}
      {preview?.available && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label={t('admin.import_total')} value={preview.total ?? 0} />
          <Stat label={t('admin.import_new')} value={preview.newCount ?? 0} accent />
          <Stat label={t('admin.import_existing')} value={preview.existing ?? 0} />
        </div>
      )}

      {result !== null && (
        <span className={`text-[13px] font-bold ${result > 0 ? 'text-emerald-300' : 'text-ox-subtle'}`}>
          {result > 0
            ? (mode === 'overwrite' ? t('admin.import_updated', result) : t('admin.import_done', result))
            : t('admin.import_none')}
        </span>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose}
                className="ox-btn">
          {t('common.cancel')}
        </button>
        <button type="button" disabled={busy} onClick={onApply}
                className="ox-btn-blue">
          {busy
            ? t('admin.importing')
            : (willProcess && willProcess > 0)
                ? t('admin.import_n', willProcess)
                : t('admin.import')}
        </button>
      </div>
    </Modal>
  );
}

function Radio({ label, checked, onChange }:
  { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer text-[13px] font-semibold text-ox-text">
      <input type="radio" checked={checked} onChange={onChange}
             className="mt-0.5 accent-white" />
      <span>{label}</span>
    </label>
  );
}

function Stat({ label, value, accent }:
  { label: string; value: number; accent?: boolean }) {
  return (
    <div className="ox-card px-3 py-2 flex flex-col gap-0.5">
      <span className="text-[11px] font-bold text-ox-subtle">{label}</span>
      <span className={`text-[19px] font-mono font-bold ${accent ? 'text-ox-bright' : 'text-ox-text'}`}>
        {value.toLocaleString('en-US')}
      </span>
    </div>
  );
}

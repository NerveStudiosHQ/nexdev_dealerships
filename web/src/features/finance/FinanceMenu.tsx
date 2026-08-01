/**
 * FinanceMenu - the /financemenu screen.
 *
 * Lists every financed vehicle attached to the calling player as a COMPACT row
 * (active first, then paid / repossessed history). Each row is a dropdown: click
 * it to expand the full loan breakdown — remaining, per-payment, term progress,
 * down payment, interest, totals, next due — plus the pay actions for active
 * loans. Same Inter B&W styling as the dealership UI.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FaCar, FaWallet, FaClock, FaTriangleExclamation, FaCheck, FaBan, FaXmark,
  FaChevronDown,
} from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { useEscapeClose } from '@/utils/escape';
import { useModalDepth } from '@/utils/layers';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';
import type { FinanceListResponse, Loan, PaymentType } from '@/types';

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

function relativeWhen(epochSeconds: number, nowSeconds: number) {
  const diff = epochSeconds - nowSeconds;
  const abs = Math.abs(diff);
  const fmt = (n: number, unit: string) => {
    const label = `${n} ${unit}`;
    return diff >= 0 ? label : t('time.ago', label);
  };
  if (abs < 60) return diff >= 0 ? t('time.now') : t('time.just_now');
  if (abs < 3600) {
    const n = Math.round(abs / 60);
    return fmt(n, n === 1 ? t('time.min_one') : t('time.min_many'));
  }
  if (abs < 86400) {
    const n = Math.round(abs / 3600);
    return fmt(n, n === 1 ? t('time.hr_one') : t('time.hr_many'));
  }
  const n = Math.round(abs / 86400);
  return fmt(n, n === 1 ? t('time.day_one') : t('time.day_many'));
}

export default function FinanceMenu() {
  const { financeOpen, financeClosing, closeFinance } = useMenu();
  const [data, setData]       = useState<FinanceListResponse>({ enabled: true, loans: [] });
  const [busyId, setBusyId]   = useState<number | null>(null);
  const [account, setAccount] = useState<PaymentType>('bank');
  const [open, setOpen]       = useState<Record<number, boolean>>({});

  // Accordion: opening a vehicle's dropdown closes the others. Several open
  // dropdowns used to pile up taller than the scroller and read as "overflow".
  const toggle = useCallback((id: number) => {
    setOpen((o) => (o[id] ? {} : { [id]: true }));
  }, []);

  const reload = useCallback(async () => {
    const resp = await fetchNui<FinanceListResponse>('finance:list');
    if (resp && typeof resp === 'object') {
      setData(resp);
      if (resp.defaultPayMethod) setAccount(resp.defaultPayMethod);
    }
  }, []);

  useEffect(() => {
    if (financeOpen) reload();
  }, [financeOpen, reload]);

  // Reset the open/closed dropdown state each time the menu opens fresh.
  useEffect(() => {
    if (!financeOpen) setOpen({});
  }, [financeOpen]);

  // ESC closes the menu
  // Esc unwinds one layer at a time via the global stack.
  useEscapeClose(financeOpen, closeFinance);
  const modalDepth = useModalDepth();

  const split = useMemo(() => {
    const loans = data.loans || [];
    return {
      active:  loans.filter((l) => l.status === 'active'),
      history: loans.filter((l) => l.status !== 'active'),
    };
  }, [data]);

  if (!financeOpen && !financeClosing) return null;

  const methods: PaymentType[] =
    (data.payMethods && data.payMethods.length > 0) ? data.payMethods : ['bank', 'cash'];

  const serverNow = data.serverNow || Math.floor(Date.now() / 1000);

  const onPayNext = async (loan: Loan) => {
    setBusyId(loan.id);
    const ok = await fetchNui<boolean>('finance:payNext', { id: loan.id, account });
    if (ok) await reload();
    setBusyId(null);
  };

  const onPayInFull = async (loan: Loan) => {
    setBusyId(loan.id);
    const ok = await fetchNui<boolean>('finance:payInFull', { id: loan.id, account });
    if (ok) await reload();
    setBusyId(null);
  };

  // !important: a sibling `animate-*` class fills its final opacity, which
  // would otherwise out-rank a plain `opacity-0` and leave the panel visible.
  const hidden = modalDepth > 0 ? '!opacity-0 pointer-events-none' : '';

  return (
    <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${financeClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      {/* Center column — sized to content but hard-capped as a WHOLE.
          Capping only the list let header + paddings push the panel past the
          viewport on smaller resolutions; since the panel is translate-centered
          it then clipped at BOTH the top and the bottom. */}
      <section className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] transition-opacity duration-200 ${hidden}`}>
        <div className="ox-panel ox-window flex flex-col w-full max-h-[900px]">
          {/* Header */}
          <header className="ox-head shrink-0 flex items-start justify-between gap-4 px-7 py-5">
            <div className="flex items-start gap-4 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-[10px] bg-[#25262b] border border-[#373a40] flex items-center justify-center shrink-0">
                <FaCar size={20} className="text-ox-bright" />
              </div>
              <div className="ox-titles">
                <h1 className="ox-title !text-[26px]">{t('finance.menu_title')}</h1>
                <span className="ox-subtitle max-w-[46ch]">{t('finance.menu_subtitle')}</span>
                <div className="flex items-center gap-2 pt-1.5 flex-wrap">
                  <span className="ox-pill ox-pill-muted">
                    {t('finance.active_count', split.active.length)}
                  </span>
                  {split.history.length > 0 && (
                    <span className="ox-pill ox-pill-muted">
                      {t('finance.history_count', split.history.length)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button type="button" onClick={closeFinance} aria-label={t('common.close')}
                    className="ox-icon-btn ox-icon-btn-lg ox-icon-btn-danger">
              <FaXmark size={16} />
            </button>
          </header>

          {/* Account picker */}
          <div className="shrink-0 flex items-center gap-3 px-7 py-3.5 bg-[#1a1b1e] border-b border-[#2c2e33]">
            <FaWallet size={12} className="text-ox-dim" />
            <span className="ox-label">{t('purchase.pay_from')}</span>
            <div className="ox-seg">
              {methods.map((m) => (
                <button key={m} type="button" onClick={() => setAccount(m)}
                        className={`ox-seg-btn capitalize ${account === m ? 'is-active' : ''}`}>
                  {t(`account.${m}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Body — a list of vehicle rows; each is a dropdown. Sized to
              content; when the panel hits its cap this is the only child
              allowed to shrink (min-h-0), so the list scrolls and the header
              and actions always stay on screen. */}
          <div className="ox-body ox-stack overflow-y-auto min-h-0 px-7 py-5 gap-2.5">
            {data.enabled === false && (
              <div className="ox-empty">
                <span className="ox-empty-icon"><FaBan size={18} /></span>
                <span className="ox-empty-title">{t('finance.disabled')}</span>
              </div>
            )}

            {data.enabled !== false && split.active.length === 0 && (
              <div className="ox-empty">
                <span className="ox-empty-icon"><FaCar size={18} /></span>
                <span className="ox-empty-title">{t('finance.no_loans')}</span>
              </div>
            )}

            {split.active.map((loan) => (
              <LoanRow
                key={loan.id}
                loan={loan}
                serverNow={serverNow}
                busy={busyId === loan.id}
                expanded={!!open[loan.id]}
                onToggle={() => toggle(loan.id)}
                onPayNext={() => onPayNext(loan)}
                onPayInFull={() => onPayInFull(loan)}
              />
            ))}

            {split.history.length > 0 && (
              <>
                <div className="flex items-center gap-3 pt-2">
                  <span className="text-[13px] font-semibold text-ox-dim whitespace-nowrap">
                    {t('finance.history')}
                  </span>
                  <span className="ox-divider-soft flex-1" />
                </div>
                {split.history.map((loan) => (
                  <LoanRow
                    key={loan.id}
                    loan={loan}
                    serverNow={serverNow}
                    busy={false}
                    expanded={!!open[loan.id]}
                    onToggle={() => toggle(loan.id)}
                    onPayNext={() => {}}
                    onPayInFull={() => {}}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

interface LoanRowProps {
  loan: Loan;
  serverNow: number;
  busy: boolean;
  expanded: boolean;
  onToggle: () => void;
  onPayNext: () => void;
  onPayInFull: () => void;
}

/**
 * A single financed vehicle. Collapsed: just the car, plate, status and the
 * headline figure. Expanded (dropdown): the complete loan breakdown + actions.
 */
function LoanRow({
  loan, serverNow, busy, expanded, onToggle, onPayNext, onPayInFull,
}: LoanRowProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // Bring the whole expanded dropdown into view once its height animation has
  // finished (260ms) — without this, expanding a row near the bottom of the
  // scroller left the breakdown and the pay buttons cut off out of sight.
  useEffect(() => {
    if (!expanded) return;
    const t = setTimeout(() => {
      cardRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 290);
    return () => clearTimeout(t);
  }, [expanded]);

  const history = loan.status !== 'active';
  const overdue = !history && loan.next_due_at <= serverNow;
  const paid    = loan.status === 'paid';
  const total   = loan.term;
  const done    = loan.payments_made;
  const pct     = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  const accent = history
    ? (paid ? 'rgba(16,185,129,0.55)' : 'rgba(239,68,68,0.55)')
    : (overdue ? 'rgba(239,68,68,0.65)' : 'rgb(var(--nexdev-accent-rgb) / 0.30)');

  return (
    <div ref={cardRef}
         className={`ox-card overflow-hidden shrink-0 ${expanded ? 'is-active' : ''} ${history ? 'opacity-90' : ''}`}
         style={{ borderLeft: `3px solid ${accent}` }}>
      {/* Collapsed header — the dropdown toggle */}
      <button type="button" onClick={onToggle}
              aria-expanded={expanded}
              className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left">
        <div className="w-11 h-11 rounded-[9px] bg-[#1e1f23] border border-[#373a40] flex items-center justify-center shrink-0">
          <FaCar size={15} className="text-ox-bright" />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-[16px] font-bold text-ox-bright leading-tight truncate">
            {loan.vehicle_name || loan.vehicle_model}
          </span>
          <span className="text-[12px] font-mono font-medium text-ox-dim truncate">
            <span className="opacity-70">{t('finance.plate_label')}</span> {loan.plate}
          </span>
        </div>

        {/* Status */}
        {history ? (
          <span className={`ox-pill ${paid ? 'ox-pill-success' : 'ox-pill-danger'} shrink-0`}>
            {paid ? <><FaCheck size={9} /> {t('status.paid')}</> : <><FaBan size={9} /> {t('status.repo')}</>}
          </span>
        ) : overdue ? (
          <span className="ox-pill ox-pill-danger shrink-0">
            <FaTriangleExclamation size={9} /> {t('status.overdue')}
          </span>
        ) : (
          <span className="ox-pill ox-pill-muted shrink-0">{t('status.active')}</span>
        )}

        {/* Headline figure */}
        <div className="flex flex-col items-end shrink-0 min-w-[92px]">
          <span className="ox-label">
            {history ? t('finance.financed') : t('finance.remaining')}
          </span>
          <span className="text-[16px] font-mono font-bold tabular-nums text-ox-bright">
            ${formatPrice(history ? loan.total_with_interest : loan.remaining)}
          </span>
        </div>

        <span className={`w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0
                          border transition-all duration-200 ${
          expanded ? 'bg-[#2c2e33] border-[#5c5f66] rotate-180' : 'bg-[#1e1f23] border-[#373a40]'
        }`}>
          <FaChevronDown size={11} className="text-ox-muted" />
        </span>
      </button>

      {/* Dropdown body — every detail about this vehicle's loan */}
      {expanded && (
          <div className="overflow-hidden animate-fade-in">
            <div className="px-4 pb-4 pt-0 flex flex-col gap-3.5">
              <div className="ox-divider" />

              {/* Full breakdown */}
              <div className="ox-well grid grid-cols-4 gap-x-4 gap-y-4 p-4 text-[14px]">
                {!history && (
                  <Stat label={t('finance.remaining')} value={`$${formatPrice(loan.remaining)}`} accent />
                )}
                <Stat label={t('finance.per_payment')} value={`$${formatPrice(loan.payment_amount)}`} />
                <Stat label={t('finance.term')} value={`${done}/${total}`} />
                <Stat label={t('finance.down_payment')} value={`$${formatPrice(loan.down_payment)}`} />
                <Stat label={t('finance.financed')} value={`$${formatPrice(loan.financed_amount)}`} />
                <Stat label={t('finance.interest')} value={`${loan.interest_percent}%`} />
                <Stat label={t('finance.total_cost')} value={`$${formatPrice(loan.total_with_interest)}`} />
                {!history && (
                  <Stat label={t('finance.next_due')} value={relativeWhen(loan.next_due_at, serverNow)} />
                )}
                {loan.late_count > 0 && (
                  <Stat label={t('finance.late')} value={`${loan.late_count}`} danger />
                )}
              </div>

              {/* Progress */}
              <div className="flex flex-col gap-2">
                <div className="ox-stat-bar">
                  <div className="ox-stat-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[12px] text-ox-muted font-semibold inline-flex items-center gap-1.5">
                  {!history && <FaClock size={10} />}
                  {history
                    ? (paid ? t('finance.fully_repaid') : t('finance.vehicle_repossessed'))
                    : `${t('finance.paid_off_pct', pct)} · ${total - done} ${total - done === 1 ? t('finance.payments_left_one') : t('finance.payments_left_many')}`}
                </span>
              </div>

              {/* Actions (active only) */}
              {!history && (
                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" disabled={busy} onClick={onPayNext} className="ox-btn">
                    {busy ? '…' : `${t('finance.pay_next')} ($${formatPrice(Math.min(loan.payment_amount, loan.remaining))})`}
                  </button>
                  <button type="button" disabled={busy} onClick={onPayInFull} className="ox-btn-primary">
                    {busy ? '…' : `${t('finance.pay_off')} ($${formatPrice(loan.remaining)})`}
                  </button>
                </div>
              )}
            </div>
          </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent, danger }: { label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="ox-label truncate">{label}</span>
      <span className={`font-mono font-bold tabular-nums truncate leading-none ${
        danger ? 'text-red-300 text-[16px]'
        : accent ? 'text-ox-bright text-[18px]'
        : 'text-ox-text text-[16px]'
      }`}>
        {value}
      </span>
    </div>
  );
}

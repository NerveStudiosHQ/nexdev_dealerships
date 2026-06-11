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
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaCar, FaWallet, FaClock, FaTriangleExclamation, FaCheck, FaBan, FaXmark,
  FaChevronDown,
} from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import Aurora from '@/components/Aurora';
import { EASE } from '@/utils/motion';
import type { FinanceListResponse, Loan, PaymentType } from '@/types';

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

function relativeWhen(epochSeconds: number, nowSeconds: number) {
  const diff = epochSeconds - nowSeconds;
  const abs = Math.abs(diff);
  const fmt = (n: number, unit: string) =>
    `${n} ${unit}${n === 1 ? '' : 's'} ${diff >= 0 ? '' : 'ago'}`;
  if (abs < 60) return diff >= 0 ? 'now' : 'just now';
  if (abs < 3600) return fmt(Math.round(abs / 60), 'min');
  if (abs < 86400) return fmt(Math.round(abs / 3600), 'hr');
  return fmt(Math.round(abs / 86400), 'day');
}

export default function FinanceMenu() {
  const { financeOpen, financeClosing, closeFinance, locales } = useMenu();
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
  useEffect(() => {
    if (!financeOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeFinance(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [financeOpen, closeFinance]);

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

  return (
    <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${financeClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      {/* Living backdrop */}
      <Aurora variant="center" />

      {/* Center column — sized to content but hard-capped at 90vh as a WHOLE.
          Capping only the list (the old 62vh) let header + paddings push the
          panel past the viewport on smaller resolutions; since the panel is
          translate-centered it then clipped at BOTH the top and the bottom. */}
      <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[34vw] min-w-[480px]">
        <div className="ox-panel flex flex-col px-8 py-7 gap-5 w-full max-h-[90vh]">
          {/* Header */}
          <header className="flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-[12px] bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
                <FaCar size={20} className="text-ox-bright" />
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <h1 className="text-[28px] leading-[1] font-bold tracking-tight text-ox-bright">
                  {locales.finance_menu_title || 'My Vehicles'}
                </h1>
                <p className="text-[13px] font-medium text-ox-subtle leading-snug max-w-[40ch]">
                  {locales.finance_menu_subtitle || 'Select a vehicle to view its loan details.'}
                </p>
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <span className="ox-pill ox-pill-muted">
                    {split.active.length} active
                  </span>
                  {split.history.length > 0 && (
                    <span className="ox-pill ox-pill-muted">
                      {split.history.length} in history
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button type="button" onClick={closeFinance}
                    className="ox-btn !px-3 !py-2 !text-[13px] shrink-0">
              <FaXmark size={12} /> Close
            </button>
          </header>

          {/* Account picker */}
          <div className="flex items-center gap-2 shrink-0">
            <FaWallet size={11} className="text-ox-subtle" />
            <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-ox-subtle">Pay from</span>
            <div className="flex gap-1.5">
              {methods.map((m) => (
                <button key={m} type="button" onClick={() => setAccount(m)}
                        className={`px-3 py-1 rounded-[8px] text-[12px] font-bold border capitalize transition-colors ${
                          account === m
                            ? 'bg-ox-bright text-ox-bg border-white'
                            : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
                        }`}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="ox-divider shrink-0" />

          {/* Body — a list of vehicle rows; each is a dropdown. Sized to
              content; when the panel hits its 90vh cap this is the only child
              allowed to shrink (min-h-0), so the list scrolls and the header
              and actions always stay on screen. */}
          <div className="overflow-y-auto min-h-0 pr-1 -mr-1 flex flex-col gap-2.5">
            {data.enabled === false && (
              <div className="text-[15px] text-ox-subtle font-semibold">
                {locales.finance_disabled || 'Vehicle financing is disabled on this server.'}
              </div>
            )}

            {data.enabled !== false && split.active.length === 0 && (
              <div className="text-[15px] text-ox-subtle font-medium">
                {locales.finance_no_loans || 'You do not have any active loans.'}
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
                locales={locales}
              />
            ))}

            {split.history.length > 0 && (
              <>
                <div className="ox-divider" />
                <span className="text-[12px] font-bold text-ox-subtle">History</span>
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
                    locales={locales}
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
  locales: Record<string, string | undefined>;
}

/**
 * A single financed vehicle. Collapsed: just the car, plate, status and the
 * headline figure. Expanded (dropdown): the complete loan breakdown + actions.
 */
function LoanRow({
  loan, serverNow, busy, expanded, onToggle, onPayNext, onPayInFull, locales,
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
    : (overdue ? 'rgba(239,68,68,0.65)' : 'rgb(var(--nex-accent-rgb) / 0.30)');

  return (
    <div ref={cardRef}
         className={`ox-card overflow-hidden shrink-0 ${expanded ? 'is-active' : ''} ${history ? 'opacity-90' : ''}`}
         style={{ borderLeft: `3px solid ${accent}` }}>
      {/* Collapsed header — the dropdown toggle */}
      <button type="button" onClick={onToggle}
              aria-expanded={expanded}
              className="w-full flex items-center gap-3 px-3.5 py-3 text-left">
        <div className="w-9 h-9 rounded-[10px] bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
          <FaCar size={14} className="text-ox-bright" />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-[15px] font-bold text-ox-bright leading-tight truncate">
            {loan.vehicle_name || loan.vehicle_model}
          </span>
          <span className="text-[11px] font-mono font-medium text-ox-subtle truncate">
            <span className="opacity-70">plate</span> {loan.plate}
          </span>
        </div>

        {/* Status */}
        {history ? (
          <span className={`ox-pill ${paid ? 'ox-pill-success' : 'ox-pill-danger'} shrink-0`}>
            {paid ? <><FaCheck size={9} /> Paid</> : <><FaBan size={9} /> Repo</>}
          </span>
        ) : overdue ? (
          <span className="ox-pill ox-pill-danger shrink-0">
            <FaTriangleExclamation size={9} /> Overdue
          </span>
        ) : (
          <span className="ox-pill ox-pill-muted shrink-0">Active</span>
        )}

        {/* Headline figure */}
        <div className="hidden sm:flex flex-col items-end shrink-0 min-w-[84px]">
          <span className="text-[9px] font-bold uppercase tracking-[0.06em] text-ox-subtle">
            {history ? 'Financed' : (locales.finance_remaining || 'Remaining')}
          </span>
          <span className="text-[14px] font-mono font-bold tabular-nums text-ox-bright">
            ${formatPrice(history ? loan.total_with_interest : loan.remaining)}
          </span>
        </div>

        <FaChevronDown
          size={12}
          className={`text-ox-subtle shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown body — every detail about this vehicle's loan */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="overflow-hidden">
            <div className="px-3.5 pb-4 pt-0.5 flex flex-col gap-3">
              <div className="ox-divider" />

              {/* Full breakdown */}
              <div className="grid grid-cols-3 gap-x-3 gap-y-3 text-[13px]">
                {!history && (
                  <Stat label={locales.finance_remaining || 'Remaining'} value={`$${formatPrice(loan.remaining)}`} accent />
                )}
                <Stat label={locales.finance_per_payment || 'Per payment'} value={`$${formatPrice(loan.payment_amount)}`} />
                <Stat label={locales.finance_term || 'Term'} value={`${done}/${total}`} />
                <Stat label={locales.finance_down_payment || 'Down payment'} value={`$${formatPrice(loan.down_payment)}`} />
                <Stat label={locales.finance_financed || 'Financed'} value={`$${formatPrice(loan.financed_amount)}`} />
                <Stat label={locales.finance_interest || 'Interest'} value={`${loan.interest_percent}%`} />
                <Stat label={locales.finance_total_cost || 'Total cost'} value={`$${formatPrice(loan.total_with_interest)}`} />
                {!history && (
                  <Stat label={locales.finance_next_due || 'Next due'} value={relativeWhen(loan.next_due_at, serverNow)} />
                )}
                {loan.late_count > 0 && (
                  <Stat label={locales.finance_late || 'Late payments'} value={`${loan.late_count}`} danger />
                )}
              </div>

              {/* Progress */}
              <div className="flex flex-col gap-1.5">
                <div className="ox-stat-bar">
                  <div className="ox-stat-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[11px] text-ox-subtle font-semibold inline-flex items-center gap-1.5">
                  {!history && <FaClock size={9} />}
                  {history
                    ? (paid ? 'Loan fully repaid.' : 'Vehicle repossessed.')
                    : `${pct}% paid off · ${total - done} payment${total - done === 1 ? '' : 's'} left`}
                </span>
              </div>

              {/* Actions (active only) */}
              {!history && (
                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                  <button type="button" disabled={busy} onClick={onPayNext} className="ox-btn !py-2.5">
                    {busy ? '...' : `${locales.finance_pay_next || 'Pay Next'} ($${formatPrice(Math.min(loan.payment_amount, loan.remaining))})`}
                  </button>
                  <button type="button" disabled={busy} onClick={onPayInFull} className="ox-btn-primary !py-2.5">
                    {busy ? '...' : `${locales.finance_pay_off || 'Pay Off'} ($${formatPrice(loan.remaining)})`}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ label, value, accent, danger }: { label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="text-[10px] font-bold text-ox-subtle truncate">{label}</span>
      <span className={`font-mono font-bold tabular-nums truncate ${
        danger ? 'text-red-300 text-[14px]'
        : accent ? 'text-ox-bright text-[16px]'
        : 'text-ox-text text-[14px]'
      }`}>
        {value}
      </span>
    </div>
  );
}

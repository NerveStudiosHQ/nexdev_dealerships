/**
 * FinanceMenu - the /financemenu screen.
 *
 * Lists every loan attached to the calling player (active first, then paid /
 * repossessed history), and lets them pay the next installment or wipe the
 * balance entirely. Same Inter B&W styling as the dealership UI.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaCar, FaWallet, FaClock, FaTriangleExclamation, FaCheck, FaBan, FaXmark,
} from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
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
      {/* Backdrop */}
      <div className="absolute inset-0 pointer-events-none animate-fade-in"
           style={{ background: 'radial-gradient(70% 90% at 50% 50%, rgba(11,17,26,0) 0%, rgba(0,0,0,0.86) 100%)' }} />

      {/* Center column — sized to content; the inner scroller caps its own height
          so the panel only grows when there are more loans to show. */}
      <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[34vw] min-w-[480px]">
        <div className="ox-panel flex flex-col px-8 py-7 gap-5 w-full">
          {/* Header */}
          <header className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-[12px] bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
                <FaCar size={20} className="text-ox-bright" />
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <h1 className="text-[28px] leading-[1] font-bold tracking-tight text-ox-bright">
                  {locales.finance_menu_title || 'My Vehicles'}
                </h1>
                <p className="text-[13px] font-medium text-ox-subtle leading-snug max-w-[40ch]">
                  {locales.finance_menu_subtitle || 'Active loans and payment schedule.'}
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
          <div className="flex items-center gap-2">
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

          <div className="ox-divider" />

          {/* Body — grows with content; caps at ~62vh so many loans scroll
              while the panel itself stays compact for short lists. */}
          <div className="overflow-y-auto pr-1 -mr-1 flex flex-col gap-4 max-h-[62vh]">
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
              <LoanCard
                key={loan.id}
                loan={loan}
                serverNow={data.serverNow || Math.floor(Date.now() / 1000)}
                busy={busyId === loan.id}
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
                  <HistoryCard key={loan.id} loan={loan} />
                ))}
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

interface LoanCardProps {
  loan: Loan;
  serverNow: number;
  busy: boolean;
  onPayNext: () => void;
  onPayInFull: () => void;
  locales: Record<string, string | undefined>;
}

function LoanCard({ loan, serverNow, busy, onPayNext, onPayInFull, locales }: LoanCardProps) {
  const overdue = loan.next_due_at <= serverNow;
  const paid    = loan.payments_made;
  const total   = loan.term;
  const pct     = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  return (
    <div className="ox-card p-4 flex flex-col gap-3 relative overflow-hidden"
         style={{ borderLeft: overdue ? '3px solid rgba(239, 68, 68, 0.65)' : '3px solid rgba(255,255,255,0.18)' }}>
      {overdue && (
        <span aria-hidden
              className="pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full opacity-20"
              style={{ background: '#ff5050', filter: 'blur(60px)' }} />
      )}

      {/* Top row: name + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[18px] font-bold text-ox-bright leading-tight truncate">
            {loan.vehicle_name || loan.vehicle_model}
          </span>
          <span className="text-[12px] font-mono font-medium text-ox-subtle truncate">
            <span className="opacity-70">plate</span> {loan.plate}
          </span>
        </div>
        {overdue ? (
          <span className="ox-pill ox-pill-danger">
            <FaTriangleExclamation size={9} /> Overdue
          </span>
        ) : (
          <span className="ox-pill ox-pill-muted">Active</span>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-2 text-[13px]">
        <Stat label={locales.finance_remaining || 'Remaining'} value={`$${formatPrice(loan.remaining)}`} accent />
        <Stat label={locales.finance_per_payment || 'Per payment'} value={`$${formatPrice(loan.payment_amount)}`} />
        <Stat label={locales.finance_term || 'Term'} value={`${paid}/${total}`} />
      </div>

      {/* Progress bar */}
      <div className="ox-stat-bar">
        <div className="ox-stat-bar-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex items-center justify-between text-[12px]">
        <span className="inline-flex items-center gap-1.5 text-ox-subtle font-semibold">
          <FaClock size={10} />
          {locales.finance_next_due || 'Next due'}:
          <span className="text-ox-bright font-bold">
            {relativeWhen(loan.next_due_at, serverNow)}
          </span>
        </span>
        {loan.late_count > 0 && (
          <span className="ox-pill ox-pill-danger">
            <FaTriangleExclamation size={9} /> {loan.late_count} late
          </span>
        )}
      </div>

      {/* Action row */}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={busy} onClick={onPayNext} className="ox-btn !py-2.5">
          {busy ? '...' : `${locales.finance_pay_next || 'Pay Next'} ($${formatPrice(Math.min(loan.payment_amount, loan.remaining))})`}
        </button>
        <button type="button" disabled={busy} onClick={onPayInFull} className="ox-btn-primary !py-2.5">
          {busy ? '...' : `${locales.finance_pay_off || 'Pay Off'} ($${formatPrice(loan.remaining)})`}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-bold text-ox-subtle">{label}</span>
      <span className={`font-mono font-bold tabular-nums ${
        accent ? 'text-ox-bright text-[16px]' : 'text-ox-text text-[14px]'
      }`}>
        {value}
      </span>
    </div>
  );
}

function HistoryCard({ loan }: { loan: Loan }) {
  const paid = loan.status === 'paid';
  return (
    <div className="ox-card p-3 flex items-center justify-between gap-3 opacity-80"
         style={{ borderLeft: paid ? '3px solid rgba(16,185,129,0.55)' : '3px solid rgba(239,68,68,0.55)' }}>
      <div className="flex flex-col min-w-0">
        <span className="text-[14px] font-bold text-ox-bright truncate">
          {loan.vehicle_name || loan.vehicle_model}
        </span>
        <span className="text-[11px] font-mono text-ox-subtle truncate">
          {loan.plate} · ${formatPrice(loan.total_with_interest)} financed
        </span>
      </div>
      <span className={`ox-pill ${paid ? 'ox-pill-success' : 'ox-pill-danger'}`}>
        {paid ? <><FaCheck size={9} /> Paid Off</> : <><FaBan size={9} /> Repossessed</>}
      </span>
    </div>
  );
}

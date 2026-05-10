import { useEffect, useMemo, useState } from 'react';
import { FaCreditCard, FaKey, FaMoneyBill1, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import { domainFor, testDriveLabel } from '@/utils/vehicleType';
import type { PaymentType } from '@/types';

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

type Mode = 'idle' | 'full' | 'finance';

export default function ButtonsList() {
  const { activeVehicle, locales, close, financeConfig, refreshFinanceConfig } = useMenu();

  const [mode, setMode]       = useState<Mode>('idle');
  const [account, setAccount] = useState<PaymentType>('bank');
  const [term, setTerm]       = useState<number>(14);

  // Pull the finance config once when this menu opens.
  useEffect(() => {
    if (financeConfig === null) refreshFinanceConfig();
  }, [financeConfig, refreshFinanceConfig]);

  // Sync default term + account whenever the config arrives.
  useEffect(() => {
    if (!financeConfig?.enabled) return;
    if (financeConfig.defaultTerm) setTerm(financeConfig.defaultTerm);
    if (financeConfig.defaultPayMethod) setAccount(financeConfig.defaultPayMethod);
  }, [financeConfig]);

  // Reset the inline picker whenever the player changes selection.
  useEffect(() => { setMode('idle'); }, [activeVehicle?.model]);

  const price     = activeVehicle?.price ?? 0;
  const domain    = domainFor(activeVehicle?.category);
  const testLabel = testDriveLabel(domain, locales);

  const showFull    = financeConfig?.allowFullPay !== false;
  const showFinance = financeConfig?.enabled === true && financeConfig?.allowFinance !== false;

  const plan = useMemo(() => {
    const dpPct  = financeConfig?.downPaymentPercent ?? 20;
    const intPct = financeConfig?.interestPercent ?? 10;
    const dp     = Math.round((price * dpPct) / 100);
    const financed = Math.max(0, price - dp);
    const totalWithInterest = Math.round(financed * (1 + intPct / 100));
    const perPayment = term > 0 ? Math.ceil(totalWithInterest / term) : totalWithInterest;
    return { dp, financed, totalWithInterest, perPayment };
  }, [price, term, financeConfig]);

  const onTestDrive = async () => {
    const ok = await fetchNui<boolean>('testDrive');
    if (ok) close();
  };

  const onConfirmFull = async () => {
    if (!activeVehicle) return;
    const ok = await fetchNui<boolean>('purchaseVehicle', {
      type: account, kind: 'full',
      model: activeVehicle.model, price: activeVehicle.price,
    });
    if (ok) close();
  };

  const onConfirmFinance = async () => {
    if (!activeVehicle) return;
    const ok = await fetchNui<boolean>('purchaseVehicle', {
      type: account, kind: 'finance', term,
      model: activeVehicle.model, price: activeVehicle.price,
    });
    if (ok) close();
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Total price strip */}
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] tracking-normal text-ox-subtle font-bold">
            {locales.total_price || 'Total price'}
          </span>
          <span className="text-[34px] font-mono font-bold text-ox-bright leading-none">
            ${formatPrice(price)}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {activeVehicle ? (
            <>
              <span className="ox-chip">{activeVehicle.brand || activeVehicle.category}</span>
              <span className="text-[13px] font-mono font-semibold text-ox-text tracking-normal">
                {activeVehicle.category.charAt(0).toUpperCase() + activeVehicle.category.slice(1)}
              </span>
            </>
          ) : (
            <span className="text-[14px] font-semibold text-ox-subtle">No vehicle selected</span>
          )}
        </div>
      </div>

      {/* Idle: three top-level CTAs */}
      {mode === 'idle' && (
        <div className="grid grid-cols-3 gap-2.5">
          {showFull && (
            <button type="button" className="ox-btn flex-col !py-3 !gap-1.5"
                    disabled={!activeVehicle} onClick={() => setMode('full')}>
              <FaCreditCard size={18} />
              <span className="text-[15px] font-bold">{locales.pay_full || 'Pay in Full'}</span>
            </button>
          )}
          {showFinance && (
            <button type="button" className="ox-btn flex-col !py-3 !gap-1.5"
                    disabled={!activeVehicle} onClick={() => setMode('finance')}>
              <FaMoneyBill1 size={18} />
              <span className="text-[15px] font-bold">{locales.finance || 'Finance'}</span>
            </button>
          )}
          <button type="button" className="ox-btn-primary flex-col !py-3 !gap-1.5"
                  disabled={!activeVehicle} onClick={onTestDrive}>
            <FaKey size={16} />
            <span className="text-[15px] font-bold">{testLabel}</span>
          </button>
        </div>
      )}

      {/* Pay-in-Full modal — centered overlay */}
      {mode === 'full' && activeVehicle && (
        <PurchaseModal
          title={locales.pay_full || 'Pay in Full'}
          subtitle={`${activeVehicle.brand && activeVehicle.brand !== 'Generic' ? activeVehicle.brand + ' ' : ''}${activeVehicle.name || activeVehicle.model}`}
          rows={[
            { label: 'Vehicle price', value: `$${formatPrice(price)}` },
          ]}
          onCancel={() => setMode('idle')}
          onConfirm={onConfirmFull}
          confirmLabel={`${locales.pay_full || 'Pay in Full'} — $${formatPrice(price)}`}
          account={account}
          setAccount={setAccount}
          payMethods={financeConfig?.payMethods}
        />
      )}

      {/* Finance modal — centered overlay */}
      {mode === 'finance' && financeConfig?.enabled && activeVehicle && (
        <PurchaseModal
          title={locales.finance || 'Finance'}
          subtitle={`${activeVehicle.brand && activeVehicle.brand !== 'Generic' ? activeVehicle.brand + ' ' : ''}${activeVehicle.name || activeVehicle.model}`}
          rows={[
            { label: 'Down payment',     value: `$${formatPrice(plan.dp)}`, hint: `${financeConfig.downPaymentPercent ?? 20}% upfront` },
            { label: 'Interest rate',    value: `${financeConfig.interestPercent ?? 10}%` },
            { label: 'Per payment',      value: `$${formatPrice(plan.perPayment)}`, hint: financeConfig.intervalLabel },
            { label: 'Total over term',  value: `$${formatPrice(plan.dp + plan.totalWithInterest)}`, accent: true },
          ]}
          onCancel={() => setMode('idle')}
          onConfirm={onConfirmFinance}
          confirmLabel={`Finance — $${formatPrice(plan.dp)} now`}
          account={account}
          setAccount={setAccount}
          payMethods={financeConfig.payMethods}
          term={term}
          setTerm={setTerm}
          terms={financeConfig.terms}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PurchaseModal — centered overlay used by both "Pay in Full" and
// "Finance" confirmations. Replaces the inline sub-panel that used to
// expand under the action row.
// ---------------------------------------------------------------------------
type PurchaseRow = { label: string; value: string; hint?: string; accent?: boolean };

interface PurchaseModalProps {
  title: string;
  subtitle: string;
  rows: PurchaseRow[];
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  account: PaymentType;
  setAccount: (a: PaymentType) => void;
  payMethods?: PaymentType[];
  term?: number;
  setTerm?: (t: number) => void;
  terms?: number[];
}

function PurchaseModal(p: PurchaseModalProps) {
  // ESC closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p.onCancel]);

  const methods = p.payMethods && p.payMethods.length > 0
    ? p.payMethods
    : (['bank', 'cash'] as PaymentType[]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
         style={{ background: 'rgba(0,0,0,0.72)' }}
         onClick={p.onCancel}>
      <div className="ox-panel w-[460px] max-w-[92vw] flex flex-col gap-4 px-6 py-5"
           onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ox-subtle">
              {p.title}
            </span>
            <span className="text-[20px] font-bold text-ox-bright leading-tight truncate">
              {p.subtitle}
            </span>
          </div>
          <button type="button" onClick={p.onCancel} aria-label="Close"
                  className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
            <FaXmark size={18} />
          </button>
        </div>

        {/* Term picker (finance only) */}
        {p.terms && p.setTerm && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold text-ox-subtle uppercase tracking-wider">Term</span>
            <div className="grid grid-cols-4 gap-1.5">
              {p.terms.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => p.setTerm!(t)}
                  className={`px-2 py-2 rounded-md text-[13px] font-bold border transition-colors ${
                    p.term === t
                      ? 'bg-ox-bright text-ox-bg border-white'
                      : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
            <span className="text-[10px] font-medium text-ox-subtle">payments</span>
          </div>
        )}

        {/* Account picker */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-ox-subtle uppercase tracking-wider">
            Pay from
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {methods.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => p.setAccount(m)}
                className={`px-3 py-2 rounded-md text-[13px] font-bold border transition-colors capitalize ${
                  p.account === m
                    ? 'bg-ox-bright text-ox-bg border-white'
                    : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
                }`}>
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Detail rows */}
        {p.rows.length > 0 && (
          <div className="flex flex-col gap-2 ox-card px-3 py-3">
            {p.rows.map((r) => (
              <div key={r.label} className="flex justify-between items-baseline gap-3 text-[13px]">
                <div className="flex flex-col">
                  <span className="text-ox-subtle font-semibold">{r.label}</span>
                  {r.hint && <span className="text-[10px] font-medium text-ox-subtle/70">{r.hint}</span>}
                </div>
                <span className={`font-mono font-bold whitespace-nowrap ${
                  r.accent ? 'text-ox-bright text-[16px]' : 'text-ox-bright text-[14px]'
                }`}>
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button type="button" onClick={p.onCancel}
                  className="px-4 py-2.5 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
            Cancel
          </button>
          <button type="button" onClick={p.onConfirm}
                  className="ox-btn-primary !py-2.5 !text-[14px] font-bold flex-1">
            {p.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}


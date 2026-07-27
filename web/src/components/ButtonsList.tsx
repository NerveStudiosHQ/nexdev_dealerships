import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaCreditCard, FaKey, FaMoneyBill1, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import { domainFor, testDriveLabel } from '@/utils/vehicleType';
import { useCountUp } from '@/utils/motion';
import { t } from '@/locale';
import { useEscapeClose } from '@/utils/escape';
import { useModalLayer } from '@/utils/layers';
import type { PaymentType } from '@/types';

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

type Mode = 'idle' | 'full' | 'finance';

export default function ButtonsList() {
  const { activeVehicle, close, financeConfig, refreshFinanceConfig, buildInfo } = useMenu();

  // ── Game-build gating ──
  const gbOn        = buildInfo?.enabled !== false;
  const unsupported = !!activeVehicle && activeVehicle.supported === false;
  const enforce     = gbOn && buildInfo?.mode === 'block';
  // Buy/Finance are blocked only in 'block' mode (server refuses them too).
  const buyBlocked  = unsupported && enforce;
  // An unsupported model can never spawn, so test drive is always impossible.
  const testBlocked = unsupported;
  const reqBuild    = activeVehicle?.minBuild ?? 0;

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
  const animatedPrice = useCountUp(price, 650);
  const domain    = domainFor(activeVehicle?.category);
  const testLabel = testDriveLabel(domain);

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

  const ctaCount = (showFull ? 1 : 0) + (showFinance ? 1 : 0) + 1;

  return (
    <div className="flex flex-col gap-4">
      {/* Total price strip — brand/category lives in VehicleSummary above,
          so this row stays focused on the actual number. */}
      <div className="flex items-end justify-between gap-4">
        <div className="ox-rail flex flex-col gap-1.5">
          <span className="ox-label">{t('buttons.total_price')}</span>
          <span className="flex items-baseline gap-1">
            <span className="text-[19px] font-mono font-bold text-ox-muted leading-none">$</span>
            <span className="text-[34px] font-mono font-bold text-ox-bright leading-none tabular-nums tracking-tight">
              {formatPrice(animatedPrice)}
            </span>
          </span>
        </div>

        {financeConfig?.enabled && showFinance && price > 0 && (
          <div className="flex flex-col items-end gap-1 pb-0.5">
            <span className="ox-label">{t('finance.per_payment')}</span>
            <span className="text-[15px] font-mono font-bold text-ox-text leading-none tabular-nums">
              ${formatPrice(plan.perPayment)}
              <span className="text-ox-dim font-medium text-[12px]"> /{term}</span>
            </span>
          </div>
        )}
      </div>

      {/* Game-build notice — shown whenever the selected vehicle needs a higher
          build than this server runs. In 'block' mode the buttons below are
          disabled too; in 'badge' mode the warning is informational only. */}
      {unsupported && gbOn && (
        <div className="ox-note-warn">
          <span className="text-[15px] leading-none shrink-0">⚠</span>
          <span className="text-[12.5px] font-semibold leading-snug">
            {t('build.needs')} <span className="font-mono font-bold">b{reqBuild}</span>
            {buildInfo?.serverBuild ? <> {t('build.server_runs')} <span className="font-mono font-bold">b{buildInfo.serverBuild}</span></> : null}.
            {' '}{enforce ? t('build.unavailable') : t('build.may_not_spawn')}
          </span>
        </div>
      )}

      {/* Idle: three top-level CTAs */}
      {mode === 'idle' && (
        <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${ctaCount}, minmax(0, 1fr))` }}>
          {showFull && (
            <button type="button" className="ox-btn flex-col !h-auto !py-3.5 !gap-1.5"
                    disabled={!activeVehicle || buyBlocked} onClick={() => setMode('full')}>
              <FaCreditCard size={17} />
              <span className="text-[13px] font-bold">{t('buttons.pay_full')}</span>
            </button>
          )}
          {showFinance && (
            <button type="button" className="ox-btn flex-col !h-auto !py-3.5 !gap-1.5"
                    disabled={!activeVehicle || buyBlocked} onClick={() => setMode('finance')}>
              <FaMoneyBill1 size={17} />
              <span className="text-[13px] font-bold">{t('buttons.finance')}</span>
            </button>
          )}
          <button type="button" className="ox-btn-primary flex-col !h-auto !py-3.5 !gap-1.5"
                  disabled={!activeVehicle || testBlocked} onClick={onTestDrive}>
            <FaKey size={16} />
            <span className="text-[13px] font-bold">{testLabel}</span>
          </button>
        </div>
      )}

      {/* Pay-in-Full + Finance modals — centered overlay, fade/scale in & out */}
      <>
        {mode === 'full' && activeVehicle && (
          <PurchaseModal
            key="pm-full"
            title={t('buttons.pay_full')}
            subtitle={`${activeVehicle.brand && activeVehicle.brand !== 'Generic' ? activeVehicle.brand + ' ' : ''}${activeVehicle.name || activeVehicle.model}`}
            rows={[
              { label: t('purchase.vehicle_price'), value: `$${formatPrice(price)}` },
            ]}
            onCancel={() => setMode('idle')}
            onConfirm={onConfirmFull}
            confirmLabel={t('purchase.pay_full_confirm', t('buttons.pay_full'), formatPrice(price))}
            account={account}
            setAccount={setAccount}
            payMethods={financeConfig?.payMethods}
          />
        )}

        {mode === 'finance' && financeConfig?.enabled && activeVehicle && (
          <PurchaseModal
            key="pm-finance"
            title={t('buttons.finance')}
            subtitle={`${activeVehicle.brand && activeVehicle.brand !== 'Generic' ? activeVehicle.brand + ' ' : ''}${activeVehicle.name || activeVehicle.model}`}
            rows={[
              { label: t('finance.down_payment'),     value: `$${formatPrice(plan.dp)}`, hint: t('purchase.upfront', financeConfig.downPaymentPercent ?? 20) },
              { label: t('purchase.interest_rate'),   value: `${financeConfig.interestPercent ?? 10}%` },
              { label: t('finance.per_payment'),      value: `$${formatPrice(plan.perPayment)}`, hint: financeConfig.intervalLabel },
              { label: t('purchase.total_over_term'), value: `$${formatPrice(plan.dp + plan.totalWithInterest)}`, accent: true },
            ]}
            onCancel={() => setMode('idle')}
            onConfirm={onConfirmFinance}
            confirmLabel={t('purchase.finance_now', formatPrice(plan.dp))}
            account={account}
            setAccount={setAccount}
            payMethods={financeConfig.payMethods}
            term={term}
            setTerm={setTerm}
            terms={financeConfig.terms}
          />
        )}
      </>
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
  // Esc closes just this dialog (topmost layer on the shared stack); while
  // open, everything beneath hides itself via the layer depth.
  useEscapeClose(true, p.onCancel);
  const { isTop } = useModalLayer(true);

  const methods = p.payMethods && p.payMethods.length > 0
    ? p.payMethods
    : (['bank', 'cash'] as PaymentType[]);

  return createPortal(
    <div className={`fixed inset-0 z-50 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
           isTop ? '' : '!opacity-0 pointer-events-none'}`}
         onClick={p.onCancel}>
      <div className="ox-panel ox-window w-[540px] flex flex-col animate-pop-in"
           onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ox-head flex items-start justify-between gap-4 px-6 py-4">
          <div className="ox-titles flex-1">
            <span className="ox-subtitle">{p.title}</span>
            <span className="ox-title !text-[20px]">{p.subtitle}</span>
          </div>
          <button type="button" onClick={p.onCancel} aria-label={t('common.close')}
                  className="ox-icon-btn shrink-0">
            <FaXmark size={15} />
          </button>
        </div>

        <div className="ox-body ox-stack gap-5 px-6 py-5">
          {/* Term picker (finance only) */}
          {p.terms && p.setTerm && (
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="ox-label">{t('purchase.term')}</span>
                <span className="ox-hint">{t('purchase.payments')}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {p.terms.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => p.setTerm!(n)}
                    className={`ox-toggle justify-center !h-10 !text-[15px] font-mono tabular-nums ${
                      p.term === n ? 'is-active' : ''
                    }`}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Account picker */}
          <div className="flex flex-col gap-2">
            <span className="ox-label">{t('purchase.pay_from')}</span>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => p.setAccount(m)}
                  className={`ox-toggle justify-center !h-10 capitalize ${
                    p.account === m ? 'is-active' : ''
                  }`}>
                  {t(`account.${m}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Detail rows */}
          {p.rows.length > 0 && (
            <div className="ox-card-static flex flex-col overflow-hidden">
              {p.rows.map((r, i) => (
                <div key={r.label}
                     className={`flex justify-between items-center gap-3 px-4 py-2.5 ${
                       i > 0 ? 'border-t border-[#2c2e33]' : ''
                     } ${r.accent ? 'bg-[#1e1f23]' : ''}`}>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13.5px] text-ox-muted font-semibold">{r.label}</span>
                    {r.hint && <span className="text-[11px] font-medium text-ox-dim">{r.hint}</span>}
                  </div>
                  <span className={`font-mono font-bold whitespace-nowrap tabular-nums text-ox-bright ${
                    r.accent ? 'text-[19px]' : 'text-[15px]'
                  }`}>
                    {r.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ox-foot flex gap-2.5 px-6 py-4">
          <button type="button" onClick={p.onCancel} className="ox-btn">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={p.onConfirm}
                  className="ox-btn-primary !text-[15px] flex-1">
            {p.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}


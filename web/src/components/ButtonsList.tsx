import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaCreditCard, FaKey, FaMoneyBill1, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import { domainFor, testDriveLabel } from '@/utils/vehicleType';
import { useCountUp, overlayFade, dialogPop } from '@/utils/motion';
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

  return (
    <div className="flex flex-col gap-3">
      {/* Total price strip — brand/category lives in VehicleSummary above,
          so this row stays focused on the actual number. */}
      <div className="flex flex-col gap-1 border-l-2 border-[#5c5f66] pl-3">
        <span className="text-[10px] tracking-[0.08em] text-ox-subtle font-bold uppercase">
          {t('buttons.total_price')}
        </span>
        <span className="text-[26px] font-mono font-bold text-ox-bright leading-none tabular-nums">
          ${formatPrice(animatedPrice)}
        </span>
      </div>

      {/* Game-build notice — shown whenever the selected vehicle needs a higher
          build than this server runs. In 'block' mode the buttons below are
          disabled too; in 'badge' mode the warning is informational only. */}
      {unsupported && gbOn && (
        <div className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-amber-200">
          <span className="text-[14px] leading-none">⚠</span>
          <span className="text-[11px] font-semibold leading-snug">
            {t('build.needs')} <span className="font-mono font-bold">b{reqBuild}</span>
            {buildInfo?.serverBuild ? <> {t('build.server_runs')} <span className="font-mono font-bold">b{buildInfo.serverBuild}</span></> : null}.
            {' '}{enforce ? t('build.unavailable') : t('build.may_not_spawn')}
          </span>
        </div>
      )}

      {/* Idle: three top-level CTAs */}
      {mode === 'idle' && (
        <div className="grid grid-cols-3 gap-2">
          {showFull && (
            <button type="button" className="ox-btn flex-col !py-2.5 !gap-1"
                    disabled={!activeVehicle || buyBlocked} onClick={() => setMode('full')}>
              <FaCreditCard size={15} />
              <span className="text-[12px] font-bold">{t('buttons.pay_full')}</span>
            </button>
          )}
          {showFinance && (
            <button type="button" className="ox-btn flex-col !py-2.5 !gap-1"
                    disabled={!activeVehicle || buyBlocked} onClick={() => setMode('finance')}>
              <FaMoneyBill1 size={15} />
              <span className="text-[12px] font-bold">{t('buttons.finance')}</span>
            </button>
          )}
          <button type="button" className="ox-btn-primary flex-col !py-2.5 !gap-1"
                  disabled={!activeVehicle || testBlocked} onClick={onTestDrive}>
            <FaKey size={14} />
            <span className="text-[12px] font-bold">{testLabel}</span>
          </button>
        </div>
      )}

      {/* Pay-in-Full + Finance modals — centered overlay, fade/scale in & out */}
      <AnimatePresence>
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
      </AnimatePresence>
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
  useModalLayer(true);

  const methods = p.payMethods && p.payMethods.length > 0
    ? p.payMethods
    : (['bank', 'cash'] as PaymentType[]);

  return createPortal(
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.72)' }}
         onClick={p.onCancel}
         {...overlayFade}>
      <motion.div className="ox-panel w-[460px] flex flex-col gap-4 px-6 py-5"
           onClick={(e) => e.stopPropagation()}
           {...dialogPop}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ox-subtle">
              {p.title}
            </span>
            <span className="text-[16px] font-bold text-ox-bright leading-tight truncate">
              {p.subtitle}
            </span>
          </div>
          <button type="button" onClick={p.onCancel} aria-label={t('common.close')}
                  className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
            <FaXmark size={18} />
          </button>
        </div>

        {/* Term picker (finance only) */}
        {p.terms && p.setTerm && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-ox-subtle uppercase tracking-[0.08em]">{t('purchase.term')}</span>
            <div className="grid grid-cols-4 gap-1.5">
              {p.terms.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => p.setTerm!(t)}
                  className={`px-2 py-2 rounded-md text-[13px] font-bold border transition-colors ${
                    p.term === t
                      ? 'bg-ox-bright text-accent-fg border-white'
                      : 'bg-transparent text-ox-text border-[#373a40] hover:border-white/40'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
            <span className="text-[10px] font-medium text-ox-subtle">{t('purchase.payments')}</span>
          </div>
        )}

        {/* Account picker */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-ox-subtle uppercase tracking-wider">
            {t('purchase.pay_from')}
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
                    : 'bg-transparent text-ox-text border-[#373a40] hover:border-white/40'
                }`}>
                {t(`account.${m}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Detail rows */}
        {p.rows.length > 0 && (
          <div className="flex flex-col ox-card divide-y divide-[#2c2e33] px-3 py-1">
            {p.rows.map((r) => (
              <div key={r.label} className="flex justify-between items-baseline gap-3 text-[13px] py-2">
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
                  className="px-4 py-2.5 rounded-md text-[13px] font-bold text-ox-text border border-[#373a40] hover:border-white/40 transition-colors">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={p.onConfirm}
                  className="ox-btn-primary !py-2.5 !text-[14px] font-bold flex-1">
            {p.confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}


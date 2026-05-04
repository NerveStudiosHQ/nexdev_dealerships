import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import { domainFor, testDriveLabel } from '@/utils/vehicleType';
import type { PaymentType } from '@/types';

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

export default function ButtonsList() {
  const { activeVehicle, locales, close } = useMenu();

  const onTestDrive = async () => {
    const ok = await fetchNui<boolean>('testDrive');
    if (ok) close();
  };

  const onPurchase = async (type: PaymentType) => {
    if (!activeVehicle) return;
    const ok = await fetchNui<boolean>('purchaseVehicle', {
      type,
      model: activeVehicle.model,
      price: activeVehicle.price,
    });
    if (ok) close();
  };

  const price       = activeVehicle?.price ?? 0;
  const domain      = domainFor(activeVehicle?.category);
  const testLabel   = testDriveLabel(domain, locales);

  return (
    <div className="flex flex-col gap-3">
      <div className="ox-panel px-5 py-4 flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em] text-ox-subtle font-semibold">
            {locales.total_price || 'Total price'}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-[28px] font-mono font-semibold text-ox-bright leading-none">
              ${formatPrice(price)}
            </span>
            <span className="text-[12px] font-semibold text-ox-subtle">USD</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {activeVehicle ? (
            <>
              <span className="ox-chip">{activeVehicle.brand || activeVehicle.category}</span>
              <span className="text-[11px] font-mono font-medium uppercase text-ox-subtle tracking-[0.10em]">
                {activeVehicle.category}
              </span>
            </>
          ) : (
            <span className="text-[12px] font-medium text-ox-subtle">No vehicle selected</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          className="ox-btn flex-col !py-3 !gap-1.5"
          disabled={!activeVehicle}
          onClick={() => onPurchase('bank')}
        >
          <CardIcon />
          <span className="text-[13px] font-semibold">{locales.pay_card || 'Pay by Card'}</span>
        </button>
        <button
          type="button"
          className="ox-btn flex-col !py-3 !gap-1.5"
          disabled={!activeVehicle}
          onClick={() => onPurchase('cash')}
        >
          <CashIcon />
          <span className="text-[13px] font-semibold">{locales.pay_cash || 'Pay by Cash'}</span>
        </button>
        <button
          type="button"
          className="ox-btn-primary flex-col !py-3 !gap-1.5"
          disabled={!activeVehicle}
          onClick={onTestDrive}
        >
          <KeyIcon />
          <span className="text-[13px] font-bold">{testLabel}</span>
        </button>
      </div>
    </div>
  );
}

function CardIcon() {
  return (
    <svg width="18" height="14" viewBox="0 0 22 16" fill="none" aria-hidden>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M1.86.05C1.04.26.41.87.13 1.71c-.09.27-.1.41-.11 1.21-.01.81 0 .93.07 1c.06.07.87.07 10.92.07 9.81 0 10.86-.01 10.92-.07.09-.1.09-1.55 0-1.96C21.75 1.12 21.16.43 20.4.13L20.08 0H11.09c-7.21 0-9.04 0-9.23.05ZM.06 5.5c-.08.09-.07 8.15.01 8.52.21.96.9 1.68 1.81 1.91.39.1 17.87.1 18.26 0 .91-.23 1.59-.95 1.81-1.91.05-.23.06-.99.06-4.36 0-3.65-.01-4.09-.07-4.15C21.87 5.45 20.81 5.44 11 5.44c-8.4 0-10.89.01-10.94.06ZM5.12 10.27c.3.16.39.39.39 1 0 .87-.21 1.09-1.03 1.09-.83 0-1.04-.22-1.04-1.09 0-.87.21-1.09 1.04-1.09.39 0 .49.02.65.1Z"
        fill="currentColor"
      />
    </svg>
  );
}

function CashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.74 5.74C.42 11.06 0 11.49 0 11.6c0 .06.02.15.04.19.06.11 6.04 6.1 6.16 6.16.05.03.14.05.21.05.11 0 .55-.43 5.85-5.74 5.32-5.32 5.74-5.74 5.74-5.85 0-.06-.02-.15-.04-.19-.06-.11-6.04-6.1-6.16-6.16C11.75.02 11.66 0 11.59 0c-.11 0-.55.43-5.85 5.74Zm9.87.36c.13.11.17.28.1.42-.03.06-.42.46-.86.9-.79.79-.81.8-.95.8-.19 0-.31-.08-.36-.23-.07-.22-.01-.3.82-1.13.43-.43.81-.8.85-.82.12-.07.29-.05.4.06ZM8.74 6.84c.33.08.88.37 1.21.64 1.02.83 1.52 2.06 1.19 2.94-.11.29-.42.6-.72.72-.27.11-.87.12-1.19.02-1.42-.43-2.64-2.04-2.45-3.24.05-.33.18-.57.4-.79.39-.36.89-.46 1.55-.29ZM1.09 8.7C-.11 9.15-.11 9.15.12 9.8c.07.19.13.35.13.36.01.01.41-.39.9-.88.49-.49.88-.89.86-.89-.02 0-.44.15-.94.34Zm14.16 1.64c-.81.81-1.47 1.47-1.46 1.47.01 0 .36-.13.78-.28.42-.16.79-.28.82-.28.1 0 .26.11.31.21.07.14.04.31-.07.41-.11.1-1.96.79-2.14.79-.11 0-.16-.02-.24-.12l-.11-.12-1.56 1.56c-.86.86-1.55 1.57-1.55 1.58.01.01 7.62-2.79 7.75-2.86.13-.07.21-.18.21-.31 0-.1-1.23-3.54-1.27-3.54-.01 0-.68.66-1.49 1.47ZM4.34 9.83c.12.08.18.27.13.42-.02.08-.3.38-.82.9-.43.43-.82.79-.86.81-.3.15-.65-.18-.5-.48.03-.05.41-.46.86-.9.79-.79.8-.8.95-.8.08 0 .19.03.24.05Zm-1.87 6.43c.3.81.56 1.51.58 1.55.06.11.18.18.31.18.1 0 1.23-.4 1.29-.45.01-.01-.59-.64-1.34-1.39l-1.37-1.37.53 1.48Z"
        fill="currentColor"
      />
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M10.5 1a4.5 4.5 0 1 0 4.243 6h.007v1H14v2h-1.25v-2H11V9.243A4.5 4.5 0 0 0 10.5 1Zm0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2ZM6.243 8.5 1 13.743V15h2v-1h1v-1h1v-1h1.5l1-1H8a4.491 4.491 0 0 1-1.757-2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

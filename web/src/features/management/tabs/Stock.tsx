import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';

interface StockRow {
  dealership_key: string;
  model: string;
  stock: number;
  price_override: number | null;
  name?: string;
  brand?: string;
  basePrice?: number;
  category?: string;
}

interface ListResp {
  rows: StockRow[];
  applies: boolean;
  lowStockWarn: number;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export default function Stock() {
  const { dealershipKey } = useMgmt();
  const [data, setData] = useState<ListResp | null>(null);

  const reload = async () => {
    const resp = await fetchNui<ListResp>('mgmt:stock:list', { key: dealershipKey });
    if (resp) setData(resp);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line

  if (!data) return null;

  const onSetQty = async (r: StockRow, qty: number) => {
    const ok = await fetchNui<boolean>('mgmt:stock:setQty', { key: dealershipKey, model: r.model, qty });
    if (ok) reload();
  };
  const onSetPrice = async (r: StockRow, price: number | null) => {
    const ok = await fetchNui<boolean>('mgmt:stock:setPriceOverride', { key: dealershipKey, model: r.model, price });
    if (ok) reload();
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      {!data.applies && (
        <div className="text-[12px] font-medium text-blue-200 bg-blue-500/10 border border-blue-400/30 rounded-md px-3 py-2">
          Stock isn't enforced for this dealership (config: <code>EnforceOnPublic</code> off, or this lot is self-service).
          You can still seed inventory here; it'll only matter once stock enforcement is enabled.
        </div>
      )}

      <div className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>Vehicle</span>
        <span>Stock</span>
        <span>Base Price</span>
        <span>Price Override</span>
      </div>

      {data.rows.length === 0 && (
        <div className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
          No stock entries yet. They'll appear here as you place restock orders or use the Set Qty inputs below.
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {data.rows.map((r) => {
          const low = r.stock <= data.lowStockWarn && r.stock > 0;
          const out = r.stock === 0;
          return (
            <div key={r.model} className="ox-card grid grid-cols-[2fr_1fr_1fr_1fr] gap-2 items-center px-3 py-2 text-[13px]">
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                <span className="text-[10px] font-mono text-ox-subtle truncate">{r.model} · {r.category || '-'}</span>
              </div>
              <div className="flex items-center gap-2">
                <input type="number" min={0} defaultValue={r.stock}
                       onBlur={(e) => onSetQty(r, parseInt(e.target.value, 10) || 0)}
                       className={`w-16 bg-black border rounded-md px-2 py-1 text-[12px] font-mono font-bold tabular-nums outline-none focus:border-white/40 ${
                         out ? 'border-red-400/40 text-red-200'
                         : low ? 'border-amber-400/40 text-amber-200'
                         : 'border-white/15 text-ox-bright'
                       }`} />
                {out && <span className="text-[10px] font-bold text-red-300">OUT</span>}
                {low && <span className="text-[10px] font-bold text-amber-300">LOW</span>}
              </div>
              <span className="font-mono text-ox-text">${fmt(r.basePrice || 0)}</span>
              <input type="number" min={0} defaultValue={r.price_override || ''}
                     placeholder="(use base)"
                     onBlur={(e) => {
                       const v = parseInt(e.target.value, 10);
                       onSetPrice(r, isNaN(v) || v <= 0 ? null : v);
                     }}
                     className="w-24 bg-black border border-white/15 rounded-md px-2 py-1 text-[12px] font-mono text-ox-bright outline-none placeholder:text-ox-subtle/50" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

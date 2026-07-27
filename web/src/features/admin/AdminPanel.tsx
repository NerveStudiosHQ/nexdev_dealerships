/**
 * AdminPanel — landing screen + sub-view router for /dealershipadmin.
 *
 * Landing presents two big cards:
 *   • Dealerships → DealershipsView (assign owners, see balances, etc.)
 *   • Vehicles    → VehiclesView    (the catalog editor)
 *
 * Each sub-view has its own back arrow that returns here.
 */
import { useEffect, useState } from 'react';
import { FaCar, FaDollarSign, FaScrewdriverWrench, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { useEscapeClose } from '@/utils/escape';
import { useModalDepth } from '@/utils/layers';
import {} from '@/utils/motion';
import VehiclesView from './VehiclesView';
import DealershipsView from './DealershipsView';
import { t } from '@/locale';

type View = 'landing' | 'vehicles' | 'dealerships';

export default function AdminPanel() {
  const { adminOpen, adminClosing, closeAdmin } = useMenu();
  const [view, setView] = useState<View>('landing');

  // Reset back to landing whenever the panel reopens.
  useEffect(() => { if (adminOpen) setView('landing'); }, [adminOpen]);

  // ESC: from a sub-view, go back to landing first; from landing, close.
  useEffect(() => {
    // Esc handled by the shared escape stack below.
  }, [adminOpen, view, closeAdmin]);
  useEscapeClose(adminOpen, () => {
    if (view !== 'landing') setView('landing');
    else closeAdmin();
  });
  const modalDepth = useModalDepth();

  if (!adminOpen && !adminClosing) return null;

  // !important: a sibling `animate-*` class fills its final opacity, which
  // would otherwise out-rank a plain `opacity-0` and leave the panel visible.
  const hidden = modalDepth > 0 ? '!opacity-0 pointer-events-none' : '';

  return (
    <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${
      adminClosing ? 'animate-fade-out' : 'animate-fade-in'
    }`}>
      {view === 'landing' && (
        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] animate-fade-in">
          <div className="ox-panel ox-window flex flex-col animate-scale-in">
            <div className="ox-head flex items-start justify-between gap-4 px-6 py-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0
                                 bg-[#25262b] border border-[#373a40] text-ox-bright">
                  <FaScrewdriverWrench size={16} />
                </span>
                <div className="ox-titles">
                  <span className="ox-title !text-[18px]">{t('admin.landing_title')}</span>
                  <span className="ox-subtitle">{t('admin.landing_subtitle')}</span>
                </div>
              </div>
              <button type="button" onClick={closeAdmin}
                      aria-label={t('common.close')}
                      className="ox-icon-btn ox-icon-btn-danger shrink-0">
                <FaXmark size={15} />
              </button>
            </div>
            <div className="ox-body grid grid-cols-2 gap-3.5 px-6 py-6">
              <LandingCard label={t('admin.card_dealerships')} desc={t('admin.card_dealerships_desc')} onClick={() => setView('dealerships')} icon={<FaDollarSign size={22} />} />
              <LandingCard label={t('admin.card_vehicles')}    desc={t('admin.card_vehicles_desc')}    onClick={() => setView('vehicles')}    icon={<FaCar        size={22} />} />
            </div>
          </div>
        </section>
      )}

      {view !== 'landing' && (
        <section key={view}
                 className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1440px] h-[840px] animate-fade-in transition-opacity duration-200 ${hidden}`}>
          {view === 'vehicles'    && <VehiclesView    onBack={() => setView('landing')} />}
          {view === 'dealerships' && <DealershipsView onBack={() => setView('landing')} />}
        </section>
      )}
    </main>
  );
}

interface LandingCardProps {
  label: string;
  desc?: string;
  icon: React.ReactNode;
  onClick: () => void;
}
function LandingCard({ label, desc, icon, onClick }: LandingCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="ox-card flex flex-col items-center justify-center gap-3 px-4 py-8 active:scale-[0.98] transition-transform">
      <span className="w-14 h-14 rounded-[12px] bg-[#1e1f23] border border-[#373a40] flex items-center justify-center text-ox-bright">
        {icon}
      </span>
      <span className="text-[16px] font-bold text-ox-bright">{label}</span>
      {desc && <span className="text-[12.5px] font-medium text-ox-dim text-center">{desc}</span>}
    </button>
  );
}


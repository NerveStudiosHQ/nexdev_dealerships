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
import { motion } from 'framer-motion';
import { FaCar, FaDollarSign, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { useTilt } from '@/utils/motion';
import Aurora from '@/components/Aurora';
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
    if (!adminOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (view !== 'landing') setView('landing');
      else closeAdmin();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [adminOpen, view, closeAdmin]);

  if (!adminOpen && !adminClosing) return null;

  return (
    <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${
      adminClosing ? 'animate-fade-out' : 'animate-fade-in'
    }`}>
      <Aurora variant="center" />

      {view === 'landing' && (
        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] animate-fade-in">
          <div className="ox-panel flex flex-col animate-scale-in">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
              <div className="flex flex-col">
                <span className="text-[15px] font-bold text-ox-bright tracking-tight">{t('admin.landing_title')}</span>
              </div>
              <button type="button" onClick={closeAdmin}
                      aria-label={t('common.close')}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-ox-subtle hover:text-ox-bright hover:bg-white/10 transition-colors">
                <FaXmark size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 px-5 py-5">
              <LandingCard label={t('admin.card_dealerships')} desc={t('admin.card_dealerships_desc')} onClick={() => setView('dealerships')} icon={<FaDollarSign size={20} />} />
              <LandingCard label={t('admin.card_vehicles')}    desc={t('admin.card_vehicles_desc')}    onClick={() => setView('vehicles')}    icon={<FaCar        size={20} />} />
            </div>
          </div>
        </section>
      )}

      {view !== 'landing' && (
        <section key={view}
                 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68vw] min-w-[860px] max-w-[1200px] max-h-[78vh] h-[640px] animate-fade-in">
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
  const tilt = useTilt(10);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      {...tilt.handlers}
      style={tilt.style}
      className="ox-card flex flex-col items-center justify-center gap-2 px-4 py-7">
      <span className="w-12 h-12 rounded-[12px] bg-white/10 border border-white/15 flex items-center justify-center text-ox-bright">
        {icon}
      </span>
      <span className="text-[14px] font-bold text-ox-bright">{label}</span>
      {desc && <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-ox-subtle">{desc}</span>}
    </motion.button>
  );
}


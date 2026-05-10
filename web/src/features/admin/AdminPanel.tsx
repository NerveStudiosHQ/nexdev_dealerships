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
import { FaCar, FaDollarSign, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import VehiclesView from './VehiclesView';
import DealershipsView from './DealershipsView';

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
      <div className="absolute inset-0 pointer-events-none"
           style={{ background: 'radial-gradient(70% 90% at 50% 50%, rgba(11,17,26,0) 0%, rgba(0,0,0,0.86) 100%)' }} />

      {view === 'landing' && (
        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px]">
          <div className="ox-panel px-5 py-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[16px] font-bold text-ox-bright">Admin</span>
              <button type="button" onClick={closeAdmin}
                      aria-label="Close"
                      className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
                <FaXmark size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <LandingCard label="Dealerships" onClick={() => setView('dealerships')} icon={<FaDollarSign size={20} />} />
              <LandingCard label="Vehicles"    onClick={() => setView('vehicles')}    icon={<FaCar        size={20} />} />
            </div>
          </div>
        </section>
      )}

      {view !== 'landing' && (
        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68vw] min-w-[860px] max-w-[1200px] max-h-[78vh] h-[640px]">
          {view === 'vehicles'    && <VehiclesView    onBack={() => setView('landing')} />}
          {view === 'dealerships' && <DealershipsView onBack={() => setView('landing')} />}
        </section>
      )}
    </main>
  );
}

interface LandingCardProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}
function LandingCard({ label, icon, onClick }: LandingCardProps) {
  return (
    <button type="button" onClick={onClick}
            className="ox-card flex flex-col items-center justify-center gap-2 px-4 py-6 hover:border-white/30 transition-colors">
      <span className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-ox-bright">
        {icon}
      </span>
      <span className="text-[14px] font-bold text-ox-bright">{label}</span>
    </button>
  );
}


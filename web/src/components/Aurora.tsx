// Living backdrop shared by every dealership screen. Intentionally CLEAR — the
// game world shows through; we lay down a soft focus vignette to darken the
// screen edges and a couple of slow, breathing accent glow blobs so the
// backdrop is never static. Ported + enriched from the nex_hotels Aurora.
interface AuroraProps {
  // Where the breathing glow blobs sit. 'split' = one per side rail (the main
  // dealership view), 'center' = a single soft halo behind a centered panel.
  variant?: 'split' | 'center';
}

export function Aurora({ variant = 'split' }: AuroraProps) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Focus vignette — pulls the eye toward the centered content. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 80% at 50% 48%, transparent 36%, rgba(0,0,0,0.46) 76%, rgba(0,0,0,0.66) 100%)',
        }}
      />

      {/* Breathing accent blob only on the split (main showcase) layout, on the
          RIGHT side under the details rail — the left side is intentionally
          clear. Centered menus get just the focus vignette, no middle glow. */}
      {variant === 'split' && (
        <span
          className="nex-glow animate-float"
          style={{ right: '-6vw', bottom: '14vh', width: '30vw', height: '42vh', opacity: 0.1 }}
        />
      )}
    </div>
  );
}

export default Aurora;

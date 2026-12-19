import { useGameStore } from '../game/store';

export function PauseModal() {
  const gameState      = useGameStore((s) => s.gameState);
  const showLevelsModal = useGameStore((s) => s.showLevelsModal);
  const resumeGame     = useGameStore((s) => s.resumeGame);
  const restartLevel   = useGameStore((s) => s.restartLevel);
  const openLevelsModal = useGameStore((s) => s.openLevelsModal);
  const returnToTitle  = useGameStore((s) => s.returnToTitle);

  if (gameState !== 'paused' || showLevelsModal) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center px-4"
      style={{ background: 'rgba(6,6,10,0.72)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
    >
      <div
        className="w-full max-w-[320px] rounded-2xl p-6 text-white animate-grav-flash-in"
        style={{
          background: 'linear-gradient(160deg, #1e1e28 0%, #12121a 100%)',
          border: '1.5px solid rgba(255,255,255,0.1)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 24px 60px rgba(0,0,0,0.7)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="font-display-heavy text-[28px] italic uppercase tracking-tight text-white leading-none">
              PAUSED
            </h2>
            <p className="mt-1 text-[10px] font-condensed-hud font-bold uppercase tracking-[0.18em] text-[#ff7a22]">
              ESC TO RESUME
            </p>
          </div>
          {/* Decorative slash accent */}
          <span className="font-display-heavy text-[32px] italic text-[#ff5a14]/30 leading-none select-none mt-0.5">
            ‖
          </span>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={resumeGame}
            className="chamfer-clip orange-cta-surface w-full py-2.5 text-white font-display-heavy text-[15px] italic uppercase tracking-[0.06em] cursor-pointer"
          >
            ▶ RESUME
          </button>

          <div className="grid grid-cols-2 gap-2 mt-0.5">
            <button
              type="button"
              onClick={restartLevel}
              className="dark-cta-surface rounded-lg py-2 text-white/85 font-condensed-hud italic font-bold text-[12px] uppercase tracking-[0.08em] cursor-pointer border border-white/[0.08]"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={openLevelsModal}
              className="dark-cta-surface rounded-lg py-2 text-white/85 font-condensed-hud italic font-bold text-[12px] uppercase tracking-[0.08em] cursor-pointer border border-white/[0.08]"
            >
              STAGES
            </button>
          </div>

          <button
            type="button"
            onClick={returnToTitle}
            className="mt-1 py-1.5 text-[11px] font-condensed-hud font-bold uppercase tracking-[0.1em] text-white/35 hover:text-[#ff7a22] cursor-pointer transition-colors"
          >
            ← MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

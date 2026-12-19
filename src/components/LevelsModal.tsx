import {
  DIFFICULTY_CONFIG,
  getSequenceForRun,
  LEVELS,
} from '../game/levels';
import { useGameStore } from '../game/store';

export function LevelsModal() {
  const showLevelsModal = useGameStore((s) => s.showLevelsModal);
  const gameMode = useGameStore((s) => s.gameMode);
  const difficulty = useGameStore((s) => s.difficulty);
  const levelIndex = useGameStore((s) => s.levelIndex);
  const startGame = useGameStore((s) => s.startGame);
  const closeLevelsModal = useGameStore((s) => s.closeLevelsModal);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  if (!showLevelsModal) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Select level"
    >
      <div className="w-full max-w-md arcade-panel-dark rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display-heavy text-[22px] italic uppercase tracking-tight text-white leading-none">
              SELECT STAGE
            </h2>
            <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#ff7a22]">
              /// {gameMode.toUpperCase()} · {DIFFICULTY_CONFIG[difficulty].label}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={returnToTitle}
              className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-3 py-1 text-[10px] font-display-heavy uppercase tracking-[0.08em] text-white cursor-pointer"
            >
              MENU
            </button>
            <button
              type="button"
              onClick={closeLevelsModal}
              className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-3 py-1 text-[10px] font-display-heavy uppercase tracking-[0.08em] text-white/80 cursor-pointer"
            >
              CLOSE
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          {LEVELS.map((lvl, idx) => {
            const active = idx === levelIndex;
            const seq = getSequenceForRun(idx, gameMode, difficulty);
            const targetWpm = Math.round(
              lvl.targetWpmForThreeStars * DIFFICULTY_CONFIG[difficulty].wpmMultiplier,
            );
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => startGame(idx)}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-all cursor-pointer ${
                  active
                    ? 'orange-cta-surface border-[#ffa066] text-white'
                    : 'bg-[#121216] border-[#383844] hover:border-[#ff5a14] text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-display-heavy text-[20px] tabular-nums">
                    {lvl.numberStr}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-display-heavy text-[12px] uppercase tracking-[0.08em]">
                      {lvl.title}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] opacity-80">
                      {seq.length} {gameMode.toUpperCase()} · {targetWpm}+ WPM TARGET
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-display-heavy uppercase tracking-[0.08em]">
                  PLAY
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

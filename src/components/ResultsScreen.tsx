import { Play, RotateCcw } from 'lucide-react';
import { DIFFICULTY_CONFIG } from '../game/levels';
import { formatScore } from '../game/rules';
import { useGameStore } from '../game/store';
import { WORLD_THEMES } from '../three/worldThemes';

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 sm:w-6 sm:h-6 transition-colors ${filled ? 'text-[#ff5a14]' : 'text-white/15'}`}
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 2.2l2.92 6.08 6.68.92-4.88 4.68 1.2 6.64L12 17.34l-5.92 3.18 1.2-6.64L2.4 9.2l6.68-.92L12 2.2z" />
    </svg>
  );
}

export function ResultsScreen() {
  const gameState    = useGameStore((s) => s.gameState);
  const worldTheme   = useGameStore((s) => s.worldTheme);
  const results      = useGameStore((s) => s.resultsSnapshot);
  const nextLevel    = useGameStore((s) => s.nextLevel);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const restartLevel = useGameStore((s) => s.restartLevel);
  const openLevelsModal = useGameStore((s) => s.openLevelsModal);

  if (gameState !== 'gameover' || !results) return null;

  const isFailed = results.failed;
  const report   = results.patternReport;

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center px-3 sm:px-5"
      style={{ background: 'rgba(6,6,10,0.78)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      aria-label={isFailed ? 'System overload report' : 'Level cleared report'}
    >
      <section
        className="w-full max-w-[800px] rounded-2xl p-4 sm:p-5 text-white animate-grav-flash-in"
        style={{
          background: 'linear-gradient(160deg, #1c1c26 0%, #10101a 100%)',
          border: '1.5px solid rgba(255,255,255,0.09)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.09), 0 24px 70px rgba(0,0,0,0.75)',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* ── Header ── */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            {/* Status indicator */}
            <div
              className={`w-2 h-8 rounded-full ${isFailed ? 'bg-[#ff2030]' : 'bg-[#ff5a14]'}`}
              style={{ boxShadow: isFailed ? '0 0 10px rgba(255,32,48,0.7)' : '0 0 10px rgba(255,90,20,0.7)' }}
            />
            <div>
              <h2
                className={`font-display-heavy text-[20px] sm:text-[24px] italic uppercase tracking-[0.03em] leading-none ${
                  isFailed ? 'text-[#ff3b44]' : 'text-white'
                }`}
                data-testid="results-heading"
              >
                {isFailed ? 'SYSTEM OVERLOAD' : 'STAGE CLEARED'}
              </h2>
              <span className="mt-0.5 block text-[10px] font-condensed-hud font-bold uppercase tracking-[0.1em] text-white/40">
                {results.levelNumber} {results.levelTitle} · {results.mode.toUpperCase()} · {DIFFICULTY_CONFIG[results.difficulty].label} · {WORLD_THEMES[worldTheme].label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1" aria-label={`${results.stars} of 3 stars`}>
            {[1, 2, 3].map((s) => <StarIcon key={s} filled={s <= results.stars} />)}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="pt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">

          {/* Left: core metrics */}
          <div className="md:col-span-5 flex flex-col gap-2.5">
            {/* WPM + Accuracy big numbers */}
            <div className="flex items-end gap-5">
              <div>
                <div
                  className="font-display-heavy text-[48px] sm:text-[56px] leading-[0.85] tabular-nums tracking-tight text-white"
                  data-testid="results-wpm"
                >
                  {results.wpm}
                </div>
                <div className="mt-1 text-[9px] font-condensed-hud font-bold uppercase tracking-[0.14em] text-[#ff7a22]">
                  WPM
                </div>
              </div>
              <div className="pb-[3px]">
                <div
                  className="font-display-heavy text-[48px] sm:text-[56px] leading-[0.85] tabular-nums tracking-tight text-white"
                  data-testid="results-accuracy"
                >
                  {results.accuracy}%
                </div>
                <div className="mt-1 text-[9px] font-condensed-hud font-bold uppercase tracking-[0.14em] text-[#ff7a22]">
                  ACCURACY
                </div>
              </div>
            </div>

            {/* Secondary stats grid */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'SCORE',     value: formatScore(results.score) },
                { label: 'MAX COMBO', value: `×${results.maxCombo}` },
                { label: 'CADENCE',   value: `${report.avgMsPerKey}ms` },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  className="rounded-lg px-2.5 py-2"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <div className="text-[8px] font-condensed-hud font-bold uppercase tracking-[0.1em] text-white/40">{label}</div>
                  <div className="text-[13px] font-display-heavy tabular-nums text-white mt-0.5">{value}</div>
                </div>
              ))}
            </div>

            {/* Hand accuracy bars */}
            <div className="flex flex-col gap-1.5">
              {[
                { label: 'LEFT HAND',  pct: report.leftHandAccuracy },
                { label: 'RIGHT HAND', pct: report.rightHandAccuracy },
              ].map(({ label, pct }) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="text-[9px] font-condensed-hud font-bold uppercase tracking-[0.1em] text-white/40 w-[68px]">{label}</span>
                  <div className="flex-1 h-[4px] rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#ff5a14]"
                      style={{ width: `${pct}%`, transition: 'width 0.6s ease' }}
                    />
                  </div>
                  <span className="text-[10px] font-condensed-hud font-bold tabular-nums text-white/60 w-[30px] text-right">{pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: pattern report */}
          <div
            className="md:col-span-7 flex flex-col gap-2 rounded-xl p-3"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)' }}
            data-testid="results-pattern-report"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display-heavy uppercase tracking-[0.1em] text-[#ff7a22]">
                PATTERN REPORT
              </span>
              <span className="text-[9px] font-condensed-hud font-bold uppercase tracking-[0.08em] text-white/40 tabular-nums">
                PEAK DANGER {report.peakDanger}%
              </span>
            </div>

            <p className={`text-[11px] font-condensed-hud font-bold uppercase tracking-[0.05em] leading-snug ${isFailed ? 'text-[#ff4952]' : 'text-white/90'}`}>
              {report.diagnosis}
            </p>

            {/* Weak zone */}
            {report.weakestZone && (
              <div
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md self-start"
                style={{ background: 'rgba(255,22,32,0.12)', border: '1px solid rgba(255,22,32,0.3)' }}
              >
                <span className="text-[9px] font-condensed-hud font-bold uppercase tracking-[0.08em] text-[#ff7076]">
                  WEAK ZONE: {report.weakestZone.zone} — {report.weakestZone.accuracy}% ACC
                </span>
              </div>
            )}

            {/* Key confusions */}
            {report.topConfusions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[9px] font-condensed-hud font-bold uppercase tracking-[0.08em] text-white/35">CONFUSIONS:</span>
                {report.topConfusions.map((c) => (
                  <span
                    key={`${c.expected}-${c.typed}`}
                    className="px-1.5 py-0.5 text-[10px] font-condensed-hud font-bold uppercase rounded tabular-nums"
                    style={{ background: 'rgba(255,90,20,0.15)', border: '1px solid rgba(255,90,20,0.35)', color: '#ff8b4a' }}
                  >
                    {c.expected}→{c.typed} ×{c.count}
                  </span>
                ))}
              </div>
            )}

            {/* Solid words */}
            {report.solidWords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[9px] font-condensed-hud font-bold uppercase tracking-[0.08em] text-white/35">SOLID:</span>
                {report.solidWords.map((w, i) => (
                  <span
                    key={`${w}-${i}`}
                    className="px-1.5 py-0.5 text-[9px] font-condensed-hud font-bold uppercase rounded"
                    style={{ background: 'rgba(45,122,71,0.2)', border: '1px solid rgba(76,168,108,0.35)', color: '#9ee6b6' }}
                  >
                    {w}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Actions ── */}
        <div className="mt-3 pt-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-start="true"
              onClick={isFailed ? restartLevel : nextLevel}
              className="chamfer-clip-sm orange-cta-surface px-5 py-2 inline-flex items-center gap-1.5 text-white font-display-heavy text-[12px] italic uppercase tracking-[0.06em] cursor-pointer"
            >
              {isFailed ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isFailed ? 'RETRY' : 'NEXT LEVEL'}
            </button>

            <button
              type="button"
              onClick={restartLevel}
              className="dark-cta-surface rounded-lg px-3.5 py-2 text-white/80 font-condensed-hud italic font-bold text-[11px] uppercase tracking-[0.08em] cursor-pointer border border-white/[0.08]"
            >
              R · RETRY
            </button>

            <button
              type="button"
              onClick={openLevelsModal}
              className="dark-cta-surface rounded-lg px-3.5 py-2 text-white/70 font-condensed-hud italic font-bold text-[11px] uppercase tracking-[0.08em] cursor-pointer border border-white/[0.08]"
            >
              STAGES
            </button>
          </div>

          <button
            type="button"
            onClick={returnToTitle}
            className="text-[11px] font-condensed-hud font-bold uppercase tracking-[0.1em] text-white/30 hover:text-[#ff7a22] cursor-pointer transition-colors"
          >
            ← MENU
          </button>
        </div>
      </section>
    </div>
  );
}

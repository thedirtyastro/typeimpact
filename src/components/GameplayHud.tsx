import { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Keyboard,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIFFICULTY_CONFIG, getLevelByIndex } from '../game/levels';
import {
  calculateAccuracy,
  calculateProgressPips,
  calculateWpm,
  formatScore,
  getComboStageTier,
  getStreakMultiplier,
} from '../game/rules';
import { useGameStore } from '../game/store';
import { WORLD_THEMES } from '../three/worldThemes';
import { THEME_ICONS } from './TitleOverlay';

export function GameplayHud() {
  const gameState    = useGameStore((s) => s.gameState);
  const gameMode     = useGameStore((s) => s.gameMode);
  const difficulty   = useGameStore((s) => s.difficulty);
  const worldTheme   = useGameStore((s) => s.worldTheme);
  const showKeyboard = useGameStore((s) => s.showKeyboard);
  const minimalHud   = useGameStore((s) => s.minimalHud);
  const levelIndex   = useGameStore((s) => s.levelIndex);
  const activeSequence    = useGameStore((s) => s.activeSequence);
  const sequenceIndex     = useGameStore((s) => s.sequenceIndex);
  const sentenceWordIndex = useGameStore((s) => s.sentenceWordIndex);
  const awaitingSpace     = useGameStore((s) => s.awaitingSpace);
  const score        = useGameStore((s) => s.score);
  const combo        = useGameStore((s) => s.combo);
  const danger       = useGameStore((s) => s.danger);
  const dangerFlash  = useGameStore((s) => s.dangerFlash);
  const muted        = useGameStore((s) => s.muted);
  const flashActive  = useGameStore((s) => s.flashActive);
  const toggleMute       = useGameStore((s) => s.toggleMute);
  const toggleKeyboard   = useGameStore((s) => s.toggleKeyboard);
  const toggleMinimalHud = useGameStore((s) => s.toggleMinimalHud);
  const pauseGame        = useGameStore((s) => s.pauseGame);
  const bestRecords      = useGameStore((s) => s.bestRecords);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [liveWpm, setLiveWpm]           = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const tick = () => {
      const s = useGameStore.getState();
      if (!s.startTimeMs) return;
      const elapsed = performance.now() - s.startTimeMs - s.totalPausedMs;
      setLiveWpm(calculateWpm(s.correctKeystrokes, elapsed));
      setLiveAccuracy(calculateAccuracy(s.correctKeystrokes, s.totalKeystrokes));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [gameState]);

  if (gameState === 'title') return null;

  const level      = getLevelByIndex(levelIndex);
  const totalPips  = 5;
  const filledPips = calculateProgressPips(sequenceIndex, activeSequence.length, totalPips);

  const currentSentenceWords =
    gameMode === 'sentences'
      ? (activeSequence[sequenceIndex] ?? '').split(' ').filter(Boolean)
      : [];

  const nextWord =
    gameMode === 'words' && (gameState === 'playing' || gameState === 'paused')
      ? (activeSequence[sequenceIndex + 1] ?? '')
      : '';
  const afterNextWord =
    gameMode === 'words' && (gameState === 'playing' || gameState === 'paused')
      ? (activeSequence[sequenceIndex + 2] ?? '')
      : '';

  const tier       = getComboStageTier(combo);
  const multiplier = getStreakMultiplier(combo);
  const isDark     = worldTheme === 'moon' || (tier >= 2 && gameState === 'playing' && !flashActive);
  const isDangerHigh = danger >= 60 || dangerFlash;

  const handleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const best = bestRecords[`${gameMode}:${difficulty}:${levelIndex}`];
  const { Icon: ThemeIcon, color: themeColor } = THEME_ICONS[worldTheme];

  return (
    <header className="fixed top-0 left-0 right-0 z-20 pointer-events-none">
      {/* ── Main HUD row ── */}
      <div className="px-3 sm:px-5 pt-2.5 flex items-start justify-between gap-2">

        {/* LEFT: level + progress + danger + live stats */}
        <div
          className={`flex flex-col gap-1 transition-opacity duration-200 ${minimalHud ? 'opacity-0' : 'opacity-100'}`}
          style={{ minWidth: 160 }}
        >
          {/* Level badge + pips */}
          <div className="hud-glass-solid rounded-lg pl-3 pr-3.5 py-1.5 inline-flex items-center gap-2 text-white w-fit">
            <span
              className="font-display-heavy italic text-[14px] leading-none tabular-nums tracking-wide"
              data-testid="hud-level-number"
            >
              LV.{level.numberStr}
            </span>
            <span className="text-[#ff5a14] font-black text-[11px] tracking-[-0.14em] leading-none select-none">///</span>
            <span className="flex items-center gap-[3px]" aria-label={`Stage ${filledPips}/${totalPips}`}>
              {Array.from({ length: totalPips }).map((_, i) => (
                <span
                  key={i}
                  className={`block w-[9px] h-[8px] -skew-x-[16deg] rounded-[1px] transition-colors duration-300 ${
                    i < filledPips
                      ? 'bg-[#ff5a14] shadow-[0_0_5px_rgba(255,90,20,0.8)]'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </span>
          </div>

          {/* Theme + level label */}
          <div className="flex items-center gap-1.5 pl-0.5">
            <ThemeIcon className="w-3 h-3 shrink-0" style={{ color: themeColor }} />
            <span
              className="font-condensed-hud italic font-bold text-[12px] uppercase tracking-[0.1em] text-white/90"
              data-testid="hud-mode-badge"
            >
              {WORLD_THEMES[worldTheme].label}
            </span>
            <span className="font-condensed-hud text-[11px] uppercase tracking-[0.06em] text-white/45">
              · {level.title} · {DIFFICULTY_CONFIG[difficulty].label}
            </span>
          </div>

          {/* Danger bar */}
          {gameState !== 'gameover' && (
            <div className="flex items-center gap-1.5 pl-0.5">
              <span
                className={`font-condensed-hud font-bold italic text-[10px] uppercase tracking-[0.1em] w-[42px] ${
                  isDangerHigh ? 'text-[#ff2030]' : 'text-white/40'
                }`}
              >
                DANGER
              </span>
              <div
                className={`relative flex-1 h-[5px] rounded-full overflow-hidden ${
                  isDangerHigh ? 'bg-[#ff2030]/20' : 'bg-white/10'
                }`}
                style={{ width: 72 }}
                aria-label={`Danger ${Math.round(danger)}%`}
                data-testid="hud-danger-meter"
              >
                <div
                  className={`absolute inset-y-0 left-0 rounded-full transition-all duration-150 ${
                    isDangerHigh ? 'bg-[#ff2030]' : 'bg-[#ff5a14]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, danger))}%` }}
                />
              </div>
              <span
                className={`font-condensed-hud font-bold tabular-nums text-[10px] w-[26px] text-right ${
                  isDangerHigh ? 'text-[#ff2030]' : 'text-white/40'
                }`}
              >
                {Math.round(danger)}%
              </span>
            </div>
          )}

          {/* Live WPM / ACC */}
          {(gameState === 'playing' || gameState === 'paused') && (
            <div className="flex items-center gap-2 pl-0.5 mt-0.5">
              <span
                className="font-condensed-hud font-bold tabular-nums text-[12px] text-white/80"
                data-testid="hud-live-wpm"
              >
                {liveWpm}
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/35 ml-0.5">wpm</span>
              </span>
              <span className="text-white/20 text-[10px]">·</span>
              <span
                className="font-condensed-hud font-bold tabular-nums text-[12px] text-white/80"
                data-testid="hud-live-accuracy"
              >
                {liveAccuracy}%
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/35 ml-0.5">acc</span>
              </span>
            </div>
          )}
        </div>

        {/* CENTRE: next word / sentence ribbon */}
        {(gameState === 'playing' || gameState === 'paused') && (
          <div
            className="flex flex-col items-center text-center flex-1 min-w-0 -mt-0.5"
            aria-label={gameMode === 'sentences' ? 'Active sentence' : 'Upcoming words'}
          >
            {gameMode === 'sentences' ? (
              <div className="hud-tag hud-glass-solid px-8 pt-2.5 pb-2 inline-flex flex-col items-center text-white max-w-[52vw]">
                <span className="font-condensed-hud italic font-bold text-[10px] uppercase tracking-[0.18em] text-[#ff7a22] leading-none">
                  SENTENCE {Math.min(sequenceIndex + 1, activeSequence.length)}/{activeSequence.length}
                </span>
                <div
                  className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5"
                  data-testid="hud-sentence-ribbon"
                >
                  {currentSentenceWords.map((w, idx) => {
                    const isDone    = idx < sentenceWordIndex;
                    const isCurrent = idx === sentenceWordIndex;
                    return (
                      <span key={`${w}-${idx}`} className="inline-flex items-center gap-1">
                        <span
                          className={`text-[13px] sm:text-[16px] font-display-heavy italic uppercase tracking-[0.03em] transition-all duration-200 ${
                            isDone
                              ? 'text-white/25 line-through'
                              : isCurrent
                              ? 'text-[#ff7a22]'
                              : 'text-white/85'
                          }`}
                        >
                          {w}
                        </span>
                        {isCurrent && awaitingSpace && (
                          <span
                            className="px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.1em] bg-[#ff5a14] text-white rounded animate-grav-pulse"
                            data-testid="hud-space-prompt"
                          >
                            SPACE
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              nextWord && (
                <div className="hud-tag hud-glass-solid px-8 pt-2.5 pb-2 inline-flex flex-col items-center text-white">
                  <span className="font-condensed-hud italic font-bold text-[10px] uppercase tracking-[0.18em] text-[#ff7a22] leading-none">
                    NEXT
                  </span>
                  <span
                    className="mt-0.5 font-display-heavy italic text-[17px] sm:text-[20px] uppercase tracking-[0.04em] leading-none text-white"
                    data-testid="hud-next-word"
                  >
                    {nextWord}
                  </span>
                  {afterNextWord && (
                    <span
                      className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white/35 leading-none"
                      data-testid="hud-after-next-word"
                    >
                      then {afterNextWord}
                    </span>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {/* RIGHT: combo + score + controls */}
        <div className="flex flex-col items-end gap-1.5" style={{ minWidth: 160 }}>
          {gameState !== 'gameover' && !minimalHud && (
            <div className="flex items-start gap-2.5">
              {/* Combo */}
              <div className="flex flex-col items-end pt-0.5">
                <span
                  className="font-display-heavy italic text-[15px] leading-none text-[#ff7a22] tabular-nums"
                  data-testid="hud-combo"
                >
                  ×{combo}
                  <span className="font-condensed-hud font-bold text-[11px] tracking-[0.08em] ml-0.5">COMBO</span>
                </span>
                {multiplier > 1 && (
                  <span
                    className="mt-0.5 px-1.5 py-[2px] text-[9px] font-display-heavy uppercase tracking-wider bg-[#ff5a14] text-white rounded-sm"
                    data-testid="hud-multiplier"
                  >
                    {multiplier}×
                  </span>
                )}
              </div>

              {/* Score */}
              <div className="hud-glass-solid rounded-lg pl-3 pr-3 py-1 flex flex-col items-end text-white">
                <span
                  className="font-display-heavy text-[20px] sm:text-[22px] leading-none tabular-nums tracking-[0.02em]"
                  data-testid="hud-score"
                >
                  {formatScore(score)}
                </span>
                <span className="font-condensed-hud font-semibold text-[10px] leading-none tabular-nums text-white/35 mt-0.5">
                  BEST {formatScore(Math.max(best?.score ?? 0, score))}
                </span>
              </div>
            </div>
          )}

          {/* Control buttons */}
          <div className="flex items-center gap-1 pointer-events-auto">
            {gameState === 'playing' && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-toggle-keyboard"
                  onClick={(e) => { e.currentTarget.blur(); toggleKeyboard(); }}
                  title={showKeyboard ? 'Hide keyboard' : 'Show keyboard'}
                  className={`p-1.5 rounded-md border cursor-pointer transition-all ${
                    showKeyboard
                      ? 'hud-glass border-white/10 text-white/60 hover:text-white/90'
                      : 'bg-[#ff5a14] border-[#ff894a] text-white'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-toggle-minimal"
                  onClick={(e) => { e.currentTarget.blur(); toggleMinimalHud(); }}
                  title={minimalHud ? 'Show HUD' : 'Hide HUD'}
                  className={`p-1.5 rounded-md border cursor-pointer transition-all ${
                    minimalHud
                      ? 'bg-[#ff5a14] border-[#ff894a] text-white'
                      : 'hud-glass border-white/10 text-white/60 hover:text-white/90'
                  }`}
                >
                  {minimalHud ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                {!minimalHud && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => { e.currentTarget.blur(); handleFullscreen(); }}
                      title="Fullscreen"
                      className="p-1.5 rounded-md hud-glass border border-white/10 text-white/60 hover:text-white/90 cursor-pointer transition-all"
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => { e.currentTarget.blur(); pauseGame(); }}
                      aria-label="Pause"
                      className="px-2 py-1 text-[10px] font-condensed-hud italic font-bold uppercase tracking-[0.1em] rounded-md hud-glass border border-white/10 text-white/60 hover:text-white/90 cursor-pointer transition-all"
                    >
                      ESC
                    </button>
                  </>
                )}
              </>
            )}
            {!minimalHud && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => { e.currentTarget.blur(); toggleMute(); }}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="p-1.5 rounded-md hud-glass border border-white/10 text-white/60 hover:text-white/90 cursor-pointer transition-all"
              >
                {muted
                  ? <VolumeX className="w-3.5 h-3.5 text-[#ff4d18]" />
                  : <Volume2 className="w-3.5 h-3.5" />
                }
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Danger zone border (full-screen ring) ── */}
      {gameState === 'playing' && danger >= 60 && (
        <div
          className="pointer-events-none fixed inset-0 animate-danger-border rounded-none"
          style={{
            border: '3px solid rgba(255,32,48,0.7)',
            boxShadow: 'inset 0 0 80px rgba(255,22,32,0.28)',
          }}
          data-testid="danger-zone-border"
          aria-hidden
        >
          <div className="absolute top-[52px] left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-[#ff1620] text-white font-condensed-hud font-bold text-[10px] uppercase tracking-[0.16em] rounded-sm">
            DANGER · {Math.round(danger)}%
          </div>
        </div>
      )}
    </header>
  );
}

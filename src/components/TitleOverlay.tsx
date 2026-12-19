import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Box,
  Check,
  Cog,
  EyeOff,
  Flame,
  Gamepad2,
  Info,
  Keyboard,
  Layers,
  Maximize2,
  Monitor,
  Moon,
  Music,
  Play,
  Settings,
  Sparkles,
  TreePine,
  Trophy,
  User,
  Vibrate,
  Volume2,
  VolumeX,
  AudioLines,
  type LucideIcon,
} from 'lucide-react';
import { Difficulty, DIFFICULTY_CONFIG, GameMode, getLevelByIndex, LEVELS } from '../game/levels';
import { formatScore } from '../game/rules';
import { useGameStore } from '../game/store';
import { WORLD_THEME_LIST, WORLD_THEMES, WorldTheme } from '../three/worldThemes';
import { ThemePreviewCanvas } from './ThemePreviewCanvas';

const DIFFICULTIES: Difficulty[] = ['small', 'medium', 'hard'];
const APP_VERSION = 'v1.0';

export const THEME_ICONS: Record<WorldTheme, { Icon: LucideIcon; color: string }> = {
  clean: { Icon: Box, color: '#e9e9ee' },
  volcano: { Icon: Flame, color: '#ff6a1f' },
  forest: { Icon: TreePine, color: '#7bd84a' },
  moon: { Icon: Moon, color: '#dfe8ff' },
  factory: { Icon: Cog, color: '#e2e2e6' },
};

export const KEYBOARD_BOARD_NAMES: Record<WorldTheme, string> = {
  clean: 'Brushed aluminium · orange RGB',
  volcano: 'Charred magma · molten switches',
  forest: 'Weathered oak · moss & vines',
  moon: 'Titanium · lunar dust · cyan',
  factory: 'Heavy steel · hazard · gears',
};

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */
function Slashes({ className = '' }: { className?: string }) {
  return <span className={`text-[#ff5a14] font-black tracking-[-0.12em] italic ${className}`}>///</span>;
}

function ScreenTitle({ title, subtitle }: { title: string; subtitle: string; dark?: boolean }) {
  return (
    <div className="text-center select-none">
      <h1 className="font-display-heavy italic uppercase leading-none tracking-[0.01em] text-[28px] sm:text-[36px] text-white title-shadow-dark">
        {title}
      </h1>
      <div className="mt-1.5 inline-flex items-center gap-2">
        <Slashes className="text-[11px]" />
        <span className="font-condensed-hud italic text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.18em] text-white/70">
          {subtitle}
        </span>
        <Slashes className="text-[11px]" />
      </div>
    </div>
  );
}

function IconButton({
  onClick,
  label,
  children,
  testId,
  active,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
  testId?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors ${
        active ? 'bg-[#ff5a14] border-[#ff8a4a] text-white' : 'hud-glass text-white hover:border-[#5a5a68]'
      }`}
    >
      {children}
    </button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-testid="menu-back-btn"
      onClick={onClick}
      className="chamfer-clip-sm hud-glass-solid px-4 py-2 inline-flex items-center gap-2 text-white font-condensed-hud italic font-extrabold text-[14px] uppercase tracking-[0.1em] cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4 text-[#ff6f28]" />
      BACK
    </button>
  );
}

function OrangeButton({
  children,
  onClick,
  testId,
  size = 'md',
  dataStart,
}: {
  children: ReactNode;
  onClick: () => void;
  testId?: string;
  size?: 'md' | 'lg';
  dataStart?: boolean;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      data-start={dataStart ? 'true' : undefined}
      onClick={onClick}
      className={`chamfer-clip orange-cta-surface inline-flex items-center justify-center gap-2.5 text-white font-display-heavy italic uppercase cursor-pointer active:translate-y-[1px] transition-transform ${
        size === 'lg'
          ? 'px-14 sm:px-16 py-3 text-[24px] sm:text-[28px] tracking-[0.04em]'
          : 'px-12 py-2.5 text-[19px] sm:text-[21px] tracking-[0.06em]'
      }`}
    >
      {children}
    </button>
  );
}

function DarkButton({
  children,
  onClick,
  testId,
  Icon,
}: {
  children: ReactNode;
  onClick: () => void;
  testId?: string;
  Icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="chamfer-clip-sm hud-glass-solid px-5 sm:px-6 py-2 inline-flex items-center gap-2 text-white font-condensed-hud italic font-extrabold text-[15px] uppercase tracking-[0.08em] cursor-pointer hover:brightness-125"
    >
      <Icon className="w-4 h-4 text-[#ff7a22]" />
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label, testId }: { checked: boolean; onChange: () => void; label: string; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={onChange}
      className={`relative inline-flex items-center w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer border ${
        checked ? 'bg-[#ff5a14] border-[#ff894a] shadow-[0_0_12px_rgba(255,90,20,0.45)]' : 'bg-[#2a2a33] border-[#484856]'
      }`}
    >
      <span className={`w-5 h-5 rounded-full bg-white shadow transition-transform duration-150 ${checked ? 'translate-x-6' : 'translate-x-0'}`} />
    </button>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  testPrefix,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  testPrefix?: string;
}) {
  return (
    <div className="inline-flex rounded-md overflow-hidden border border-[#3f3f4b] bg-[#101014]">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          data-testid={testPrefix ? `${testPrefix}-${o.id}` : undefined}
          onClick={() => onChange(o.id)}
          className={`px-3 py-1 text-[11px] font-condensed-hud font-extrabold italic uppercase tracking-[0.08em] cursor-pointer transition-colors ${
            value === o.id ? 'bg-[#ff5a14] text-white' : 'text-white/70 hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SettingRow({ Icon, label, children }: { Icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-[7px]">
      <span className="inline-flex items-center gap-3 text-[14px] font-semibold text-white/95">
        <Icon className="w-[18px] h-[18px] text-white/70" />
        {label}
      </span>
      {children}
    </div>
  );
}

function Slider({ value, onChange, label, testId }: { value: number; onChange: (v: number) => void; label: string; testId?: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-3 w-52 sm:w-64">
      <input
        type="range"
        min={0}
        max={100}
        value={pct}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        aria-label={label}
        data-testid={testId}
        className="orange-range w-full cursor-pointer"
        style={{ ['--pct' as string]: `${pct}%` }}
      />
      <span className="w-10 text-right text-[13px] font-bold tabular-nums text-white/90">{pct}%</span>
    </div>
  );
}

/* ---------- mode card artwork ---------- */
function LetterBlocksArt() {
  const cube = (x: number, y: number, letter: string, s = 46) => {
    const h = s * 0.55;
    return (
      <g transform={`translate(${x} ${y})`}>
        <polygon points={`0,${h} ${s / 2},${h * 1.5} ${s / 2},${h * 1.5 + s} 0,${h + s}`} fill="#e86a24" />
        <polygon points={`${s / 2},${h * 1.5} ${s},${h} ${s},${h + s} ${s / 2},${h * 1.5 + s}`} fill="#c24a10" />
        <polygon points={`0,${h} ${s / 2},${h / 2} ${s},${h} ${s / 2},${h * 1.5}`} fill="#ffb67a" />
        <text
          x={s * 0.25}
          y={h * 1.25 + s * 0.62}
          textAnchor="middle"
          fontFamily="Archivo Black, Impact, sans-serif"
          fontSize={s * 0.5}
          fill="#1a1414"
          transform={`skewY(26) translate(0 ${-s * 0.13})`}
        >
          {letter}
        </text>
      </g>
    );
  };
  return (
    <svg viewBox="0 0 170 120" className="h-[92px] sm:h-[104px] drop-shadow-[0_8px_10px_rgba(0,0,0,0.55)]" aria-hidden>
      <ellipse cx="86" cy="108" rx="62" ry="8" fill="rgba(0,0,0,0.35)" />
      {cube(24, 40, 'A')}
      {cube(92, 40, 'C')}
      {cube(58, 2, 'B')}
    </svg>
  );
}

function DocumentArt() {
  return (
    <svg viewBox="0 0 170 120" className="h-[92px] sm:h-[104px] drop-shadow-[0_8px_10px_rgba(0,0,0,0.55)]" aria-hidden>
      <ellipse cx="86" cy="110" rx="58" ry="7" fill="rgba(0,0,0,0.35)" />
      <g transform="rotate(-8 85 60)">
        <path d="M40 18 h84 a6 6 0 0 1 6 6 v74 l-14 10 h-76 a6 6 0 0 1 -6 -6 v-78 a6 6 0 0 1 6 -6 z" fill="#efe7da" />
        <path d="M130 98 l-14 10 v-8 a2 2 0 0 1 2 -2 z" fill="#c9bfae" />
        <path d="M40 18 h84 a6 6 0 0 1 6 6 v6 h-96 v-6 a6 6 0 0 1 6 -6 z" fill="#ff6a1f" />
        <text x="44" y="56" fontFamily="Archivo Black, Impact" fontSize="26" fill="#ff5a14">“</text>
        {[48, 60, 72, 84].map((y, i) => (
          <rect key={y} x={i === 0 ? 64 : 46} y={y} width={i === 3 ? 46 : i === 0 ? 54 : 72} height="5" rx="2.5" fill="#6b6258" opacity={0.75} />
        ))}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Settings tabs                                                       */
/* ------------------------------------------------------------------ */
type SettingsTab = 'general' | 'gameplay' | 'keyboard' | 'graphics' | 'audio' | 'about';
const SETTINGS_TABS: Array<{ id: SettingsTab; label: string; Icon: LucideIcon }> = [
  { id: 'general', label: 'GENERAL', Icon: Settings },
  { id: 'gameplay', label: 'GAMEPLAY', Icon: Gamepad2 },
  { id: 'keyboard', label: 'KEYBOARD', Icon: Keyboard },
  { id: 'graphics', label: 'GRAPHICS', Icon: Monitor },
  { id: 'audio', label: 'AUDIO', Icon: Volume2 },
  { id: 'about', label: 'ABOUT', Icon: Info },
];

function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  const toggle = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };
  return { isFullscreen, toggle };
}

/* ------------------------------------------------------------------ */
export function TitleOverlay() {
  const s = useGameStore();
  const {
    gameState,
    menuScreen,
    gameMode,
    difficulty,
    worldTheme,
    showKeyboard,
    minimalHud,
    particlesEnabled,
    screenShakeEnabled,
    graphicsQuality,
    sfxVolume,
    musicEnabled,
    musicVolume,
    keyboardFxEnabled,
    muted,
    levelIndex,
    bestRecords,
    highestUnlockedLevel,
  } = s;

  const [tab, setTab] = useState<SettingsTab>('general');
  const advanceTimer = useRef<number | null>(null);
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();

  useEffect(() => () => {
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
  }, []);

  if (gameState !== 'title') return null;

  const level = getLevelByIndex(levelIndex);
  const dark = worldTheme === 'moon';
  const go = s.setMenuScreen;

  const pickMode = (mode: GameMode) => {
    s.setGameMode(mode);
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    advanceTimer.current = window.setTimeout(() => go('theme'), 220);
  };

  const soundBtn = (
    <IconButton onClick={s.toggleMute} label={muted ? 'Unmute sound' : 'Mute sound'} testId="toggle-sound-btn">
      {muted ? <VolumeX className="w-4 h-4 text-[#ff4d18]" /> : <Volume2 className="w-4 h-4 text-[#ff7a22]" />}
    </IconButton>
  );

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col px-4 sm:px-6 pt-3.5 ${
        showKeyboard ? 'pb-[38vh] sm:pb-[39vh]' : 'pb-10'
      }`}
    >
      {/* Backdrop for non-home screens so content is readable over the 3D scene */}
      {menuScreen !== 'home' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 50% 40%, rgba(10,10,16,0.72) 0%, rgba(8,8,12,0.88) 100%)' }}
          aria-hidden
        />
      )}
      {/* ---------------- Top bar ---------------- */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-2">
          {menuScreen === 'home' ? (
            <div className="chamfer-clip-sm hud-glass-solid pl-3 pr-4 py-1.5 inline-flex items-center gap-2 text-white" data-testid="version-badge">
              <svg viewBox="0 0 20 20" className="w-4 h-4" aria-hidden>
                <path d="M3 15 L9 3 L11 3 L6 13 Z" fill="#ff5a14" />
                <path d="M9 17 L15 5 L17 5 L12 15 Z" fill="#ff8a3a" />
              </svg>
              <span className="font-display-heavy italic text-[13px] tracking-[0.04em]">GRAVITY</span>
              <span className="font-condensed-hud font-bold text-[12px] text-white/60">{APP_VERSION}</span>
            </div>
          ) : (
            <BackButton onClick={() => go(menuScreen === 'theme' ? 'mode' : 'home')} />
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {menuScreen === 'theme' && (
            <div className="mr-1 hidden sm:block">
              <Segmented
                options={DIFFICULTIES.map((d) => ({ id: d, label: DIFFICULTY_CONFIG[d].label }))}
                value={difficulty}
                onChange={s.setDifficulty}
                testPrefix="difficulty"
              />
            </div>
          )}
          {menuScreen === 'home' && (
            <IconButton onClick={() => go('stats')} label="Player profile" testId="home-profile-btn">
              <User className="w-4 h-4" />
            </IconButton>
          )}
          {(menuScreen === 'home' || menuScreen === 'settings' || menuScreen === 'mode') && (
            <IconButton onClick={() => go('stats')} label="Stats" testId="top-stats-btn">
              <BarChart3 className="w-4 h-4" />
            </IconButton>
          )}
          {menuScreen === 'home' && (
            <IconButton onClick={s.openLevelsModal} label="Stages" testId="home-trophy-btn">
              <Trophy className="w-4 h-4" />
            </IconButton>
          )}
          {soundBtn}
        </div>
      </div>

      {/* ---------------- HOME ---------------- */}
      {menuScreen === 'home' && (
        <div className="mt-auto mb-4 flex flex-col items-center gap-2.5 pointer-events-auto">
          {/* Tagline pill */}
          <div
            className="inline-flex items-center gap-2.5 px-5 py-1 rounded-full select-none"
            style={{ background: 'rgba(255,90,20,0.12)', border: '1px solid rgba(255,90,20,0.28)' }}
          >
            <Slashes className="text-[11px]" />
            <span className="font-condensed-hud italic font-bold text-[13px] sm:text-[15px] uppercase tracking-[0.18em] text-white/90">
              THE 3D TYPING GAME
            </span>
            <Slashes className="text-[11px]" />
          </div>

          {/* Primary CTA */}
          <OrangeButton testId="home-play-btn" onClick={() => go('mode')} size="lg">
            <Play className="w-6 h-6 fill-current" />
            PLAY
          </OrangeButton>

          {/* Secondary actions */}
          <div className="flex items-center gap-2">
            <DarkButton testId="home-modes-btn" onClick={() => go('mode')} Icon={Gamepad2}>
              MODES
            </DarkButton>
            <DarkButton testId="home-settings-btn" onClick={() => go('settings')} Icon={Settings}>
              SETTINGS
            </DarkButton>
            <DarkButton testId="home-stats-btn" onClick={() => go('stats')} Icon={BarChart3}>
              STATS
            </DarkButton>
          </div>
        </div>
      )}

      {/* ---------------- SELECT MODE ---------------- */}
      {menuScreen === 'mode' && (
        <div className="my-auto flex flex-col items-center gap-4 pointer-events-auto w-full">
          <ScreenTitle title="SELECT MODE" subtitle="CHOOSE YOUR PLAY STYLE" dark={dark} />
          <div className="flex items-stretch justify-center gap-4 sm:gap-6">
            {(
              [
                { id: 'words' as GameMode, title: 'WORDS', desc: ['Type individual words', 'and build speed'], Art: LetterBlocksArt },
                { id: 'sentences' as GameMode, title: 'SENTENCES', desc: ['Type full sentences', 'for a bigger challenge'], Art: DocumentArt },
              ] as const
            ).map(({ id, title, desc, Art }) => {
              const active = gameMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`mode-${id}`}
                  onClick={() => pickMode(id)}
                  className={`group relative w-[230px] sm:w-[270px] rounded-2xl px-4 pt-4 pb-4 flex flex-col items-center text-center cursor-pointer transition-all mode-card ${
                    active ? 'mode-card-active -translate-y-0.5' : 'hover:-translate-y-0.5'
                  }`}
                >
                  {active && (
                    <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#ff5a14] border-2 border-white/90 text-white inline-flex items-center justify-center shadow-[0_0_10px_rgba(255,90,20,0.8)]">
                      <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                    </span>
                  )}
                  <div className="h-[104px] flex items-end justify-center">
                    <Art />
                  </div>
                  <div className="mt-2 font-display-heavy italic text-[22px] sm:text-[25px] uppercase text-white tracking-[0.02em] leading-none">
                    {title}
                  </div>
                  <div className="mt-1.5 text-[12px] sm:text-[13px] text-white/70 leading-snug">
                    {desc[0]}
                    <br />
                    {desc[1]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- SELECT THEME ---------------- */}
      {menuScreen === 'theme' && (
        <div className="my-auto flex flex-col items-center gap-3 pointer-events-auto w-full max-w-[880px] mx-auto">
          <ScreenTitle title="SELECT THEME" subtitle="CHOOSE YOUR ENVIRONMENT" dark={dark} />
          <div className="sm:hidden">
            <Segmented
              options={DIFFICULTIES.map((d) => ({ id: d, label: DIFFICULTY_CONFIG[d].label }))}
              value={difficulty}
              onChange={s.setDifficulty}
              testPrefix="difficulty-m"
            />
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3 w-full" role="group" aria-label="3D Environment">
            {WORLD_THEME_LIST.map((themeId) => {
              const meta = WORLD_THEMES[themeId];
              const active = worldTheme === themeId;
              const { Icon, color } = THEME_ICONS[themeId];
              return (
                <button
                  key={themeId}
                  type="button"
                  data-testid={`theme-${themeId}`}
                  onClick={() => s.setWorldTheme(themeId)}
                  className={`relative rounded-xl overflow-hidden cursor-pointer text-left transition-all theme-card ${
                    active ? 'theme-card-active -translate-y-1' : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#121216]">
                    <ThemePreviewCanvas theme={themeId} active={active} />
                  </div>
                  <div className="pt-1.5 pb-2 flex flex-col items-center bg-gradient-to-b from-[#1c1c22] to-[#121216]">
                    <span className="font-display-heavy italic text-[12px] sm:text-[15px] uppercase tracking-[0.03em] text-white leading-none">
                      {meta.label}
                    </span>
                    <Icon className="mt-1 w-3.5 h-3.5 sm:w-4 sm:h-4" style={{ color, fill: themeId === 'volcano' || themeId === 'forest' ? color : 'none' }} />
                  </div>
                  {active && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#ff5a14] border-2 border-white/90 text-white inline-flex items-center justify-center shadow-[0_0_10px_rgba(255,90,20,0.8)]">
                      <Check className="w-3 h-3 stroke-[3.5]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className={`font-condensed-hud italic font-extrabold text-[12px] uppercase tracking-[0.12em] mr-1 ${dark ? 'text-white/80' : 'text-[#2a2726]'}`}>
              STAGE
            </span>
            {LEVELS.map((lvl, idx) => (
              <button
                key={lvl.id}
                type="button"
                data-testid={`stage-${idx}`}
                onClick={() => s.setLevelIndex(idx)}
                className={`px-2.5 py-1 text-[11px] font-condensed-hud italic font-extrabold uppercase tracking-[0.06em] rounded border cursor-pointer transition-colors ${
                  idx === levelIndex ? 'bg-[#ff5a14] border-[#ff894a] text-white' : 'hud-glass text-white/85 hover:text-white'
                }`}
              >
                {lvl.numberStr} {lvl.title}
              </button>
            ))}
          </div>

          <OrangeButton dataStart onClick={() => s.startGame(levelIndex)} testId="theme-start-btn">
            <Play className="w-5 h-5 fill-current" />
            START
          </OrangeButton>
        </div>
      )}

      {/* ---------------- SETTINGS ---------------- */}
      {menuScreen === 'settings' && (
        <div className="my-auto flex flex-col items-center gap-3 pointer-events-auto w-full max-w-[760px] mx-auto">
          <ScreenTitle title="SETTINGS" subtitle="CUSTOMIZE YOUR EXPERIENCE" dark={dark} />
          <div className="w-full settings-panel rounded-2xl p-2.5 flex gap-2.5 text-white">
            <nav className="w-[150px] sm:w-[170px] flex flex-col gap-1 shrink-0" aria-label="Settings sections">
              {SETTINGS_TABS.map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`settings-tab-${id}`}
                    onClick={() => setTab(id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-condensed-hud italic font-extrabold text-[14px] tracking-[0.06em] cursor-pointer transition-colors ${
                      active ? 'orange-cta-surface text-white' : 'text-white/85 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-white/70'}`} />
                    {label}
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 rounded-xl bg-black/25 border border-white/[0.06] p-2.5 flex flex-col gap-1.5 min-h-[248px]">
              {tab === 'general' && (
                <>
                  <SettingRow Icon={Volume2} label="Sound">
                    <Toggle checked={!muted} onChange={s.toggleMute} label="Sound" testId="setting-sound" />
                  </SettingRow>
                  <SettingRow Icon={Music} label="Music">
                    <Toggle checked={musicEnabled} onChange={s.toggleMusic} label="Music" testId="setting-music" />
                  </SettingRow>
                  <SettingRow Icon={AudioLines} label="SFX Volume">
                    <Slider value={sfxVolume} onChange={s.setSfxVolume} label="SFX Volume" testId="setting-volume" />
                  </SettingRow>
                  <SettingRow Icon={Keyboard} label="Show Keyboard">
                    <Toggle checked={showKeyboard} onChange={s.toggleKeyboard} label="Show keyboard" testId="setting-keyboard" />
                  </SettingRow>
                  <SettingRow Icon={Sparkles} label="Particles">
                    <Toggle checked={particlesEnabled} onChange={s.toggleParticles} label="Particles" testId="setting-particles" />
                  </SettingRow>
                  <SettingRow Icon={Vibrate} label="Screen Shake">
                    <Toggle checked={screenShakeEnabled} onChange={s.toggleScreenShake} label="Screen shake" testId="setting-shake" />
                  </SettingRow>
                </>
              )}

              {tab === 'gameplay' && (
                <>
                  <SettingRow Icon={Layers} label="Mode">
                    <Segmented
                      options={[
                        { id: 'words' as GameMode, label: 'WORDS' },
                        { id: 'sentences' as GameMode, label: 'SENTENCES' },
                      ]}
                      value={gameMode}
                      onChange={s.setGameMode}
                      testPrefix="setting-mode"
                    />
                  </SettingRow>
                  <SettingRow Icon={Gamepad2} label="Difficulty">
                    <Segmented
                      options={DIFFICULTIES.map((d) => ({ id: d, label: DIFFICULTY_CONFIG[d].label }))}
                      value={difficulty}
                      onChange={s.setDifficulty}
                      testPrefix="setting-difficulty"
                    />
                  </SettingRow>
                  <SettingRow Icon={Trophy} label="Stage">
                    <Segmented
                      options={LEVELS.map((l, i) => ({ id: String(i), label: l.numberStr }))}
                      value={String(levelIndex)}
                      onChange={(v) => s.setLevelIndex(Number(v))}
                      testPrefix="setting-stage"
                    />
                  </SettingRow>
                  <SettingRow Icon={EyeOff} label="Minimal HUD">
                    <Toggle checked={minimalHud} onChange={s.toggleMinimalHud} label="Minimal HUD" testId="setting-minimal-hud" />
                  </SettingRow>
                  <p className="px-1 pt-1 text-[12px] text-white/55 leading-snug">{DIFFICULTY_CONFIG[difficulty].subtitle}</p>
                </>
              )}

              {tab === 'keyboard' && (
                <>
                  <SettingRow Icon={Keyboard} label="Show Keyboard">
                    <Toggle checked={showKeyboard} onChange={s.toggleKeyboard} label="Show keyboard" testId="setting-keyboard-2" />
                  </SettingRow>
                  <SettingRow Icon={Sparkles} label="Keypress Effects">
                    <Toggle checked={keyboardFxEnabled} onChange={s.toggleKeyboardFx} label="Keypress effects" testId="setting-keyboard-fx" />
                  </SettingRow>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2.5 flex items-center gap-3">
                    {(() => {
                      const { Icon, color } = THEME_ICONS[worldTheme];
                      return <Icon className="w-6 h-6 shrink-0" style={{ color }} />;
                    })()}
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-semibold">
                        {WORLD_THEMES[worldTheme].label} Board
                        <span className="ml-2 align-middle px-1.5 py-0.5 rounded bg-[#ff5a14] text-[10px] font-extrabold tracking-[0.08em]">AUTO</span>
                      </div>
                      <div className="text-[12px] text-white/60 truncate">{KEYBOARD_BOARD_NAMES[worldTheme]}</div>
                    </div>
                  </div>
                  <p className="px-1 pt-0.5 text-[12px] text-white/55 leading-snug">
                    Each environment has its own keyboard. It swaps automatically when you change theme.
                  </p>
                </>
              )}

              {tab === 'graphics' && (
                <>
                  <SettingRow Icon={Monitor} label="Quality">
                    <Segmented
                      options={[
                        { id: 'balanced' as const, label: 'BALANCED' },
                        { id: 'high' as const, label: 'HIGH' },
                      ]}
                      value={graphicsQuality}
                      onChange={s.setGraphicsQuality}
                      testPrefix="setting-graphics"
                    />
                  </SettingRow>
                  <SettingRow Icon={Sparkles} label="Particles">
                    <Toggle checked={particlesEnabled} onChange={s.toggleParticles} label="Particles" testId="setting-particles-2" />
                  </SettingRow>
                  <SettingRow Icon={Vibrate} label="Screen Shake">
                    <Toggle checked={screenShakeEnabled} onChange={s.toggleScreenShake} label="Screen shake" testId="setting-shake-2" />
                  </SettingRow>
                  <SettingRow Icon={Maximize2} label="Fullscreen">
                    <Toggle checked={isFullscreen} onChange={toggleFullscreen} label="Fullscreen" testId="setting-fullscreen" />
                  </SettingRow>
                </>
              )}

              {tab === 'audio' && (
                <>
                  <SettingRow Icon={Volume2} label="Sound">
                    <Toggle checked={!muted} onChange={s.toggleMute} label="Sound" testId="setting-sound-2" />
                  </SettingRow>
                  <SettingRow Icon={AudioLines} label="SFX Volume">
                    <Slider value={sfxVolume} onChange={s.setSfxVolume} label="SFX Volume" />
                  </SettingRow>
                  <SettingRow Icon={Music} label="Music">
                    <Toggle checked={musicEnabled} onChange={s.toggleMusic} label="Music" testId="setting-music-2" />
                  </SettingRow>
                  <SettingRow Icon={Music} label="Music Volume">
                    <Slider value={musicVolume} onChange={s.setMusicVolume} label="Music Volume" testId="setting-music-volume" />
                  </SettingRow>
                </>
              )}

              {tab === 'about' && (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['01 · SHATTER LETTERS', 'Type the glowing key on your keyboard, or tap keys on the 3D board, to shatter each letter.'],
                    ['02 · WORDS & SENTENCES', 'In SENTENCES mode, press SPACE when prompted to move to the next word.'],
                    ['03 · AVOID DANGER', 'Mistakes fill the danger meter. Reach 100% and the run ends.'],
                    ['04 · PATTERN REPORT', 'Each run ends with your speed, weak keys and clean words.'],
                  ].map(([h, p]) => (
                    <div key={h} className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2.5">
                      <div className="font-condensed-hud italic font-extrabold text-[13px] tracking-[0.06em] text-[#ff7a22]">{h}</div>
                      <p className="mt-0.5 text-[12px] text-white/75 leading-snug">{p}</p>
                    </div>
                  ))}
                  <div className="col-span-2 px-1 text-[11px] text-white/45">GRAVITY {APP_VERSION} · The 3D Typing Game</div>
                </div>
              )}
            </div>
          </div>
          <OrangeButton testId="settings-done-btn" onClick={() => go('home')}>
            <Check className="w-5 h-5 stroke-[3]" />
            DONE
          </OrangeButton>
        </div>
      )}

      {/* ---------------- STATS ---------------- */}
      {menuScreen === 'stats' && (
        <div className="my-auto flex flex-col items-center gap-3 pointer-events-auto w-full max-w-[640px] mx-auto">
          <ScreenTitle title="PLAYER STATS" subtitle="YOUR BEST RUNS" dark={dark} />
          <div className="w-full settings-panel rounded-2xl p-3 text-white">
            <div className="flex items-center justify-between px-1 pb-2">
              <Segmented
                options={[
                  { id: 'words' as GameMode, label: 'WORDS' },
                  { id: 'sentences' as GameMode, label: 'SENTENCES' },
                ]}
                value={gameMode}
                onChange={s.setGameMode}
              />
              <Segmented
                options={DIFFICULTIES.map((d) => ({ id: d, label: DIFFICULTY_CONFIG[d].label }))}
                value={difficulty}
                onChange={s.setDifficulty}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              {LEVELS.map((lvl, idx) => {
                const rec = bestRecords[`${gameMode}:${difficulty}:${idx}`];
                const locked = idx > highestUnlockedLevel;
                return (
                  <div key={lvl.id} className="flex items-center gap-3 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                    <span className="font-display-heavy italic text-[15px] text-[#ff7a22] w-8">{lvl.numberStr}</span>
                    <span className="flex-1 font-condensed-hud italic font-extrabold text-[15px] tracking-[0.06em]">{lvl.title}</span>
                    {locked ? (
                      <span className="text-[12px] text-white/40">LOCKED</span>
                    ) : rec ? (
                      <>
                        <span className="text-[13px] tabular-nums text-white/70">{rec.wpm} WPM</span>
                        <span className="font-display-heavy text-[16px] tabular-nums w-20 text-right">{formatScore(rec.score)}</span>
                      </>
                    ) : (
                      <span className="text-[12px] text-white/45">NO RUN YET</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        s.setLevelIndex(idx);
                        go('theme');
                      }}
                      disabled={locked}
                      className="ml-1 px-2.5 py-1 rounded bg-[#ff5a14] disabled:opacity-30 text-[11px] font-condensed-hud italic font-extrabold tracking-[0.08em] cursor-pointer"
                    >
                      PLAY
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 px-1 text-[12px] text-white/50">
              Current: LV. {level.numberStr} {level.title} · {WORLD_THEMES[worldTheme].label}
            </div>
          </div>
          <div className="flex gap-2.5">
            <DarkButton onClick={() => go('howto')} Icon={BookOpen}>
              HOW TO PLAY
            </DarkButton>
            <OrangeButton onClick={() => go('home')}>
              <Check className="w-5 h-5 stroke-[3]" />
              DONE
            </OrangeButton>
          </div>
        </div>
      )}

      {/* ---------------- HOW TO PLAY ---------------- */}
      {menuScreen === 'howto' && (
        <div className="my-auto flex flex-col items-center gap-3 pointer-events-auto max-w-[600px] w-full mx-auto">
          <ScreenTitle title="HOW TO PLAY" subtitle="SHATTER · SURVIVE · ANALYZE" dark={dark} />
          <div className="w-full settings-panel rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-white">
            {[
              ['01 · SHATTER LETTERS', 'Type the glowing key on your physical keyboard or tap keys on the 3D board to shatter each letter.'],
              ['02 · WORDS & SENTENCES', 'Words shuffle every run. In SENTENCES mode, press SPACE when prompted to advance.'],
              ['03 · AVOID DANGER ZONE', 'Mistakes spike the danger meter. Reaching 100% causes a System Overload and ends the run.'],
              ['04 · PATTERN REPORT', 'Every finish shows your speed, weak zones, key swaps and clean words.'],
            ].map(([h, p]) => (
              <div key={h} className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3">
                <div className="font-condensed-hud italic font-extrabold text-[14px] tracking-[0.06em] text-[#ff7a22]">{h}</div>
                <p className="mt-1 text-[12px] text-white/80 leading-relaxed">{p}</p>
              </div>
            ))}
          </div>
          <OrangeButton onClick={() => go('home')}>
            <Check className="w-5 h-5 stroke-[3]" />
            GOT IT
          </OrangeButton>
        </div>
      )}
    </div>
  );
}

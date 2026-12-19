import { create } from 'zustand';
import {
  Difficulty,
  GameMode,
  getLevelByIndex,
  getSequenceForRun,
  LEVELS,
  shuffleSequence,
} from './levels';
import {
  calculateLetterPoints,
  calculateWordBonus,
  CalloutLabel,
  computeRunResults,
  MistakeEvent,
  RunResults,
  selectCallout,
  shouldTriggerFlashFrame,
  updateDangerLevel,
} from './rules';
import { WorldTheme } from '../three/worldThemes';
import { GraphicsQuality } from '../three/stageScene';
import { soundEngine } from '../audio/sfx';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export interface ScorePopup {
  id: number;
  points: number;
  x: number;
  y: number;
  createdAt: number;
}

export interface CalloutEvent {
  id: number;
  label: CalloutLabel;
  x: number;
  y: number;
  tiltDeg: number;
  isDanger?: boolean;
  createdAt: number;
}

export interface ImpactBurstEvent {
  id: number;
  letter: string;
  x: number;
  y: number;
  isWordComplete: boolean;
  createdAt: number;
}

export interface BestRecord {
  score: number;
  wpm: number;
}

export type MenuScreen = 'home' | 'mode' | 'theme' | 'settings' | 'howto' | 'stats';

export interface StageBridge {
  onLoadWord: (word: string, instant?: boolean) => void;
  onHighlightTarget: (keyChar: string, letterIndex: number) => void;
  onHitLetter: (
    letterIndex: number,
    keyChar: string,
    combo: number,
    isWordComplete: boolean,
  ) => { screenX: number; screenY: number } | null;
  onSpaceAdvance: (combo: number) => void;
  onWrongKey: (keyChar: string) => void;
  onClearWord: () => void;
  onLevelCompleteCelebration: (failed?: boolean) => void;
  onSetWorldTheme: (theme: WorldTheme) => void;
  onSetShowKeyboard: (show: boolean) => void;
  onSetShowcaseMode: (active: boolean) => void;
  onSetWordVisible: (visible: boolean) => void;
  onSetParticlesEnabled: (enabled: boolean) => void;
  onSetScreenShakeEnabled: (enabled: boolean) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onSetKeyboardFx: (enabled: boolean) => void;
}

const STORAGE_KEY = 'typeimpact_bests_v1';

function loadBestRecords(): Record<string, BestRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BestRecord>) : {};
  } catch {
    return {};
  }
}

function saveBestRecords(records: Record<string, BestRecord>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

interface GameStoreState {
  gameState: GameState;
  menuScreen: MenuScreen;
  showLevelsModal: boolean;
  gameMode: GameMode;
  difficulty: Difficulty;
  worldTheme: WorldTheme;
  showKeyboard: boolean;
  minimalHud: boolean;
  particlesEnabled: boolean;
  screenShakeEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  keyboardFxEnabled: boolean;
  levelIndex: number;
  activeSequence: string[];
  lastRunTailItem: string;
  sequenceIndex: number;
  sentenceWordIndex: number;
  typedIndex: number;
  awaitingSpace: boolean;
  score: number;
  combo: number;
  maxCombo: number;
  danger: number;
  peakDanger: number;
  dangerFlash: boolean;
  totalKeystrokes: number;
  correctKeystrokes: number;
  wrongKeys: Record<string, number>;
  mistakeLog: MistakeEvent[];
  hitChars: string[];
  solidWords: string[];
  currentWordHadError: boolean;
  lastKeyAtMs: number | null;
  startTimeMs: number | null;
  pausedAtMs: number | null;
  totalPausedMs: number;
  lastPressedKey: string;
  muted: boolean;
  highestUnlockedLevel: number;
  bestRecords: Record<string, BestRecord>;
  resultsSnapshot: RunResults | null;
  popups: ScorePopup[];
  callouts: CalloutEvent[];
  impactBursts: ImpactBurstEvent[];
  flashActive: boolean;

  setStageBridge: (bridge: StageBridge | null) => void;
  setMenuScreen: (screen: MenuScreen) => void;
  setGameMode: (mode: GameMode) => void;
  setDifficulty: (diff: Difficulty) => void;
  setWorldTheme: (theme: WorldTheme) => void;
  toggleKeyboard: () => void;
  toggleMinimalHud: () => void;
  toggleParticles: () => void;
  toggleScreenShake: () => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setSfxVolume: (vol: number) => void;
  toggleMusic: () => void;
  setMusicVolume: (vol: number) => void;
  toggleKeyboardFx: () => void;
  setLevelIndex: (idx: number) => void;
  startGame: (levelIdx?: number) => void;
  returnToTitle: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  restartLevel: () => void;
  nextLevel: () => void;
  openLevelsModal: () => void;
  closeLevelsModal: () => void;
  toggleMute: () => void;
  handleKeyInput: (rawKey: string) => void;
  pruneExpiredVfx: (nowMs: number) => void;
}

let nextVfxId = 1;
let stageBridge: StageBridge | null = null;
let flashTimeoutId: number | null = null;
let dangerFlashTimeoutId: number | null = null;

function syncBodyState(state: GameState) {
  if (typeof document !== 'undefined') {
    document.body.dataset.state = state;
  }
}

function getActiveWordFromSequence(
  sequence: string[],
  mode: GameMode,
  sequenceIndex: number,
  sentenceWordIndex: number,
): { word: string; wordsInCurrentItem: string[]; totalItems: number } {
  const item = sequence[sequenceIndex] ?? sequence[0] ?? 'TYPE';
  if (mode === 'sentences') {
    const words = item.split(' ').filter(Boolean);
    return {
      word: words[sentenceWordIndex] ?? words[0] ?? 'TYPE',
      wordsInCurrentItem: words,
      totalItems: sequence.length,
    };
  }
  return {
    word: item,
    wordsInCurrentItem: [item],
    totalItems: sequence.length,
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  gameState: 'title',
  menuScreen: 'home',
  showLevelsModal: false,
  gameMode: 'words',
  difficulty: 'medium',
  worldTheme: 'clean',
  showKeyboard: true,
  minimalHud: false,
  particlesEnabled: true,
  screenShakeEnabled: true,
  graphicsQuality: 'high',
  sfxVolume: 0.8,
  musicEnabled: true,
  musicVolume: 0.45,
  keyboardFxEnabled: true,
  levelIndex: 0,
  activeSequence: getSequenceForRun(0, 'words', 'medium'),
  lastRunTailItem: '',
  sequenceIndex: 0,
  sentenceWordIndex: 0,
  typedIndex: 0,
  awaitingSpace: false,
  score: 0,
  combo: 0,
  maxCombo: 0,
  danger: 0,
  peakDanger: 0,
  dangerFlash: false,
  totalKeystrokes: 0,
  correctKeystrokes: 0,
  wrongKeys: {},
  mistakeLog: [],
  hitChars: [],
  solidWords: [],
  currentWordHadError: false,
  lastKeyAtMs: null,
  startTimeMs: null,
  pausedAtMs: null,
  totalPausedMs: 0,
  lastPressedKey: '',
  muted: false,
  highestUnlockedLevel: 3,
  bestRecords: loadBestRecords(),
  resultsSnapshot: null,
  popups: [],
  callouts: [],
  impactBursts: [],
  flashActive: false,

  setStageBridge: (bridge) => {
    stageBridge = bridge;
    if (bridge) {
      const state = get();
      bridge.onSetWorldTheme(state.worldTheme);
      bridge.onSetShowKeyboard(state.showKeyboard);
      bridge.onSetParticlesEnabled(state.particlesEnabled);
      bridge.onSetScreenShakeEnabled(state.screenShakeEnabled);
      bridge.onSetGraphicsQuality(state.graphicsQuality);
      bridge.onSetKeyboardFx(state.keyboardFxEnabled);
      soundEngine.setVolume(state.sfxVolume);
      soundEngine.setMusicTheme(state.worldTheme);
      soundEngine.setMusicVolume(state.musicVolume);
      if (state.gameState === 'gameover') {
        bridge.onSetShowcaseMode(false);
        bridge.onSetWordVisible(false);
        bridge.onClearWord();
      } else if (state.gameState === 'title') {
        bridge.onSetShowcaseMode(true);
        bridge.onSetWordVisible(state.menuScreen === 'home');
        const lvl = getLevelByIndex(state.levelIndex);
        bridge.onLoadWord(lvl.title, true);
        bridge.onHighlightTarget('', -1);
      } else {
        bridge.onSetShowcaseMode(false);
        bridge.onSetWordVisible(true);
        const { word } = getActiveWordFromSequence(
          state.activeSequence,
          state.gameMode,
          state.sequenceIndex,
          state.sentenceWordIndex,
        );
        bridge.onLoadWord(word, true);
      }
    }
  },

  setMenuScreen: (menuScreen) => {
    set({ menuScreen });
    if (get().gameState === 'title') {
      stageBridge?.onSetWordVisible(menuScreen === 'home');
    }
  },

  setGameMode: (mode) => {
    set({ gameMode: mode });
  },

  setDifficulty: (difficulty) => {
    set({ difficulty });
  },

  setWorldTheme: (worldTheme) => {
    set({ worldTheme });
    stageBridge?.onSetWorldTheme(worldTheme);
    soundEngine.setMusicTheme(worldTheme);
  },

  toggleKeyboard: () => {
    const next = !get().showKeyboard;
    set({ showKeyboard: next });
    stageBridge?.onSetShowKeyboard(next);
  },

  toggleMinimalHud: () => {
    set((s) => ({ minimalHud: !s.minimalHud }));
  },

  toggleParticles: () => {
    const next = !get().particlesEnabled;
    set({ particlesEnabled: next });
    stageBridge?.onSetParticlesEnabled(next);
  },

  toggleScreenShake: () => {
    const next = !get().screenShakeEnabled;
    set({ screenShakeEnabled: next });
    stageBridge?.onSetScreenShakeEnabled(next);
  },

  setGraphicsQuality: (graphicsQuality) => {
    set({ graphicsQuality });
    stageBridge?.onSetGraphicsQuality(graphicsQuality);
  },

  setSfxVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    soundEngine.setVolume(clamped);
    set({ sfxVolume: clamped });
  },

  toggleMusic: () => {
    const next = !get().musicEnabled;
    set({ musicEnabled: next });
    soundEngine.setMusicEnabled(next);
  },

  setMusicVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    set({ musicVolume: clamped });
    soundEngine.setMusicVolume(clamped);
    soundEngine.kickMusic();
  },

  toggleKeyboardFx: () => {
    const next = !get().keyboardFxEnabled;
    set({ keyboardFxEnabled: next });
    stageBridge?.onSetKeyboardFx(next);
  },

  setLevelIndex: (idx) => {
    const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const state = get();
    set({ levelIndex: safeIdx });
    if (state.gameState === 'title') {
      const lvl = getLevelByIndex(safeIdx);
      stageBridge?.onLoadWord(lvl.title, false);
      stageBridge?.onHighlightTarget('', -1);
    }
  },

  startGame: (levelIdx) => {
    const state = get();
    const targetIdx =
      typeof levelIdx === 'number'
        ? Math.max(0, Math.min(LEVELS.length - 1, levelIdx))
        : state.levelIndex;

    const rawSeq = getSequenceForRun(targetIdx, state.gameMode, state.difficulty);
    const shuffledSeq = shuffleSequence(rawSeq, state.lastRunTailItem);
    const { word } = getActiveWordFromSequence(shuffledSeq, state.gameMode, 0, 0);

    syncBodyState('playing');
    set({
      gameState: 'playing',
      showLevelsModal: false,
      levelIndex: targetIdx,
      activeSequence: shuffledSeq,
      sequenceIndex: 0,
      sentenceWordIndex: 0,
      typedIndex: 0,
      awaitingSpace: false,
      score: 0,
      combo: 0,
      maxCombo: 0,
      danger: 0,
      peakDanger: 0,
      dangerFlash: false,
      totalKeystrokes: 0,
      correctKeystrokes: 0,
      wrongKeys: {},
      mistakeLog: [],
      hitChars: [],
      solidWords: [],
      currentWordHadError: false,
      lastKeyAtMs: null,
      startTimeMs: null,
      pausedAtMs: null,
      totalPausedMs: 0,
      lastPressedKey: '',
      resultsSnapshot: null,
      popups: [],
      callouts: [],
      impactBursts: [],
      flashActive: false,
    });

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    stageBridge?.onSetShowcaseMode(false);
    stageBridge?.onSetWordVisible(true);
    stageBridge?.onSetShowKeyboard(state.showKeyboard);
    stageBridge?.onLoadWord(word, false);
  },

  returnToTitle: () => {
    const state = get();
    const lvl = getLevelByIndex(state.levelIndex);
    syncBodyState('title');
    set({
      gameState: 'title',
      menuScreen: 'home',
      showLevelsModal: false,
      minimalHud: false,
      sequenceIndex: 0,
      sentenceWordIndex: 0,
      typedIndex: 0,
      awaitingSpace: false,
      danger: 0,
      peakDanger: 0,
      dangerFlash: false,
      combo: 0,
      resultsSnapshot: null,
      popups: [],
      callouts: [],
      impactBursts: [],
      flashActive: false,
    });
    stageBridge?.onSetShowcaseMode(true);
    stageBridge?.onSetWordVisible(true);
    stageBridge?.onLoadWord(lvl.title, false);
    stageBridge?.onHighlightTarget('', -1);
  },

  pauseGame: () => {
    const { gameState } = get();
    if (gameState !== 'playing') return;
    syncBodyState('paused');
    set({ gameState: 'paused', pausedAtMs: performance.now() });
  },

  resumeGame: () => {
    const { gameState, pausedAtMs, totalPausedMs } = get();
    if (gameState !== 'paused') return;
    const extraPause = pausedAtMs ? performance.now() - pausedAtMs : 0;
    syncBodyState('playing');
    set({
      gameState: 'playing',
      pausedAtMs: null,
      totalPausedMs: totalPausedMs + extraPause,
    });
    // Re-establish the keyboard highlight for the current target character
    const state = get();
    const { word } = getActiveWordFromSequence(
      state.activeSequence,
      state.gameMode,
      state.sequenceIndex,
      state.sentenceWordIndex,
    );
    if (state.awaitingSpace) {
      stageBridge?.onHighlightTarget('SPACE', -1);
    } else {
      const targetChar = word[state.typedIndex] ?? '';
      stageBridge?.onHighlightTarget(targetChar, state.typedIndex);
    }
  },

  restartLevel: () => {
    get().startGame(get().levelIndex);
  },

  nextLevel: () => {
    const { levelIndex } = get();
    const nextIdx = (levelIndex + 1) % LEVELS.length;
    get().startGame(nextIdx);
  },

  openLevelsModal: () => {
    set({ showLevelsModal: true });
  },

  closeLevelsModal: () => {
    set({ showLevelsModal: false });
  },

  toggleMute: () => {
    const next = !get().muted;
    soundEngine.setMuted(next);
    set({ muted: next });
  },

  handleKeyInput: (rawKey) => {
    const state = get();
    if (state.gameState !== 'playing' || state.showLevelsModal) return;

    const isSpaceKey = rawKey === ' ' || rawKey === 'SPACE';
    const char = isSpaceKey ? ' ' : rawKey.toUpperCase();
    if (!isSpaceKey && !/^[A-Z0-9]$/.test(char)) return;

    const nowMs = performance.now();
    const startTimeMs = state.startTimeMs ?? nowMs;
    const reactionMs = state.lastKeyAtMs ? Math.round(nowMs - state.lastKeyAtMs) : 0;
    const level = getLevelByIndex(state.levelIndex);
    const { word, wordsInCurrentItem, totalItems } = getActiveWordFromSequence(
      state.activeSequence,
      state.gameMode,
      state.sequenceIndex,
      state.sentenceWordIndex,
    );

    const finalizeRun = (params: {
      failed: boolean;
      finalScore: number;
      finalCorrect: number;
      finalTotal: number;
      finalMaxCombo: number;
      finalWrongKeys: Record<string, number>;
      finalMistakes: MistakeEvent[];
      finalHitChars: string[];
      finalSolidWords: string[];
      finalPeakDanger: number;
    }) => {
      const elapsedMs = Math.max(
        1500,
        nowMs - startTimeMs - state.totalPausedMs,
      );
      const snapshot = computeRunResults({
        levelIndex: state.levelIndex,
        levelNumber: level.numberStr,
        levelTitle: level.title,
        mode: state.gameMode,
        difficulty: state.difficulty,
        failed: params.failed,
        targetWpmForThreeStars: level.targetWpmForThreeStars,
        correctKeystrokes: params.finalCorrect,
        totalKeystrokes: params.finalTotal,
        elapsedMs,
        score: params.finalScore,
        maxCombo: params.finalMaxCombo,
        wrongKeys: params.finalWrongKeys,
        mistakes: params.finalMistakes,
        hitChars: params.finalHitChars,
        solidWords: params.finalSolidWords,
        peakDanger: params.finalPeakDanger,
      });

      const recordKey = `${state.gameMode}:${state.difficulty}:${state.levelIndex}`;
      const prevBest = state.bestRecords[recordKey];
      let nextRecords = state.bestRecords;
      if (!params.failed) {
        const bestScore = Math.max(prevBest?.score ?? 0, snapshot.score);
        const bestWpm = Math.max(prevBest?.wpm ?? 0, snapshot.wpm);
        nextRecords = {
          ...state.bestRecords,
          [recordKey]: { score: bestScore, wpm: bestWpm },
        };
        saveBestRecords(nextRecords);
      }

      if (params.failed) {
        soundEngine.playError();
      } else {
        soundEngine.playLevelCleared();
      }
      stageBridge?.onLevelCompleteCelebration(params.failed);
      syncBodyState('gameover');

      set({
        gameState: 'gameover',
        lastRunTailItem:
          state.activeSequence[state.activeSequence.length - 1] ?? state.lastRunTailItem,
        score: params.finalScore,
        maxCombo: params.finalMaxCombo,
        totalKeystrokes: params.finalTotal,
        correctKeystrokes: params.finalCorrect,
        wrongKeys: params.finalWrongKeys,
        mistakeLog: params.finalMistakes,
        hitChars: params.finalHitChars,
        solidWords: params.finalSolidWords,
        peakDanger: params.finalPeakDanger,
        startTimeMs,
        lastPressedKey: isSpaceKey ? 'SPC' : char,
        bestRecords: nextRecords,
        resultsSnapshot: snapshot,
        awaitingSpace: false,
      });
    };

    // Handle SPACE between words in Sentences mode
    if (state.awaitingSpace) {
      if (isSpaceKey) {
        const nextCombo = state.combo + 1;
        const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
        const pts = calculateLetterPoints(nextCombo);
        const nextScore = state.score + pts;
        const nextDanger = updateDangerLevel(state.danger, 'hit', state.difficulty);
        const nextSentenceWordIdx = state.sentenceWordIndex + 1;
        const nextWord = wordsInCurrentItem[nextSentenceWordIdx] ?? 'TYPE';
        const nextHits = [...state.hitChars, ' '];

        soundEngine.playKeyHit(nextCombo);
        stageBridge?.onSpaceAdvance(nextCombo);
        stageBridge?.onLoadWord(nextWord, false);

        set({
          sentenceWordIndex: nextSentenceWordIdx,
          typedIndex: 0,
          awaitingSpace: false,
          currentWordHadError: false,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          danger: nextDanger,
          hitChars: nextHits,
          totalKeystrokes: state.totalKeystrokes + 1,
          correctKeystrokes: state.correctKeystrokes + 1,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: 'SPC',
        });
      } else {
        const nextDanger = updateDangerLevel(state.danger, 'error', state.difficulty);
        const nextPeakDanger = Math.max(state.peakDanger, nextDanger);
        const nextWrong = {
          ...state.wrongKeys,
          ' ': (state.wrongKeys[' '] ?? 0) + 1,
        };
        const nextMistakes: MistakeEvent[] = [
          ...state.mistakeLog,
          { expected: ' ', typed: char, word, reactionMs },
        ];
        const nextTotal = state.totalKeystrokes + 1;

        soundEngine.playError();
        stageBridge?.onWrongKey(char);

        if (dangerFlashTimeoutId !== null) window.clearTimeout(dangerFlashTimeoutId);
        set({ dangerFlash: true });
        dangerFlashTimeoutId = window.setTimeout(() => {
          set({ dangerFlash: false });
          dangerFlashTimeoutId = null;
        }, 420);

        if (nextDanger >= 100) {
          set({ danger: 100, peakDanger: 100 });
          finalizeRun({
            failed: true,
            finalScore: state.score,
            finalCorrect: state.correctKeystrokes,
            finalTotal: nextTotal,
            finalMaxCombo: state.maxCombo,
            finalWrongKeys: nextWrong,
            finalMistakes: nextMistakes,
            finalHitChars: state.hitChars,
            finalSolidWords: state.solidWords,
            finalPeakDanger: 100,
          });
          return;
        }

        set({
          combo: 0,
          danger: nextDanger,
          peakDanger: nextPeakDanger,
          currentWordHadError: true,
          totalKeystrokes: nextTotal,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          wrongKeys: nextWrong,
          mistakeLog: nextMistakes,
          callouts: [
            ...state.callouts.slice(-3),
            {
              id: nextVfxId++,
              label: 'MISS!',
              x: 0.5,
              y: 0.36,
              tiltDeg: -6,
              isDanger: true,
              createdAt: Date.now(),
            },
          ],
        });
      }
      return;
    }

    const expectedChar = word[state.typedIndex];
    if (!expectedChar) return;

    if (char === expectedChar) {
      const nextCombo = state.combo + 1;
      const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
      const nextTypedIndex = state.typedIndex + 1;
      const isWordComplete = nextTypedIndex >= word.length;
      const hitLetterIdx = state.typedIndex;

      const letterPts = calculateLetterPoints(nextCombo);
      const wordBonus = isWordComplete
        ? calculateWordBonus(word.length, nextCombo)
        : 0;
      const pointsEarned = letterPts + wordBonus;
      const nextScore = state.score + pointsEarned;

      const nextDanger = updateDangerLevel(
        state.danger,
        isWordComplete ? 'word_clear' : 'hit',
        state.difficulty,
      );
      const nextHitChars = [...state.hitChars, char];
      const nextSolidWords =
        isWordComplete && !state.currentWordHadError
          ? [...state.solidWords, word]
          : state.solidWords;

      soundEngine.playKeyHit(nextCombo);
      if (isWordComplete) {
        soundEngine.playWordClear(nextCombo);
      }

      const screenPos = stageBridge?.onHitLetter(
        hitLetterIdx,
        char,
        nextCombo,
        isWordComplete,
      );

      const px = screenPos ? screenPos.screenX : 0.5;
      const py = screenPos ? screenPos.screenY : 0.44;
      const now = Date.now();

      const newPopup: ScorePopup = {
        id: nextVfxId++,
        points: pointsEarned,
        x: px,
        y: py,
        createdAt: now,
      };

      const newBurst: ImpactBurstEvent = {
        id: nextVfxId++,
        letter: char,
        x: px,
        y: py,
        isWordComplete,
        createdAt: now,
      };

      const calloutLabel = selectCallout(nextCombo, isWordComplete);
      const newCallouts = calloutLabel
        ? [
            ...state.callouts.slice(-3),
            {
              id: nextVfxId++,
              label: calloutLabel,
              x: isWordComplete ? (Math.random() > 0.5 ? 0.77 : 0.23) : px,
              y: isWordComplete ? 0.5 : py - 0.08,
              tiltDeg: Math.random() > 0.5 ? -8 : 8,
              createdAt: now,
            },
          ]
        : state.callouts;

      if (shouldTriggerFlashFrame(nextCombo, isWordComplete)) {
        if (flashTimeoutId !== null) window.clearTimeout(flashTimeoutId);
        set({ flashActive: true });
        flashTimeoutId = window.setTimeout(() => {
          set({ flashActive: false });
          flashTimeoutId = null;
        }, 85);
      }

      const totalCorrect = state.correctKeystrokes + 1;
      const totalKeys = state.totalKeystrokes + 1;

      if (isWordComplete) {
        const hasMoreWordsInSentence =
          state.gameMode === 'sentences' &&
          state.sentenceWordIndex + 1 < wordsInCurrentItem.length;

        if (hasMoreWordsInSentence) {
          stageBridge?.onHighlightTarget('SPACE', -1);
          set({
            typedIndex: 0,
            awaitingSpace: true,
            currentWordHadError: false,
            score: nextScore,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            danger: nextDanger,
            hitChars: nextHitChars,
            solidWords: nextSolidWords,
            totalKeystrokes: totalKeys,
            correctKeystrokes: totalCorrect,
            lastKeyAtMs: nowMs,
            startTimeMs,
            lastPressedKey: char,
            popups: [...state.popups.slice(-5), newPopup],
            callouts: newCallouts,
            impactBursts: [...state.impactBursts.slice(-4), newBurst],
          });
          return;
        }

        const nextSeqIdx = state.sequenceIndex + 1;
        const isLevelComplete = nextSeqIdx >= totalItems;

        if (isLevelComplete) {
          set({
            sequenceIndex: nextSeqIdx,
            typedIndex: 0,
            danger: nextDanger,
            popups: [...state.popups.slice(-5), newPopup],
            callouts: newCallouts,
            impactBursts: [...state.impactBursts.slice(-4), newBurst],
          });
          finalizeRun({
            failed: false,
            finalScore: nextScore,
            finalCorrect: totalCorrect,
            finalTotal: totalKeys,
            finalMaxCombo: nextMaxCombo,
            finalWrongKeys: state.wrongKeys,
            finalMistakes: state.mistakeLog,
            finalHitChars: nextHitChars,
            finalSolidWords: nextSolidWords,
            finalPeakDanger: state.peakDanger,
          });
          return;
        }

        const { word: nextWord } = getActiveWordFromSequence(
          state.activeSequence,
          state.gameMode,
          nextSeqIdx,
          0,
        );
        stageBridge?.onLoadWord(nextWord, false);

        set({
          sequenceIndex: nextSeqIdx,
          sentenceWordIndex: 0,
          typedIndex: 0,
          awaitingSpace: false,
          currentWordHadError: false,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          danger: nextDanger,
          hitChars: nextHitChars,
          solidWords: nextSolidWords,
          totalKeystrokes: totalKeys,
          correctKeystrokes: totalCorrect,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          popups: [...state.popups.slice(-5), newPopup],
          callouts: newCallouts,
          impactBursts: [...state.impactBursts.slice(-4), newBurst],
        });
      } else {
        set({
          typedIndex: nextTypedIndex,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          danger: nextDanger,
          hitChars: nextHitChars,
          totalKeystrokes: totalKeys,
          correctKeystrokes: totalCorrect,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          popups: [...state.popups.slice(-5), newPopup],
          callouts: newCallouts,
          impactBursts: [...state.impactBursts.slice(-4), newBurst],
        });
      }
    } else {
      const nextDanger = updateDangerLevel(state.danger, 'error', state.difficulty);
      const nextPeakDanger = Math.max(state.peakDanger, nextDanger);
      const nextWrong = {
        ...state.wrongKeys,
        [expectedChar]: (state.wrongKeys[expectedChar] ?? 0) + 1,
      };
      const nextMistakes: MistakeEvent[] = [
        ...state.mistakeLog,
        {
          expected: expectedChar,
          typed: isSpaceKey ? ' ' : char,
          word,
          reactionMs,
        },
      ];
      const nextTotal = state.totalKeystrokes + 1;

      soundEngine.playError();
      stageBridge?.onWrongKey(isSpaceKey ? 'SPACE' : char);

      if (dangerFlashTimeoutId !== null) window.clearTimeout(dangerFlashTimeoutId);
      set({ dangerFlash: true });
      dangerFlashTimeoutId = window.setTimeout(() => {
        set({ dangerFlash: false });
        dangerFlashTimeoutId = null;
      }, 420);

      if (nextDanger >= 100) {
        set({ danger: 100, peakDanger: 100 });
        finalizeRun({
          failed: true,
          finalScore: state.score,
          finalCorrect: state.correctKeystrokes,
          finalTotal: nextTotal,
          finalMaxCombo: state.maxCombo,
          finalWrongKeys: nextWrong,
          finalMistakes: nextMistakes,
          finalHitChars: state.hitChars,
          finalSolidWords: state.solidWords,
          finalPeakDanger: 100,
        });
        return;
      }

      set({
        combo: 0,
        danger: nextDanger,
        peakDanger: nextPeakDanger,
        currentWordHadError: true,
        totalKeystrokes: nextTotal,
        lastKeyAtMs: nowMs,
        startTimeMs,
        lastPressedKey: isSpaceKey ? 'SPC' : char,
        wrongKeys: nextWrong,
        mistakeLog: nextMistakes,
        callouts: [
          ...state.callouts.slice(-3),
          {
            id: nextVfxId++,
            label: 'MISS!',
            x: 0.5,
            y: 0.36,
            tiltDeg: Math.random() > 0.5 ? -7 : 7,
            isDanger: true,
            createdAt: Date.now(),
          },
        ],
      });
    }
  },

  pruneExpiredVfx: (nowMs) => {
    const { popups, callouts, impactBursts } = get();
    const nextPopups = popups.filter((p) => nowMs - p.createdAt < 950);
    const nextCallouts = callouts.filter((c) => nowMs - c.createdAt < 900);
    const nextBursts = impactBursts.filter((b) => nowMs - b.createdAt < 520);
    if (
      nextPopups.length !== popups.length ||
      nextCallouts.length !== callouts.length ||
      nextBursts.length !== impactBursts.length
    ) {
      set({
        popups: nextPopups,
        callouts: nextCallouts,
        impactBursts: nextBursts,
      });
    }
  },
}));

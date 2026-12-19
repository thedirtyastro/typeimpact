import { useEffect, useRef } from 'react';
import { StageScene } from './three/stageScene';
import { useGameStore } from './game/store';
import { GameplayHud } from './components/GameplayHud';
import { VfxOverlay } from './components/VfxOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { ResultsScreen } from './components/ResultsScreen';
import { PauseModal } from './components/PauseModal';
import { LevelsModal } from './components/LevelsModal';
import { soundEngine } from './audio/sfx';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<StageScene | null>(null);
  const flashActive = useGameStore((s) => s.flashActive);

  // Mount WebGL StageScene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const stage = new StageScene(mount);
    stageRef.current = stage;

    const store = useGameStore.getState();
    store.setStageBridge({
      onLoadWord: (word, instant) => stage.loadWord(word, instant),
      onHighlightTarget: (keyChar, letterIndex) =>
        stage.highlightTarget(keyChar, letterIndex),
      onHitLetter: (letterIndex, keyChar, combo, isWordComplete) =>
        stage.hitLetter(letterIndex, keyChar, combo, isWordComplete),
      onSpaceAdvance: (combo) => stage.spaceAdvance(combo),
      onWrongKey: (keyChar) => stage.wrongKey(keyChar),
      onClearWord: () => stage.clearWord(),
      onLevelCompleteCelebration: (failed) =>
        stage.celebrateLevelComplete(Boolean(failed)),
      onSetWorldTheme: (theme) => stage.setWorldTheme(theme),
      onSetShowKeyboard: (show) => stage.setShowKeyboard(show),
      onSetShowcaseMode: (active) => stage.setShowcaseMode(active),
      onSetWordVisible: (visible) => stage.setWordVisible(visible),
      onSetParticlesEnabled: (enabled) => stage.setParticlesEnabled(enabled),
      onSetScreenShakeEnabled: (enabled) => stage.setScreenShakeEnabled(enabled),
      onSetGraphicsQuality: (quality) => stage.setGraphicsQuality(quality),
      onSetKeyboardFx: (enabled) => stage.setKeyboardFxEnabled(enabled),
    });

    // Support ?autostart=1 for automated testing / instant play
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      useGameStore.getState().startGame(0);
    } else {
      document.body.dataset.state = useGameStore.getState().gameState;
    }

    stage.startLoop();

    if (import.meta.env.DEV) {
      // dev-only handle for automated visual checks
      (window as unknown as { __gameStore?: typeof useGameStore }).__gameStore = useGameStore;
    }

    return () => {
      useGameStore.getState().setStageBridge(null);
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  // Sync comic flash mode to 3D stage
  useEffect(() => {
    stageRef.current?.setFlashActive(flashActive);
  }, [flashActive]);

  // Global keyboard handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Prevent repeated browser key events from generating duplicate score events
      if (e.repeat) return;

      soundEngine.kickMusic();
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Do not process typing input when a text field is focused
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) return;

      const state = useGameStore.getState();

      if (state.showLevelsModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.closeLevelsModal();
        }
        return;
      }

      if (state.gameState === 'title') {
        if (e.key === 'Escape' && state.menuScreen !== 'home') {
          e.preventDefault();
          state.setMenuScreen(state.menuScreen === 'theme' ? 'mode' : 'home');
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (state.menuScreen === 'home') {
            state.setMenuScreen('mode');
          } else if (state.menuScreen === 'mode') {
            state.setMenuScreen('theme');
          } else if (state.menuScreen === 'theme') {
            state.startGame(state.levelIndex);
          } else {
            state.setMenuScreen('home');
          }
        }
        return;
      }

      if (state.gameState === 'playing') {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.pauseGame();
          return;
        }
        if (e.key === ' ' || /^[a-zA-Z0-9]$/.test(e.key)) {
          e.preventDefault();
          // Animate the physical key press on the 3D keyboard using KeyboardEvent.code
          stageRef.current?.pressKeyByCode(e.code, e.key);
          state.handleKeyInput(e.key);
        }
        return;
      }

      if (state.gameState === 'paused') {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.resumeGame();
        }
        return;
      }

      if (state.gameState === 'gameover') {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (state.resultsSnapshot?.failed) {
            state.restartLevel();
          } else {
            state.nextLevel();
          }
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          state.returnToTitle();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          state.restartLevel();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      // Release key animation on the 3D keyboard
      if (useGameStore.getState().gameState === 'playing') {
        stageRef.current?.releaseKeyByCode(e.code);
      }
    };

    const onPointer = () => soundEngine.kickMusic();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = useGameStore.getState();
    if (state.gameState !== 'playing' || state.showLevelsModal) return;
    const pickedChar = stageRef.current?.pickKeyAtClientPos(e.clientX, e.clientY);
    if (pickedChar) {
      state.handleKeyInput(pickedChar);
    }
  };

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        onPointerDown={handleCanvasPointerDown}
        className="fixed inset-0 z-0"
        aria-label="3D Typing Stage"
      />

      {/* Synchronized 2D VFX popups, starbursts, danger zone, and callouts */}
      <VfxOverlay />

      {/* Minimal perimeter HUD */}
      <GameplayHud />

      {/* Screen overlays */}
      <TitleOverlay />
      <ResultsScreen />
      <PauseModal />
      <LevelsModal />
    </main>
  );
}

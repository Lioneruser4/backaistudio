import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LobbyScreen } from './components/LobbyScreen';
import { SettingsModal } from './components/SettingsModal';
import { TouchControls } from './components/TouchControls';
import { BackroomsEngine } from './game/BackroomsEngine';
import {
  enterFullscreenLandscape,
  exitFullscreenMode,
  isTouchCapable,
} from './game/fullscreen';
import {
  loadControlSettings,
  loadRoomConfig,
  saveControlSettings,
  saveRoomConfig,
} from './game/presets';
import { ControlSettings, HudState, RoomConfig } from './types/game';

function createInitialHud(room: RoomConfig): HudState {
  return {
    timeLeft: room.durationSeconds,
    durationSeconds: room.durationSeconds,
    health: room.maxHealth,
    maxHealth: room.maxHealth,
    stamina: 100,
    battery: 100,
    flashlightOn: room.flashlightEnabled,
    isCrouching: false,
    isSprinting: false,
    noiseLevel: 0,
    monsterState: 'patrol',
    monsterDistance: 25,
    hiddenFromSight: false,
    activeAlert: null,
    damageFlash: 0,
    aliveBots: room.botSurvivors,
    totalBots: room.botSurvivors,
    playerStatus: 'playing',
    deathCause: '',
    pointerLocked: false,
    stats: {
      timeSurvived: 0,
      timesHidden: 0,
      closeCalls: 0,
      distanceTraveled: 0,
      hitsTaken: 0,
    },
  };
}

export default function App() {
  const [screen, setScreen] = useState<'lobby' | 'playing'>('lobby');
  const [matchKey, setMatchKey] = useState(0);
  const [roomConfig, setRoomConfig] = useState<RoomConfig>(() => loadRoomConfig());
  const [settings, setSettings] = useState<ControlSettings>(() => loadControlSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hud, setHud] = useState<HudState>(() => createInitialHud(loadRoomConfig()));

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BackroomsEngine | null>(null);
  const touchCapable = isTouchCapable();

  const showTouchControls =
    settings.controlMode === 'mobile' ||
    settings.controlMode === 'hybrid' ||
    (settings.controlMode === 'auto' && touchCapable);

  // Sync fullscreen status listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ESC / P pause key during gameplay
  useEffect(() => {
    if (screen !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP') {
        setPaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const handleRoomChange = (next: RoomConfig) => {
    setRoomConfig(next);
    saveRoomConfig(next);
  };

  const handleSettingsChange = (next: ControlSettings) => {
    setSettings(next);
    saveControlSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void exitFullscreenMode();
    } else {
      void enterFullscreenLandscape();
    }
  }, []);

  const handleStartGame = () => {
    setHud(createInitialHud(roomConfig));
    setPaused(false);
    setSettingsOpen(false);
    setScreen('playing');
    setMatchKey((k) => k + 1);
    if (touchCapable && !document.fullscreenElement) {
      void enterFullscreenLandscape();
    }
  };

  const handleRestart = () => {
    setHud(createInitialHud(roomConfig));
    setPaused(false);
    setSettingsOpen(false);
    setMatchKey((k) => k + 1);
  };

  const handleBackToLobby = () => {
    setPaused(false);
    setSettingsOpen(false);
    setScreen('lobby');
  };

  // Mount Three.js engine cleanly into isolated canvasMountRef
  useEffect(() => {
    if (screen !== 'playing' || !canvasMountRef.current) return;

    const engine = new BackroomsEngine(
      canvasMountRef.current,
      roomConfig,
      settings,
      (nextHud) => setHud(nextHud),
    );
    engine.unlockAudio();
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, matchKey]);

  // Keep engine pause state synced with UI pause / settings modal
  useEffect(() => {
    engineRef.current?.setPaused(paused || settingsOpen);
  }, [paused, settingsOpen]);

  return (
    <div className="relative h-[100dvh] w-[100dvw] overflow-hidden bg-[#0b0b08]">
      {screen === 'lobby' && (
        <LobbyScreen
          roomConfig={roomConfig}
          settings={settings}
          isFullscreen={isFullscreen}
          onRoomChange={handleRoomChange}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleFullscreen={handleToggleFullscreen}
          onStartGame={handleStartGame}
        />
      )}

      {screen === 'playing' && (
        <>
          {/* Isolated WebGL Canvas Container */}
          <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

          {/* Semantic HUD Overlay */}
          <GameHud
            hud={hud}
            settings={settings}
            showTouchControls={showTouchControls}
            isFullscreen={isFullscreen}
            isPaused={paused}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
            onTogglePause={() => setPaused((p) => !p)}
            onRequestLock={() => {
              engineRef.current?.unlockAudio();
              engineRef.current?.requestPointerLock();
            }}
            onRestart={handleRestart}
            onBackToLobby={handleBackToLobby}
          />

          {/* Customizable Mobile / Hybrid Touch Controls */}
          {showTouchControls && !paused && !settingsOpen && hud.playerStatus === 'playing' && (
            <TouchControls
              settings={settings}
              isCrouching={hud.isCrouching}
              isSprinting={hud.isSprinting}
              flashlightOn={hud.flashlightOn}
              flashlightEnabled={roomConfig.flashlightEnabled}
              onJoystickMove={(x, y) => {
                engineRef.current?.unlockAudio();
                engineRef.current?.setTouchInput({ joyX: x, joyY: y });
              }}
              onLookDelta={(dx, dy) => {
                engineRef.current?.applyTouchLook(dx, dy);
              }}
              onSprintChange={(sprint) => {
                engineRef.current?.setTouchInput({ sprint });
              }}
              onToggleCrouch={() => {
                engineRef.current?.unlockAudio();
                engineRef.current?.toggleCrouch();
              }}
              onToggleFlashlight={() => {
                engineRef.current?.unlockAudio();
                engineRef.current?.toggleFlashlight();
              }}
            />
          )}
        </>
      )}

      {/* Control & Sensitivity Settings Modal (accessible from both Lobby and In-Game) */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

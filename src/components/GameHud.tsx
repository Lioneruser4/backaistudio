import React from 'react';
import {
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Settings,
  Volume2,
} from 'lucide-react';
import { ControlSettings, HudState } from '../types/game';

interface GameHudProps {
  hud: HudState;
  settings: ControlSettings;
  showTouchControls: boolean;
  isFullscreen: boolean;
  isPaused: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onTogglePause: () => void;
  onRequestLock: () => void;
  onRestart: () => void;
  onBackToLobby: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  showTouchControls,
  isFullscreen,
  isPaused,
  onToggleFullscreen,
  onOpenSettings,
  onTogglePause,
  onRequestLock,
  onRestart,
  onBackToLobby,
}) => {
  const monsterProx = Math.max(0, Math.min(1, 1 - hud.monsterDistance / 13));
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none overflow-hidden">
      {/* Subtle VHS Scanlines */}
      <div className="vhs-scanlines pointer-events-none absolute inset-0 opacity-45" />

      {/* Damage & Proximity Crimson Vignette */}
      <div
        style={{
          opacity: Math.min(0.85, hud.damageFlash * 0.72 + monsterProx * 0.25),
          background:
            'radial-gradient(circle at center, transparent 42%, rgba(155, 16, 16, 0.72) 100%)',
        }}
        className="pointer-events-none absolute inset-0 transition-opacity duration-100"
      />

      {/* Top Bar: REC + Countdown Timer (Left) & Actions (Right) */}
      <div className="relative flex items-start justify-between px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-black/65 px-3.5 py-2">
            <span className="font-mono-tabular text-xs font-bold tracking-wider text-red-400">
              REC
            </span>
            <span className="h-3.5 w-px bg-white/20" />
            <span className="font-mono-tabular text-lg font-bold text-[#f4eed6]">
              {formatClock(hud.timeLeft)}
            </span>
            {hud.totalBots > 0 && (
              <>
                <span className="h-3.5 w-px bg-white/20" />
                <span className="text-xs font-medium text-[#cfc8ae]">
                  Ekip: {hud.aliveBots + 1}/{hud.totalBots + 1}
                </span>
              </>
            )}
          </div>

          {hud.hiddenFromSight && hud.playerStatus === 'playing' && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200">
              <EyeOff className="h-3.5 w-3.5" />
              <span>Yerde Oturuş — Canavar Seni Göremez</span>
            </div>
          )}
        </div>

        {/* Top-Right Fullscreen & Settings / Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Tam Ekran (Yatay)"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-black/65 px-3 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-black/85"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Çık' : 'Tam Ekran'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Kontrol ve Hassasiyet Ayarları"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-black/65 px-3 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-black/85"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Ayarlar</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            title="Duraklat"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/15 bg-black/65 px-2.5 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-black/85"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Transient Alert Banner */}
      {hud.activeAlert && (
        <div className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 rounded-lg border border-red-400/40 bg-black/80 px-4 py-2 text-center text-xs font-bold tracking-wide text-[#ffd9d9] sm:text-sm">
          {hud.activeAlert}
        </div>
      )}

      {/* Center Crosshair */}
      {hud.playerStatus === 'playing' && !isPaused && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="h-1.5 w-1.5 rounded-full bg-[#f5eed4]/75 shadow-sm" />
        </div>
      )}

      {/* PC Pointer-Lock Hint */}
      {!showTouchControls &&
        !hud.pointerLocked &&
        !isPaused &&
        hud.playerStatus === 'playing' && (
          <div className="pointer-events-auto absolute left-1/2 top-1/2 mt-6 -translate-x-1/2">
            <button
              type="button"
              onClick={onRequestLock}
              className="rounded-lg border border-[#d4b84a]/45 bg-black/80 px-4 py-2 text-xs font-semibold text-[#f2ebd4] transition-colors hover:bg-[#d4b84a] hover:text-black"
            >
              Fareyi Kilitlemek İçin Tıkla · WASD: Yürü · Shift: Koş · C: Yere Otur · F: Fener
            </button>
          </div>
        )}

      {/* Vitals Strip: Top-Center on Touch devices (so thumbs stay free), Bottom-Left on PC */}
      <div
        className={`pointer-events-none absolute ${
          showTouchControls
            ? 'left-1/2 top-14 -translate-x-1/2 sm:top-4'
            : 'bottom-5 left-5'
        } flex items-center gap-3 rounded-lg border border-white/15 bg-black/70 px-3.5 py-2.5 text-xs`}
      >
        <div className="w-24 sm:w-28">
          <div className="mb-1 flex justify-between text-[11px] font-semibold">
            <span className="text-[#cfc8ae]">CAN</span>
            <span className="font-mono-tabular text-white">{hud.health}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${healthPct}%` }}
              className={`h-full transition-all duration-150 ${
                healthPct > 50 ? 'bg-emerald-400' : healthPct > 25 ? 'bg-amber-400' : 'bg-red-500'
              }`}
            />
          </div>
        </div>

        <div className="w-20 sm:w-24">
          <div className="mb-1 flex justify-between text-[11px] font-semibold">
            <span className="text-[#cfc8ae]">KONDİSYON</span>
            <span className="font-mono-tabular text-white">{hud.stamina}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${hud.stamina}%` }}
              className="h-full bg-[#d4b84a] transition-all duration-100"
            />
          </div>
        </div>

        <div className="hidden w-20 sm:block">
          <div className="mb-1 flex justify-between text-[11px] font-semibold">
            <span className="text-[#cfc8ae]">FENER</span>
            <span className="font-mono-tabular text-white">{hud.battery}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${hud.battery}%` }}
              className="h-full bg-sky-300 transition-all duration-150"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 border-l border-white/15 pl-2.5">
          <Volume2
            className={`h-3.5 w-3.5 ${
              hud.noiseLevel > 0.6
                ? 'text-red-400'
                : hud.noiseLevel > 0.1
                ? 'text-amber-300'
                : 'text-emerald-400'
            }`}
          />
          <span className="font-mono-tabular text-[11px] font-semibold text-[#e6dfc5]">
            {hud.isCrouching ? 'SESSİZ' : hud.noiseLevel > 0.6 ? 'YÜKSEK SES' : hud.noiseLevel > 0.1 ? 'ADIM' : 'DURGUN'}
          </span>
        </div>
      </div>

      {/* Pause Overlay */}
      {isPaused && hud.playerStatus === 'playing' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#d4b84a]/30 bg-[#13120d] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#f3ecd5]">Oyun Duraklatıldı</h2>
            <p className="mt-1.5 text-xs text-[#b5ae96]">
              Hassasiyet, joystick veya ses ayarlarını değiştirebilirsin.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="min-h-[44px] rounded-lg bg-[#d4b84a] px-4 py-2.5 text-sm font-bold text-[#12110c] hover:bg-[#e5ca5e]"
              >
                Devam Et
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[44px] rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#ebe6d0] hover:bg-white/10"
              >
                Kontrol ve Hassasiyet Ayarları
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[44px] rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#ebe6d0] hover:bg-white/10"
              >
                Odayı Yeniden Başlat
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="min-h-[44px] rounded-lg border border-red-400/30 bg-red-950/40 px-4 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-900/50"
              >
                Lobiye Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Death or Victory Result Screen */}
      {(hud.playerStatus === 'dead' || hud.playerStatus === 'escaped') && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#d4b84a]/35 bg-[#12110c] p-6 shadow-2xl">
            <div className="text-center">
              <span
                className={`text-xs font-bold tracking-widest ${
                  hud.playerStatus === 'escaped' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {hud.playerStatus === 'escaped' ? 'HAYATTA KALMA TAMAMLANDI' : 'KAYIT SONLANDI'}
              </span>
              <h2 className="font-display mt-1 text-3xl font-bold text-[#f5eed6]">
                {hud.playerStatus === 'escaped' ? 'Level 0\'dan Kurtuldun!' : 'Canavar Seni Yakaladı'}
              </h2>
              <p className="mt-2 text-sm text-[#bfb89f]">
                {hud.playerStatus === 'escaped'
                  ? 'Belirlenen sürenin tamamında koridorlarda hayatta kalmayı başardın.'
                  : hud.deathCause || 'Backrooms karanlığında yere düştün.'}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-white/10 bg-black/40 p-4 text-xs">
              <div>
                <div className="text-[#9e9780]">Hayatta Kalma</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#f2ebd4]">
                  {formatClock(hud.stats.timeSurvived)}
                </div>
              </div>
              <div>
                <div className="text-[#9e9780]">Yerde Gizlenme</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-emerald-300">
                  {hud.stats.timesHidden} kez
                </div>
              </div>
              <div>
                <div className="text-[#9e9780]">Kıl Payı Kaçış</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#d4b84a]">
                  {hud.stats.closeCalls} kez
                </div>
              </div>
              <div>
                <div className="text-[#9e9780]">Kat Edilen Yol</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#f2ebd4]">
                  {hud.stats.distanceTraveled} m
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onRestart}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#d4b84a] px-4 py-2.5 text-sm font-bold text-[#12110c] hover:bg-[#e5ca5e]"
              >
                <RotateCcw className="h-4 w-4" />
                Tekrar Oyna
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="min-h-[44px] flex-1 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#ebe6d0] hover:bg-white/10"
              >
                Lobiye Dön
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

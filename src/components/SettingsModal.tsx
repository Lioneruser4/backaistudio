import React from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import { DEFAULT_CONTROL_SETTINGS } from '../game/presets';
import {
  ControlMode,
  ControlSettings,
  GraphicsQuality,
  JoystickType,
  TouchLayout,
} from '../types/game';

interface SettingsModalProps {
  settings: ControlSettings;
  onChange: (next: ControlSettings) => void;
  onClose: () => void;
  title?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
  title = 'Kontrol ve Sistem Ayarları',
}) => {
  const update = <K extends keyof ControlSettings>(key: K, val: ControlSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#d4b84a]/25 bg-[#12110c] text-[#ebe6d0] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-[#d4b84a]" />
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f2ebd4]">
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_CONTROL_SETTINGS })}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#cfc8ae] transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sıfırla
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d4b84a] px-4 py-1.5 text-xs font-bold text-[#11100a] transition-colors hover:bg-[#e3c85c] whitespace-nowrap shrink-0"
            >
              <X className="h-4 w-4" />
              Kapat
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="custom-scroll grid grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          {/* Column 1: Input & Sensitivity */}
          <div className="space-y-4">
            <h3 className="font-display text-sm font-semibold text-[#d4b84a]">
              Kontrol Modu ve Hassasiyet
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#b9b29a]">
                Aktif Kontrol Modu
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-black/40 p-1">
                {(
                  [
                    ['auto', 'Otomatik'],
                    ['pc', 'PC (Fare)'],
                    ['mobile', 'Dokunmatik'],
                    ['hybrid', 'Hibrit (İkisi)'],
                  ] as Array<[ControlMode, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => update('controlMode', val)}
                    className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      settings.controlMode === val
                        ? 'bg-[#d4b84a] text-[#12110c]'
                        : 'text-[#cfc8ae] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[#cfc8ae]">PC Fare Hassasiyeti</span>
                <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                  {settings.mouseSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.05}
                value={settings.mouseSensitivity}
                onChange={(e) => update('mouseSensitivity', parseFloat(e.target.value))}
                className="w-full accent-[#d4b84a]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[#cfc8ae]">Dokunmatik Bakış Hassasiyeti</span>
                <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                  {settings.touchLookSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3.0}
                step={0.05}
                value={settings.touchLookSensitivity}
                onChange={(e) => update('touchLookSensitivity', parseFloat(e.target.value))}
                className="w-full accent-[#d4b84a]"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#ebe6d0]">
                Y Eksenini Ters Çevir (Invert Y)
              </span>
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={(e) => update('invertY', e.target.checked)}
                className="h-4 w-4 accent-[#d4b84a]"
              />
            </label>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[#cfc8ae]">Görüş Açısı (FOV)</span>
                <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                  {settings.fov}°
                </span>
              </div>
              <input
                type="range"
                min={65}
                max={105}
                step={1}
                value={settings.fov}
                onChange={(e) => update('fov', parseInt(e.target.value, 10))}
                className="w-full accent-[#d4b84a]"
              />
            </div>
          </div>

          {/* Column 2: Touch Joystick, Buttons, Audio & Graphics */}
          <div className="space-y-4">
            <h3 className="font-display text-sm font-semibold text-[#d4b84a]">
              Joystick, Butonlar ve Performans
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#b9b29a]">
                  Joystick Tipi
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/40 p-1">
                  {(
                    [
                      ['floating', 'Dinamik'],
                      ['fixed', 'Sabit'],
                    ] as Array<[JoystickType, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => update('joystickType', val)}
                      className={`min-h-[34px] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                        settings.joystickType === val
                          ? 'bg-[#d4b84a] text-[#12110c]'
                          : 'text-[#cfc8ae] hover:bg-white/5'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#b9b29a]">
                  El Düzeni
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/40 p-1">
                  {(
                    [
                      ['left_joy', 'Sol Joy'],
                      ['right_joy', 'Sağ Joy'],
                    ] as Array<[TouchLayout, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => update('touchLayout', val)}
                      className={`min-h-[34px] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                        settings.touchLayout === val
                          ? 'bg-[#d4b84a] text-[#12110c]'
                          : 'text-[#cfc8ae] hover:bg-white/5'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[#cfc8ae]">Joystick Boyutu</span>
                <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                  {settings.joystickSize} px
                </span>
              </div>
              <input
                type="range"
                min={92}
                max={164}
                step={4}
                value={settings.joystickSize}
                onChange={(e) => update('joystickSize', parseInt(e.target.value, 10))}
                className="w-full accent-[#d4b84a]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#cfc8ae]">Buton Boyutu</span>
                  <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                    {settings.buttonScale.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={settings.buttonScale}
                  onChange={(e) => update('buttonScale', parseFloat(e.target.value))}
                  className="w-full accent-[#d4b84a]"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#cfc8ae]">Buton Opaklığı</span>
                  <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                    {Math.round(settings.buttonOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  value={settings.buttonOpacity}
                  onChange={(e) => update('buttonOpacity', parseFloat(e.target.value))}
                  className="w-full accent-[#d4b84a]"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[#cfc8ae]">Ana Ses Seviyesi</span>
                <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => update('masterVolume', parseFloat(e.target.value))}
                className="w-full accent-[#d4b84a]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#b9b29a]">
                Grafik Kalitesi
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                {(
                  [
                    ['low', 'Akıcı (Düşük)'],
                    ['medium', 'Dengeli'],
                    ['high', 'Yüksek'],
                  ] as Array<[GraphicsQuality, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => update('graphicsQuality', val)}
                    className={`min-h-[36px] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                      settings.graphicsQuality === val
                        ? 'bg-[#d4b84a] text-[#12110c]'
                        : 'text-[#cfc8ae] hover:bg-white/5'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

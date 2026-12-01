import React, { useRef, useState } from 'react';
import { Flashlight, Footprints, ArrowDownToLine } from 'lucide-react';
import { ControlSettings } from '../types/game';

interface TouchControlsProps {
  settings: ControlSettings;
  isCrouching: boolean;
  isSprinting: boolean;
  flashlightOn: boolean;
  flashlightEnabled: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onSprintChange: (sprinting: boolean) => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  settings,
  isCrouching,
  isSprinting,
  flashlightOn,
  flashlightEnabled,
  onJoystickMove,
  onLookDelta,
  onSprintChange,
  onToggleCrouch,
  onToggleFlashlight,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);

  const radius = settings.joystickSize / 2;
  const maxTravel = radius * 0.72;
  const isLeftJoy = settings.touchLayout === 'left_joy';

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;

    const rect = e.currentTarget.getBoundingClientRect();
    if (settings.joystickType === 'floating') {
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      joyOrigin.current = { x: e.clientX, y: e.clientY };
      setFloatingCenter({ x: cx, y: cy });
      setKnobOffset({ x: 0, y: 0 });
    } else {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      joyOrigin.current = { x: cx, y: cy };
      updateJoystickFromPointer(e.clientX, e.clientY);
    }
  };

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxTravel);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    setKnobOffset({ x: ox, y: oy });
    const normX = ox / maxTravel;
    const normY = -oy / maxTravel; // up is positive forward
    onJoystickMove(normX, normY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setFloatingCenter(null);
    onJoystickMove(0, 0);
  };

  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const btnStyle: React.CSSProperties = {
    transform: `scale(${settings.buttonScale})`,
    opacity: settings.buttonOpacity,
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none touch-none">
      {/* Full-half Look Touch Pad */}
      <div
        onPointerDown={handleLookPointerDown}
        onPointerMove={handleLookPointerMove}
        onPointerUp={handleLookPointerUp}
        onPointerCancel={handleLookPointerUp}
        className={`pointer-events-auto absolute top-0 bottom-0 w-1/2 ${
          isLeftJoy ? 'right-0' : 'left-0'
        }`}
      />

      {/* Joystick Zone */}
      <div
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerUp}
        onPointerCancel={handleJoyPointerUp}
        className={`pointer-events-auto absolute bottom-0 top-16 w-[44%] ${
          isLeftJoy ? 'left-0' : 'right-0'
        }`}
      >
        {settings.joystickType === 'fixed' && (
          <div
            style={{
              width: settings.joystickSize,
              height: settings.joystickSize,
              opacity: settings.buttonOpacity,
            }}
            className={`absolute bottom-7 rounded-full border-2 border-[#d4b84a]/45 bg-black/45 ${
              isLeftJoy ? 'left-7' : 'right-7'
            }`}
          >
            <div
              style={{
                width: settings.joystickSize * 0.42,
                height: settings.joystickSize * 0.42,
                transform: `translate(calc(-50% + ${knobOffset.x}px), calc(-50% + ${knobOffset.y}px))`,
              }}
              className="absolute left-1/2 top-1/2 rounded-full border border-[#f5e6a8]/60 bg-[#d4b84a]/75 shadow-lg"
            />
          </div>
        )}

        {settings.joystickType === 'floating' && (
          <div
            style={{
              width: settings.joystickSize,
              height: settings.joystickSize,
              opacity: floatingCenter ? Math.min(1, settings.buttonOpacity + 0.15) : settings.buttonOpacity * 0.55,
              left: floatingCenter ? floatingCenter.x - radius : isLeftJoy ? 28 : undefined,
              right: floatingCenter ? undefined : !isLeftJoy ? 28 : undefined,
              top: floatingCenter ? floatingCenter.y - radius : undefined,
              bottom: floatingCenter ? undefined : 28,
            }}
            className="absolute rounded-full border-2 border-[#d4b84a]/50 bg-black/40"
          >
            <div
              style={{
                width: settings.joystickSize * 0.42,
                height: settings.joystickSize * 0.42,
                transform: `translate(calc(-50% + ${knobOffset.x}px), calc(-50% + ${knobOffset.y}px))`,
              }}
              className="absolute left-1/2 top-1/2 rounded-full border border-[#f5e6a8]/70 bg-[#d4b84a]/80"
            />
          </div>
        )}
      </div>

      {/* Action Buttons Cluster */}
      <div
        className={`pointer-events-none absolute bottom-6 flex flex-col items-end gap-3.5 ${
          isLeftJoy ? 'right-6' : 'left-6 items-start'
        }`}
      >
        <div className="flex items-center gap-3.5">
          {flashlightEnabled && (
            <button
              type="button"
              style={btnStyle}
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleFlashlight();
              }}
              className={`pointer-events-auto flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-bold transition-colors ${
                flashlightOn
                  ? 'border-[#d4b84a] bg-[#d4b84a]/30 text-[#fff3bd]'
                  : 'border-white/25 bg-black/60 text-[#d8d1b8]'
              }`}
            >
              <Flashlight className="h-5 w-5" />
              <span>FENER</span>
            </button>
          )}

          <button
            type="button"
            style={btnStyle}
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleCrouch();
            }}
            className={`pointer-events-auto flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
              isCrouching
                ? 'border-emerald-400 bg-emerald-900/70 text-emerald-100'
                : 'border-white/30 bg-black/65 text-[#ebe6d0]'
            }`}
          >
            <ArrowDownToLine className="h-5 w-5" />
            <span>{isCrouching ? 'GİZLİ' : 'OTUR'}</span>
          </button>
        </div>

        <button
          type="button"
          style={btnStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSprintChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onSprintChange(false);
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            onSprintChange(false);
          }}
          className={`pointer-events-auto flex h-16 w-24 flex-col items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
            isSprinting
              ? 'border-[#e59a3a] bg-[#e59a3a]/40 text-white'
              : 'border-white/30 bg-black/65 text-[#ebe6d0]'
          }`}
        >
          <Footprints className="h-5 w-5" />
          <span>KOŞ</span>
        </button>
      </div>
    </div>
  );
};

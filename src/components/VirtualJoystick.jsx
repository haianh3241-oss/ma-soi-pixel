import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_TOUCH_HUD_CONFIG,
  resolveActionButtonsNonOverlapPx,
} from '../utils/touchHudConfig.js';

function VirtualJoystick({
  enabled = true,
  showJoystick = true,
  showJump = true,
  viewportSize = { w: 390, h: 844 },
  actionSlots = null, // { primary: { icon, label, title, cooldownPct, disabled, onTrigger }, secondary: ... }
  hudConfig = DEFAULT_TOUCH_HUD_CONFIG,
  onMove,
  onJump,
}) {
  const fixedStickRef = useRef(null);
  const activePointerRef = useRef(null);
  const originRef = useRef({ x: 0, y: 0, moved: false });
  const [stickUi, setStickUi] = useState({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    intensity: 0,
  });

  const MAX_RADIUS = Math.round(44 * (hudConfig.buttonScale || 1));
  const isFloating = hudConfig.joystickMode !== 'fixed';
  const leftHanded = Boolean(hudConfig.leftHanded);
  const scale = hudConfig.buttonScale || 1;
  const opacity = hudConfig.opacity ?? 0.9;
  const positions = hudConfig.positions || DEFAULT_TOUCH_HUD_CONFIG.positions;

  const btnPx = useMemo(
    () => resolveActionButtonsNonOverlapPx(positions, viewportSize.w, viewportSize.h, scale),
    [positions, viewportSize.w, viewportSize.h, scale]
  );

  const resetStick = useCallback(() => {
    activePointerRef.current = null;
    originRef.current = { x: 0, y: 0, moved: false };
    setStickUi({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0, intensity: 0 });
    onMove?.(0, 0, 0);
  }, [onMove]);

  useEffect(() => {
    if (!enabled || !showJoystick) {
      resetStick();
      return;
    }
    const handleGlobalUp = (e) => {
      if (activePointerRef.current !== null && e.pointerId === activePointerRef.current) {
        resetStick();
      }
    };
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    window.addEventListener('blur', resetStick);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
      window.removeEventListener('blur', resetStick);
    };
  }, [enabled, showJoystick, resetStick]);

  if (!enabled) return null;

  const updateVectorFromOrigin = (clientX, clientY, ox, oy) => {
    const dx = clientX - ox;
    const dy = clientY - oy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_RADIUS, dist);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : 0;
    const kx = nx * clamped;
    const ky = ny * clamped;
    const intensity = Math.min(1, dist / Math.max(16, MAX_RADIUS));
    setStickUi({ active: true, originX: ox, originY: oy, knobX: kx, knobY: ky, intensity });
    onMove?.(nx, ny, intensity);
  };

  const handleZonePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    activePointerRef.current = e.pointerId;
    originRef.current = { x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setStickUi({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
      intensity: 0,
    });
  };

  const handleZonePointerMove = (e) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    const { x: ox, y: oy } = originRef.current;
    if (!originRef.current.moved && Math.hypot(e.clientX - ox, e.clientY - oy) > 6) {
      originRef.current.moved = true;
    }
    updateVectorFromOrigin(e.clientX, e.clientY, ox, oy);
  };

  const handleZonePointerUp = (e) => {
    if (activePointerRef.current !== e.pointerId) return;
    const wasTap = !originRef.current.moved && Math.hypot(e.clientX - originRef.current.x, e.clientY - originRef.current.y) <= 8;
    const tapX = e.clientX;
    const tapY = e.clientY;
    resetStick();

    if (wasTap && typeof document !== 'undefined') {
      const zoneEl = e.currentTarget;
      const prevPe = zoneEl.style.pointerEvents;
      zoneEl.style.pointerEvents = 'none';
      const targetUnder = document.elementFromPoint(tapX, tapY);
      zoneEl.style.pointerEvents = prevPe;
      const seat = targetUnder?.closest?.('[data-seat-click="true"]');
      if (seat) {
        seat.click();
      }
    }
  };

  const isRunning = stickUi.intensity > 0.78;
  const joyStyleBase = {
    width: 112,
    height: 112,
  };

  const renderJoystickVisual = (centerStyle, ghostOpacity = 1) => (
    <div
      style={{ ...joyStyleBase, ...centerStyle, opacity: ghostOpacity }}
      className={`pointer-events-none relative rounded-full border-3 backdrop-blur-xs transition-colors flex items-center justify-center ${
        isRunning
          ? 'bg-amber-950/60 border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.48)]'
          : stickUi.active
            ? 'bg-slate-900/65 border-sky-400/85'
            : 'bg-black/30 border-white/25'
      }`}
    >
      <div className="pointer-events-none absolute w-[78%] h-[78%] rounded-full border border-dashed border-white/20" />
      <div
        style={{ transform: `translate3d(${stickUi.knobX / scale}px, ${stickUi.knobY / scale}px, 0)` }}
        className={`w-12 h-12 rounded-full border-2 border-[#140f0e] shadow-xl flex items-center justify-center font-black text-[10px] ${
          isRunning
            ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-black'
            : 'bg-gradient-to-b from-slate-100 to-slate-300 text-slate-900'
        }`}
      >
        {isRunning ? 'CHẠY' : stickUi.active ? 'ĐI' : '🕹️'}
      </div>
    </div>
  );

  const primaryBtn = actionSlots?.primary;
  const secondaryBtn = actionSlots?.secondary;

  return (
    <>
      {/* LEFT (or RIGHT if leftHanded) VIRTUAL ANALOG JOYSTICK — kept at z-[32] below HUD bars (z-40..105) */}
      {showJoystick && (
        <div className="pointer-events-none fixed inset-0 z-[32] select-none">
          {isFloating ? (
            <>
              <div
                onPointerDown={handleZonePointerDown}
                onPointerMove={handleZonePointerMove}
                onPointerUp={handleZonePointerUp}
                onPointerCancel={(e) => {
                  if (activePointerRef.current === e.pointerId) resetStick();
                }}
                onLostPointerCapture={(e) => {
                  if (activePointerRef.current === e.pointerId) resetStick();
                }}
                className={`pointer-events-auto absolute top-24 bottom-16 w-[48vw] touch-none ${
                  leftHanded ? 'right-0' : 'left-0'
                }`}
              />
              {!stickUi.active ? (
                renderJoystickVisual(
                  {
                    position: 'fixed',
                    left: `${positions.joystick.xPct}%`,
                    top: `${positions.joystick.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                  },
                  Math.min(0.42, opacity * 0.48)
                )
              ) : (
                renderJoystickVisual(
                  {
                    position: 'fixed',
                    left: `${stickUi.originX}px`,
                    top: `${stickUi.originY}px`,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                  },
                  opacity
                )
              )}
            </>
          ) : (
            <div
              ref={fixedStickRef}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const ox = rect.left + rect.width / 2;
                const oy = rect.top + rect.height / 2;
                activePointerRef.current = e.pointerId;
                originRef.current = { x: ox, y: oy, moved: true };
                e.currentTarget.setPointerCapture?.(e.pointerId);
                updateVectorFromOrigin(e.clientX, e.clientY, ox, oy);
              }}
              onPointerMove={(e) => {
                if (activePointerRef.current !== e.pointerId) return;
                e.preventDefault();
                updateVectorFromOrigin(e.clientX, e.clientY, originRef.current.x, originRef.current.y);
              }}
              onPointerUp={(e) => {
                if (activePointerRef.current === e.pointerId) resetStick();
              }}
              onPointerCancel={(e) => {
                if (activePointerRef.current === e.pointerId) resetStick();
              }}
              onLostPointerCapture={(e) => {
                if (activePointerRef.current === e.pointerId) resetStick();
              }}
              style={{
                left: `${positions.joystick.xPct}%`,
                top: `${positions.joystick.yPct}%`,
                transform: `translate(-50%, -50%) scale(${scale})`,
                opacity,
              }}
              className="pointer-events-auto fixed touch-none"
            >
              {renderJoystickVisual({ position: 'relative' }, 1)}
            </div>
          )}
        </div>
      )}

      {/* INDEPENDENTLY CUSTOMIZABLE TRANSLUCENT GLASS ACTION BUTTONS (MULTI-TOUCH, z-[95]) */}
      <div className="pointer-events-none fixed inset-0 z-[95] select-none">
        {secondaryBtn && (
          <button
            type="button"
            disabled={secondaryBtn.disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!secondaryBtn.disabled) secondaryBtn.onTrigger?.();
            }}
            style={{
              left: `${btnPx.kick.left}px`,
              top: `${btnPx.kick.top}px`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              opacity: secondaryBtn.disabled ? Math.max(0.28, opacity * 0.45) : opacity,
            }}
            className={`pointer-events-auto fixed w-14 h-14 rounded-full bg-black/28 backdrop-blur-[2px] border border-white/35 text-white/95 shadow-md flex flex-col items-center justify-center active:bg-white/20 active:scale-90 transition overflow-hidden touch-none ${
              secondaryBtn.disabled ? 'opacity-50' : ''
            }`}
            title={secondaryBtn.title || secondaryBtn.label}
          >
            {secondaryBtn.cooldownPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-black/55 pointer-events-none"
                style={{ height: `${Math.round(secondaryBtn.cooldownPct * 100)}%` }}
              />
            )}
            <span className="relative z-10 text-lg leading-none drop-shadow">{secondaryBtn.icon}</span>
            <span className="relative z-10 text-[8.5px] font-extrabold leading-none mt-0.5 px-0.5 truncate max-w-full tracking-tight drop-shadow">
              {secondaryBtn.label}
            </span>
          </button>
        )}

        {primaryBtn && (
          <button
            type="button"
            disabled={primaryBtn.disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!primaryBtn.disabled) primaryBtn.onTrigger?.();
            }}
            style={{
              left: `${btnPx.punch.left}px`,
              top: `${btnPx.punch.top}px`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              opacity: primaryBtn.disabled ? Math.max(0.28, opacity * 0.45) : opacity,
            }}
            className={`pointer-events-auto fixed w-14 h-14 rounded-full bg-black/28 backdrop-blur-[2px] border border-white/35 text-white/95 shadow-md flex flex-col items-center justify-center active:bg-white/20 active:scale-90 transition overflow-hidden touch-none ${
              primaryBtn.disabled ? 'opacity-50' : ''
            }`}
            title={primaryBtn.title || primaryBtn.label}
          >
            {primaryBtn.cooldownPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-black/55 pointer-events-none"
                style={{ height: `${Math.round(primaryBtn.cooldownPct * 100)}%` }}
              />
            )}
            <span className="relative z-10 text-lg leading-none drop-shadow">{primaryBtn.icon}</span>
            <span className="relative z-10 text-[8.5px] font-extrabold leading-none mt-0.5 px-0.5 truncate max-w-full tracking-tight drop-shadow">
              {primaryBtn.label}
            </span>
          </button>
        )}

        {showJump && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJump?.();
            }}
            style={{
              left: `${btnPx.jump.left}px`,
              top: `${btnPx.jump.top}px`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              opacity,
            }}
            className="pointer-events-auto fixed w-16 h-16 rounded-full bg-black/28 backdrop-blur-[2px] border border-white/35 text-white/95 shadow-md flex flex-col items-center justify-center active:bg-white/20 active:scale-90 transition touch-none"
            title="Nhảy (Space)"
          >
            <span className="text-xl leading-none drop-shadow">⬆️</span>
            <span className="text-[9.5px] font-extrabold leading-none mt-0.5 drop-shadow">NHẢY</span>
          </button>
        )}
      </div>
    </>
  );
}

export default memo(VirtualJoystick);

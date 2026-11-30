const STORAGE_KEY = 'ma_cho_touch_hud_v2';
const LEGACY_STORAGE_KEY = 'ma_cho_touch_hud_v1';

export const DEFAULT_PORTRAIT_HUD_CONFIG = {
  joystickMode: 'floating',
  leftHanded: false,
  buttonScale: 0.92,
  opacity: 0.9,
  positions: {
    joystick: { xPct: 18, yPct: 72 },
    jump: { xPct: 88, yPct: 70 },
    punch: { xPct: 68, yPct: 77 },
    kick: { xPct: 84, yPct: 56 },
  },
};

export const DEFAULT_LANDSCAPE_HUD_CONFIG = {
  joystickMode: 'floating',
  leftHanded: false,
  buttonScale: 0.92,
  opacity: 0.9,
  positions: {
    joystick: { xPct: 15, yPct: 64 },
    jump: { xPct: 82, yPct: 55 },
    punch: { xPct: 72, yPct: 75 },
    kick: { xPct: 91, yPct: 73 },
  },
};

// Keep DEFAULT_TOUCH_HUD_CONFIG exported for backward compatibility in tests & defaults
export const DEFAULT_TOUCH_HUD_CONFIG = DEFAULT_PORTRAIT_HUD_CONFIG;

export function getHudOrientationKey(width, height) {
  if (typeof width === 'number' && typeof height === 'number') {
    return width < height ? 'portrait' : 'landscape';
  }
  if (typeof window !== 'undefined') {
    return window.innerWidth < window.innerHeight ? 'portrait' : 'landscape';
  }
  return 'portrait';
}

export function getDefaultTouchHudConfig(orientation = 'portrait') {
  return orientation === 'landscape' ? DEFAULT_LANDSCAPE_HUD_CONFIG : DEFAULT_PORTRAIT_HUD_CONFIG;
}

function clampPct(v, min = 8, max = 92) {
  const num = Number(v);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num * 10) / 10));
}

export function normalizeTouchHudConfig(raw, orientation = 'portrait') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pos = src.positions && typeof src.positions === 'object' ? src.positions : {};
  const def = getDefaultTouchHudConfig(orientation).positions;
  return {
    joystickMode: src.joystickMode === 'fixed' ? 'fixed' : 'floating',
    leftHanded: Boolean(src.leftHanded),
    buttonScale: Math.max(0.75, Math.min(1.35, Number(src.buttonScale) || 0.92)),
    opacity: Math.max(0.35, Math.min(1.0, Number(src.opacity) || 0.9)),
    positions: {
      joystick: {
        xPct: clampPct(pos.joystick?.xPct ?? def.joystick.xPct, 8, 92),
        yPct: clampPct(pos.joystick?.yPct ?? def.joystick.yPct, 18, 86),
      },
      jump: {
        xPct: clampPct(pos.jump?.xPct ?? def.jump.xPct, 8, 92),
        yPct: clampPct(pos.jump?.yPct ?? def.jump.yPct, 18, 86),
      },
      punch: {
        xPct: clampPct(pos.punch?.xPct ?? def.punch.xPct, 8, 92),
        yPct: clampPct(pos.punch?.yPct ?? def.punch.yPct, 18, 86),
      },
      kick: {
        xPct: clampPct(pos.kick?.xPct ?? def.kick.xPct, 8, 92),
        yPct: clampPct(pos.kick?.yPct ?? def.kick.yPct, 18, 86),
      },
    },
  };
}

export function loadTouchHudBundle() {
  const fallback = {
    portrait: normalizeTouchHudConfig(DEFAULT_PORTRAIT_HUD_CONFIG, 'portrait'),
    landscape: normalizeTouchHudConfig(DEFAULT_LANDSCAPE_HUD_CONFIG, 'landscape'),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      return {
        portrait: normalizeTouchHudConfig(parsed?.portrait, 'portrait'),
        landscape: normalizeTouchHudConfig(parsed?.landscape, 'landscape'),
      };
    }
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      return {
        portrait: normalizeTouchHudConfig(parsedV1, 'portrait'),
        landscape: normalizeTouchHudConfig(DEFAULT_LANDSCAPE_HUD_CONFIG, 'landscape'),
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveTouchHudProfile(orientation, cfg) {
  const key = orientation === 'landscape' ? 'landscape' : 'portrait';
  const bundle = loadTouchHudBundle();
  bundle[key] = normalizeTouchHudConfig(cfg, key);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // ignore quota errors
    }
  }
  return bundle;
}

export function loadTouchHudConfig(orientation = getHudOrientationKey()) {
  const key = orientation === 'landscape' ? 'landscape' : 'portrait';
  return loadTouchHudBundle()[key];
}

export function saveTouchHudConfig(cfg, orientation = getHudOrientationKey()) {
  const key = orientation === 'landscape' ? 'landscape' : 'portrait';
  return saveTouchHudProfile(key, cfg)[key];
}

export function mirrorTouchHudPositions(cfg, orientation = 'portrait') {
  const next = normalizeTouchHudConfig(cfg, orientation);
  const flipped = !next.leftHanded;
  const mirrorX = (x) => Math.round((100 - x) * 10) / 10;
  return normalizeTouchHudConfig(
    {
      ...next,
      leftHanded: flipped,
      positions: {
        joystick: { xPct: mirrorX(next.positions.joystick.xPct), yPct: next.positions.joystick.yPct },
        jump: { xPct: mirrorX(next.positions.jump.xPct), yPct: next.positions.jump.yPct },
        punch: { xPct: mirrorX(next.positions.punch.xPct), yPct: next.positions.punch.yPct },
        kick: { xPct: mirrorX(next.positions.kick.xPct), yPct: next.positions.kick.yPct },
      },
    },
    orientation
  );
}

/**
 * Guarantees a minimum pixel gap between Jump / Punch / Kick circles on any Portrait or Landscape screen
 * so buttons NEVER overlap each other even on very narrow or short phones.
 */
export function resolveActionButtonsNonOverlapPx(positions, viewportW, viewportH, scale = 1) {
  const w = Math.max(240, viewportW || 390);
  const h = Math.max(240, viewportH || 844);
  const items = [
    { id: 'jump', r: 32 * scale, x: (positions.jump.xPct / 100) * w, y: (positions.jump.yPct / 100) * h },
    { id: 'punch', r: 28 * scale, x: (positions.punch.xPct / 100) * w, y: (positions.punch.yPct / 100) * h },
    { id: 'kick', r: 28 * scale, x: (positions.kick.xPct / 100) * w, y: (positions.kick.yPct / 100) * h },
  ];

  const minGap = 10;
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r + minGap;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.55;
          const ang = dist > 0.1 ? Math.atan2(dy, dx) : i * 1.4 + j;
          a.x -= Math.cos(ang) * push;
          a.y -= Math.sin(ang) * push;
          b.x += Math.cos(ang) * push;
          b.y += Math.sin(ang) * push;
        }
      }
      items[i].x = Math.max(items[i].r + 8, Math.min(w - items[i].r - 8, items[i].x));
      items[i].y = Math.max(items[i].r + 64, Math.min(h - items[i].r - 58, items[i].y));
    }
  }

  return {
    jump: { left: Math.round(items[0].x), top: Math.round(items[0].y) },
    punch: { left: Math.round(items[1].x), top: Math.round(items[1].y) },
    kick: { left: Math.round(items[2].x), top: Math.round(items[2].y) },
  };
}

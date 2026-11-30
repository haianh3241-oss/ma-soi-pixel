import React, { memo } from 'react';
import { ASSET_PATHS } from '../../graphics-pack/themeConfig.js';
import { getVillagerMotion } from '../data/villagerMotion.js';
import { VILLAGER_PARTS_META, VILLAGER_PROP_MODE, VILLAGER_RIG_LAYOUT } from '../data/villagerRigConfig.js';

/**
 * 7-Layer Cutout Puppet Rig chuẩn tỉ lệ 1:1 theo idle.webp cho đủ 22 dân làng Ma Chó:
 * Mọi kích thước đầu/thân/tay/chân và tọa độ khớp cổ-vai-hông đều đọc từ VILLAGER_RIG_LAYOUT
 * đã đo pixel trực tiếp từ tranh gốc để nhân vật KHÔNG bị nhỏ lại hay gầy đi khi bước chạy.
 */
function VillagerPuppetRig({
  avatarId = 'drunkard',
  size = 96,
  pose = 'walk', // 'walk' | 'run' | 'jump' | 'punch' | 'kick' | 'hit' | 'hanging' | 'corpse'
  emoteHead = false,
}) {
  const slug = getVillagerMotion(avatarId).slug;
  const meta = VILLAGER_PARTS_META[slug] || {};
  const layout = VILLAGER_RIG_LAYOUT[slug] || {};
  const propMode = VILLAGER_PROP_MODE[slug] || 'hand_front';

  const hasPart = (name) => Boolean(meta[name]);
  const src = (name) => ASSET_PATHS.characterPart(avatarId, name);

  const poseClass = `rig-pose-${pose}`;
  const useEmoteHead = emoteHead || ['punch', 'kick', 'hit', 'hanging', 'corpse'].includes(pose);
  const headPart = useEmoteHead && hasPart('head-emote') ? 'head-emote' : 'head-neutral';

  const headH = Math.round(size * (layout.headH ?? 0.43));
  const torsoH = Math.round(size * (layout.torsoH ?? 0.34));
  const armAH = Math.round(size * (layout.armAH ?? 0.27));
  const armBH = Math.round(size * (layout.armBH ?? 0.27));
  const legAH = Math.round(size * (layout.legAH ?? 0.25));
  const legBH = Math.round(size * (layout.legBH ?? 0.25));

  const widthFromAspect = (partName, targetH) => {
    const aspect = meta[partName]?.aspect || 0.7;
    return Math.max(8, Math.round(targetH * aspect));
  };

  const headW = widthFromAspect(headPart, headH);
  const torsoW = widthFromAspect('torso', torsoH);
  const armAW = widthFromAspect('arm-a', armAH);
  const armBW = widthFromAspect('arm-b', armBH);
  const legAW = widthFromAspect('leg-a', legAH);
  const legBW = widthFromAspect('leg-b', legBH);

  // Anchor neck, shoulders & hips to the exact pixel sockets scanned from this villager's torso.png
  const torsoLeft = Math.round((size - torsoW) / 2);
  const legBottom = Math.round(size * (layout.legBottom ?? 0.055));
  const torsoBottom = Math.round(size * (layout.torsoBottom ?? 0.245));
  const torsoTop = size - torsoBottom - torsoH;

  const shoulderL = layout.shoulderLeftRatio ?? 0.08;
  const shoulderR = layout.shoulderRightRatio ?? 0.92;
  const neckCenter = layout.neckCenterRatio ?? 0.5;
  const hipL = layout.hipLeftRatio ?? 0.2;
  const hipR = layout.hipRightRatio ?? 0.8;

  const armTop = torsoTop + Math.round(torsoH * 0.11);
  // Front arm tucked cleanly inside near shoulder, back arm tucked behind far shoulder
  const armALeft = Math.round(torsoLeft + torsoW * shoulderL - armAW * 0.34);
  const armBLeft = Math.round(torsoLeft + torsoW * shoulderR - armBW * 0.66);

  const hipSpan = Math.max(0.28, hipR - hipL);
  const legALeft = Math.round(torsoLeft + torsoW * (hipL + hipSpan * 0.14) - legAW * 0.22);
  const legBLeft = Math.round(torsoLeft + torsoW * (hipR - hipSpan * 0.14) - legBW * 0.78);

  const headLeft = Math.round(torsoLeft + torsoW * neckCenter - headW / 2);
  const headBottom = Math.round(size * (layout.headBottom ?? 0.505));

  const showHeldProp = propMode !== 'skip' && propMode !== 'sheep_pet' && hasPart('prop');
  const propH = Math.round(size * 0.33);
  const propW = widthFromAspect('prop', propH);
  const crookH = Math.round(size * 0.42);
  const crookW = widthFromAspect('crook', crookH);

  const originPx = (w, h, xr, yr) => `${Math.round(w * xr)}px ${Math.round(h * yr)}px`;
  const noSquishStyle = { maxWidth: 'none', maxHeight: 'none' };

  return (
    <div
      className={`relative select-none pointer-events-none overflow-visible ${poseClass}`}
      style={{ width: size, height: size }}
    >
      {/* Optional Shepherd's Sheep trailing closely behind Bé Chăn Cừu */}
      {propMode === 'sheep_pet' && hasPart('sheep') && pose !== 'hanging' && (
        <img
          src={src('sheep')}
          alt=""
          draggable={false}
          decoding="async"
          className="rig-sheep absolute z-[1] object-contain"
          style={{
            ...noSquishStyle,
            width: Math.round(size * 0.34),
            height: Math.round(size * 0.28),
            left: Math.round(-size * 0.08),
            bottom: Math.round(size * 0.045),
          }}
        />
      )}

      {/* Main Articulated Body Group (1 single GPU plane keeps Mobile parts locked cleanly) */}
      <div
        className="rig-body relative w-full h-full overflow-visible"
        style={{ transformOrigin: originPx(size, size, 0.5, 0.90) }}
      >
        {/* LAYER 1: Back Arm (Tucked smoothly behind far shoulder) */}
        {hasPart('arm-b') && (
          <img
            src={src('arm-b')}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-arm-b absolute z-[2] object-contain"
            style={{
              ...noSquishStyle,
              width: armBW,
              height: armBH,
              left: armBLeft,
              top: armTop,
              transformOrigin: originPx(armBW, armBH, 0.45, 0.16),
            }}
          />
        )}

        {/* LAYER 2: Back Leg (Tucked deep inside trouser waist) */}
        {hasPart('leg-b') && (
          <img
            src={src('leg-b')}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-leg-b absolute z-[3] object-contain"
            style={{
              ...noSquishStyle,
              width: legBW,
              height: legBH,
              left: legBLeft,
              bottom: legBottom,
              transformOrigin: originPx(legBW, legBH, 0.48, 0.14),
            }}
          />
        )}

        {/* LAYER 3: Front Leg (Tucked deep behind torso hem) */}
        {hasPart('leg-a') && (
          <img
            src={src('leg-a')}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-leg-a absolute z-[4] object-contain"
            style={{
              ...noSquishStyle,
              width: legAW,
              height: legAH,
              left: legALeft,
              bottom: legBottom,
              transformOrigin: originPx(legAW, legAH, 0.48, 0.14),
            }}
          />
        )}

        {/* LAYER 4: Torso (Full 1:1 folk-art silhouette) */}
        {hasPart('torso') && (
          <img
            src={src('torso')}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-torso absolute z-[5] object-contain"
            style={{
              ...noSquishStyle,
              width: torsoW,
              height: torsoH,
              left: torsoLeft,
              bottom: torsoBottom,
              transformOrigin: originPx(torsoW, torsoH, 0.5, 0.82),
            }}
          />
        )}

        {/* LAYER 5: Head (Anchored precisely to collar socket) */}
        {hasPart(headPart) && (
          <img
            src={src(headPart)}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-head absolute z-[6] object-contain"
            style={{
              ...noSquishStyle,
              width: headW,
              height: headH,
              left: headLeft,
              bottom: headBottom,
              transformOrigin: originPx(headW, headH, 0.5, 0.88),
            }}
          />
        )}

        {/* LAYER 6: Hip Basket / Front Arm + Held Prop */}
        {propMode === 'hip_basket' && showHeldProp && (
          <img
            src={src('prop')}
            alt=""
            draggable={false}
            decoding="async"
            className="rig-prop absolute z-[7] object-contain"
            style={{
              ...noSquishStyle,
              width: Math.round(propW * 0.9),
              height: Math.round(propH * 0.9),
              left: Math.round(torsoLeft + torsoW * 0.56),
              bottom: torsoBottom,
              transformOrigin: originPx(Math.round(propW * 0.9), Math.round(propH * 0.9), 0.25, 0.5),
            }}
          />
        )}

        {hasPart('arm-a') && (
          <div
            className="rig-arm-a absolute z-[8] overflow-visible"
            style={{
              width: armAW,
              height: armAH,
              left: armALeft,
              top: armTop,
              transformOrigin: originPx(armAW, armAH, 0.52, 0.16),
            }}
          >
            <img
              src={src('arm-a')}
              alt=""
              draggable={false}
              decoding="async"
              className="w-full h-full object-contain"
              style={noSquishStyle}
            />
            {showHeldProp && propMode !== 'hip_basket' && (
              <img
                src={src('prop')}
                alt=""
                draggable={false}
                decoding="async"
                className="rig-prop absolute object-contain pointer-events-none"
                style={{
                  ...noSquishStyle,
                  width: propW,
                  height: propH,
                  left: propMode === 'shoulder_heavy' ? Math.round(-armAW * 0.28) : Math.round(armAW * 0.18),
                  top:
                    propMode === 'shoulder_heavy'
                      ? Math.round(-armAH * 0.36)
                      : propMode === 'hand_cane'
                        ? Math.round(armAH * 0.12)
                        : Math.round(-armAH * 0.04),
                  transform: propMode === 'shoulder_heavy' ? 'rotate(-14deg)' : 'rotate(6deg)',
                  transformOrigin: originPx(propW, propH, 0.25, 0.78),
                }}
              />
            )}
            {propMode === 'sheep_pet' && hasPart('crook') && (
              <img
                src={src('crook')}
                alt=""
                draggable={false}
                decoding="async"
                className="absolute object-contain pointer-events-none"
                style={{
                  ...noSquishStyle,
                  width: crookW,
                  height: crookH,
                  left: Math.round(armAW * 0.26),
                  top: Math.round(-armAH * 0.25),
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(VillagerPuppetRig);

import React, { memo, useCallback } from 'react';
import { INTERACTIONS, SUSPECT_TAGS } from '../../shared/constants.js';
import { isWolfRole } from '../utils/helpers.js';
import PixelVillager from './PixelVillager.jsx';

const TAG_MAP = Object.fromEntries(SUSPECT_TAGS.map((t) => [t.id, t]));
const INTERACTION_MAP = Object.fromEntries(INTERACTIONS.map((i) => [i.id, i]));

function ArenaActor({
  id,
  name,
  avatarId,
  alive,
  role,
  mayorRevealed,
  isLover,
  initX,
  initY,
  isMe,
  isNight,
  eyeState,
  animState,
  wolfRoleSprite,
  isAccused,
  isSpeaking,
  showVoteBadge,
  voteCount,
  tagId,
  wolfLabel,
  wolfCurseTarget,
  cupidPicked,
  isPointerTarget,
  pointerColorClass,
  isExplicitSelected,
  isSelected,
  isHunterActive,
  targetable,
  selectedThrow,
  bubbleId,
  bubbleText,
  reactionEmoji,
  reactionKey,
  emoteKey,
  staggerIndex,
  onRegisterDom,
  onSelectActor,
  onHeavyImpact,
}) {
  const refRoot = useCallback((el) => onRegisterDom(id, 'root', el), [id, onRegisterDom]);
  const refShadow = useCallback((el) => onRegisterDom(id, 'shadow', el), [id, onRegisterDom]);
  const refBody = useCallback((el) => onRegisterDom(id, 'body', el), [id, onRegisterDom]);

  const handleClick = useCallback((e) => onSelectActor(e, id), [id, onSelectActor]);
  const tagDef = tagId ? TAG_MAP[tagId] : null;

  return (
    <div
      data-seat-click="true"
      ref={refRoot}
      onClick={handleClick}
      style={{
        left: 0,
        top: 0,
        width: 96,
        height: 102,
        transform: `translate3d(${initX}px, ${initY}px, 0) translate(-50%, -88%)`,
        zIndex: isSelected ? 910 : Math.round(initY),
      }}
      className={`absolute flex flex-col items-center justify-end ${
        targetable || selectedThrow ? 'cursor-pointer' : ''
      }`}
    >
      {/* Ground shadow stays anchored on bricks while body jumps/floats */}
      <div
        ref={refShadow}
        className={`pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full ${
          wolfRoleSprite ? 'shadow-ground-wolf' : 'shadow-ground-soft'
        }`}
        style={{ width: 60, height: 16 }}
      />

      {/* Clean Overhead Target Pointer ▼ ONLY */}
      {isPointerTarget && (
        <div
          className={`pointer-events-none anim-target-pointer absolute -top-5 left-1/2 z-[45] flex items-center justify-center ${pointerColorClass}`}
        >
          <svg width="18" height="14" viewBox="0 0 18 14">
            <path d="M9 13L1.5 1.5H16.5L9 13Z" fill="currentColor" stroke="#140f0e" strokeWidth="2" />
          </svg>
        </div>
      )}

      {/* Wolf Pack Vote Consensus Tags (visible ONLY to fellow Wolves at Night) */}
      {wolfLabel && (
        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-[46] flex flex-wrap justify-center gap-0.5 max-w-[140px]">
          <span className="rounded-full bg-red-950/95 border border-rose-400 px-1.5 py-0.2 text-[9px] font-black text-rose-100 shadow whitespace-nowrap">
            {wolfCurseTarget ? '🩸' : '🐺'} {wolfLabel}
          </span>
        </div>
      )}

      {bubbleId && (
        <div
          key={bubbleId}
          className="anim-chat-bubble pointer-events-none absolute -top-9 left-1/2 z-40 max-w-[160px] rounded-xl bg-white text-black px-2.5 py-0.5 text-[11px] font-extrabold shadow-lg border-2 border-[#0b0d17] truncate"
        >
          {bubbleText}
        </div>
      )}

      {reactionKey && reactionEmoji && (
        <div
          key={reactionKey}
          className="anim-reaction pointer-events-none absolute -top-6 left-1/2 z-40 text-2xl"
        >
          {reactionEmoji}
        </div>
      )}

      {/* 60 FPS Body Rig (Z-jump, facing flip, run tilt) */}
      <div
        ref={refBody}
        style={{ transformOrigin: '50% 88%' }}
        className={`relative rounded-full ${isSpeaking ? 'speaking-ring' : ''} ${
          isExplicitSelected && (isNight || isHunterActive)
            ? isHunterActive
              ? 'ring-2 ring-red-500'
              : wolfCurseTarget
                ? 'ring-2 ring-purple-400'
                : 'ring-2 ring-amber-400'
            : ''
        }`}
      >
        <div className="pointer-events-none absolute -top-1 -left-2 flex gap-0.5 text-xs z-20">
          {mayorRevealed && <span>🎖️</span>}
          {isLover && <span>💘</span>}
          {role && isWolfRole(role) && !isMe && <span>🐺</span>}
          {!alive && <span title="Hồn ma">👻</span>}
          {wolfCurseTarget ? <span>🩸</span> : wolfLabel && <span>🐾</span>}
          {cupidPicked && <span>💘</span>}
          {isHunterActive && alive && !isMe && isSelected && <span>🎯</span>}
        </div>

        <PixelVillager
          avatarId={avatarId}
          alive={alive}
          size={96}
          hideShadow={true}
          isNight={isNight}
          eyeState={eyeState}
          animState={animState}
          wolfFormRole={wolfRoleSprite}
          isSpeaking={isSpeaking}
          isAccused={isAccused}
          emoteKey={emoteKey}
          staggerIndex={staggerIndex}
          enablePoke={false}
          onHeavyImpact={onHeavyImpact}
        />
      </div>

      {/* Nameplate & Badges */}
      <div className="relative z-30 flex items-center gap-1 -mt-1">
        <span
          className={`sc-nameplate px-2.5 py-0.5 text-[11px] font-extrabold max-w-[116px] truncate ${
            isMe
              ? 'text-amber-300 border-amber-400/80'
              : !alive
                ? 'text-sky-300 border-sky-400/60'
                : wolfRoleSprite
                  ? 'text-red-300 border-red-500/70'
                  : 'text-white'
          }`}
        >
          {!alive ? `👻 ${name}` : wolfRoleSprite ? `🐺 ${name}` : name}
        </span>
        {showVoteBadge && voteCount > 0 && (
          <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white border-2 border-[#090b14]">
            {voteCount}
          </span>
        )}
      </div>

      {tagDef && (
        <span
          className="mt-0.5 px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold bg-[#191413]/95 border border-black"
          style={{ color: tagDef.color }}
        >
          {tagDef.icon} {tagDef.label}
        </span>
      )}
    </div>
  );
}

export function getInteractionEmoji(itemId) {
  return INTERACTION_MAP[itemId]?.emoji || null;
}

export default memo(ArenaActor);

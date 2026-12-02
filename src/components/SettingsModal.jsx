import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  LogOut,
  Mic,
  Music,
  RotateCcw,
  Settings,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { DEFAULT_MOVEMENT_CONFIG } from '../engine/movementConfig.js';
import { sfx } from '../audio/sfx.js';

/**
 * Bảng "⚙️ Cài đặt" hợp nhất toàn bộ:
 * - Tab 1: Âm thanh & Giọng nói (BGM, SFX + thử tiếng, Voice tổng, Mic meter, âm lượng từng người)
 * - Tab 2: Điều khiển & Nút cảm ứng (Click di chuyển, Khung va chạm, Chế độ Joystick, Kéo-thả nút, Bảng phím tắt)
 * - Tab 3: Phòng chơi (Sao chép mã mời, Cài đặt vai trò Sảnh chờ, Rời phòng)
 */
export default function SettingsModal({
  open,
  room,
  me,
  voiceChat,
  controlsSettings,
  onChangeControlsSettings,
  ultraSmooth = false,
  onToggleUltraSmooth,
  onOpenTouchEditor,
  copied = false,
  onCopyInvite,
  isLobbyCourtyard = false,
  onOpenLobbySettings,
  onLeaveRoom,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('audio'); // 'audio' | 'controls' | 'room'
  const [bgmVol, setBgmVol] = useState(sfx.bgmVolume);
  const [sfxVol, setSfxVol] = useState(sfx.sfxVolume);

  if (!open) return null;

  const humanPeers = (room?.players || []).filter((p) => !p.isBot && p.id !== me?.id && p.connected);
  const actualWalkSpeed = DEFAULT_MOVEMENT_CONFIG.walkSpeed;
  const actualRunSpeed = Math.round(actualWalkSpeed * DEFAULT_MOVEMENT_CONFIG.runMultiplier);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[330] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ggd-card w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-[#1c1513]">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-300" />
            <h2 className="font-brand text-base text-amber-300">CÀI ĐẶT</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-rose-600 border-2 border-[#140f0e] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Clean Category Tabs */}
        <div className="grid grid-cols-3 gap-1.5 px-3 pt-2.5 pb-2 bg-[#231b18] border-b border-white/10 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition ${
              activeTab === 'audio'
                ? 'bg-amber-400 text-[#191413] shadow'
                : 'bg-[#312622] text-slate-200 hover:bg-[#3d302b]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Âm thanh</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition ${
              activeTab === 'controls'
                ? 'bg-amber-400 text-[#191413] shadow'
                : 'bg-[#312622] text-slate-200 hover:bg-[#3d302b]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Điều khiển</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('room')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition ${
              activeTab === 'room'
                ? 'bg-amber-400 text-[#191413] shadow'
                : 'bg-[#312622] text-slate-200 hover:bg-[#3d302b]'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Phòng</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5">
          {activeTab === 'audio' && (
            <>
              {/* BGM Volume */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs font-bold text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <Music className="w-4 h-4 text-sky-400" /> Nhạc nền (Sảnh / Ngày / Đêm)
                  </span>
                  <span className="text-amber-300">{Math.round(bgmVol * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={bgmVol}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setBgmVol(v);
                    sfx.setBgmVolume(v);
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              {/* SFX Volume */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between items-center text-xs font-bold text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-emerald-400" /> Hiệu ứng (Gà gáy, Sói hú...)
                  </span>
                  <span className="text-amber-300">{Math.round(sfxVol * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={sfxVol}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setSfxVol(v);
                    sfx.setSfxVolume(v);
                  }}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="flex gap-1.5 mt-1">
                  <button
                    type="button"
                    onClick={() => sfx.play('rooster')}
                    className="px-2 py-1 rounded bg-[#2d2320] border border-white/15 text-[10.5px] font-bold text-amber-200 hover:bg-[#3e302c] cursor-pointer"
                  >
                    🐓 Thử Gà gáy
                  </button>
                  <button
                    type="button"
                    onClick={() => sfx.play('wolf')}
                    className="px-2 py-1 rounded bg-[#2d2320] border border-white/15 text-[10.5px] font-bold text-rose-200 hover:bg-[#3e302c] cursor-pointer"
                  >
                    🐺 Thử Sói hú
                  </button>
                  <button
                    type="button"
                    onClick={() => sfx.play('gunshot')}
                    className="px-2 py-1 rounded bg-[#2d2320] border border-white/15 text-[10.5px] font-bold text-orange-200 hover:bg-[#3e302c] cursor-pointer"
                  >
                    🔫 Súng
                  </button>
                </div>
              </div>

              {/* Master Voice Volume */}
              {voiceChat && (
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Mic className="w-4 h-4 text-rose-400" /> Âm lượng Voice tổng
                    </span>
                    <span className="text-amber-300">{Math.round(voiceChat.masterVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.05"
                    value={voiceChat.masterVolume}
                    onChange={(e) => voiceChat.setMasterVolume(parseFloat(e.target.value))}
                    className="w-full accent-rose-400 cursor-pointer"
                  />
                  {voiceChat.micPermission === 'granted' && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10.5px] text-slate-300 shrink-0">Mic của bạn:</span>
                      <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-100"
                          style={{ width: `${voiceChat.micEnabled ? voiceChat.localMicLevel || 0 : 0}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Per-player Voice Volume */}
              {voiceChat && humanPeers.length > 0 && (
                <div className="border-t border-white/10 pt-2.5 flex flex-col gap-2">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Chỉnh riêng giọng từng người (0% - 200%)
                  </div>
                  <div className="flex flex-col gap-2 max-h-36 overflow-y-auto pr-1">
                    {humanPeers.map((peer) => {
                      const v = voiceChat.peerVolumes[peer.id] ?? 1;
                      return (
                        <div key={peer.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate max-w-[125px] font-semibold">{peer.name}</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="range"
                              min="0"
                              max="2"
                              step="0.05"
                              value={v}
                              onChange={(e) => voiceChat.setVolume(peer.id, parseFloat(e.target.value))}
                              className="w-24 accent-sky-400 cursor-pointer"
                            />
                            <span className="text-[10px] w-8 text-right text-amber-300">{Math.round(v * 100)}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'controls' && (
            <>
              <div className="px-panel-dark p-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex flex-col">
                  <span className="font-bold text-slate-100">⚖️ Tốc độ di chuyển chuẩn công bằng</span>
                  <span className="text-[10.5px] text-slate-400">Cố định đồng nhất toàn phòng cho mọi thiết bị</span>
                </div>
                <span className="rounded-lg bg-amber-500/15 border border-amber-400/50 px-2 py-1 font-black text-amber-300 shrink-0">
                  {actualWalkSpeed} / {actualRunSpeed}
                </span>
              </div>

              {controlsSettings && onChangeControlsSettings && (
                <div className="px-panel-dark p-3 flex flex-col gap-2.5 text-xs">
                  {onToggleUltraSmooth && (
                    <label className="flex items-center justify-between gap-2 cursor-pointer text-emerald-200 font-bold">
                      <span>⚡ Đồ họa Siêu Mượt (Tối ưu máy yếu / Đông người)</span>
                      <input
                        type="checkbox"
                        checked={ultraSmooth}
                        onChange={(e) => onToggleUltraSmooth(e.target.checked)}
                        className="w-4 h-4 accent-emerald-400"
                      />
                    </label>
                  )}

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>🖱️ Click chuột xuống sân để di chuyển</span>
                    <input
                      type="checkbox"
                      checked={controlsSettings.clickToMove}
                      onChange={(e) =>
                        onChangeControlsSettings({ ...controlsSettings, clickToMove: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-400"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>🧱 Hiện khung va chạm (Debug)</span>
                    <input
                      type="checkbox"
                      checked={controlsSettings.showColliders}
                      onChange={(e) =>
                        onChangeControlsSettings({ ...controlsSettings, showColliders: e.target.checked })
                      }
                      className="w-4 h-4 accent-cyan-400"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2">
                    <span>🕹️ Hiển thị nút cảm ứng</span>
                    <select
                      value={controlsSettings.touchMode}
                      onChange={(e) =>
                        onChangeControlsSettings({ ...controlsSettings, touchMode: e.target.value })
                      }
                      className="px-input py-1 px-2 text-xs"
                    >
                      <option value="auto">Tự động (Mobile)</option>
                      <option value="always">Luôn hiện (Test PC)</option>
                      <option value="off">Ẩn</option>
                    </select>
                  </div>

                  {onOpenTouchEditor && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTouchEditor();
                      }}
                      className="ggd-btn bg-sky-500/20 border-sky-400 text-sky-200 px-3 py-2 text-xs w-full mt-1"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Kéo-Thả Vị Trí & Cỡ Nút Cảm Ứng</span>
                    </button>
                  )}
                </div>
              )}

              <div className="px-panel-dark p-2.5 text-[11px] flex flex-col gap-1">
                <div className="font-bold text-amber-300 mb-0.5">⌨️ Phím tắt nhanh:</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-200">
                  <div><b className="text-amber-200">W A S D / Mũi tên</b>: Di chuyển</div>
                  <div><b className="text-amber-200">Giữ Shift</b>: Chạy nhanh</div>
                  <div><b className="text-amber-200">Space</b>: Nhảy</div>
                  <div><b className="text-amber-200">J / F</b>: Đấm / Chiêu Role 1</div>
                  <div><b className="text-amber-200">K / E</b>: Đá / Chiêu Role 2</div>
                  <div><b className="text-amber-200">ESC</b>: Mở Cài đặt</div>
                </div>
              </div>

              {onChangeControlsSettings && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeControlsSettings({
                      speedMultiplier: 1.0,
                      knockbackMultiplier: 1.0,
                      clickToMove: false,
                      showColliders: false,
                      touchMode: 'auto',
                    })
                  }
                  className="ggd-btn bg-[#2d2422] text-slate-200 px-3 py-1.5 text-xs self-start"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục mặc định</span>
                </button>
              )}
            </>
          )}

          {activeTab === 'room' && (
            <div className="flex flex-col gap-2.5 text-xs">
              {room && (
                <div className="px-panel-dark p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-400">Mã phòng hiện tại</div>
                    <div className="font-brand text-base text-amber-300 tracking-wider">{room.code}</div>
                  </div>
                  {onCopyInvite && (
                    <button
                      type="button"
                      onClick={onCopyInvite}
                      className="ggd-btn bg-amber-400 text-[#191413] px-3 py-1.5 text-xs"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Đã copy link' : 'Copy link mời'}</span>
                    </button>
                  )}
                </div>
              )}

              {isLobbyCourtyard && onOpenLobbySettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLobbySettings();
                  }}
                  className="ggd-btn bg-amber-500/20 border-amber-400 text-amber-200 px-3 py-2.5 text-xs w-full"
                >
                  <Settings className="w-4 h-4" />
                  <span>Cài Đặt Vai Trò & Thời Gian Ván Chơi</span>
                </button>
              )}

              {onLeaveRoom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLeaveRoom();
                  }}
                  className="ggd-btn bg-rose-600/90 text-white px-3 py-2.5 text-xs w-full mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Rời khỏi phòng</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

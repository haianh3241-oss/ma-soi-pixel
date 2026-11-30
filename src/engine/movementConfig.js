// ============================================================================
// CẤU HÌNH ĐIỀU KHIỂN, VẬT LÝ 2.5D & SÂN ĐÌNH — GAME "MA CHÓ"
// Mọi thông số bên dưới đều có thể tự chỉnh sửa trực tiếp hoặc qua Menu ESC!
// ============================================================================

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;

export const DEFAULT_MOVEMENT_CONFIG = {
  // Tốc độ di chuyển cố định toàn phòng (công bằng tuyệt đối giữa PC & Mobile)
  walkSpeed: 160,
  runMultiplier: 1.32,
  nightWolfSpeedMultiplier: 1.14,
  ghostSpeedMultiplier: 1.14,
  joystickRunThreshold: 0.78, // Kéo > 78% bán kính Joystick sẽ tự chuyển sang Run
  joystickDeadzone: 0.12,

  // Nhảy trục Z (nhịp nhảy vừa phải, đầm mắt)
  jumpVelocity: 385,
  gravity: 1120,

  // Đấm & Đá vật lý (Party Brawl — 0% ảnh hưởng máu hay kết quả Ma Sói)
  punchRange: 98,
  punchForce: 320,
  punchCooldownMs: 440,
  punchDurationMs: 300,

  kickRange: 120,
  kickForce: 540,
  kickJumpVz: 240,
  kickCooldownMs: 880,
  kickDurationMs: 380,
  kickHitstunMs: 380,

  meleeAutoAimDeg: 125, // Góc quạt tự ngắm nhẹ về mục tiêu đứng gần trước mặt
  targetPointerRange: 185, // Tầm hiện con trỏ chỉ mục tiêu khi đi quanh sân
  knockbackDrag: 8.5,

  // Va chạm mềm ở bàn chân (giữ đầu/mũ tạo chiều sâu 2.5D)
  colliderRadius: 22,

  // Tầm sử dụng kỹ năng / Cắn ban đêm khi tới gần mục tiêu đang ngủ
  nightActionRange: 118,

  // Đồng bộ mạng
  networkSendHz: 16,
};

// Tâm đống lửa & Sân gạch đỏ Bát Tràng (khớp ARENA_LAYOUT centerYOffsetRatio: 0.11 -> 0.61 * 900 = 549)
export const CAMPFIRE_POS = { x: 800, y: 549 };

// Vị trí Giá Treo Cổ ở phía Bắc Sân Đình (khoảng trống giữa Cây Đa và Thềm Đình)
export const GALLOWS_POS = {
  x: 745,
  y: 252,
  standY: 295, // Tọa độ nhân vật đứng trăn trối trước Giá Treo Cổ
  slotOffsetsX: [-68, -22, 24, 70], // 4 vị trí dây treo xác qua các ngày
};

// Giới hạn đi lại trên Sân Đình (hình elip + cắt mép trên/dưới khớp tường bao & mái tiền cảnh)
export const ARENA_WALKABLE_BOUNDS = {
  cx: 800,
  cy: 552,
  rx: 685,
  ry: 300,
  minX: 115,
  maxX: 1485,
  minY: 272,
  maxY: 838,
};

// Các vật thể có Collision rắn trên Sân Đình 2.5D
export const ARENA_COLLIDERS = [
  { id: 'campfire', label: 'Đống lửa trại', shape: 'circle', x: 800, y: 552, r: 44 },
  { id: 'well', label: 'Giếng đá cổ', shape: 'circle', x: 222, y: 636, r: 58 },
  { id: 'banyan', label: 'Gốc cây đa', shape: 'circle', x: 272, y: 404, r: 78 },
  { id: 'tea_stall', label: 'Quán trà tre', shape: 'circle', x: 1388, y: 492, r: 66 },
  { id: 'temple_steps', label: 'Thềm Đình Làng', shape: 'aabb', minX: 915, maxX: 1300, minY: 180, maxY: 342 },
  { id: 'gallows_base', label: 'Chân Giá Treo Cổ', shape: 'aabb', minX: 625, maxX: 865, minY: 195, maxY: 282 },
];

// Tính tọa độ xếp vòng tròn quanh đống lửa (Spawn Lobby / Đầu Ngày / Xếp hàng Ngủ)
export function getRingSpawnPosition(index, total, radiusScale = 1) {
  const count = Math.max(1, total);
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
  const rx = 390 * radiusScale;
  const ry = 195 * radiusScale;
  return {
    x: Math.round(CAMPFIRE_POS.x + Math.cos(angle) * rx),
    y: Math.round(CAMPFIRE_POS.y + Math.sin(angle) * ry),
  };
}

// Tính tọa độ xếp vòng cung dưới chân Giá Treo Cổ khi xử án (DAY_DEFENSE / DAY_VERDICT)
// Thu gọn bề ngang để cả màn hình dọc (Portrait) lẫn ngang (Landscape) đều thấy trọn Bục Treo Cổ
export function getTrialAudiencePosition(index, total) {
  const count = Math.max(1, total);
  const t = count === 1 ? 0.5 : index / (count - 1);
  const angle = Math.PI * (0.14 + t * 0.72);
  return {
    x: Math.round(GALLOWS_POS.x + Math.cos(angle) * 235),
    y: Math.round(GALLOWS_POS.standY + 115 + Math.sin(angle) * 145),
  };
}

// Tính tỉ lệ Camera tối ưu cho 3 chế độ màn hình: Điện thoại Dọc, Điện thoại Ngang, Máy tính
export function computeViewportLayout(viewportW, viewportH) {
  const isPortraitMobile = viewportW < viewportH && viewportW < 768;
  const isLandscapeMobile = viewportW >= viewportH && viewportH < 520;

  let scale;
  let topSafeWorldPad = 0;
  if (isPortraitMobile) {
    // Mở rộng tầm nhìn ngang (~660px) để luôn thấy rõ Đống Lửa & Bục Treo Cổ trên màn dọc
    scale = Math.max(0.54, Math.min(0.66, viewportW / 660));
    topSafeWorldPad = 64;
  } else if (isLandscapeMobile) {
    // Phóng vừa đẹp cho điện thoại xoay ngang (chiều cao thấp) + Camera trượt mượt theo trục Y
    scale = Math.max(0.52, Math.min(0.70, (viewportH / WORLD_HEIGHT) * 1.24));
    topSafeWorldPad = 46;
  } else {
    scale = Math.min(viewportW / WORLD_WIDTH, viewportH / WORLD_HEIGHT);
    topSafeWorldPad = 0;
  }

  return {
    scale,
    topSafeWorldPad,
    isPortraitMobile,
    isLandscapeMobile,
    isCompactMobile: isPortraitMobile || isLandscapeMobile,
  };
}

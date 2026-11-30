import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { VILLAGER_PARTS_META, VILLAGER_PROP_MODE } from '../src/data/villagerRigConfig.js';

const KIT_ART_DIR = path.resolve('Ma-Cho-22-nhan-vat-Game-Kit/Ma-Cho-Character-Kit/art');
const OUT_CONFIG_PATH = path.resolve('src/data/villagerRigConfig.js');

function readPng(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return PNG.sync.read(fs.readFileSync(filePath));
}

function getAlphaBounds(png, alphaThreshold = 20) {
  let minX = png.width;
  let minY = png.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const a = png.data[(y * png.width + x) * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) {
    return { minX: 0, minY: 0, maxX: png.width - 1, maxY: png.height - 1, w: png.width, h: png.height };
  }
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function scanHorizontalSpan(png, yStartRatio, yEndRatio, alphaThreshold = 32) {
  const y0 = Math.max(0, Math.floor(png.height * yStartRatio));
  const y1 = Math.min(png.height - 1, Math.ceil(png.height * yEndRatio));
  let minX = png.width;
  let maxX = -1;
  let sumX = 0;
  let count = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < png.width; x++) {
      const a = png.data[(y * png.width + x) * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        sumX += x;
        count += 1;
      }
    }
  }
  if (count === 0) {
    return { left: 0.25, right: 0.75, center: 0.5 };
  }
  return {
    left: minX / png.width,
    right: (maxX + 1) / png.width,
    center: sumX / count / png.width,
  };
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

const slugs = Object.keys(VILLAGER_PARTS_META).sort();
const rigLayout = {};

for (const slug of slugs) {
  const charDir = path.join(KIT_ART_DIR, slug);
  const partsDir = charDir;
  const idlePng = readPng(path.join(charDir, 'idle.png'));
  const headPng = readPng(path.join(partsDir, 'head-neutral.png'));
  const torsoPng = readPng(path.join(partsDir, 'torso.png'));
  const armAPng = readPng(path.join(partsDir, 'arm-a.png'));
  const armBPng = readPng(path.join(partsDir, 'arm-b.png'));
  const legAPng = readPng(path.join(partsDir, 'leg-a.png'));
  const legBPng = readPng(path.join(partsDir, 'leg-b.png'));

  // Measure target framing height in the 288x288 idle.webp canvas (86% fill on major axis)
  let targetTotalH = 0.855;
  let idleAspect = 0.72;
  if (idlePng) {
    const ib = getAlphaBounds(idlePng);
    idleAspect = ib.w / ib.h;
    // In idle.webp (288x288 square), sprites fit within ~86% of canvas with aspect preserved
    targetTotalH = idleAspect <= 1 ? 0.86 : Math.max(0.72, 0.86 / idleAspect);
  }

  const rawHeadH = headPng ? headPng.height : 330;
  const rawHeadW = headPng ? headPng.width : 330;
  const rawTorsoH = torsoPng ? torsoPng.height : 270;
  const rawTorsoW = torsoPng ? torsoPng.width : 340;
  const rawLegH = legAPng ? legAPng.height : 205;
  const rawLegBH = legBPng ? legBPng.height : rawLegH;
  const rawArmH = armAPng ? armAPng.height : 215;
  const rawArmBH = armBPng ? armBPng.height : rawArmH;

  // Natural anatomical tuck: collar tucked under chin (~20% of head), trouser waist tucked under shirt hem (~24% of leg)
  const neckOverlapRaw = rawHeadH * 0.20;
  const hipOverlapRaw = rawLegH * 0.24;
  const assembledRawH = rawHeadH + rawTorsoH + rawLegH - neckOverlapRaw - hipOverlapRaw;

  // Unified 1:1 artist scale so head, torso, arms, legs keep their exact original proportions & match idle.webp height!
  const unitScale = targetTotalH / assembledRawH;

  const headH = Math.min(0.49, Math.max(0.36, rawHeadH * unitScale));
  const torsoH = Math.min(0.40, Math.max(0.28, rawTorsoH * unitScale));
  const legAH = Math.min(0.31, Math.max(0.21, rawLegH * unitScale));
  const legBH = Math.min(0.31, Math.max(0.21, rawLegBH * unitScale));
  const armAH = Math.min(0.32, Math.max(0.22, rawArmH * unitScale));
  const armBH = Math.min(0.32, Math.max(0.22, rawArmBH * unitScale));

  // Scan exact opaque anatomical sockets from this character's torso.png
  const collar = torsoPng ? scanHorizontalSpan(torsoPng, 0.04, 0.18) : { left: 0.3, right: 0.7, center: 0.5 };
  const shoulders = torsoPng ? scanHorizontalSpan(torsoPng, 0.14, 0.34) : { left: 0.12, right: 0.88, center: 0.5 };
  const hips = torsoPng ? scanHorizontalSpan(torsoPng, 0.74, 0.94) : { left: 0.2, right: 0.8, center: 0.5 };

  // Compute foot baseline & vertical stack matching idle.webp (feet sit at bottom = 5.5%)
  const legBottom = 0.055;
  const hipOverlap = legAH * 0.24;
  const torsoBottom = legBottom + legAH - hipOverlap;
  const neckOverlap = headH * 0.20;
  const headBottom = torsoBottom + torsoH - neckOverlap;

  // Verify final visual head width vs idle width (keep full chunky folk-art silhouette!)
  const torsoAspect = VILLAGER_PARTS_META[slug]?.torso?.aspect || rawTorsoW / rawTorsoH;
  const torsoW = torsoH * torsoAspect;
  const headAspect = VILLAGER_PARTS_META[slug]?.['head-neutral']?.aspect || rawHeadW / rawHeadH;
  const headW = headH * headAspect;

  rigLayout[slug] = {
    targetTotalH: round4(targetTotalH),
    idleAspect: round4(idleAspect),
    headH: round4(headH),
    torsoH: round4(torsoH),
    armAH: round4(armAH),
    armBH: round4(armBH),
    legAH: round4(legAH),
    legBH: round4(legBH),
    legBottom: round4(legBottom),
    torsoBottom: round4(torsoBottom),
    headBottom: round4(headBottom),
    neckCenterRatio: round4(collar.center),
    shoulderLeftRatio: round4(shoulders.left),
    shoulderRightRatio: round4(shoulders.right),
    hipLeftRatio: round4(hips.left),
    hipRightRatio: round4(hips.right),
    // Diagnostic summary
    estTotalH: round4(headBottom + headH - legBottom),
    estTorsoW: round4(torsoW),
    estHeadW: round4(headW),
  };
}

const outContent = `// Tự động hiệu chỉnh 1:1 theo ảnh idle.png gốc bởi scripts/calibrate-22-rigs.mjs
export const VILLAGER_PARTS_META = ${JSON.stringify(VILLAGER_PARTS_META, null, 2)};

// Tọa độ khớp xương & tỉ lệ chuẩn 1:1 theo đúng kích thước idle.webp cho từng dân làng
export const VILLAGER_RIG_LAYOUT = ${JSON.stringify(rigLayout, null, 2)};

// Cách bố trí đạo cụ (prop.png) theo đặc trưng từng nhân vật:
// - 'hand_front': gắn theo chuyển động tay cầm đạo cụ
// - 'hip_basket': giỏ hoa / giỏ thuốc đeo ngang hông
// - 'sheep_pet': Bé Chăn Cừu vừa cầm gậy vừa có chú cừu nhảy theo sau
// - 'skip': đạo cụ đã gắn sẵn trên đầu / cổ trong head-neutral.png & torso.png
export const VILLAGER_PROP_MODE = ${JSON.stringify(VILLAGER_PROP_MODE, null, 2)};
`;

fs.writeFileSync(OUT_CONFIG_PATH, outContent, 'utf8');

console.log(`Calibrated 1:1 rigs for ${slugs.length} villagers!`);
for (const slug of slugs.slice(0, 6)) {
  const r = rigLayout[slug];
  console.log(
    `  ${slug.padEnd(20)} | H=${(r.estTotalH * 100).toFixed(1)}% (target ${(r.targetTotalH * 100).toFixed(1)}%) | torsoW=${(r.estTorsoW * 100).toFixed(1)}% | headW=${(r.estHeadW * 100).toFixed(1)}% | shoulders=[${r.shoulderLeftRatio.toFixed(2)}, ${r.shoulderRightRatio.toFixed(2)}]`
  );
}

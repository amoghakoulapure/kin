import * as THREE from 'three';
import { BOOK_META, SPREADS } from '../config/spreads';

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type Ctx2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function makeCanvas(width: number, height: number): { canvas: AnyCanvas; ctx: Ctx2D } {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function toTexture(canvas: AnyCanvas, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random for consistent paper grain
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LinenTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Warm raw oatmeal linen (#EAE4D7), woven bump/roughness map (roughness ~0.92),
 * and soft ambient occlusion vignette (#CFC6B4) around the book's base.
 */
export function createLinenTextures(): LinenTextureSet {
  const size = 1024;
  const { canvas: cMap, ctx } = makeCanvas(size, size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size, size);
  const { canvas: cRough, ctx: rCtx } = makeCanvas(size, size);
  const rand = mulberry32(4211);

  ctx.fillStyle = '#EAE4D7';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#EBEBEB'; // ~0.92 roughness
  rCtx.fillRect(0, 0, size, size);

  // Fine woven linen threads (warp & weft)
  for (let i = 0; i < size; i += 3) {
    const warpAlpha = 0.028 + rand() * 0.032;
    const warpShade = rand() > 0.5 ? `rgba(180,168,148,${warpAlpha})` : `rgba(255,252,244,${warpAlpha})`;
    ctx.fillStyle = warpShade;
    ctx.fillRect(i, 0, 1.5, size);

    const weftAlpha = 0.025 + rand() * 0.03;
    const weftShade = rand() > 0.5 ? `rgba(176,164,145,${weftAlpha})` : `rgba(255,251,243,${weftAlpha})`;
    ctx.fillStyle = weftShade;
    ctx.fillRect(0, i, size, 1.5);

    const bTone = Math.floor(114 + rand() * 28);
    bCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
    bCtx.fillRect(i, 0, 1.5, size);
    const bTone2 = Math.floor(110 + rand() * 32);
    bCtx.fillStyle = `rgba(${bTone2},${bTone2},${bTone2},0.55)`;
    bCtx.fillRect(0, i, size, 1.5);
  }

  // Organic flax slubs
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 24;
    const horiz = rand() > 0.5;
    ctx.fillStyle = `rgba(162,149,129,${0.05 + rand() * 0.06})`;
    ctx.fillRect(x, y, horiz ? len : 1.2, horiz ? 1.2 : len);
    rCtx.fillStyle = `rgba(220,220,220,${0.18 + rand() * 0.15})`;
    rCtx.fillRect(x, y, horiz ? len : 1.5, horiz ? 1.5 : len);
  }

  // Soft ambient occlusion vignette (#CFC6B4) around book base & table perimeter
  const centerAo = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.14, size * 0.5, size * 0.5, size * 0.44);
  centerAo.addColorStop(0, 'rgba(207, 198, 180, 0.52)');
  centerAo.addColorStop(0.55, 'rgba(207, 198, 180, 0.18)');
  centerAo.addColorStop(1, 'rgba(207, 198, 180, 0)');
  ctx.fillStyle = centerAo;
  ctx.fillRect(0, 0, size, size);

  const outerVig = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.25, size * 0.5, size * 0.5, size * 0.68);
  outerVig.addColorStop(0, 'rgba(207, 198, 180, 0)');
  outerVig.addColorStop(1, 'rgba(182, 170, 150, 0.42)');
  ctx.fillStyle = outerVig;
  ctx.fillRect(0, 0, size, size);

  return {
    map: toTexture(cMap, true),
    bumpMap: toTexture(cBump, false),
    roughnessMap: toTexture(cRough, false),
  };
}

export interface BookclothTextureSet {
  frontMap: THREE.CanvasTexture;
  frontRoughnessMap: THREE.CanvasTexture;
  frontMetalnessMap: THREE.CanvasTexture;
  clothMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Deep moss-charcoal bookcloth (#262B26), canvas weave bump map,
 * gold-foil stamped border rules (#C5A059), and debossed gold-foil KIN title & subtitle.
 */
export function createBookclothTextures(): BookclothTextureSet {
  const w = 1024;
  const h = 1360;
  const { canvas: clothC, ctx: clothCtx } = makeCanvas(w, h);
  const { canvas: bumpC, ctx: bumpCtx } = makeCanvas(w, h);
  const { canvas: frontC, ctx: frontCtx } = makeCanvas(w, h);
  const { canvas: roughC, ctx: roughCtx } = makeCanvas(w, h);
  const { canvas: metalC, ctx: metalCtx } = makeCanvas(w, h);
  const rand = mulberry32(9917);

  // Base moss-charcoal bookcloth
  clothCtx.fillStyle = '#262B26';
  clothCtx.fillRect(0, 0, w, h);

  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, w, h);

  roughCtx.fillStyle = '#DFDFDF'; // Matte cloth (~0.87)
  roughCtx.fillRect(0, 0, w, h);

  metalCtx.fillStyle = '#080808'; // Non-metallic cloth
  metalCtx.fillRect(0, 0, w, h);

  // Canvas weave texture
  for (let x = 0; x < w; x += 3) {
    const shade = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.065)';
    clothCtx.fillStyle = shade;
    clothCtx.fillRect(x, 0, 1.4, h);
    const b = Math.floor(110 + rand() * 35);
    bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
    bumpCtx.fillRect(x, 0, 1.4, h);
  }
  for (let y = 0; y < h; y += 3) {
    const shade = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.055)';
    clothCtx.fillStyle = shade;
    clothCtx.fillRect(0, y, w, 1.4);
    const b = Math.floor(112 + rand() * 30);
    bumpCtx.fillStyle = `rgba(${b},${b},${b},0.5)`;
    bumpCtx.fillRect(0, y, w, 1.4);
  }

  // Spine hinge blind-deboss groove along left edge
  const hingeGrad = clothCtx.createLinearGradient(0, 0, 92, 0);
  hingeGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
  hingeGrad.addColorStop(0.55, 'rgba(0,0,0,0.06)');
  hingeGrad.addColorStop(0.75, 'rgba(0,0,0,0.28)');
  hingeGrad.addColorStop(1, 'rgba(0,0,0,0)');
  clothCtx.fillStyle = hingeGrad;
  clothCtx.fillRect(0, 0, 92, h);

  // Copy woven cloth base onto front cover
  frontCtx.drawImage(clothC as unknown as CanvasImageSource, 0, 0);

  // Helper to stamp gold foil simultaneously into albedo, roughness, metalness, and deboss bump
  const stampGold = (drawFn: (c: Ctx2D) => void) => {
    // Subtle dark deboss bevel offset
    frontCtx.save();
    frontCtx.translate(0, 2);
    frontCtx.fillStyle = 'rgba(8,10,8,0.65)';
    frontCtx.strokeStyle = 'rgba(8,10,8,0.65)';
    drawFn(frontCtx);
    frontCtx.restore();

    // Rich metallic gold foil gradient (#C5A059)
    const goldGrad = frontCtx.createLinearGradient(140, 200, w - 140, h - 200);
    goldGrad.addColorStop(0, '#D7B56E');
    goldGrad.addColorStop(0.45, '#C5A059');
    goldGrad.addColorStop(0.75, '#B28C43');
    goldGrad.addColorStop(1, '#D4B26A');
    frontCtx.fillStyle = goldGrad;
    frontCtx.strokeStyle = goldGrad;
    drawFn(frontCtx);

    // Polished foil roughness (smooth) & high metalness
    roughCtx.fillStyle = '#383838';
    roughCtx.strokeStyle = '#383838';
    drawFn(roughCtx);

    metalCtx.fillStyle = '#E6E6E6';
    metalCtx.strokeStyle = '#E6E6E6';
    drawFn(metalCtx);

    // Debossed impression in bump map
    bumpCtx.fillStyle = '#3C3C3C';
    bumpCtx.strokeStyle = '#3C3C3C';
    drawFn(bumpCtx);
  };

  // Stamped outer & inner gold-foil border rules
  stampGold(c => {
    c.lineWidth = 3;
    c.strokeRect(112, 86, w - 186, h - 172);
    c.lineWidth = 1.25;
    c.strokeRect(128, 102, w - 218, h - 204);

    // Fine-press corner florets
    const corners: [number, number][] = [
      [128, 102],
      [w - 90, 102],
      [128, h - 102],
      [w - 90, h - 102],
    ];
    for (const [cx, cy] of corners) {
      c.beginPath();
      c.arc(cx, cy, 7, 0, Math.PI * 2);
      c.stroke();
    }
  });

  // Official KIN emblem (kin-mark.svg) stamped in debossed gold foil above title
  const centerX = w * 0.52;
  stampGold(c => {
    c.save();
    const scale = 1.18;
    const markSize = 120 * scale;
    c.translate(centerX - markSize / 2, 260);
    c.scale(scale, scale);
    if (typeof Path2D !== 'undefined') {
      const kBody = new Path2D('M18 18h24v34l34-34h32L63 60l45 42H75L42 69v33H18z');
      const kWedge = new Path2D('M42 52l12-12v17L42 69z');
      c.fill(kBody);
      c.save();
      c.globalAlpha = 0.72;
      c.fill(kWedge);
      c.restore();
    }
    c.restore();

    c.beginPath();
    c.moveTo(centerX - 160, 445);
    c.lineTo(centerX + 160, 445);
    c.lineWidth = 1.4;
    c.stroke();
  });

  // Debossed Cover Title: Cormorant Garamond 600, uppercase, tracking 0.08em
  stampGold(c => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 132px "Cormorant Garamond", Georgia, serif';
    // Emulate tracking 0.08em explicitly for universal canvas support
    const letters = BOOK_META.title.split('');
    const spacing = 18;
    const widths = letters.map(ch => c.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spacing * (letters.length - 1);
    let cursor = centerX - totalW / 2;
    for (let i = 0; i < letters.length; i++) {
      c.fillText(letters[i], cursor + widths[i] / 2, 560);
      cursor += widths[i] + spacing;
    }
  });

  // Subtitle from README.md
  stampGold(c => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic 400 34px "Cormorant Garamond", Georgia, serif';
    c.fillText('Groups, Chat, Calls, Agents,', centerX, 684);
    c.fillText('Plugins, Tickets & Sprints', centerX, 730);

    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(centerX - 96, 782);
    c.lineTo(centerX + 96, 782);
    c.stroke();

    c.font = '400 18px "JetBrains Mono", monospace';
    c.fillText('THE LONG LIGHT EDITION · FOUR SPREADS', centerX, 1140);
    c.fillText('CLICK COVER TO OPEN', centerX, 1185);
  });

  return {
    frontMap: toTexture(frontC, true),
    frontRoughnessMap: toTexture(roughC, false),
    frontMetalnessMap: toTexture(metalC, false),
    clothMap: toTexture(clothC, true),
    bumpMap: toTexture(bumpC, false),
  };
}

export interface PaperTextureSet {
  leftMap: THREE.CanvasTexture;
  rightMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  edgeMap: THREE.CanvasTexture;
}

/**
 * Archival cotton rag (#FAF6EE), subtle fiber noise texture, matte finish (roughness 0.85),
 * with soft spine gutter occlusion on inner margins.
 */
export function createPaperTextures(): PaperTextureSet {
  const w = 768;
  const h = 1024;
  const { canvas: leftC, ctx: lCtx } = makeCanvas(w, h);
  const { canvas: rightC, ctx: rCtx } = makeCanvas(w, h);
  const { canvas: bumpC, ctx: bCtx } = makeCanvas(w, h);
  const rand = mulberry32(7731);

  const drawRagBase = (ctx: Ctx2D) => {
    ctx.fillStyle = '#FAF6EE';
    ctx.fillRect(0, 0, w, h);
    // Subtle cotton fiber speckles
    for (let i = 0; i < 4200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(186,174,154,0.09)' : 'rgba(255,253,248,0.18)';
      ctx.fillRect(x, y, r * 2.2, r);
    }
    // Fine laid paper chain lines
    ctx.strokeStyle = 'rgba(176,162,140,0.06)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  };

  drawRagBase(lCtx);
  drawRagBase(rCtx);

  // Left page gutter shadow on right edge
  const lGutter = lCtx.createLinearGradient(w - 110, 0, w, 0);
  lGutter.addColorStop(0, 'rgba(35, 31, 29, 0)');
  lGutter.addColorStop(0.75, 'rgba(35, 31, 29, 0.05)');
  lGutter.addColorStop(1, 'rgba(35, 31, 29, 0.16)');
  lCtx.fillStyle = lGutter;
  lCtx.fillRect(w - 110, 0, 110, h);

  // Right page gutter shadow on left edge
  const rGutter = rCtx.createLinearGradient(0, 0, 110, 0);
  rGutter.addColorStop(0, 'rgba(35, 31, 29, 0.16)');
  rGutter.addColorStop(0.25, 'rgba(35, 31, 29, 0.05)');
  rGutter.addColorStop(1, 'rgba(35, 31, 29, 0)');
  rCtx.fillStyle = rGutter;
  rCtx.fillRect(0, 0, 110, h);

  // Fine-press subtle page border hairlines
  const drawFrameRule = (ctx: Ctx2D) => {
    ctx.strokeStyle = 'rgba(35, 31, 29, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(42, 42, w - 84, h - 84);
  };
  drawFrameRule(lCtx);
  drawFrameRule(rCtx);

  // Paper fiber bump map
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 6500; i++) {
    const v = Math.floor(114 + rand() * 28);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 1.5);
  }

  // Stacked page-block edge texture
  const { canvas: edgeC, ctx: eCtx } = makeCanvas(256, 256);
  eCtx.fillStyle = '#EFE9DB';
  eCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    eCtx.fillStyle = y % 6 === 0 ? 'rgba(130,118,98,0.28)' : 'rgba(255,252,245,0.35)';
    eCtx.fillRect(0, y, 256, 1.3);
  }

  return {
    leftMap: toTexture(leftC, true),
    rightMap: toTexture(rightC, true),
    bumpMap: toTexture(bumpC, false),
    edgeMap: toTexture(edgeC, true),
  };
}

function addPaperGrainOverlay(ctx: Ctx2D, w: number, h: number, seed: number) {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,244,0.06)' : 'rgba(20,16,12,0.06)';
    ctx.fillRect(rand() * w, rand() * h, 1.5 + rand() * 3, 1 + rand() * 2);
  }
  ctx.restore();
}

export interface DioramaTextureBundle {
  backdrop: THREE.CanvasTexture;
  layers: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];
}

/**
 * Generates custom 4-layer paper-cut diorama textures (+ backdrop sky) for each of the 4 spreads.
 * Transparent cutouts allow true Z-depth parallax (0.015 spacing) and inter-layer shadows in 3D.
 */
export function createDioramaTextures(spreadIndex: number): DioramaTextureBundle {
  const spread = SPREADS[spreadIndex] || SPREADS[0];
  const [cBack, c1, c2, c3, c4] = spread.layers;
  const w = 720;
  const h = 920;

  // 0. Backdrop sky / atmospheric wash
  const { canvas: backC, ctx: backCtx } = makeCanvas(w, h);
  const skyGrad = backCtx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, cBack);
  skyGrad.addColorStop(0.7, c1);
  skyGrad.addColorStop(1, c2);
  backCtx.fillStyle = skyGrad;
  backCtx.fillRect(0, 0, w, h);

  // Celestial disk (rising sun, zenith sun, setting sun, or crescent moon + stars)
  if (spread.id === 'dawn') {
    const sunG = backCtx.createRadialGradient(w * 0.52, h * 0.44, 10, w * 0.52, h * 0.44, 155);
    sunG.addColorStop(0, '#FFF8EE');
    sunG.addColorStop(0.45, 'rgba(255,214,186,0.75)');
    sunG.addColorStop(1, 'rgba(255,214,186,0)');
    backCtx.fillStyle = sunG;
    backCtx.beginPath();
    backCtx.arc(w * 0.52, h * 0.44, 155, 0, Math.PI * 2);
    backCtx.fill();
  } else if (spread.id === 'noon') {
    const sunG = backCtx.createRadialGradient(w * 0.5, h * 0.24, 12, w * 0.5, h * 0.24, 175);
    sunG.addColorStop(0, '#FFFFFF');
    sunG.addColorStop(0.5, 'rgba(255,253,247,0.55)');
    sunG.addColorStop(1, 'rgba(255,253,247,0)');
    backCtx.fillStyle = sunG;
    backCtx.beginPath();
    backCtx.arc(w * 0.5, h * 0.24, 175, 0, Math.PI * 2);
    backCtx.fill();
  } else if (spread.id === 'golden') {
    const sunG = backCtx.createRadialGradient(w * 0.5, h * 0.48, 22, w * 0.5, h * 0.48, 175);
    sunG.addColorStop(0, '#FFF2D6');
    sunG.addColorStop(0.4, 'rgba(255,179,107,0.85)');
    sunG.addColorStop(1, 'rgba(255,179,107,0)');
    backCtx.fillStyle = sunG;
    backCtx.beginPath();
    backCtx.arc(w * 0.5, h * 0.48, 175, 0, Math.PI * 2);
    backCtx.fill();
  } else {
    // Dusk starfield + pale crescent moon
    const rand = mulberry32(810);
    for (let i = 0; i < 85; i++) {
      backCtx.fillStyle = `rgba(235, 241, 255, ${0.25 + rand() * 0.65})`;
      const sx = rand() * w;
      const sy = rand() * h * 0.62;
      backCtx.beginPath();
      backCtx.arc(sx, sy, 0.9 + rand() * 1.9, 0, Math.PI * 2);
      backCtx.fill();
    }
    backCtx.fillStyle = '#E6EEFF';
    backCtx.beginPath();
    backCtx.arc(w * 0.68, h * 0.24, 34, 0, Math.PI * 2);
    backCtx.fill();
    backCtx.fillStyle = cBack;
    backCtx.beginPath();
    backCtx.arc(w * 0.68 + 13, h * 0.24 - 6, 30, 0, Math.PI * 2);
    backCtx.fill();
  }
  addPaperGrainOverlay(backCtx, w, h, 100 + spreadIndex);

  // Build 4 Z-spaced cut paper layers
  const layerColors: [string, string, string, string] = [c1, c2, c3, c4];
  const canvases = layerColors.map(() => makeCanvas(w, h));

  const drawCut = (layerIdx: number, drawPath: (ctx: Ctx2D) => void) => {
    const { ctx } = canvases[layerIdx];
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = layerColors[layerIdx];
    drawPath(ctx);
    // Crisp paper-cut bevel rim
    ctx.strokeStyle = 'rgba(255,250,242,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    addPaperGrainOverlay(ctx, w, h, 500 + spreadIndex * 10 + layerIdx);
  };

  if (spread.id === 'dawn') {
    // Spread 1 (Dawn): Kinship & Gathering — Misty peaks, stepping stones, gathering bridge & stone lanterns
    drawCut(0, ctx => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.56);
      ctx.quadraticCurveTo(w * 0.22, h * 0.36, w * 0.44, h * 0.49);
      ctx.quadraticCurveTo(w * 0.68, h * 0.30, w, h * 0.46);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(1, ctx => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.63);
      ctx.bezierCurveTo(w * 0.2, h * 0.52, w * 0.35, h * 0.58, w * 0.52, h * 0.60);
      ctx.bezierCurveTo(w * 0.72, h * 0.45, w * 0.85, h * 0.54, w, h * 0.57);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(2, ctx => {
      // Arched timber/stone bridge connecting two banks
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.66);
      ctx.quadraticCurveTo(w * 0.5, h * 0.52, w, h * 0.66);
      ctx.lineTo(w, h);
      ctx.closePath();
      // Cut out under-arch reflection opening
      ctx.moveTo(w * 0.16, h * 0.84);
      ctx.quadraticCurveTo(w * 0.5, h * 0.60, w * 0.84, h * 0.84);
      ctx.lineTo(w * 0.84, h);
      ctx.lineTo(w * 0.16, h);
      ctx.closePath();
      ctx.fill('evenodd');
      // Three silhouetted companions meeting on the bridge
      for (const px of [w * 0.44, w * 0.5, w * 0.56]) {
        ctx.beginPath();
        ctx.arc(px, h * 0.555, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(px - 6, h * 0.565, 12, 34);
      }
    });
    drawCut(3, ctx => {
      // Foreground pine boughs & framing botanical arch
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      // Inner organic oval window cut out
      ctx.moveTo(w * 0.5, h * 0.1);
      ctx.bezierCurveTo(w * 0.9, h * 0.1, w * 0.92, h * 0.86, w * 0.5, h * 0.87);
      ctx.bezierCurveTo(w * 0.08, h * 0.86, w * 0.1, h * 0.1, w * 0.5, h * 0.1);
      ctx.fill('evenodd');
      // Foreground reeds
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.82);
      ctx.quadraticCurveTo(w * 0.25, h * 0.77, w * 0.5, h * 0.86);
      ctx.quadraticCurveTo(w * 0.78, h * 0.76, w, h * 0.83);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
  } else if (spread.id === 'noon') {
    // Spread 2 (High Noon): Living Rooms & Voices — Sunlit botanical conservatory & acoustic arches
    drawCut(0, ctx => {
      // Sunlit conservatory dome ribs in background
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.42);
      ctx.quadraticCurveTo(w * 0.5, h * 0.12, w, h * 0.42);
      ctx.lineTo(w, h);
      ctx.closePath();
      // Glass dome cutout
      ctx.moveTo(w * 0.14, h * 0.64);
      ctx.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.86, h * 0.64);
      ctx.lineTo(w * 0.86, h * 0.85);
      ctx.lineTo(w * 0.14, h * 0.85);
      ctx.closePath();
      ctx.fill('evenodd');
    });
    drawCut(1, ctx => {
      // Midground terraced hills and acoustic colonnade
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.52);
      ctx.lineTo(w, h * 0.52);
      ctx.lineTo(w, h);
      ctx.closePath();
      for (let i = 0; i < 3; i++) {
        const ax = w * (0.14 + i * 0.27);
        const aw = w * 0.18;
        ctx.moveTo(ax, h * 0.82);
        ctx.lineTo(ax, h * 0.64);
        ctx.arc(ax + aw / 2, h * 0.64, aw / 2, Math.PI, 0);
        ctx.lineTo(ax + aw, h * 0.82);
        ctx.closePath();
      }
      ctx.fill('evenodd');
    });
    drawCut(2, ctx => {
      // Botanical palm & fern fronds framing conversation courtyard
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.68);
      ctx.quadraticCurveTo(w * 0.18, h * 0.56, w * 0.34, h * 0.72);
      ctx.quadraticCurveTo(w * 0.5, h * 0.82, w * 0.66, h * 0.70);
      ctx.quadraticCurveTo(w * 0.84, h * 0.55, w, h * 0.66);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // Hanging foliage silhouettes
      for (const lx of [w * 0.22, w * 0.78]) {
        ctx.beginPath();
        ctx.ellipse(lx, h * 0.28, 36, 92, lx < w / 2 ? -0.35 : 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    drawCut(3, ctx => {
      // Foreground arched window frame
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.moveTo(w * 0.11, h * 0.88);
      ctx.lineTo(w * 0.11, h * 0.34);
      ctx.arc(w * 0.5, h * 0.34, w * 0.39, Math.PI, 0);
      ctx.lineTo(w * 0.89, h * 0.88);
      ctx.closePath();
      ctx.fill('evenodd');
    });
  } else if (spread.id === 'golden') {
    // Spread 3 (Golden Hour): Agents & Guild Plugins — Clockwork astrolabe rings & workshop shelves
    drawCut(0, ctx => {
      // Concentric celestial astrolabe ring
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, 210, 0, Math.PI * 2);
      ctx.arc(w * 0.5, h * 0.44, 165, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.7);
      ctx.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.7);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(1, ctx => {
      // Inner mechanical gear / compass meridian
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, 132, 0, Math.PI * 2);
      ctx.arc(w * 0.5, h * 0.44, 96, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      // Crosshair meridian
      ctx.fillRect(w * 0.5 - 5, h * 0.16, 10, h * 0.58);
      ctx.fillRect(w * 0.2, h * 0.44 - 5, w * 0.6, 10);
    });
    drawCut(2, ctx => {
      // Guild library gables and rooftops
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.62);
      ctx.lineTo(w * 0.16, h * 0.48);
      ctx.lineTo(w * 0.32, h * 0.64);
      ctx.lineTo(w * 0.42, h * 0.64);
      ctx.lineTo(w * 0.5, h * 0.56);
      ctx.lineTo(w * 0.58, h * 0.64);
      ctx.lineTo(w * 0.68, h * 0.64);
      ctx.lineTo(w * 0.84, h * 0.48);
      ctx.lineTo(w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(3, ctx => {
      // Ornate pointed guild arch frame
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.moveTo(w * 0.1, h * 0.88);
      ctx.lineTo(w * 0.1, h * 0.4);
      ctx.quadraticCurveTo(w * 0.12, h * 0.14, w * 0.5, h * 0.08);
      ctx.quadraticCurveTo(w * 0.88, h * 0.14, w * 0.9, h * 0.4);
      ctx.lineTo(w * 0.9, h * 0.88);
      ctx.closePath();
      ctx.fill('evenodd');
    });
  } else {
    // Spread 4 (Dusk): Craft, Pods & Dossier — Starlit observatory, three-node pod constellation, and seal
    drawCut(0, ctx => {
      // Distant twilight ridge + observatory dome
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.62);
      ctx.quadraticCurveTo(w * 0.28, h * 0.50, w * 0.42, h * 0.58);
      ctx.arc(w * 0.5, h * 0.58, 72, Math.PI, 0);
      ctx.quadraticCurveTo(w * 0.78, h * 0.52, w, h * 0.60);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(1, ctx => {
      // Constellation triangle representing a 3-stranger Pod
      ctx.lineWidth = 5;
      ctx.strokeStyle = layerColors[1];
      const pts: [number, number][] = [
        [w * 0.34, h * 0.36],
        [w * 0.64, h * 0.32],
        [w * 0.48, h * 0.50],
      ];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.closePath();
      ctx.stroke();
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      // Midground hills
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.70);
      ctx.quadraticCurveTo(w * 0.5, h * 0.60, w, h * 0.72);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(2, ctx => {
      // Drafting studio silhouettes & cypress trees
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.76);
      ctx.lineTo(w * 0.14, h * 0.74);
      ctx.quadraticCurveTo(w * 0.19, h * 0.42, w * 0.24, h * 0.75);
      ctx.lineTo(w * 0.76, h * 0.76);
      ctx.quadraticCurveTo(w * 0.81, h * 0.45, w * 0.86, h * 0.75);
      ctx.lineTo(w, h * 0.76);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
    drawCut(3, ctx => {
      // Deep dusk celestial keyhole / seal frame
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.moveTo(w * 0.5, h * 0.11);
      ctx.arc(w * 0.5, h * 0.47, w * 0.38, -Math.PI / 2, Math.PI * 1.5);
      ctx.fill('evenodd');
      // Bottom shelf ledge
      ctx.fillRect(0, h * 0.83, w, h * 0.17);
    });
  }

  return {
    backdrop: toTexture(backC, true),
    layers: [
      toTexture(canvases[0].canvas, true),
      toTexture(canvases[1].canvas, true),
      toTexture(canvases[2].canvas, true),
      toTexture(canvases[3].canvas, true),
    ],
  };
}

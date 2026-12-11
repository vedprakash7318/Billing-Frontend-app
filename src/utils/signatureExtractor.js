/**
 * Extracts ONLY the handwritten signature from any uploaded photo or image:
 *  1. Handles uneven paper shadows/lighting via local tile background estimation (85th-percentile luminance).
 *  2. Supports blue/black pen ink on white/grey/off-white paper as well as already-transparent PNGs.
 *  3. Removes background (makes transparent), cleans isolated specks, tightly auto-crops to signature bounds,
 *     and outputs a crisp dark transparent PNG ready for thermal printing, PDF, and digital receipts.
 */

const PRESETS = {
  LIGHT: { lumDrop: 20, strongDrop: 46, chromaMin: 22 },
  AUTO: { lumDrop: 30, strongDrop: 58, chromaMin: 28 },
  DARK: { lumDrop: 42, strongDrop: 74, chromaMin: 36 },
};

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load nahi ho payi. Kripya valid PNG/JPG photo select karein.'));
    img.src = src;
  });
}

function trimOutlierMargins(mask, width, height) {
  const rowCounts = new Int32Array(height);
  const colCounts = new Int32Array(width);
  let totalInk = 0;

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      if (mask[rowOff + x]) {
        rowSum++;
        colCounts[x]++;
      }
    }
    rowCounts[y] = rowSum;
    totalInk += rowSum;
  }

  if (totalInk < 15) {
    return null;
  }

  // Locate tight bounds while ignoring faint 1-pixel camera border lines on extreme outer 2% edges
  const minEdgeGuardX = Math.floor(width * 0.015);
  const minEdgeGuardY = Math.floor(height * 0.015);

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const onExtremeY = y < minEdgeGuardY || y > height - 1 - minEdgeGuardY;
    if (rowCounts[y] > (onExtremeY ? 4 : 0)) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  for (let x = 0; x < width; x++) {
    const onExtremeX = x < minEdgeGuardX || x > width - 1 - minEdgeGuardX;
    if (colCounts[x] > (onExtremeX ? 4 : 0)) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }

  if (maxX <= minX || maxY <= minY) {
    // Fallback without edge guard if signature touched extreme border
    minX = width;
    maxX = -1;
    minY = height;
    maxY = -1;
    for (let y = 0; y < height; y++) {
      if (rowCounts[y] > 0) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    for (let x = 0; x < width; x++) {
      if (colCounts[x] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null;
  return { minX, minY, maxX, maxY };
}

export async function extractSignatureFromFile(file, sensitivity = 'AUTO') {
  if (!file) throw new Error('Please choose a signature image file.');
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (PNG, JPG, WebP) are supported.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxWorkDim = 680;
    const scale = Math.min(1, maxWorkDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1) * scale));
    const height = Math.max(1, Math.round((img.height || 1) * scale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = width;
    workCanvas.height = height;
    const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const totalPixels = width * height;

    const lum = new Float32Array(totalPixels);
    const chroma = new Float32Array(totalPixels);
    const alphaArr = new Uint8Array(totalPixels);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      alphaArr[p] = data[i + 3];
      lum[p] = 0.299 * r + 0.587 * g + 0.114 * b;
      chroma[p] = Math.max(r, g, b) - Math.min(r, g, b);
    }

    // Fast O(N) tile background luminance via 64-bin histogram (zero array allocations/sorting)
    const tileSize = Math.max(14, Math.round(Math.min(width, height) / 14));
    const cols = Math.ceil(width / tileSize);
    const rows = Math.ceil(height / tileSize);
    const tileBg = new Float32Array(cols * rows);
    const hist = new Uint16Array(64);

    for (let ty = 0; ty < rows; ty++) {
      const y0 = ty * tileSize;
      const y1 = Math.min(height, y0 + tileSize);
      for (let tx = 0; tx < cols; tx++) {
        const x0 = tx * tileSize;
        const x1 = Math.min(width, x0 + tileSize);
        hist.fill(0);
        let sampleCount = 0;
        const stride = Math.max(1, Math.floor(((y1 - y0) * (x1 - x0)) / 96));
        let idx = 0;
        for (let y = y0; y < y1; y++) {
          const rowOff = y * width;
          for (let x = x0; x < x1; x++) {
            if (idx % stride === 0 && alphaArr[rowOff + x] > 40) {
              const bin = Math.min(63, lum[rowOff + x] >> 2);
              hist[bin]++;
              sampleCount++;
            }
            idx++;
          }
        }
        if (sampleCount === 0) {
          tileBg[ty * cols + tx] = 255;
        } else {
          const target = Math.floor(sampleCount * 0.86);
          let cum = 0;
          let pickedBin = 63;
          for (let b = 0; b < 64; b++) {
            cum += hist[b];
            if (cum >= target) {
              pickedBin = b;
              break;
            }
          }
          tileBg[ty * cols + tx] = pickedBin * 4 + 2;
        }
      }
    }

    const cfg = PRESETS[sensitivity] || PRESETS.AUTO;
    const rawMask = new Uint8Array(totalPixels);
    const inkStrength = new Float32Array(totalPixels);

    // Check if image already has substantial transparency (digital PNG signature)
    let transparentCount = 0;
    for (let p = 0; p < totalPixels; p += 17) {
      if (alphaArr[p] < 30) transparentCount++;
    }
    const isTransparentPng = transparentCount > (totalPixels / 17) * 0.25;

    for (let y = 0; y < height; y++) {
      const ty = Math.min(rows - 1, Math.floor(y / tileSize));
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        const p = rowOff + x;
        const a = alphaArr[p];
        if (a < 35) continue;

        if (isTransparentPng) {
          if (lum[p] < 235) {
            rawMask[p] = 1;
            inkStrength[p] = Math.min(1, Math.max(a / 255, (235 - lum[p]) / 120));
          }
          continue;
        }

        const tx = Math.min(cols - 1, Math.floor(x / tileSize));
        const localBg = Math.max(90, tileBg[ty * cols + tx]);
        const drop = localBg - lum[p];
        const isBlueInkStroke = chroma[p] > cfg.chromaMin && drop > Math.max(12, cfg.lumDrop * 0.45);

        if (drop > cfg.lumDrop || isBlueInkStroke) {
          rawMask[p] = 1;
          inkStrength[p] = Math.min(1, Math.max(drop, isBlueInkStroke ? drop + 18 : 0) / cfg.strongDrop);
        }
      }
    }

    // Despeckle isolated 1-pixel grain unless strongly darker than local background
    const cleanMask = new Uint8Array(totalPixels);
    for (let y = 1; y < height - 1; y++) {
      const rowOff = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = rowOff + x;
        if (!rawMask[p]) continue;
        let neighbors =
          rawMask[p - 1] +
          rawMask[p + 1] +
          rawMask[p - width] +
          rawMask[p + width] +
          rawMask[p - width - 1] +
          rawMask[p - width + 1] +
          rawMask[p + width - 1] +
          rawMask[p + width + 1];
        if (neighbors >= 1 || inkStrength[p] > 0.85) {
          cleanMask[p] = 1;
        }
      }
    }

    const bounds = trimOutlierMargins(cleanMask, width, height);
    if (!bounds) {
      throw new Error(
        'Image me clear signature detect nahi ho paya. Kripya safed kagaz par dark pen se sign karke upload karein (ya sensitivity "Light Pen" try karein).'
      );
    }

    // Render detected ink as crisp dark transparent PNG inside tight bounding box
    const pad = 10;
    const cropX = Math.max(0, bounds.minX - pad);
    const cropY = Math.max(0, bounds.minY - pad);
    const cropW = Math.min(width - cropX, bounds.maxX - bounds.minX + 1 + pad * 2);
    const cropH = Math.min(height - cropY, bounds.maxY - bounds.minY + 1 + pad * 2);

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cropW;
    cropCanvas.height = cropH;
    const cropCtx = cropCanvas.getContext('2d');
    const outImg = cropCtx.createImageData(cropW, cropH);
    const out = outImg.data;

    for (let cy = 0; cy < cropH; cy++) {
      const sy = cropY + cy;
      const sRow = sy * width;
      const dRow = cy * cropW;
      for (let cx = 0; cx < cropW; cx++) {
        const sx = cropX + cx;
        const sp = sRow + sx;
        const dp = (dRow + cx) * 4;
        if (cleanMask[sp]) {
          // Crisp dark slate/navy ink so it prints sharply on both digital bills and B&W thermal printers
          const alphaVal = Math.max(115, Math.min(255, Math.round(inkStrength[sp] * 255)));
          out[dp] = 15;
          out[dp + 1] = 23;
          out[dp + 2] = 42;
          out[dp + 3] = alphaVal;
        } else {
          out[dp + 3] = 0;
        }
      }
    }
    cropCtx.putImageData(outImg, 0, 0);

    // Resize final PNG neatly for compact thermal/digital bills (max 480x180)
    const maxOutW = 480;
    const maxOutH = 180;
    const outScale = Math.min(1, maxOutW / cropW, maxOutH / cropH);
    const finalW = Math.max(1, Math.round(cropW * outScale));
    const finalH = Math.max(1, Math.round(cropH * outScale));

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = finalW;
    finalCanvas.height = finalH;
    const finalCtx = finalCanvas.getContext('2d');
    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = 'high';
    finalCtx.drawImage(cropCanvas, 0, 0, finalW, finalH);

    const blob = await new Promise((resolve, reject) => {
      finalCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to generate signature PNG'))),
        'image/png',
        0.95
      );
    });

    const dataUrl = finalCanvas.toDataURL('image/png');
    return {
      blob,
      dataUrl,
      width: finalW,
      height: finalH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

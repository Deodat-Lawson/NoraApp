"use client";

// Photos go through here on their way to localStorage. Browsers cap an origin's
// localStorage at ~5–10 MB total — a raw 12-megapixel JPEG would eat that in
// one shot. So we resize and recompress before saving. The result is a
// data: URL that <img src> can use directly.

export type ResizedPhoto = {
  dataUrl: string;
  width: number;
  height: number;
  approxKb: number;
};

const DEFAULT_MAX_DIM = 1400;
const DEFAULT_QUALITY = 0.82;

export async function readAndResize(
  file: File,
  maxDim = DEFAULT_MAX_DIM,
  quality = DEFAULT_QUALITY
): Promise<ResizedPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`Not an image: ${file.type || file.name}`);
  }

  // Load the file into an Image element. We use createObjectURL so we don't
  // have to base64 it twice (once to decode, once to encode).
  const objectUrl = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImage(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  // Compute target dimensions while preserving aspect ratio.
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const targetW = Math.round(img.naturalWidth * scale);
  const targetH = Math.round(img.naturalHeight * scale);

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot get 2D canvas context");

  // High-quality downscale.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);

  return { dataUrl, width: targetW, height: targetH, approxKb };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

// Rough estimate of remaining localStorage budget. Browsers don't expose the
// real quota but we can ask navigator.storage on modern browsers.
export async function estimateRemainingMb(): Promise<number | null> {
  if (typeof navigator === "undefined" || !("storage" in navigator)) return null;
  try {
    const est = await navigator.storage.estimate();
    if (est.quota && est.usage) {
      return Math.max(0, (est.quota - est.usage) / 1024 / 1024);
    }
  } catch {}
  return null;
}

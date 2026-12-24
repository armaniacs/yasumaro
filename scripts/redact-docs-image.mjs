#!/usr/bin/env node
// Usage: node scripts/redact-docs-image.mjs <in.png> <out.png> <x,y,w,h> [<x,y,w,h> ...]
// Rectangles are in original image pixels. Paints opaque rectangles (no blur, which can be
// reversed) on a canvas and re-encodes the PNG, so the original pixels in those regions and
// all source metadata chunks are not carried over.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const FILL = '#0b0b0b';

const [inPath, outPath, ...rects] = process.argv.slice(2);
if (!inPath || !outPath || rects.length === 0) {
  console.error('usage: redact-docs-image.mjs <in.png> <out.png> <x,y,w,h>...');
  process.exit(2);
}
const boxes = rects.map((r) => {
  const v = r.split(',').map(Number);
  if (v.length !== 4 || v.some((n) => !Number.isFinite(n) || n < 0)) {
    throw new Error(`invalid rectangle: ${r}`);
  }
  return v;
});

const dataUrl = `data:image/png;base64,${readFileSync(inPath).toString('base64')}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const outB64 = await page.evaluate(
    async ({ dataUrl, boxes, fill }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      ctx.fillStyle = fill;
      for (const [x, y, w, h] of boxes) ctx.fillRect(x, y, w, h);
      return c.toDataURL('image/png').split(',')[1];
    },
    { dataUrl, boxes, fill: FILL },
  );
  writeFileSync(outPath, Buffer.from(outB64, 'base64'));
} finally {
  await browser.close();
}

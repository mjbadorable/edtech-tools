import { checkLetterheadFile, isA4Portrait } from './validate';
import type { Letterhead } from './types';

const TARGET_WIDTH = 1654; // A4 at 200 dpi

const readDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error('The file could not be read.'));
    r.readAsDataURL(file);
  });

const decode = (dataUrl: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('The image could not be decoded.'));
    img.src = dataUrl;
  });

/** First page of a PDF drawn to a PNG. pdf.js is loaded only when a PDF is chosen. */
async function rasterizePdf(file: Blob): Promise<{ dataUrl: string; width: number; height: number }> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    if (!isA4Portrait(base.width, base.height)) {
      throw new Error('The PDF page is not A4 portrait (210 x 297 mm).');
    }
    const viewport = page.getViewport({ scale: TARGET_WIDTH / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available in this browser.');
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
  } finally {
    await task.destroy();
  }
}

/** Turns an uploaded PNG, JPG or PDF into a validated A4 letterhead. Throws a readable Error. */
export async function readLetterheadFile(file: File): Promise<Letterhead> {
  const check = checkLetterheadFile(file);
  if (!check.ok) throw new Error(check.reason);

  let dataUrl: string;
  let width: number;
  let height: number;
  if (check.kind === 'pdf') {
    ({ dataUrl, width, height } = await rasterizePdf(file));
  } else {
    dataUrl = await readDataUrl(file);
    ({ width, height } = await decode(dataUrl));
    if (!isA4Portrait(width, height)) {
      throw new Error(`The image is ${width} x ${height} px. A4 portrait (210 x 297 mm proportions) is required.`);
    }
  }
  return { dataUrl, name: file.name, source: 'upload', width, height, updatedAt: new Date().toISOString() };
}

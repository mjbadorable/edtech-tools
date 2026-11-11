export const MAX_LETTERHEAD_BYTES = 8 * 1024 * 1024;
export const A4_RATIO = 297 / 210;

/** The report is A4 portrait, so a letterhead of any other shape would be stretched. */
export function isA4Portrait(width: number, height: number, tolerance = 0.03): boolean {
  if (!(width > 0) || !(height > 0) || !Number.isFinite(width) || !Number.isFinite(height)) return false;
  return Math.abs(height / width - A4_RATIO) / A4_RATIO <= tolerance;
}

export type FileCheck = { ok: true; kind: 'image' | 'pdf' } | { ok: false; reason: string };

/** Accepts PNG, JPEG and PDF only (SVG and GIF are rejected on purpose). */
export function checkLetterheadFile(file: { type: string; size: number; name: string }): FileCheck {
  if (file.size <= 0) return { ok: false, reason: 'The file is empty.' };
  if (file.size > MAX_LETTERHEAD_BYTES) {
    return { ok: false, reason: `The file is larger than ${MAX_LETTERHEAD_BYTES / 1024 / 1024} MB.` };
  }
  const type = file.type.toLowerCase();
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (type === 'image/png' || type === 'image/jpeg') return { ok: true, kind: 'image' };
  if (type === 'application/pdf') return { ok: true, kind: 'pdf' };
  if (type === '') {
    if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') return { ok: true, kind: 'image' };
    if (ext === 'pdf') return { ok: true, kind: 'pdf' };
  }
  return { ok: false, reason: 'Use a PNG, JPG or PDF file.' };
}

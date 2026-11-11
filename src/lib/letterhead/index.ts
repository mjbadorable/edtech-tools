import { clearStoredLetterhead, loadStoredLetterhead, saveLetterhead } from './storage';
import type { Letterhead } from './types';

export type { Letterhead } from './types';
export { readLetterheadFile } from './raster';

/** The official CICT letterhead, bundled with the app (public/letterheads/cict-default.png). */
export const DEFAULT_LETTERHEAD_URL = '/letterheads/cict-default.png';

export async function loadDefaultLetterhead(): Promise<Letterhead | null> {
  try {
    const res = await fetch(DEFAULT_LETTERHEAD_URL);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => reject(new Error('read failed'));
      r.readAsDataURL(blob);
    });
    const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error('decode failed'));
      img.src = dataUrl;
    });
    return { dataUrl, name: 'CICT official letterhead (default)', source: 'default', ...size, updatedAt: '' };
  } catch {
    return null;
  }
}

/** The saved custom letterhead if there is one, otherwise the bundled CICT default. */
export async function getActiveLetterhead(): Promise<Letterhead | null> {
  return (await loadStoredLetterhead()) ?? (await loadDefaultLetterhead());
}

export const setActiveLetterhead = saveLetterhead;
export const resetToDefaultLetterhead = clearStoredLetterhead;

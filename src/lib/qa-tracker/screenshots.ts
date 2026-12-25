export const MAX_TEST_CASE_SCREENSHOTS = 6;
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_SCREENSHOT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export function validateScreenshotFile(
  file: Pick<File, 'type' | 'size' | 'name'>,
): { ok: true } | { ok: false; error: string } {
  const type = (file.type || '').trim().toLowerCase();
  if (!ALLOWED_SCREENSHOT_TYPES.has(type)) {
    return { ok: false, error: 'Only PNG, JPEG, WebP, or GIF images are supported.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'The image file is empty.' };
  }
  if (file.size > MAX_SCREENSHOT_BYTES) {
    return { ok: false, error: 'Screenshot must be 5 MB or smaller.' };
  }
  return { ok: true };
}

export function normalizePastedScreenshot(file: File, now: Date = new Date()): File {
  const existingName = file.name?.trim();
  if (existingName && existingName !== 'image.png') {
    return file;
  }
  const ext =
    file.type === 'image/jpeg'
      ? 'jpg'
      : file.type === 'image/webp'
        ? 'webp'
        : file.type === 'image/gif'
          ? 'gif'
          : 'png';
  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return new File([file], `screenshot-${stamp}.${ext}`, { type: file.type || 'image/png' });
}

export function extractClipboardImages(clipboardData: DataTransfer | null): File[] {
  if (!clipboardData) return [];
  const files: File[] = [];
  if (clipboardData.items && clipboardData.items.length > 0) {
    for (let i = 0; i < clipboardData.items.length; i++) {
      const item = clipboardData.items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(normalizePastedScreenshot(file));
      }
    }
  }
  if (files.length === 0 && clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (file.type.startsWith('image/')) {
        files.push(normalizePastedScreenshot(file));
      }
    }
  }
  return files;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

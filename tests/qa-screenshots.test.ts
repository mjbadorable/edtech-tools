import { describe, expect, it } from 'vitest';
import { createInMemoryQaWorkspaceAdapter } from '../src/lib/qa-tracker/inMemoryWorkspaceAdapter';
import {
  MAX_SCREENSHOT_BYTES,
  MAX_TEST_CASE_SCREENSHOTS,
  formatFileSize,
  normalizePastedScreenshot,
  validateScreenshotFile,
} from '../src/lib/qa-tracker/screenshots';

function makeImageFile(name = 'error.png', type = 'image/png', size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe('test case screenshots', () => {
  it('validates allowed image types and size caps', () => {
    expect(validateScreenshotFile({ name: 'a.png', type: 'image/png', size: 512 })).toEqual({ ok: true });
    expect(validateScreenshotFile({ name: 'a.jpg', type: 'image/jpeg', size: 1024 })).toEqual({ ok: true });
    expect(validateScreenshotFile({ name: 'a.webp', type: 'image/webp', size: 2048 })).toEqual({ ok: true });
    expect(validateScreenshotFile({ name: 'a.gif', type: 'image/gif', size: 2048 })).toEqual({ ok: true });

    expect(validateScreenshotFile({ name: 'x.svg', type: 'image/svg+xml', size: 500 }).ok).toBe(false);
    expect(validateScreenshotFile({ name: 'x.pdf', type: 'application/pdf', size: 500 }).ok).toBe(false);
    expect(validateScreenshotFile({ name: 'empty.png', type: 'image/png', size: 0 }).ok).toBe(false);
    expect(
      validateScreenshotFile({ name: 'huge.png', type: 'image/png', size: MAX_SCREENSHOT_BYTES + 1 }).ok,
    ).toBe(false);
  });

  it('normalizes generic clipboard image.png names with a timestamp', () => {
    const pasted = makeImageFile('image.png', 'image/png', 100);
    const normalized = normalizePastedScreenshot(pasted, new Date('2026-12-25T13:30:00.000Z'));
    expect(normalized.name).toBe('screenshot-2026-12-25T13-30-00.png');

    const named = makeImageFile('login-blocker.png', 'image/png', 100);
    expect(normalizePastedScreenshot(named).name).toBe('login-blocker.png');
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });

  it('attaches, enforces max cap, and removes screenshots in workspace adapter', async () => {
    const adapter = createInMemoryQaWorkspaceAdapter();
    const sysId = await adapter.createSystem({
      name: 'Sample System',
      code: 'SYS',
      environmentUrl: '',
      owner: 'QA',
      version: '1.0',
      phase: 'In QA',
      notes: '',
    });
    const tcId = await adapter.createTestCase(sysId, {
      code: 'TC-001',
      module: 'Login',
      scenario: 'Login as admin',
      expectedResult: 'Logs in',
      status: 'Blocker',
      notes: '',
    });

    await adapter.addTestCaseScreenshot(tcId, makeImageFile('err-1.png'));
    let tc = adapter.getSnapshot().testCases.find((t) => t.id === tcId);
    expect(tc?.screenshots).toHaveLength(1);
    expect(tc?.screenshots?.[0].fileName).toBe('err-1.png');

    for (let i = 2; i <= MAX_TEST_CASE_SCREENSHOTS; i++) {
      await adapter.addTestCaseScreenshot(tcId, makeImageFile(`err-${i}.png`));
    }
    await expect(adapter.addTestCaseScreenshot(tcId, makeImageFile('err-overflow.png'))).rejects.toThrow(
      /Up to 6 screenshots/,
    );

    const firstId = adapter.getSnapshot().testCases.find((t) => t.id === tcId)!.screenshots![0].storageId;
    await adapter.removeTestCaseScreenshot(tcId, firstId);
    tc = adapter.getSnapshot().testCases.find((t) => t.id === tcId);
    expect(tc?.screenshots).toHaveLength(MAX_TEST_CASE_SCREENSHOTS - 1);
  });
});

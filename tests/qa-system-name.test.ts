import { describe, expect, it } from 'vitest';
import { MAX_SYSTEM_NAME, cleanSystemName } from '../convex/qaSystemName';

describe('cleanSystemName', () => {
  it('trims surrounding whitespace', () => {
    expect(cleanSystemName('  Work Flow Deliverable Management System  ')).toBe(
      'Work Flow Deliverable Management System',
    );
  });

  it('collapses runs of inner whitespace and newlines to one space', () => {
    expect(cleanSystemName('Work   Flow\n\tSystem')).toBe('Work Flow System');
  });

  it('caps the name at the maximum length', () => {
    const long = 'A'.repeat(MAX_SYSTEM_NAME + 40);
    expect(cleanSystemName(long)).toHaveLength(MAX_SYSTEM_NAME);
  });

  it('rejects an empty or whitespace-only name', () => {
    expect(() => cleanSystemName('')).toThrow(/name/i);
    expect(() => cleanSystemName('   \n ')).toThrow(/name/i);
  });
});

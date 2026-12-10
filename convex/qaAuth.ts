/**
 * Server-side passcode gate for the personal QA Tracker.
 * Configure via: `npx convex env set QA_TRACKER_SECRET <your-passcode>`
 */
function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function requirePasscode(passcode: string): void {
  const expected = process.env.QA_TRACKER_SECRET?.trim();
  if (!expected) {
    throw new Error('QA_TRACKER_SECRET is not configured on the Convex deployment.');
  }
  const provided = passcode.trim();
  if (!provided || !constantTimeEqual(provided, expected)) {
    throw new Error('Invalid passcode.');
  }
}

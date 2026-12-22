type AttemptWindow = { count: number; startedAt: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const attempts = new Map<string, AttemptWindow>();

function getWindow(key: string): AttemptWindow {
  const now = Date.now();
  const existing = attempts.get(key);
  if (!existing || now - existing.startedAt >= WINDOW_MS) {
    const fresh = { count: 0, startedAt: now };
    attempts.set(key, fresh);
    return fresh;
  }
  return existing;
}

export function loginIsBlocked(key: string): boolean {
  return getWindow(key).count >= MAX_FAILURES;
}

export function recordFailedLogin(key: string): void {
  const window = getWindow(key);
  window.count += 1;

  // Keep the process-local map bounded during long-running development sessions.
  if (attempts.size > 5000) {
    for (const [entryKey, entry] of attempts) {
      if (Date.now() - entry.startedAt >= WINDOW_MS) attempts.delete(entryKey);
    }
  }
}

export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}

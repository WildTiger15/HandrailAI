const PASSCODE_KEY = "handrail_passcode";

export class PasscodeError extends Error {}

export function getStoredPasscode(): string | null {
  try {
    return localStorage.getItem(PASSCODE_KEY);
  } catch {
    return null;
  }
}

export function setStoredPasscode(passcode: string): void {
  try {
    localStorage.setItem(PASSCODE_KEY, passcode);
  } catch {
    // Storage unavailable — the passcode still works for this page load,
    // it just won't be remembered next visit.
  }
}

function clearStoredPasscode(): void {
  try {
    localStorage.removeItem(PASSCODE_KEY);
  } catch {
    // Nothing to clean up if storage was never available.
  }
}

/**
 * Wraps fetch for every /api call: attaches the shared passcode (only
 * relevant once this is deployed publicly — local dev has no passcode set
 * server-side, so the header is simply ignored there). On a 401, clears
 * the stored passcode and throws, so the caller can show the gate again
 * instead of silently failing.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const passcode = getStoredPasscode();
  const headers = new Headers(init.headers);
  if (passcode) headers.set("x-app-passcode", passcode);

  const res = await fetch(input, { ...init, headers });

  if (res.status === 401) {
    clearStoredPasscode();
    throw new PasscodeError("Wrong passcode.");
  }

  return res;
}

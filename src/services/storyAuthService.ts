import { gameStore } from '../state/gameStore';
import type { StoryAuthUser, StoryProgress } from '../types/game';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CALLSIGN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]{1,10})[A-Za-z0-9]$/;

export class StoryAuthClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function validateCallsignInput(raw: string): string | null {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Pilot callsign is required.';
  if (clean.length < 3 || clean.length > 12) {
    return 'Callsign must be 3-12 characters.';
  }
  if (!CALLSIGN_RE.test(clean)) {
    return 'Use letters, numbers, spaces, hyphens, or underscores (no edge spaces).';
  }
  return null;
}

export function validateEmailInput(raw: string): string | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return 'Email address is required.';
  if (clean.length > 120 || !EMAIL_RE.test(clean)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePasswordInput(raw: string): string | null {
  if (!raw) return 'Password is required.';
  if (raw.length < 8) return 'Password must be at least 8 characters.';
  if (raw.length > 128) return 'Password must be 128 characters or fewer.';
  return null;
}

export function measurePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  if (!password) return { score: 0, label: 'Enter 8+ characters' };
  let pts = 0;
  if (password.length >= 8) pts++;
  if (password.length >= 12) pts++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) pts++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) pts++;
  const labels = ['Too short', 'Weak', 'Fair', 'Strong', 'Locked In'] as const;
  const score = Math.min(4, Math.max(password.length < 8 ? 1 : 2, pts)) as 0 | 1 | 2 | 3 | 4;
  return { score, label: labels[score] };
}

async function requestAuthJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {})
      },
      ...init
    });
  } catch {
    throw new StoryAuthClientError(
      'SERVER_UNREACHABLE',
      'Story authentication server is offline. Start "npm start" or play Quick Dash as Guest.',
      0
    );
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new StoryAuthClientError(
      data?.error || 'AUTH_FAILED',
      data?.message || `Authentication request failed (${res.status}).`,
      res.status
    );
  }

  return data as T;
}

export class StoryAuthService {
  private _hydratePromise: Promise<StoryAuthUser | null> | null = null;
  private _hydrated = false;

  get isHydrated(): boolean {
    return this._hydrated;
  }

  async hydrateSession(force = false): Promise<StoryAuthUser | null> {
    if (this._hydratePromise && !force) return this._hydratePromise;
    this._hydratePromise = (async () => {
      try {
        const res = await requestAuthJson<{ authenticated: boolean; user: StoryAuthUser | null }>(
          '/api/auth/me',
          { method: 'GET' }
        );
        const user = res.authenticated && res.user ? res.user : null;
        gameStore.setStoryUser(user);
        this._hydrated = true;
        return user;
      } catch {
        // Offline or static-only server: fail soft to Guest mode cleanly.
        this._hydrated = true;
        return gameStore.storyUser;
      } finally {
        this._hydratePromise = null;
      }
    })();
    return this._hydratePromise;
  }

  async signUp(input: {
    callsign: string;
    email: string;
    password: string;
  }): Promise<StoryAuthUser> {
    const callsignErr = validateCallsignInput(input.callsign);
    if (callsignErr) throw new StoryAuthClientError('INVALID_CALLSIGN', callsignErr, 400);
    const emailErr = validateEmailInput(input.email);
    if (emailErr) throw new StoryAuthClientError('INVALID_EMAIL', emailErr, 400);
    const passErr = validatePasswordInput(input.password);
    if (passErr) throw new StoryAuthClientError('INVALID_PASSWORD', passErr, 400);

    const res = await requestAuthJson<{ authenticated: boolean; user: StoryAuthUser }>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify({
          callsign: input.callsign.trim().replace(/\s+/g, ' '),
          email: input.email.trim().toLowerCase(),
          password: input.password
        })
      }
    );
    gameStore.setStoryUser(res.user);
    return res.user;
  }

  async signIn(input: { identifier: string; password: string }): Promise<StoryAuthUser> {
    const identifier = String(input.identifier || '').trim();
    if (!identifier) {
      throw new StoryAuthClientError('INVALID_CREDENTIALS', 'Enter your email or callsign.', 400);
    }
    if (!input.password) {
      throw new StoryAuthClientError('INVALID_CREDENTIALS', 'Enter your password.', 400);
    }

    const res = await requestAuthJson<{ authenticated: boolean; user: StoryAuthUser }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ identifier, password: input.password })
      }
    );
    gameStore.setStoryUser(res.user);
    return res.user;
  }

  async signOut(): Promise<void> {
    try {
      await requestAuthJson('/api/auth/logout', { method: 'POST', body: '{}' });
    } catch {
      // Clear local session state even if network dropped
    }
    gameStore.setGameMode('arcade');
    gameStore.setStoryUser(null);
  }

  async saveStoryProgress(patch: Partial<StoryProgress>): Promise<StoryAuthUser> {
    const res = await requestAuthJson<{ authenticated: boolean; user: StoryAuthUser }>(
      '/api/story/progress',
      {
        method: 'PUT',
        body: JSON.stringify(patch)
      }
    );
    gameStore.setStoryUser(res.user);
    return res.user;
  }
}

export const storyAuthService = new StoryAuthService();

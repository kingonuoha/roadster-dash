import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SESSION_COOKIE_NAME = 'td_story_session';
export const SESSION_TTL_SEC = 60 * 60 * 24 * 14; // 14 days

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CALLSIGN_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]{1,10})[A-Za-z0-9]$/;

export class AuthError extends Error {
  /**
   * @param {number} status
   * @param {string} code
   * @param {string} message
   */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function createDefaultStoryProgress() {
  return {
    unlockedChapter: 1,
    completedChapters: [],
    keys: [],
    defeatedRivals: [],
    totalStoryRuns: 0,
    updatedAt: null
  };
}

export function sanitizeStoryProgress(raw) {
  const base = createDefaultStoryProgress();
  if (!raw || typeof raw !== 'object') return base;
  const unlocked = Number.isInteger(raw.unlockedChapter)
    ? Math.max(1, Math.min(5, raw.unlockedChapter))
    : 1;
  const cleanList = (arr, max = 16) =>
    Array.isArray(arr)
      ? [...new Set(arr.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim().slice(0, 32)))].slice(0, max)
      : [];
  const cleanNumList = (arr) =>
    Array.isArray(arr)
      ? [...new Set(arr.filter((v) => Number.isInteger(v) && v >= 1 && v <= 5))].sort((a, b) => a - b)
      : [];

  return {
    unlockedChapter: unlocked,
    completedChapters: cleanNumList(raw.completedChapters),
    keys: cleanList(raw.keys, 5),
    defeatedRivals: cleanList(raw.defeatedRivals, 10),
    totalStoryRuns: Number.isSafeInteger(raw.totalStoryRuns) && raw.totalStoryRuns >= 0 ? raw.totalStoryRuns : 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString()
  };
}

function normalizeEmail(raw) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!email || email.length > 120 || !EMAIL_REGEX.test(email)) {
    throw new AuthError(400, 'INVALID_EMAIL', 'Enter a valid email address.');
  }
  return email;
}

function normalizeCallsign(raw) {
  const callsign = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!CALLSIGN_REGEX.test(callsign)) {
    throw new AuthError(
      400,
      'INVALID_CALLSIGN',
      'Callsign must be 3-12 characters (letters, numbers, spaces, - or _).'
    );
  }
  return callsign;
}

function validatePassword(raw) {
  if (typeof raw !== 'string' || raw.length < 8 || raw.length > 128) {
    throw new AuthError(400, 'INVALID_PASSWORD', 'Password must be 8 to 128 characters long.');
  }
  return raw;
}

function hashPassword(password, saltHex) {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function toPublicUser(user) {
  return {
    id: user.id,
    callsign: user.callsign,
    email: user.email,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    storyProgress: sanitizeStoryProgress(user.storyProgress)
  };
}

export function parseCookies(headerValue) {
  const out = {};
  if (!headerValue || typeof headerValue !== 'string') return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export class StoryAuthStore {
  /**
   * Persistent zero-dependency JSON + scrypt + HMAC-SHA256 authentication store.
   * @param {{ dataDir: string }} opts
   */
  constructor({ dataDir }) {
    this.dataDir = dataDir;
    this.usersFile = path.join(dataDir, 'users.json');
    this.secretFile = path.join(dataDir, 'auth-secret.key');
    fs.mkdirSync(dataDir, { recursive: true });
    this.secret = this._loadOrCreateSecret();
    this.users = this._loadUsers();
    this._writeQueue = Promise.resolve();
  }

  _loadOrCreateSecret() {
    if (fs.existsSync(this.secretFile)) {
      const existing = fs.readFileSync(this.secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(this.secretFile, generated, { mode: 0o600 });
    return generated;
  }

  _loadUsers() {
    if (!fs.existsSync(this.usersFile)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.usersFile, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _persistUsers() {
    const snapshot = JSON.stringify(this.users, null, 2);
    this._writeQueue = this._writeQueue.then(() => {
      const tmp = `${this.usersFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, snapshot, { mode: 0o600 });
      fs.renameSync(tmp, this.usersFile);
    });
    return this._writeQueue;
  }

  createSessionToken(userId, nowSec = Math.floor(Date.now() / 1000)) {
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, ver: 1, iat: nowSec, exp: nowSec + SESSION_TTL_SEC }),
      'utf8'
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  verifySessionToken(token, nowSec = Math.floor(Date.now() / 1000)) {
    if (!token || typeof token !== 'string') return null;
    const dot = token.indexOf('.');
    if (dot <= 0) return null;
    const payload = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expectedSig = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    try {
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (!claims || typeof claims.sub !== 'string' || typeof claims.exp !== 'number') return null;
      if (claims.exp <= nowSec) return null;
      return claims;
    } catch {
      return null;
    }
  }

  getUserFromToken(token) {
    const claims = this.verifySessionToken(token);
    if (!claims) return null;
    const found = this.users.find((u) => u.id === claims.sub);
    return found ? toPublicUser(found) : null;
  }

  /**
   * Registers a new Story Mode Pilot account with salted scrypt password hashing.
   */
  async signUp({ callsign, email, password }) {
    const cleanCallsign = normalizeCallsign(callsign);
    const cleanEmail = normalizeEmail(email);
    const validPass = validatePassword(password);
    const callsignLower = cleanCallsign.toLowerCase();

    if (this.users.some((u) => u.email === cleanEmail)) {
      throw new AuthError(409, 'EMAIL_EXISTS', 'An account with that email already exists.');
    }
    if (this.users.some((u) => u.callsignLower === callsignLower)) {
      throw new AuthError(409, 'CALLSIGN_EXISTS', 'That Pilot callsign is already taken.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(validPass, salt);
    const nowIso = new Date().toISOString();
    const record = {
      id: `pilot_${crypto.randomUUID()}`,
      callsign: cleanCallsign,
      callsignLower,
      email: cleanEmail,
      salt,
      passwordHash,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      storyProgress: createDefaultStoryProgress()
    };

    this.users.push(record);
    await this._persistUsers();
    return {
      user: toPublicUser(record),
      token: this.createSessionToken(record.id)
    };
  }

  /**
   * Authenticates an existing Pilot by email or callsign + password.
   */
  async login({ identifier, password }) {
    const rawId = typeof identifier === 'string' ? identifier.trim() : '';
    if (!rawId) {
      throw new AuthError(400, 'INVALID_CREDENTIALS', 'Enter your email or callsign and password.');
    }
    if (typeof password !== 'string' || !password) {
      throw new AuthError(400, 'INVALID_CREDENTIALS', 'Enter your password.');
    }

    const lookup = rawId.toLowerCase();
    const user = this.users.find((u) => u.email === lookup || u.callsignLower === lookup);
    if (!user) {
      // Constant-work dummy scrypt to reduce user-enumeration timing variance.
      hashPassword(password, '00000000000000000000000000000000');
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email/callsign or password.');
    }

    const candidate = Buffer.from(hashPassword(password, user.salt), 'hex');
    const stored = Buffer.from(user.passwordHash, 'hex');
    if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email/callsign or password.');
    }

    user.lastLoginAt = new Date().toISOString();
    await this._persistUsers();
    return {
      user: toPublicUser(user),
      token: this.createSessionToken(user.id)
    };
  }

  async updateStoryProgress(token, progressPatch) {
    const claims = this.verifySessionToken(token);
    if (!claims) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Sign in to save Story Mode progress.');
    }
    const user = this.users.find((u) => u.id === claims.sub);
    if (!user) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Session user no longer exists.');
    }
    const merged = sanitizeStoryProgress({
      ...sanitizeStoryProgress(user.storyProgress),
      ...(progressPatch && typeof progressPatch === 'object' ? progressPatch : {}),
      updatedAt: new Date().toISOString()
    });
    user.storyProgress = merged;
    await this._persistUsers();
    return toPublicUser(user);
  }
}

import fs from 'node:fs';
import path from 'node:path';
import { createSeedStateCore } from '../src/data/seedCore';
import { TikTeachState, UserRole } from '../src/types/tikteach';
import { AuthSecretRecord, hashPassword, OtpRecord } from './auth';
import { PaymentIntent } from './payments';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'tikteach-db.json');
const SECRETS_FILE = path.join(DATA_DIR, 'auth-secrets.json');

interface AuthSecretsStore {
  credentials: Record<string, AuthSecretRecord>;
  otps: Record<string, OtpRecord>;
}

const DEFAULT_DEMO_PASS = 'TikTeach2026';

export class TikTeachServerDb {
  public state: TikTeachState;
  public secrets: AuthSecretsStore;
  public paymentIntents: Map<string, PaymentIntent> = new Map();

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    this.state = this.loadState();
    this.secrets = this.loadSecrets();
  }

  private buildInitialSecrets(state: TikTeachState): AuthSecretsStore {
    const credentials: Record<string, AuthSecretRecord> = {};
    const adminPass = process.env.ADMIN_PASSCODE || DEFAULT_DEMO_PASS;
    for (const acc of state.accounts) {
      const pw = acc.role === 'admin' ? adminPass : DEFAULT_DEMO_PASS;
      credentials[acc.id] = {
        accountId: acc.id,
        passwordHash: hashPassword(pw),
        emailVerified: acc.emailVerified ?? true,
      };
    }
    return { credentials, otps: {} };
  }

  private loadState(): TikTeachState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as TikTeachState;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.classes)) {
          return parsed;
        }
      }
    } catch {
      // fall back to clean seed if corrupted
    }
    const seeded = createSeedStateCore();
    this.atomicWrite(DB_FILE, seeded);
    return seeded;
  }

  private loadSecrets(): AuthSecretsStore {
    try {
      if (fs.existsSync(SECRETS_FILE)) {
        const raw = fs.readFileSync(SECRETS_FILE, 'utf8');
        const parsed = JSON.parse(raw) as AuthSecretsStore;
        if (parsed && parsed.credentials) {
          return {
            credentials: parsed.credentials,
            otps: parsed.otps || {},
          };
        }
      }
    } catch {
      // rebuild initial secrets
    }
    const initial = this.buildInitialSecrets(this.state);
    this.atomicWrite(SECRETS_FILE, initial);
    return initial;
  }

  private atomicWrite(filePath: string, data: unknown): void {
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  public persistState(): void {
    this.atomicWrite(DB_FILE, this.state);
  }

  public persistSecrets(): void {
    this.atomicWrite(SECRETS_FILE, this.secrets);
  }

  public resetAll(): void {
    this.state = createSeedStateCore();
    this.secrets = this.buildInitialSecrets(this.state);
    this.paymentIntents.clear();
    this.persistState();
    this.persistSecrets();
  }

  /**
   * Produces a viewer-safe snapshot of TikTeachState:
   * - Never leaks password hashes or OTPs.
   * - Protects `protectedParentPhoneRef` unless viewer is admin, owning parent,
   *   or assigned tutor with `unlockedAt` set (POL10).
   * - Protects CCCD front/back images unless viewer is admin or owning tutor (POL30).
   */
  public sanitizeStateForViewer(viewer: {
    role: UserRole;
    accountId?: string;
    tutorId?: string;
  }): TikTeachState {
    const effectiveRole = viewer.role;
    const currentTutor =
      this.state.tutors.find((t) => t.id === viewer.tutorId) ||
      this.state.tutors.find((t) => t.userId === viewer.accountId) ||
      this.state.tutors[0];

    const classes = this.state.classes.map((cls) => {
      const canSeePhone =
        effectiveRole === 'admin' ||
        (effectiveRole === 'parent' && cls.parentId === (viewer.accountId || this.state.currentParentId)) ||
        (effectiveRole === 'tutor' &&
          Boolean(cls.unlockedAt) &&
          cls.assignedTutorId === (currentTutor?.id || this.state.currentTutorId));

      if (canSeePhone) {
        return { ...cls };
      }
      const { protectedParentPhoneRef: _hidden, ...rest } = cls;
      return rest;
    });

    const tutors = this.state.tutors.map((t) => {
      const canSeeCccdPhotos =
        effectiveRole === 'admin' ||
        (effectiveRole === 'tutor' && t.userId === viewer.accountId);
      if (canSeeCccdPhotos) {
        return { ...t };
      }
      const { frontImageUrl: _f, backImageUrl: _b, ...rest } = t;
      return rest;
    });

    return {
      ...this.state,
      currentRole: effectiveRole,
      currentAccountId: viewer.accountId || null,
      currentParentId:
        effectiveRole === 'parent' && viewer.accountId
          ? viewer.accountId
          : this.state.currentParentId,
      currentTutorId:
        effectiveRole === 'tutor' && currentTutor
          ? currentTutor.id
          : this.state.currentTutorId,
      classes,
      tutors,
    };
  }
}

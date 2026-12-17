import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createSeedStateCore } from '../src/data/seedCore';
import { StoredFileRef, TikTeachState, UserRole } from '../src/types/tikteach';
import { AuthSecretRecord, hashPassword, OtpRecord } from './auth';
import { PaymentIntent, PaymentWebhookEvent } from './payments';
import { migrateState } from './workflow';
import { BlobStore, createBlobStore, createLegacyJsonbStore, createPostgresStore, StoredRow, TableSnapshot } from './storage';
import { RelationalStore } from './relational/store';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'tikteach-db.json');
const SECRETS_FILE = path.join(DATA_DIR, 'auth-secrets.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

/** Siêu dữ liệu tệp nội bộ (không gửi xuống client) */
export interface StoredFileMeta extends StoredFileRef {
  ownerAccountId: string;
  purpose: 'cccd' | 'tutor-document' | 'evidence' | 'message' | 'avatar';
  /** Phạm vi được xem: tutorId (hồ sơ GS) hoặc classId (minh chứng/tin nhắn) */
  tutorId?: string;
  classId?: string;
  sha256: string;
  diskName: string;
}

interface AuthSecretsStore {
  credentials: Record<string, AuthSecretRecord>;
  otps: Record<string, OtpRecord>;
  /** Phiên thanh toán được lưu bền (trước đây chỉ ở RAM → mất khi khởi động lại) */
  paymentIntents?: Record<string, PaymentIntent>;
  /** HĐ10 (2.2.3): nhật ký webhook để chống xử lý trùng */
  webhookEvents?: PaymentWebhookEvent[];
  files?: Record<string, StoredFileMeta>;
}

/** Mật khẩu tài khoản demo: đặt DEMO_PASSWORD trong .env để thay đổi */
const DEFAULT_DEMO_PASS = process.env.DEMO_PASSWORD || 'TikTeach2026';

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/* -------------------------------------------------------------------------
 * Ánh xạ state ↔ bảng PostgreSQL (mỗi tập dữ liệu một bảng, mỗi bản ghi một dòng)
 * ----------------------------------------------------------------------- */
const STATE_TABLES = {
  accounts: 'accounts',
  tutors: 'tutors',
  classes: 'classes',
  applications: 'applications',
  offers: 'offers',
  trialSchedules: 'trial_schedules',
  trialLogs: 'trial_logs',
  officialSchedules: 'official_schedules',
  transactions: 'transactions',
  disputes: 'disputes',
  reviews: 'reviews',
  reputationEvents: 'reputation_events',
  notifications: 'notifications',
  messages: 'messages',
  auditLogs: 'audit_logs',
} as const satisfies Partial<Record<keyof TikTeachState, string>>;
/** Phần còn lại của state (config, draftPost, schemaVersion...) */
const META_TABLE = 'app_meta';
const SECRET_RECORD_TABLES = {
  credentials: 'auth_credentials',
  otps: 'auth_otps',
  paymentIntents: 'payment_intents',
  files: 'stored_files',
} as const;
const SECRET_WEBHOOK_TABLE = 'payment_webhook_events';
/** Tên bảng ở schema jsonb cũ → tên bảng quan hệ mới */
const LEGACY_TABLE_NAMES: Record<string, string> = {
  secret_credentials: SECRET_RECORD_TABLES.credentials,
  secret_otps: SECRET_RECORD_TABLES.otps,
  secret_payment_intents: SECRET_RECORD_TABLES.paymentIntents,
  secret_files: SECRET_RECORD_TABLES.files,
  secret_webhook_events: SECRET_WEBHOOK_TABLE,
};
/** Không lưu: chỉ tính khi trả state cho người xem */
const TRANSIENT_KEYS = new Set<string>(['evidenceFiles']);

function arrayRows(items: unknown[]): StoredRow[] {
  return items.map((item, pos) => {
    const id = (item as { id?: unknown })?.id;
    return { key: typeof id === 'string' && id ? id : `#${pos}`, pos, data: item };
  });
}

function recordRows(rec: Record<string, unknown> | undefined): StoredRow[] {
  return Object.entries(rec || {}).map(([key, data], pos) => ({ key, pos, data }));
}

function rowsToRecord<T>(rows: StoredRow[] | undefined): Record<string, T> {
  return Object.fromEntries((rows || []).map((r) => [r.key, r.data as T]));
}

const sampleCatalog = createSeedStateCore();
const sampleClassIds = new Set(sampleCatalog.classes.map(({ id }) => id));
const sampleTutorIds = new Set(sampleCatalog.tutors.map(({ id }) => id));
const sampleCustomerIds = new Set(sampleCatalog.accounts.filter(({ role }) => role !== 'admin').map(({ id }) => id));
const allowTestCredentials = process.env.NODE_ENV !== 'production' ||
  (process.env.ALLOW_LOCAL_TEST_ACCOUNTS === 'true' && !process.env.RENDER && !process.env.DATABASE_URL);

export function isDisabledSampleAccount(accountId: string): boolean {
  return !allowTestCredentials && sampleCustomerIds.has(accountId);
}

// Lớp kiểm thử đã lưu trong CSDL. Giữ nguyên hồ sơ để quản trị viên tra cứu.
const internalClassIds = new Set(['cls-mxmzuhph-axhqu']);

export class TikTeachServerDb {
  public state!: TikTeachState;
  public secrets!: AuthSecretsStore;
  public paymentIntents = new Map<string, PaymentIntent>();
  /** null = dùng file JSON trong .data như trước */
  private pg: RelationalStore | null = createPostgresStore();
  private blobs: BlobStore = createBlobStore(UPLOAD_DIR);
  /** Tệp vừa nhận nhưng chưa tải xong lên kho → vẫn đọc được ngay */
  private pendingBlobs = new Map<string, Buffer>();
  private blobWrites = new Set<Promise<void>>();
  /** Lần ghi đang chạy của từng tệp — xóa phải chờ ghi xong, tránh để lại tệp mồ côi */
  private blobWriteByName = new Map<string, Promise<void>>();
  private dirty = false;
  private flushing: Promise<void> | null = null;
  private retryTimer: NodeJS.Timeout | null = null;

  get storageInfo() {
    return { data: this.pg ? 'postgres' : 'json', files: this.blobs.kind };
  }

  /** Gọi một lần trước khi server nhận request */
  public async init(): Promise<void> {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    await this.blobs.init();
    if (!this.pg) {
      this.state = this.loadState();
      this.secrets = this.loadSecrets();
      this.paymentIntents = new Map(Object.entries(this.secrets.paymentIntents || {}));
    } else {
      const { legacySchema } = await this.pg.init();
      let snapshot = await this.pg.load();
      let imported = false;
      if (!snapshot && legacySchema) {
        // Chuyển một lần từ bảng jsonb cũ (bản trước) sang bảng quan hệ
        const legacy = createLegacyJsonbStore(legacySchema, this.pg.connectionPool);
        try {
          const old = await legacy.load();
          if (old) {
            snapshot = Object.fromEntries(Object.entries(old).map(([t, rows]) => [LEGACY_TABLE_NAMES[t] || t, rows]));
            imported = true;
            console.log(`[db] Nhập dữ liệu từ schema "${legacySchema}" sang bảng quan hệ...`);
          }
        } finally {
          await legacy.close();
        }
      }
      if (snapshot) {
        this.fromSnapshot(snapshot);
        // Nạp phiên thanh toán TRƯỚC khi ghi: toSnapshot() lấy dữ liệu từ map này
        this.paymentIntents = new Map(Object.entries(this.secrets.paymentIntents || {}));
        const before = this.state.schemaVersion;
        this.state = migrateState(this.state);
        if (imported || this.state.schemaVersion !== before) this.markDirty();
      } else {
        // Kho trống: nhập dữ liệu JSON cũ nếu có, không thì tạo dữ liệu mẫu
        const hasJson = fs.existsSync(DB_FILE);
        this.state = this.loadState({ write: false });
        this.secrets = this.loadSecrets({ write: false });
        this.paymentIntents = new Map(Object.entries(this.secrets.paymentIntents || {}));
        console.log(hasJson ? '[db] Nhập dữ liệu từ .data/*.json vào PostgreSQL...' : '[db] Tạo dữ liệu mẫu trong PostgreSQL...');
        await this.importLocalUploads();
        this.markDirty();
      }
      await this.flush();
      // Đọc dữ liệu từ RAM nên có thể nhiều ngày không chạm vào Postgres; Supabase gói miễn phí
      // tạm dừng project sau ~7 ngày không hoạt động → cứ 6 giờ chạy một truy vấn nhỏ.
      const pg = this.pg;
      setInterval(() => {
        pg.ping().catch((err) => console.error('[db] Truy vấn duy trì thất bại:', (err as Error).message));
      }, 6 * 60 * 60 * 1000).unref();
    }
    console.log(`[db] Dữ liệu: ${this.storageInfo.data} · Tệp: ${this.storageInfo.files}`);
  }

  /** Khi chuyển kho tệp sang Supabase lần đầu: đẩy các tệp đang có trên đĩa lên */
  private async importLocalUploads() {
    if (this.blobs.kind === 'disk' || !fs.existsSync(UPLOAD_DIR)) return;
    const metas = Object.values(this.secrets.files || {});
    let n = 0;
    for (const meta of metas) {
      const p = path.join(UPLOAD_DIR, meta.diskName);
      if (!fs.existsSync(p)) continue;
      await this.blobs.put(meta.diskName, fs.readFileSync(p), meta.mimeType);
      n++;
    }
    if (n) console.log(`[db] Đã tải ${n} tệp từ .data/uploads lên kho tệp.`);
  }

  private toSnapshot(): TableSnapshot {
    const snap: TableSnapshot = {};
    const meta: StoredRow[] = [];
    const tableByKey = STATE_TABLES as Record<string, string>;
    Object.entries(this.state).forEach(([key, value]) => {
      if (TRANSIENT_KEYS.has(key)) return;
      const table = tableByKey[key];
      if (table) snap[table] = arrayRows(Array.isArray(value) ? value : []);
      else meta.push({ key, pos: meta.length, data: value });
    });
    snap[META_TABLE] = meta;
    this.secrets.paymentIntents = Object.fromEntries(this.paymentIntents);
    for (const [key, table] of Object.entries(SECRET_RECORD_TABLES)) {
      snap[table] = recordRows(this.secrets[key as keyof typeof SECRET_RECORD_TABLES] as Record<string, unknown>);
    }
    // Sự kiện webhook có thể trùng eventId (ghi nhận "duplicate") nên khóa theo vị trí
    snap[SECRET_WEBHOOK_TABLE] = (this.secrets.webhookEvents || []).map((data, pos) => ({ key: `#${pos}`, pos, data }));
    return snap;
  }

  private fromSnapshot(snap: TableSnapshot) {
    const seed = createSeedStateCore();
    const state = { ...seed } as unknown as Record<string, unknown>;
    for (const row of snap[META_TABLE] || []) state[row.key] = row.data;
    for (const [key, table] of Object.entries(STATE_TABLES)) {
      state[key] = (snap[table] || []).map((r) => r.data);
    }
    this.state = state as unknown as TikTeachState;
    this.secrets = {
      credentials: rowsToRecord<AuthSecretRecord>(snap[SECRET_RECORD_TABLES.credentials]),
      otps: rowsToRecord<OtpRecord>(snap[SECRET_RECORD_TABLES.otps]),
      paymentIntents: rowsToRecord<PaymentIntent>(snap[SECRET_RECORD_TABLES.paymentIntents]),
      files: rowsToRecord<StoredFileMeta>(snap[SECRET_RECORD_TABLES.files]),
      webhookEvents: (snap[SECRET_WEBHOOK_TABLE] || []).map((r) => r.data as PaymentWebhookEvent),
    };
  }

  private markDirty() {
    this.dirty = true;
    if (!this.flushing) this.flushing = this.runFlush();
  }

  private async runFlush(): Promise<void> {
    // Gom các lần ghi liên tiếp; mỗi vòng ghi một ảnh chụp mới nhất trong một giao dịch
    await new Promise((r) => setImmediate(r));
    try {
      while (this.dirty) {
        this.dirty = false;
        await this.pg!.save(this.toSnapshot());
      }
    } catch (err) {
      console.error('[db] Ghi PostgreSQL thất bại, thử lại sau 3 giây:', (err as Error).message);
      this.dirty = true;
      if (!this.retryTimer) {
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          if (this.dirty && !this.flushing) this.flushing = this.runFlush();
        }, 3000);
      }
    } finally {
      this.flushing = null;
    }
  }

  /** Chờ mọi dữ liệu/tệp đang chờ được ghi xong (dùng khi tắt server) */
  public async flush(): Promise<void> {
    await Promise.allSettled([...this.blobWrites]);
    if (!this.pg) return;
    if (this.dirty && !this.flushing) this.flushing = this.runFlush();
    while (this.flushing) await this.flushing;
    if (this.dirty) throw new Error('Chưa ghi được dữ liệu vào PostgreSQL.');
  }

  public async close(): Promise<void> {
    await this.flush().catch((err) => console.error('[db]', (err as Error).message));
    if (this.retryTimer) clearTimeout(this.retryTimer);
    await this.pg?.close();
  }

  private buildInitialSecrets(state: TikTeachState): AuthSecretsStore {
    const credentials: Record<string, AuthSecretRecord> = {};
    const adminPass = process.env.ADMIN_PASSCODE || (allowTestCredentials ? DEFAULT_DEMO_PASS : undefined);
    for (const acc of state.accounts) {
      if (acc.authProvider === 'google' || /^acc-\d+$/.test(acc.id)) continue;
      const pw = acc.role === 'admin' ? adminPass : allowTestCredentials ? DEFAULT_DEMO_PASS : undefined;
      if (!pw) continue;
      credentials[acc.id] = {
        accountId: acc.id,
        passwordHash: hashPassword(pw),
        emailVerified: acc.emailVerified ?? true,
      };
    }
    return { credentials, otps: {}, paymentIntents: {}, webhookEvents: [], files: {} };
  }

  private loadState(opts: { write?: boolean } = {}): TikTeachState {
    const write = opts.write ?? true;
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as TikTeachState;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.classes)) {
          const before = parsed.schemaVersion;
          const migrated = migrateState(parsed);
          if (write && migrated.schemaVersion !== before) this.atomicWrite(DB_FILE, migrated);
          return migrated;
        }
      }
    } catch {
      // fall back to clean seed if corrupted
    }
    const seeded = migrateState(createSeedStateCore());
    if (write) this.atomicWrite(DB_FILE, seeded);
    return seeded;
  }

  private loadSecrets(opts: { write?: boolean } = {}): AuthSecretsStore {
    const write = opts.write ?? true;
    try {
      if (fs.existsSync(SECRETS_FILE)) {
        const raw = fs.readFileSync(SECRETS_FILE, 'utf8');
        const parsed = JSON.parse(raw) as AuthSecretsStore;
        if (parsed && parsed.credentials) {
          return {
            credentials: parsed.credentials,
            otps: parsed.otps || {},
            paymentIntents: parsed.paymentIntents || {},
            webhookEvents: parsed.webhookEvents || [],
            files: parsed.files || {},
          };
        }
      }
    } catch {
      // rebuild initial secrets
    }
    const initial = this.buildInitialSecrets(this.state);
    if (write) this.atomicWrite(SECRETS_FILE, initial);
    return initial;
  }

  private atomicWrite(filePath: string, data: unknown): void {
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  public persistState(): void {
    if (this.pg) return this.markDirty();
    this.atomicWrite(DB_FILE, this.state);
  }

  public persistSecrets(): void {
    this.secrets.paymentIntents = Object.fromEntries(this.paymentIntents);
    if (this.pg) return this.markDirty();
    this.atomicWrite(SECRETS_FILE, this.secrets);
  }

  public resetAll(): void {
    // Dữ liệu demo bị xóa thì tệp đi kèm cũng xóa, tránh để tệp mồ côi trong kho
    Object.keys(this.secrets.files || {}).forEach((id) => this.deleteFile(id));
    this.state = migrateState(createSeedStateCore());
    this.secrets = this.buildInitialSecrets(this.state);
    this.paymentIntents.clear();
    this.persistState();
    this.persistSecrets();
  }

  /* -------------------------------------------------------------------------
   * Tệp: lưu ở ổ đĩa hoặc Supabase Storage (bucket riêng tư), không nhét base64 vào dữ liệu
   * ----------------------------------------------------------------------- */
  public saveFile(params: {
    ownerAccountId: string;
    purpose: StoredFileMeta['purpose'];
    fileName: string;
    mimeType: string;
    data: Buffer;
    tutorId?: string;
    classId?: string;
  }): StoredFileMeta {
    const id = `file-${crypto.randomUUID()}`;
    const diskName = `${id}.${MIME_EXT[params.mimeType] || 'bin'}`;
    const meta: StoredFileMeta = {
      id,
      fileName: params.fileName.slice(0, 160) || diskName,
      mimeType: params.mimeType,
      sizeBytes: params.data.length,
      uploadedAt: new Date().toISOString(),
      ownerAccountId: params.ownerAccountId,
      purpose: params.purpose,
      tutorId: params.tutorId,
      classId: params.classId,
      sha256: crypto.createHash('sha256').update(params.data).digest('hex'),
      diskName,
    };
    // Giữ bản trong bộ nhớ đến khi tải lên xong để đọc lại được ngay
    this.pendingBlobs.set(diskName, params.data);
    const write = this.blobs
      .put(diskName, params.data, params.mimeType)
      .then(() => {
        this.pendingBlobs.delete(diskName);
      })
      .catch((err) => console.error(`[files] Lưu tệp ${diskName} thất bại:`, (err as Error).message))
      .finally(() => {
        this.blobWrites.delete(write);
        if (this.blobWriteByName.get(diskName) === write) this.blobWriteByName.delete(diskName);
      });
    this.blobWrites.add(write);
    this.blobWriteByName.set(diskName, write);
    this.secrets.files = { ...(this.secrets.files || {}), [id]: meta };
    this.persistSecrets();
    return meta;
  }

  /** Xóa hẳn tệp (chỉ dùng cho ảnh đại diện cũ; giấy tờ/minh chứng giữ lại để đối soát) */
  public deleteFile(id: string): void {
    const meta = this.secrets.files?.[id];
    if (!meta) return;
    this.pendingBlobs.delete(meta.diskName);
    const pendingWrite = this.blobWriteByName.get(meta.diskName) || Promise.resolve();
    const removal = pendingWrite
      .then(() => this.blobs.remove(meta.diskName))
      .catch((err) => console.error(`[files] Xóa tệp ${meta.diskName} thất bại:`, (err as Error).message))
      .finally(() => this.blobWrites.delete(removal));
    this.blobWrites.add(removal);
    const { [id]: _removed, ...rest } = this.secrets.files || {};
    this.secrets.files = rest;
    this.persistSecrets();
  }

  /** Siêu dữ liệu tệp (đồng bộ, dùng để kiểm tra quyền/phạm vi) */
  public getFile(id: string): { meta: StoredFileMeta } | undefined {
    const meta = this.secrets.files?.[id];
    return meta ? { meta } : undefined;
  }

  /** Nội dung tệp */
  public async readFile(id: string): Promise<{ meta: StoredFileMeta; data: Buffer } | undefined> {
    const meta = this.secrets.files?.[id];
    if (!meta) return undefined;
    const data = this.pendingBlobs.get(meta.diskName) || (await this.blobs.get(meta.diskName));
    return data ? { meta, data } : undefined;
  }

  /**
   * Trả state đã lọc theo người xem:
   * - Không bao giờ trả hash mật khẩu, OTP, phiên thanh toán, đường dẫn tệp.
   * - Email/SĐT của người khác bị ẩn (trước đây gửi cho cả khách chưa đăng nhập).
   * - SĐT phụ huynh chỉ hiện cho QTV, chính phụ huynh, hoặc gia sư được giao lớp đã mở khóa (BR02).
   * - Ảnh CCCD chỉ cho QTV và chính gia sư (POL30).
   * - Bài đăng chưa duyệt chỉ hiện cho chủ bài và QTV.
   * - Giao dịch, tin nhắn, lịch, nhật ký, hồ sơ xử lý chỉ hiện cho các bên của lớp và QTV.
   * - Thông báo chỉ hiện cho đúng người nhận.
   */
  public sanitizeStateForViewer(viewer: {
    role: UserRole;
    accountId?: string;
    tutorId?: string;
  }): TikTeachState {
    const role = viewer.role;
    const isAdmin = role === 'admin';
    const accountId = viewer.accountId;
    const viewerAccount = accountId ? this.state.accounts.find((a) => a.id === accountId) : undefined;
    const currentTutor =
      (viewer.tutorId && this.state.tutors.find((t) => t.id === viewer.tutorId)) ||
      (accountId ? this.state.tutors.find((t) => t.userId === accountId) : undefined);
    const myTutorId = role === 'tutor' ? currentTutor?.id : undefined;
    const peerRole = role === 'parent' ? 'tutor' : role === 'tutor' ? 'parent' : null;
    const hasPeerCustomerAccount = Boolean(
      viewerAccount &&
        peerRole &&
        this.state.accounts.some(
          (a) => !isDisabledSampleAccount(a.id) && a.role === peerRole && a.email.toLowerCase() === viewerAccount.email.toLowerCase()
        )
    );

    const isParty = (classId: string) => {
      if (isAdmin) return true;
      const cls = this.state.classes.find((c) => c.id === classId);
      if (!cls) return false;
      if (role === 'parent') return cls.parentId === accountId;
      if (role === 'tutor') return Boolean(myTutorId) && cls.assignedTutorId === myTutorId;
      return false;
    };

    const visibleClasses = this.state.classes.filter(
      (cls) =>
        isAdmin ||
        (cls.moderationStatus === 'Đã duyệt' && !sampleClassIds.has(cls.id) && !internalClassIds.has(cls.id)) ||
        (role === 'parent' && cls.parentId === accountId) ||
        (role === 'tutor' && cls.assignedTutorId === myTutorId)
    );

    // Số ứng viên công khai (BR03) để mọi người thấy "x/5" mà không lộ hồ sơ ứng tuyển của người khác
    const applicantCountByClass = new Map<string, number>();
    for (const app of this.state.applications) {
      applicantCountByClass.set(app.classId, (applicantCountByClass.get(app.classId) || 0) + 1);
    }

    const classes = visibleClasses.map((cls) => {
      const applicantCount = applicantCountByClass.get(cls.id) || 0;
      const canSeePhone =
        isAdmin ||
        (role === 'parent' && cls.parentId === accountId) ||
        (role === 'tutor' && Boolean(cls.unlockedAt) && cls.assignedTutorId === myTutorId);
      const base = canSeePhone
        ? { ...cls, applicantCount }
        : { ...(({ protectedParentPhoneRef: _p, ...rest }) => rest)(cls), applicantCount };
      if (isAdmin || (role === 'parent' && cls.parentId === accountId)) return base;
      // Danh sách ưu tiên chỉ dành cho phụ huynh sở hữu lớp và quản trị viên.
      const { moderationHistory: _h, autoCheck: _a, ...publicCls } = base;
      return { ...publicCls, selectedTutorIds: [] };
    });

    const tutors = this.state.tutors.filter((t) => isAdmin || t.id === myTutorId || !sampleTutorIds.has(t.id)).map((t) => {
      if (isAdmin || (role === 'tutor' && t.userId === accountId)) return { ...t };
      const {
        frontImageUrl: _f,
        backImageUrl: _b,
        ocrFields: _o,
        verificationHistory: _v,
        documents,
        ...rest
      } = t;
      return {
        ...rest,
        ocrFields: [],
        // Người ngoài chỉ thấy tên loại giấy tờ đã nộp, không mở được tệp
        documents: (documents || []).map((d) => ({ ...d, id: '' })),
      };
    });

    const accounts = this.state.accounts.filter((a) =>
      isAdmin || (role !== 'guest' && !isDisabledSampleAccount(a.id))
    ).map((a) =>
      isAdmin || a.id === accountId
        ? { ...a }
        : { ...a, email: '', phone: '', violations: [], restrictionReason: undefined, lastLoginAt: undefined }
    );

    const applications = this.state.applications.filter((app) => {
      if (isAdmin) return true;
      if (role === 'tutor') return app.tutorId === myTutorId;
      if (role === 'parent') return this.state.classes.some((c) => c.id === app.classId && c.parentId === accountId);
      return false;
    });

    const notifications = isAdmin
      ? this.state.notifications.filter((n) => n.targetRole === 'admin' && (!n.targetAccountId || n.targetAccountId === accountId))
      : this.state.notifications.filter(
          (n) => n.targetRole === role && Boolean(accountId && n.targetAccountId === accountId)
        );

    const offers = (this.state.offers || []).filter(
      (o) => isAdmin || o.tutorId === myTutorId || (role === 'parent' && isParty(o.classId))
    );

    // Minh chứng: chỉ trả tên/kích thước/người tải cho các bên của lớp và QTV, không lộ đường dẫn đĩa
    const evidenceFiles = Object.values(this.secrets.files || {})
      .filter((f) => f.purpose === 'evidence' && (isAdmin || f.ownerAccountId === accountId))
      .map((f) => ({
        id: f.id,
        fileName: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        uploadedAt: f.uploadedAt,
        classId: f.classId!,
        uploaderAccountId: f.ownerAccountId,
      }));

    return {
      ...this.state,
      evidenceFiles,
      currentRole: role,
      viewerAccountId: accountId,
      accounts,
      currentAccountId: accountId || null,
      hasPeerCustomerAccount,
      currentParentId:
        role === 'parent' && accountId
          ? accountId
          : this.state.currentParentId,
      currentTutorId:
        role === 'tutor' && currentTutor
          ? currentTutor.id
          : this.state.currentTutorId,
      classes,
      tutors,
      applications,
      offers,
      notifications,
      trialSchedules: this.state.trialSchedules.filter((s) => isParty(s.classId)),
      trialLogs: this.state.trialLogs.filter((l) => isParty(l.classId)),
      officialSchedules: (this.state.officialSchedules || []).filter((s) => isParty(s.classId)),
      messages: this.state.messages.filter((m) => isParty(m.classId)),
      transactions: this.state.transactions.filter(
        (tx) => isAdmin || tx.tutorId === myTutorId || (role === 'parent' && isParty(tx.classId))
      ),
      disputes: this.state.disputes.filter((d) => (isParty(d.classId) && (role !== 'tutor' || d.placementTutorId === undefined || d.placementTutorId === myTutorId)) || (accountId && d.reporterAccountId === accountId)),
      reputationEvents: (this.state.reputationEvents || []).filter((e) => isAdmin || e.accountId === accountId),
      auditLogs: isAdmin ? this.state.auditLogs : [],
    };
  }
}

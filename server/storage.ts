/**
 * Tầng lưu trữ có thể thay thế (CSDL quan hệ: xem server/relational/):
 *  - Dữ liệu nghiệp vụ: file JSON trong .data/ (mặc định, chạy local) hoặc PostgreSQL/Supabase (khi có DATABASE_URL).
 *  - Tệp (CCCD, bằng cấp, minh chứng, ảnh đại diện): ổ đĩa (mặc định) hoặc Supabase Storage
 *    (khi có SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), bucket riêng tư.
 *
 * Trên PostgreSQL dữ liệu nằm trong các bảng quan hệ (server/relational/: đặc tả + kho ghi theo phần thay đổi).
 * Lớp PostgresStateStore bên dưới là định dạng jsonb của bản trước, chỉ còn dùng để nhập dữ liệu cũ.
 *
 * Giả định: chỉ chạy MỘT tiến trình server ghi dữ liệu (state được giữ trong bộ nhớ).
 */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { RelationalStore } from './relational/store';

/* ==========================================================================
 * Ảnh chụp dữ liệu dạng "bảng → các dòng"
 * ======================================================================== */

/** Một dòng: khóa + vị trí trong mảng (để giữ thứ tự) + dữ liệu */
export interface StoredRow {
  key: string;
  pos: number;
  data: unknown;
}

/** tên bảng → các dòng */
export type TableSnapshot = Record<string, StoredRow[]>;

/* ------------- Kho jsonb cũ (bản trước) — chỉ còn dùng để nhập dữ liệu sang bảng quan hệ ------------- */

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;

export class PostgresStateStore {
  private pool: pg.Pool;
  private schema: string;
  private known = new Set<string>();
  /** bảng → (khóa → chuỗi JSON + vị trí đã lưu) để chỉ ghi phần thay đổi */
  private saved = new Map<string, Map<string, { json: string; pos: number }>>();

  private ownsPool: boolean;

  constructor(connectionString: string, opts: { schema?: string; ssl?: pg.PoolConfig['ssl']; max?: number; pool?: pg.Pool } = {}) {
    this.schema = opts.schema || 'tikteach';
    if (!IDENT.test(this.schema)) throw new Error(`Tên schema không hợp lệ: ${this.schema}`);
    this.ownsPool = !opts.pool;
    this.pool = opts.pool || new pg.Pool({ connectionString, ssl: opts.ssl, max: opts.max ?? 5 });
    if (this.ownsPool) this.pool.on('error', (err) => console.error('[db] Lỗi kết nối PostgreSQL:', err.message));
  }

  private q(table: string) {
    if (!IDENT.test(table)) throw new Error(`Tên bảng không hợp lệ: ${table}`);
    return `"${this.schema}"."${table}"`;
  }

  private async ensureSchema(client: pg.PoolClient) {
    await client.query(`create schema if not exists "${this.schema}"`);
    // Danh mục bảng do ứng dụng quản lý
    await client.query(
      `create table if not exists ${this.q('_tables')} (name text primary key, created_at timestamptz not null default now())`
    );
    await client.query(`alter table ${this.q('_tables')} enable row level security`);
    const { rows } = await client.query<{ name: string }>(`select name from ${this.q('_tables')}`);
    rows.forEach((r) => this.known.add(r.name));
  }

  private async ensureTable(client: pg.PoolClient, table: string) {
    if (this.known.has(table)) return;
    const t = this.q(table);
    await client.query(`create table if not exists ${t} (
      id text primary key,
      pos integer not null,
      data jsonb not null,
      updated_at timestamptz not null default now()
    )`);
    // Bật RLS, không tạo policy: khóa anon/publishable của Supabase không đọc được qua Data API.
    // Server dùng kết nối Postgres trực tiếp (vai trò postgres) nên không bị ảnh hưởng.
    await client.query(`alter table ${t} enable row level security`);
    await client.query(`insert into ${this.q('_tables')} (name) values ($1) on conflict do nothing`, [table]);
    this.known.add(table);
  }

  async load(): Promise<TableSnapshot | null> {
    const client = await this.pool.connect();
    try {
      await this.ensureSchema(client);
      const snapshot: TableSnapshot = {};
      let total = 0;
      for (const table of this.known) {
        const { rows } = await client.query<{ id: string; pos: number; data: unknown }>(
          `select id, pos, data from ${this.q(table)} order by pos, id`
        );
        snapshot[table] = rows.map((r) => ({ key: r.id, pos: r.pos, data: r.data }));
        this.saved.set(table, new Map(rows.map((r) => [r.id, { json: JSON.stringify(r.data), pos: r.pos }])));
        total += rows.length;
      }
      return total ? snapshot : null;
    } finally {
      client.release();
    }
  }

  async save(snapshot: TableSnapshot): Promise<void> {
    // Tính phần thay đổi trước khi mở giao dịch
    const plan: { table: string; upserts: { id: string; pos: number; data: string }[]; deletes: string[]; next: Map<string, { json: string; pos: number }> }[] = [];
    for (const [table, rows] of Object.entries(snapshot)) {
      const prev = this.saved.get(table) || new Map<string, { json: string; pos: number }>();
      const next = new Map<string, { json: string; pos: number }>();
      const upserts: { id: string; pos: number; data: string }[] = [];
      for (const row of rows) {
        if (next.has(row.key)) continue; // khóa trùng: giữ bản đầu
        const json = JSON.stringify(row.data ?? null);
        next.set(row.key, { json, pos: row.pos });
        const old = prev.get(row.key);
        if (!old || old.json !== json || old.pos !== row.pos) upserts.push({ id: row.key, pos: row.pos, data: json });
      }
      const deletes = [...prev.keys()].filter((k) => !next.has(k));
      if (upserts.length || deletes.length || !this.known.has(table)) plan.push({ table, upserts, deletes, next });
    }
    if (!plan.length) return;

    const client = await this.pool.connect();
    try {
      await client.query('begin');
      for (const p of plan) {
        await this.ensureTable(client, p.table);
        if (p.deletes.length) {
          await client.query(`delete from ${this.q(p.table)} where id = any($1::text[])`, [p.deletes]);
        }
        // Ghi theo lô để câu lệnh không quá lớn
        for (let i = 0; i < p.upserts.length; i += 500) {
          const batch = p.upserts.slice(i, i + 500);
          await client.query(
            `insert into ${this.q(p.table)} (id, pos, data, updated_at)
             select x.id, x.pos, x.data::jsonb, now()
             from unnest($1::text[], $2::int[], $3::text[]) as x(id, pos, data)
             on conflict (id) do update set pos = excluded.pos, data = excluded.data, updated_at = now()`,
            [batch.map((b) => b.id), batch.map((b) => b.pos), batch.map((b) => b.data)]
          );
        }
      }
      await client.query('commit');
      for (const p of plan) this.saved.set(p.table, p.next);
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.ownsPool) await this.pool.end();
  }
}

/* ==========================================================================
 * Kho tệp
 * ======================================================================== */

export interface BlobStore {
  readonly kind: 'disk' | 'supabase';
  put(name: string, data: Buffer, mimeType: string): Promise<void>;
  get(name: string): Promise<Buffer | undefined>;
  remove(name: string): Promise<void>;
  init(): Promise<void>;
}

export class DiskBlobStore implements BlobStore {
  readonly kind = 'disk' as const;
  constructor(private readonly dir: string) {}
  private file(name: string) {
    const base = path.basename(name);
    return path.join(this.dir, base);
  }
  async init() {
    if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
  }
  async put(name: string, data: Buffer) {
    await this.init();
    await fs.promises.writeFile(this.file(name), data);
  }
  async get(name: string) {
    try {
      return await fs.promises.readFile(this.file(name));
    } catch {
      return undefined;
    }
  }
  async remove(name: string) {
    await fs.promises.rm(this.file(name), { force: true });
  }
}

export class SupabaseBlobStore implements BlobStore {
  readonly kind = 'supabase' as const;
  private client: SupabaseClient;
  constructor(url: string, serviceRoleKey: string, private readonly bucket: string) {
    this.client = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  async init() {
    const { data } = await this.client.storage.getBucket(this.bucket);
    if (data) {
      if (data.public) throw new Error(`Bucket "${this.bucket}" đang để công khai — hãy chuyển sang riêng tư (Private).`);
      return;
    }
    const { error } = await this.client.storage.createBucket(this.bucket, { public: false });
    if (error && !/already exists/i.test(error.message)) throw new Error(`Không tạo được bucket: ${error.message}`);
  }
  async put(name: string, data: Buffer, mimeType: string) {
    const { error } = await this.client.storage.from(this.bucket).upload(name, data, { contentType: mimeType, upsert: true });
    if (error) throw new Error(`Tải tệp lên Supabase thất bại: ${error.message}`);
  }
  async get(name: string) {
    const { data, error } = await this.client.storage.from(this.bucket).download(name);
    if (error || !data) return undefined;
    return Buffer.from(await data.arrayBuffer());
  }
  async remove(name: string) {
    await this.client.storage.from(this.bucket).remove([name]);
  }
}

/* ==========================================================================
 * Chọn kho theo biến môi trường
 * ======================================================================== */

function sslFromEnv(connectionString: string): pg.PoolConfig['ssl'] {
  const mode = (process.env.DATABASE_SSL || '').toLowerCase();
  if (mode === 'disable' || mode === 'false') return false;
  const ca = process.env.DATABASE_SSL_CA;
  if (ca) return { ca: fs.readFileSync(ca, 'utf8'), rejectUnauthorized: true };
  const host = (() => {
    try {
      return new URL(connectionString).hostname;
    } catch {
      return '';
    }
  })();
  if (['localhost', '127.0.0.1', '::1'].includes(host)) return false;
  // Supabase bắt buộc SSL. Muốn kiểm tra chứng chỉ chặt chẽ: tải CA của Supabase và đặt DATABASE_SSL_CA.
  return { rejectUnauthorized: false };
}

/** Có DATABASE_URL → CSDL quan hệ trên PostgreSQL/Supabase; không có → null (dùng file JSON như cũ) */
export function createPostgresStore(): RelationalStore | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return new RelationalStore(url, {
    schema: process.env.DATABASE_SCHEMA || 'tikteach',
    ssl: sslFromEnv(url),
    max: Number(process.env.DATABASE_POOL_MAX || 5),
  });
}

/** Đọc dữ liệu từ schema dạng jsonb cũ (chỉ dùng khi chuyển đổi một lần) */
export function createLegacyJsonbStore(schema: string, pool: pg.Pool): PostgresStateStore {
  return new PostgresStateStore(process.env.DATABASE_URL || '', { schema, pool });
}

export function createBlobStore(diskDir: string): BlobStore {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return new SupabaseBlobStore(url, key, process.env.SUPABASE_STORAGE_BUCKET || 'tikteach-private');
  return new DiskBlobStore(diskDir);
}

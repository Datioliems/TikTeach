/**
 * Kho dữ liệu quan hệ (PostgreSQL / Supabase) cho TikTeach.
 *
 * Kiến trúc "bộ nhớ + ghi sau" (write-behind):
 *  - Đọc: toàn bộ state nằm trong RAM của server → mọi API đọc tức thì, không chờ mạng.
 *  - Ghi: mỗi lần state đổi, chỉ các DÒNG thay đổi được ghi vào bảng quan hệ trong MỘT giao dịch
 *    (gom nhiều thay đổi liên tiếp thành một lần ghi).
 *  - Thứ tự bản ghi dùng khóa sắp xếp ổn định (pos kiểu số thực): thêm bản ghi mới vào đầu/cuối danh sách
 *    không làm ghi lại các dòng cũ.
 *  - Khóa ngoại DEFERRABLE (kiểm tra khi commit) nên thứ tự ghi trong giao dịch không quan trọng.
 *  - Giá trị sai kiểu / tham chiếu không tồn tại không bị mất: được giữ trong cột `extra` (kèm cảnh báo),
 *    nên một bản ghi lỗi không làm hỏng cả lần lưu.
 */
import pg from 'pg';
import { ChildSpec, ColSpec, META_TABLE, SQL_TYPE, TableSpec, TABLES, VIEWS } from './spec';

export interface StoredRow {
  key: string;
  pos: number;
  data: unknown;
}
export type TableSnapshot = Record<string, StoredRow[]>;

type Obj = Record<string, unknown>;
type DbRow = Record<string, unknown>;

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;
const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const NO_ID = '__noId';

/* ==========================================================================
 * Tiện ích
 * ======================================================================== */

/** JSON có khóa sắp xếp — so sánh hai bản ghi không phụ thuộc thứ tự khóa (jsonb tự sắp lại khóa) */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : canonical(x))).join(',')}]`;
  const o = v as Obj;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
    .join(',')}}`;
}

const isPlainObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const noNul = (s: string) => !s.includes('\u0000');
const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** Chuỗi timestamptz do PostgreSQL trả về → ISO (…Z) */
function pgTsToIso(raw: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)([+-]\d{2})(?::?(\d{2}))?$/.exec(raw);
  const d = m ? new Date(`${m[1]}T${m[2]}${m[3]}:${m[4] || '00'}`) : new Date(raw);
  return d.toISOString();
}

/** Bộ chuyển kiểu riêng cho pool này: bigint → number; date/timestamptz → chuỗi gốc */
const TYPES = {
  getTypeParser(oid: number, format?: 'text' | 'binary') {
    if (oid === 20) return (v: string) => Number(v);
    if (oid === 1082 || oid === 1114 || oid === 1184) return (v: string) => v;
    return pg.types.getTypeParser(oid, format as 'text');
  },
} as unknown as pg.CustomTypesConfig;

/* ==========================================================================
 * Ánh xạ đối tượng ↔ dòng
 * ======================================================================== */

type Refs = Map<string, Set<string>>;

class Mapper {
  private warned = new Set<string>();

  constructor(private readonly refs: Refs) {}

  private warn(table: string, field: string, v: unknown) {
    const k = `${table}.${field}`;
    if (v === null || this.warned.has(k)) return;
    this.warned.add(k);
    console.warn(`[db] ${k}: giá trị không khớp kiểu/ràng buộc, lưu vào cột extra:`, JSON.stringify(v).slice(0, 80));
  }

  valid(c: ColSpec, v: unknown): boolean {
    if (v === null || v === undefined) return false;
    const inRange = (n: number) => (c.min === undefined || n >= c.min) && (c.max === undefined || n <= c.max);
    switch (c.type) {
      case 'text':
        if (typeof v !== 'string' || !noNul(v)) return false;
        if (c.values && !c.values.includes(v)) return false;
        if (c.ref) return this.refs.get(c.ref)?.has(v) ?? false;
        return true;
      case 'int':
        return typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 2 ** 31 && inRange(v);
      case 'bigint':
        return typeof v === 'number' && Number.isSafeInteger(v) && inRange(v);
      case 'num':
        return typeof v === 'number' && Number.isFinite(v) && inRange(v);
      case 'bool':
        return typeof v === 'boolean';
      case 'ts':
        return typeof v === 'string' && ISO_TS.test(v) && new Date(v).toISOString() === v;
      case 'date':
        return typeof v === 'string' && ISO_DATE.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
      case 'text[]':
        return Array.isArray(v) && v.every((x) => typeof x === 'string' && noNul(x));
      case 'jsonb':
        return true;
    }
  }

  /** Mã hóa các cột + extra; trả về dòng (khóa = tên cột) */
  private encodeCols(table: string, cols: ColSpec[], obj: Obj, skip: Set<string>): DbRow {
    const row: DbRow = {};
    const extra: Obj = {};
    const mapped = new Set<string>(skip);
    for (const c of cols) {
      mapped.add(c.field);
      const v = obj[c.field];
      if (v === undefined) {
        row[c.col] = null;
      } else if (this.valid(c, v)) {
        row[c.col] = v;
      } else {
        row[c.col] = null;
        extra[c.field] = v;
        this.warn(table, c.field, v);
      }
    }
    for (const [k, v] of Object.entries(obj)) {
      if (!mapped.has(k) && v !== undefined) extra[k] = v;
    }
    row.extra = extra;
    return row;
  }

  encode(spec: TableSpec, key: string, obj: unknown): { row: DbRow; children: Map<string, DbRow[]> } {
    const children = new Map<string, DbRow[]>();
    if (!isPlainObject(obj)) {
      // Bản ghi không phải đối tượng: giữ nguyên trong extra
      const row: DbRow = { id: key };
      spec.cols.forEach((c) => c.col !== 'id' && (row[c.col] = null));
      row.extra = { __raw: obj ?? null };
      return { row, children };
    }
    const childFields = new Set((spec.children || []).map((c) => c.field));
    const cols = spec.cols.filter((c) => c.col !== 'id');
    const row = this.encodeCols(spec.table, cols, obj, new Set(['id', ...childFields]));
    const extra = row.extra as Obj;
    if (obj.id === undefined) extra[NO_ID] = true;
    else if (obj.id !== key) extra.id = obj.id;
    for (const ch of spec.children || []) {
      const v = obj[ch.field];
      if (v === undefined) continue;
      if (Array.isArray(v) && v.length && v.every(isPlainObject)) {
        children.set(
          ch.table,
          v.map((item, seq) => ({ parent_id: key, seq, ...this.encodeCols(ch.table, ch.cols, item as Obj, new Set()) }))
        );
      } else if (!(ch.always && Array.isArray(v) && v.length === 0)) {
        extra[ch.field] = v; // mảng rỗng (trường không bắt buộc) hoặc dữ liệu lạ: giữ nguyên
      }
    }
    return { row: { id: key, ...row }, children };
  }

  static decodeCols(cols: ColSpec[], row: DbRow, into: Obj) {
    for (const c of cols) {
      const v = row[c.col];
      if (v !== null && v !== undefined) into[c.field] = v;
    }
  }

  static decode(spec: TableSpec, row: DbRow, children: Map<string, DbRow[]>): unknown {
    const extra = (row.extra || {}) as Obj;
    if ('__raw' in extra) return extra.__raw;
    const obj: Obj = {};
    if (!extra[NO_ID]) obj.id = row.id;
    Mapper.decodeCols(spec.cols.filter((c) => c.col !== 'id'), row, obj);
    for (const ch of spec.children || []) {
      const items = children.get(ch.table);
      if (!items?.length) {
        if (ch.always && !(ch.field in extra)) obj[ch.field] = [];
        continue;
      }
      obj[ch.field] = items.map((r) => {
        const item: Obj = {};
        Mapper.decodeCols(ch.cols, r, item);
        return Object.assign(item, r.extra || {});
      });
    }
    const { [NO_ID]: _n, ...rest } = extra;
    return Object.assign(obj, rest);
  }
}

/** Chuẩn hóa dòng đọc từ DB về đúng dạng `encode` tạo ra (để so sánh, phát hiện thay đổi) */
function normalizeDbRow(cols: ColSpec[], row: DbRow, lead: string[]): DbRow {
  const out: DbRow = {};
  for (const k of lead) out[k] = row[k];
  for (const c of cols) {
    let v = row[c.col];
    if (v !== null && v !== undefined && c.type === 'ts') v = pgTsToIso(String(v));
    out[c.col] = v ?? null;
  }
  out.extra = row.extra ?? {};
  return out;
}

/* ==========================================================================
 * Thứ tự ổn định
 * ======================================================================== */

/** Giữ khóa sắp xếp cũ cho bản ghi cũ; bản ghi mới chen vào giữa (thêm đầu/cuối không đụng dòng cũ) */
export function assignOrder(keys: string[], prev: Map<string, number>): number[] {
  const n = keys.length;
  const renumber = () => keys.map((_, i) => i);
  let last = -Infinity;
  for (const k of keys) {
    const p = prev.get(k);
    if (p === undefined) continue;
    if (p <= last) return renumber();
    last = p;
  }
  const out = new Array<number>(n);
  let i = 0;
  while (i < n) {
    const p = prev.get(keys[i]);
    if (p !== undefined) {
      out[i++] = p;
      continue;
    }
    let j = i;
    while (j < n && !prev.has(keys[j])) j++;
    const lo = i > 0 ? out[i - 1] : undefined;
    const hi = j < n ? prev.get(keys[j]) : undefined;
    const count = j - i;
    for (let t = 0; t < count; t++) {
      let v: number;
      if (lo === undefined && hi === undefined) v = t;
      else if (lo === undefined) v = hi! - (count - t);
      else if (hi === undefined) v = lo + t + 1;
      else v = lo + ((hi - lo) * (t + 1)) / (count + 1);
      const before = i + t > 0 ? out[i + t - 1] : -Infinity;
      if (!Number.isFinite(v) || v <= before || (hi !== undefined && v >= hi)) return renumber();
      out[i + t] = v;
    }
    i = j;
  }
  return out;
}

/* ==========================================================================
 * DDL
 * ======================================================================== */

function colDdl(s: string, table: string, c: ColSpec): string {
  let d = `${c.col} ${SQL_TYPE[c.type]}`;
  if (c.values) d += ` constraint ${table}_${c.col}_chk check (${c.col} in (${c.values.map((v) => (typeof v === 'number' ? v : lit(String(v)))).join(', ')}))`;
  else if (c.min !== undefined || c.max !== undefined) {
    const conds = [c.min !== undefined ? `${c.col} >= ${c.min}` : '', c.max !== undefined ? `${c.col} <= ${c.max}` : ''].filter(Boolean);
    d += ` constraint ${table}_${c.col}_chk check (${conds.join(' and ')})`;
  }
  if (c.ref) d += ` constraint ${table}_${c.col}_fk references ${s}.${c.ref}(id) deferrable initially deferred`;
  return d;
}

/** Toàn bộ DDL (idempotent): bảng, cột, ràng buộc, chỉ mục, chú thích, RLS, view */
export function buildDdl(schema: string): string {
  if (!IDENT.test(schema)) throw new Error(`Tên schema không hợp lệ: ${schema}`);
  const s = `"${schema}"`;
  const out: string[] = [`create schema if not exists ${s};`];
  const comment = (what: string, text?: string) => text && out.push(`comment on ${what} is ${lit(text)};`);

  // 1) Bảng gốc (chỉ khóa chính) trước, để khóa ngoại tham chiếu được
  for (const t of TABLES) {
    out.push(
      `create table if not exists ${s}.${t.table} (id text primary key, pos double precision not null default 0, extra jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());`
    );
  }
  out.push(
    `create table if not exists ${s}.${META_TABLE} (id text primary key, pos double precision not null default 0, value jsonb, updated_at timestamptz not null default now());`
  );
  comment(`table ${s}.${META_TABLE}`, 'Cấu hình hệ thống và trạng thái chung (config, draftPost, schemaVersion…)');

  const addCols = (table: string, cols: ColSpec[]) => {
    for (const c of cols) {
      if (c.col === 'id') continue;
      out.push(`alter table ${s}.${table} add column if not exists ${colDdl(s, table, c)};`);
      comment(`column ${s}.${table}.${c.col}`, c.comment);
      if (c.index) {
        const using = c.type === 'text[]' ? ' using gin' : '';
        out.push(`create index if not exists ${table}_${c.col}_idx on ${s}.${table}${using} (${c.col});`);
      }
    }
  };

  for (const t of TABLES) {
    addCols(t.table, t.cols);
    for (const g of t.generated || []) {
      out.push(`alter table ${s}.${t.table} add column if not exists ${g.col} ${g.type} generated always as (${g.expr}) stored;`);
    }
    out.push(`create index if not exists ${t.table}_pos_idx on ${s}.${t.table} (pos);`);
    comment(`table ${s}.${t.table}`, t.comment);
    for (const ch of t.children || []) {
      out.push(
        `create table if not exists ${s}.${ch.table} (parent_id text not null constraint ${ch.table}_parent_fk references ${s}.${t.table}(id) on delete cascade deferrable initially deferred, seq integer not null, extra jsonb not null default '{}'::jsonb, primary key (parent_id, seq));`
      );
      addCols(ch.table, ch.cols);
      comment(`table ${s}.${ch.table}`, ch.comment);
    }
  }

  // 2) Bật RLS, không tạo policy: khóa anon/publishable không đọc được; server dùng kết nối Postgres trực tiếp
  const all = [META_TABLE, ...TABLES.flatMap((t) => [t.table, ...(t.children || []).map((c) => c.table)])];
  all.forEach((t) => out.push(`alter table ${s}.${t} enable row level security;`));

  // 3) View báo cáo (security_invoker: tôn trọng RLS của bảng gốc)
  for (const v of VIEWS) {
    out.push(`drop view if exists ${s}.${v.name};`);
    out.push(`create view ${s}.${v.name} with (security_invoker = true) as ${v.sql.replaceAll('%s.', `${s}.`)};`);
    comment(`view ${s}.${v.name}`, v.comment);
  }
  return out.join('\n');
}

/* ==========================================================================
 * Kho
 * ======================================================================== */

interface SavedTable {
  rows: Map<string, { json: string; pos: number }>;
  /** bảng con → (parent_id → JSON các dòng con) */
  children: Map<string, Map<string, string>>;
}

const SPEC_BY_TABLE = new Map(TABLES.map((t) => [t.table, t]));

export class RelationalStore {
  private pool: pg.Pool;
  private schema: string;
  private s: string;
  private saved = new Map<string, SavedTable>();
  private savedMeta = new Map<string, { json: string; pos: number }>();
  private ready = false;

  constructor(connectionString: string, opts: { schema?: string; ssl?: pg.PoolConfig['ssl']; max?: number } = {}) {
    this.schema = opts.schema || 'tikteach';
    if (!IDENT.test(this.schema)) throw new Error(`Tên schema không hợp lệ: ${this.schema}`);
    this.s = `"${this.schema}"`;
    this.pool = new pg.Pool({ connectionString, ssl: opts.ssl, max: opts.max ?? 5, types: TYPES });
    this.pool.on('error', (err) => console.error('[db] Lỗi kết nối PostgreSQL:', err.message));
  }

  get schemaName() {
    return this.schema;
  }

  /** Dùng chung pool (ví dụ để đọc schema jsonb cũ khi chuyển đổi) */
  get connectionPool(): pg.Pool {
    return this.pool;
  }

  /**
   * Tạo/cập nhật cấu trúc. Nếu schema đang ở dạng cũ (bảng jsonb, có bảng _tables) thì đổi tên schema cũ
   * thành <schema>_legacy_jsonb để giữ làm bản sao lưu và trả về tên đó cho việc nhập dữ liệu.
   */
  async init(): Promise<{ legacySchema?: string }> {
    const client = await this.pool.connect();
    try {
      let legacySchema: string | undefined;
      const { rows } = await client.query<{ legacy: string | null }>(`select to_regclass($1) as legacy`, [`${this.s}._tables`]);
      if (rows[0]?.legacy) {
        let name = `${this.schema}_legacy_jsonb`;
        for (let i = 2; ; i++) {
          const ex = await client.query(`select 1 from pg_namespace where nspname = $1`, [name]);
          if (!ex.rowCount) break;
          name = `${this.schema}_legacy_jsonb_${i}`;
        }
        if (!IDENT.test(name)) throw new Error(`Tên schema sao lưu không hợp lệ: ${name}`);
        await client.query(`alter schema ${this.s} rename to "${name}"`);
        legacySchema = name;
        console.log(`[db] Đã đổi schema dạng jsonb cũ thành "${name}" (bản sao lưu).`);
      } else {
        // Lần chuyển trước có thể bị ngắt giữa chừng: vẫn trả về bản sao lưu mới nhất để db.ts nhập nếu kho còn trống
        const ex = await client.query<{ nspname: string }>(
          `select nspname from pg_namespace where nspname = $1 or nspname like $2 order by length(nspname) desc, nspname desc limit 1`,
          [`${this.schema}_legacy_jsonb`, `${this.schema}_legacy_jsonb\\_%`]
        );
        legacySchema = ex.rows[0]?.nspname;
      }
      await client.query(`begin;\n${buildDdl(this.schema)}\ncommit;`).catch(async (err) => {
        await client.query('rollback').catch(() => undefined);
        throw err;
      });
      this.ready = true;
      return { legacySchema };
    } finally {
      client.release();
    }
  }

  async load(): Promise<TableSnapshot | null> {
    if (!this.ready) await this.init();
    const client = await this.pool.connect();
    try {
      const snapshot: TableSnapshot = {};
      let total = 0;
      for (const spec of TABLES) {
        const { rows } = await client.query<DbRow>(`select * from ${this.s}.${spec.table} order by pos, id`);
        const childRows = new Map<string, Map<string, DbRow[]>>(); // parent → (bảng con → dòng)
        const savedChildren = new Map<string, Map<string, string>>();
        for (const ch of spec.children || []) {
          const res = await client.query<DbRow>(`select * from ${this.s}.${ch.table} order by parent_id, seq`);
          const byParent = new Map<string, DbRow[]>();
          for (const r of res.rows) {
            const pid = String(r.parent_id);
            if (!byParent.has(pid)) byParent.set(pid, []);
            byParent.get(pid)!.push(normalizeDbRow(ch.cols, r, ['parent_id', 'seq']));
          }
          const savedCh = new Map<string, string>();
          for (const [pid, list] of byParent) {
            if (!childRows.has(pid)) childRows.set(pid, new Map());
            childRows.get(pid)!.set(ch.table, list);
            savedCh.set(pid, canonical(list));
          }
          savedChildren.set(ch.table, savedCh);
        }
        const savedRows = new Map<string, { json: string; pos: number }>();
        snapshot[spec.table] = rows.map((r) => {
          const id = String(r.id);
          const norm = normalizeDbRow(spec.cols.filter((c) => c.col !== 'id'), r, ['id']);
          savedRows.set(id, { json: canonical(norm), pos: Number(r.pos) });
          return { key: id, pos: Number(r.pos), data: Mapper.decode(spec, norm, childRows.get(id) || new Map()) };
        });
        this.saved.set(spec.table, { rows: savedRows, children: savedChildren });
        total += rows.length;
      }
      const meta = await client.query<{ id: string; pos: number; value: unknown }>(`select id, pos, value from ${this.s}.${META_TABLE} order by pos, id`);
      snapshot[META_TABLE] = meta.rows.map((r) => ({ key: r.id, pos: Number(r.pos), data: r.value }));
      this.savedMeta = new Map(meta.rows.map((r) => [r.id, { json: canonical(r.value), pos: Number(r.pos) }]));
      total += meta.rows.length;
      return total ? snapshot : null;
    } finally {
      client.release();
    }
  }

  async save(snapshot: TableSnapshot): Promise<void> {
    if (!this.ready) await this.init();
    for (const name of Object.keys(snapshot)) {
      if (name !== META_TABLE && !SPEC_BY_TABLE.has(name)) throw new Error(`Bảng không có trong đặc tả: ${name}`);
    }

    // Tập khóa của từng bảng (để kiểm tra khóa ngoại trước khi ghi)
    const refs: Refs = new Map();
    for (const spec of TABLES) refs.set(spec.table, new Set((snapshot[spec.table] || []).map((r) => r.key)));
    const mapper = new Mapper(refs);

    type Plan = {
      spec: TableSpec;
      upserts: DbRow[];
      deletes: string[];
      childReplace: Map<ChildSpec, { parents: string[]; rows: DbRow[] }>;
      next: SavedTable;
    };
    const plans: Plan[] = [];
    for (const spec of TABLES) {
      const rows = snapshot[spec.table] || [];
      const prev = this.saved.get(spec.table) || { rows: new Map(), children: new Map() };
      const unique: StoredRow[] = [];
      const seen = new Set<string>();
      for (const r of rows) {
        if (seen.has(r.key)) continue; // khóa trùng: giữ bản đầu
        seen.add(r.key);
        unique.push(r);
      }
      const order = assignOrder(
        unique.map((r) => r.key),
        new Map([...prev.rows].map(([k, v]) => [k, v.pos]))
      );
      const next: SavedTable = { rows: new Map(), children: new Map() };
      const upserts: DbRow[] = [];
      const childReplace = new Map<ChildSpec, { parents: string[]; rows: DbRow[] }>();
      (spec.children || []).forEach((ch) => {
        childReplace.set(ch, { parents: [], rows: [] });
        next.children.set(ch.table, new Map());
      });

      unique.forEach((r, i) => {
        const { row, children } = mapper.encode(spec, r.key, r.data);
        const json = canonical(row);
        const pos = order[i];
        next.rows.set(r.key, { json, pos });
        const old = prev.rows.get(r.key);
        if (!old || old.json !== json || old.pos !== pos) upserts.push({ ...row, pos });
        for (const ch of spec.children || []) {
          const list = children.get(ch.table) || [];
          const chJson = list.length ? canonical(list) : '';
          if (chJson) next.children.get(ch.table)!.set(r.key, chJson);
          const oldCh = prev.children.get(ch.table)?.get(r.key) || '';
          if (chJson !== oldCh && (old || list.length)) {
            const plan = childReplace.get(ch)!;
            if (old) plan.parents.push(r.key);
            plan.rows.push(...list);
          }
        }
      });
      const deletes = [...prev.rows.keys()].filter((k) => !next.rows.has(k));
      const childChanged = [...childReplace.values()].some((c) => c.parents.length || c.rows.length);
      if (upserts.length || deletes.length || childChanged) plans.push({ spec, upserts, deletes, childReplace, next });
      else this.saved.set(spec.table, next); // không đổi gì nhưng vẫn cập nhật ảnh chụp
    }

    const metaRows = snapshot[META_TABLE] || [];
    const metaNext = new Map<string, { json: string; pos: number }>();
    const metaUpserts: DbRow[] = [];
    metaRows.forEach((r, pos) => {
      if (r.data === undefined || metaNext.has(r.key)) return;
      const json = canonical(r.data);
      metaNext.set(r.key, { json, pos });
      const old = this.savedMeta.get(r.key);
      if (!old || old.json !== json || old.pos !== pos) metaUpserts.push({ id: r.key, pos, value: r.data ?? null });
    });
    const metaDeletes = META_TABLE in snapshot ? [...this.savedMeta.keys()].filter((k) => !metaNext.has(k)) : [];

    if (!plans.length && !metaUpserts.length && !metaDeletes.length) return;

    const client = await this.pool.connect();
    try {
      await client.query('begin');
      for (const p of plans) {
        const cols = ['pos', ...p.spec.cols.filter((c) => c.col !== 'id').map((c) => c.col), 'extra'];
        await this.upsert(client, p.spec.table, cols, p.upserts);
        for (const [ch, plan] of p.childReplace) {
          if (plan.parents.length) await client.query(`delete from ${this.s}.${ch.table} where parent_id = any($1::text[])`, [plan.parents]);
          await this.insert(client, ch.table, ['parent_id', 'seq', ...ch.cols.map((c) => c.col), 'extra'], plan.rows);
        }
      }
      // Xóa sau cùng (bảng con xóa theo dây chuyền); khóa ngoại kiểm tra khi commit
      for (const p of [...plans].reverse()) {
        if (p.deletes.length) await client.query(`delete from ${this.s}.${p.spec.table} where id = any($1::text[])`, [p.deletes]);
      }
      if (metaUpserts.length) await this.upsert(client, META_TABLE, ['pos', 'value'], metaUpserts);
      if (metaDeletes.length) await client.query(`delete from ${this.s}.${META_TABLE} where id = any($1::text[])`, [metaDeletes]);
      await client.query('commit');
      for (const p of plans) this.saved.set(p.spec.table, p.next);
      if (META_TABLE in snapshot) this.savedMeta = metaNext;
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  private async upsert(client: pg.PoolClient, table: string, cols: string[], rows: DbRow[]) {
    const t = `${this.s}.${table}`;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      await client.query(
        `insert into ${t} (id, ${cols.join(', ')}, updated_at)
         select id, ${cols.join(', ')}, now() from jsonb_populate_recordset(null::${t}, $1::jsonb)
         on conflict (id) do update set (${cols.join(', ')}, updated_at) = (${cols.map((c) => `excluded.${c}`).join(', ')}, now())`,
        [JSON.stringify(batch)]
      );
    }
  }

  private async insert(client: pg.PoolClient, table: string, cols: string[], rows: DbRow[]) {
    const t = `${this.s}.${table}`;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      await client.query(
        `insert into ${t} (${cols.join(', ')}) select ${cols.join(', ')} from jsonb_populate_recordset(null::${t}, $1::jsonb)`,
        [JSON.stringify(batch)]
      );
    }
  }

  /** Truy vấn nhẹ: giữ project Supabase gói miễn phí không bị tạm dừng vì "không hoạt động" */
  async ping(): Promise<void> {
    await this.pool.query(`select count(*) from ${this.s}.${META_TABLE}`);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

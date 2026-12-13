/** In DDL của CSDL quan hệ ra database/tikteach_relational.sql (chạy: npm run db:schema) */
import fs from 'node:fs';
import path from 'node:path';
import { buildDdl } from '../server/relational/store';

const schema = process.env.DATABASE_SCHEMA || 'tikteach';
const out = path.resolve(process.cwd(), 'database/tikteach_relational.sql');
const header = `-- CSDL quan hệ TikTeach (đang chạy trên Supabase) — sinh tự động từ server/relational/spec.ts
-- Không sửa tay: sửa spec.ts rồi chạy "npm run db:schema". Server tự áp dụng khi khởi động (idempotent).
`;
fs.writeFileSync(out, header + buildDdl(schema).replace(/;\n/g, ';\n') + '\n', 'utf8');
console.log('Đã ghi', out);

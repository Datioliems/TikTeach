/**
 * Đăng nhập bằng Google (OAuth 2.0 / OpenID Connect, luồng authorization code phía server).
 *
 * Biến môi trường: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
 * APP_URL (tuỳ chọn) = địa chỉ gốc công khai, ví dụ https://tikteach.onrender.com (trên Render tự lấy RENDER_EXTERNAL_URL).
 * Không đặt thì lấy từ request (đọc x-forwarded-proto/host khi chạy sau proxy như Render).
 *
 * Trong Google Cloud Console → Credentials → OAuth client, mục "Authorized redirect URIs" cần có:
 *   http://localhost:3000/api/auth/google/callback
 *   https://<tên-web>.onrender.com/api/auth/google/callback
 */
import crypto from 'node:crypto';
import type { Request } from 'express';

export const GOOGLE_STATE_COOKIE = 'tt_google_state';
export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

const clientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim();
const clientSecret = () => (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  || (process.env.tikteach_secreat || '').trim();

export function googleEnabled(): boolean {
  return Boolean(clientId() && clientSecret());
}

export function publicOrigin(req: Request): string {
  // RENDER_EXTERNAL_URL do Render tự cấp (ví dụ https://tikteach.onrender.com).
  const fixed = [process.env.APP_URL, process.env.RENDER_EXTERNAL_URL]
    .map((v) => (v || '').trim().replace(/\/+$/, ''))
    .find((v) => /^https?:\/\//.test(v));
  if (fixed) return fixed;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

export interface GoogleFlowState {
  nonce: string;
  role?: 'parent' | 'tutor';
  next?: string;
  exp: number;
}

/** Chỉ cho phép quay về đường dẫn nội bộ (chặn open redirect). */
export function safeNextPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return /^\/(?![/\\])[^\s]*$/.test(value) ? value : undefined;
}

export function buildGoogleAuthUrl(req: Request, nonce: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: publicOrigin(req) + GOOGLE_CALLBACK_PATH,
    response_type: 'code',
    scope: 'openid email profile',
    state: nonce,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

/**
 * Đổi code lấy id_token. id_token nhận trực tiếp từ Google qua HTTPS (không qua trình duyệt)
 * nên theo OpenID Connect chỉ cần kiểm tra iss/aud/exp, không cần tự xác minh chữ ký.
 */
export async function exchangeGoogleCode(req: Request, code: string): Promise<GoogleProfile> {
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: publicOrigin(req) + GOOGLE_CALLBACK_PATH,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await resp.json().catch(() => ({}))) as { id_token?: string; error?: string; error_description?: string };
  if (!resp.ok || !body.id_token) {
    throw new Error(`Google từ chối mã đăng nhập (${body.error || resp.status}${body.error_description ? `: ${body.error_description}` : ''}).`);
  }
  const payloadPart = body.id_token.split('.')[1] || '';
  const claims = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as Record<string, unknown>;
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(String(claims.iss))) {
    throw new Error('id_token không do Google phát hành.');
  }
  if (claims.aud !== clientId()) throw new Error('id_token không dành cho TikTeach.');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) throw new Error('id_token đã hết hạn.');
  if (claims.email_verified !== true || typeof claims.email !== 'string') {
    throw new Error('Email Google chưa được xác minh.');
  }
  return {
    sub: String(claims.sub),
    email: claims.email.trim().toLowerCase(),
    name: typeof claims.name === 'string' && claims.name.trim() ? claims.name.trim() : claims.email.split('@')[0],
    picture: typeof claims.picture === 'string' ? claims.picture : undefined,
  };
}

export function newNonce(): string {
  return crypto.randomBytes(24).toString('base64url');
}

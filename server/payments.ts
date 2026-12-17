import crypto from 'node:crypto';
import QRCode from 'qrcode';

export type PaymentMethod = 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa';
export type PaymentMode = 'sandbox' | 'sepay-test' | 'vietqr' | 'unavailable';

export function getSepayTestConfig() {
  const secret = process.env.SEPAY_TEST_WEBHOOK_SECRET?.trim();
  const accountNumber = process.env.SEPAY_TEST_ACCOUNT_NUMBER?.trim();
  return secret && accountNumber ? { secret, accountNumber } : undefined;
}

export const SEPAY_LIVE_PILOT_AMOUNT = 10_000;

export function getSepayLiveClassCode() {
  return process.env.SEPAY_LIVE_CLASS_CODE?.trim();
}

export function getSepayLiveConfig() {
  const classCode = getSepayLiveClassCode();
  const secret = process.env.SEPAY_LIVE_WEBHOOK_SECRET?.trim();
  const bank = getPaymentBank('SEPAY_LIVE');
  return classCode && secret && bank ? { classCode, secret, bank, accountNumber: bank.number } : undefined;
}

function getPaymentBank(prefix = 'PAYMENT') {
  const bin = process.env[prefix + '_BANK_BIN']?.trim() || '';
  const number = process.env[prefix + '_BANK_ACCOUNT_NUMBER']?.trim() || '';
  const name = process.env[prefix + '_BANK_ACCOUNT_NAME']?.trim() || '';
  const bank = process.env[prefix + '_BANK_NAME']?.trim() || '';
  if (!/^\d{6}$/.test(bin) || !/^\d{4,30}$/.test(number) || !name || !bank) return undefined;
  return { bin, number, name, bank };
}

export function getPaymentMode(classCode: string): PaymentMode {
  const sepayTestClasses = (process.env.SEPAY_TEST_CLASS_CODES || '').split(',').map((code) => code.trim());
  if (!classCode?.trim()) return 'unavailable';
  // Never downgrade the live pilot to a test payment, even if its configuration is incomplete.
  if (getSepayLiveClassCode() === classCode) return getSepayLiveConfig() ? 'vietqr' : 'unavailable';
  if (sepayTestClasses.includes('*') || sepayTestClasses.includes(classCode)) {
    return getSepayTestConfig() ? 'sepay-test' : 'unavailable';
  }
  const sandboxClasses = (process.env.PAYMENT_SANDBOX_CLASS_CODES || '').split(',').map((code) => code.trim());
  if (process.env.PAYMENT_SANDBOX_ENABLED === 'true' &&
      (sandboxClasses.includes(classCode) || (!process.env.DATABASE_URL && process.env.RENDER !== 'true'))) {
    return 'sandbox';
  }
  return process.env.PAYMENT_WEBHOOK_SECRET?.trim() && getPaymentBank() ? 'vietqr' : 'unavailable';
}

export interface PaymentIntent {
  id: string;
  classId: string;
  classCode: string;
  tutorId: string;
  amount: number;
  method: PaymentMethod;
  transferCode: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  qrPayload: string;
  qrDataUrl: string;
  confirmationOtp: string;
  status: 'pending' | 'paid' | 'failed' | 'expired';
  createdAt: string;
  expiresAt: string;
  /** HĐ10 (2.2.3): gắn với lời mời nhận lớp; khóa idempotency = id phiên */
  offerId?: string;
  sandbox?: boolean;
  sepayTest?: boolean;
  sepayLive?: boolean;
  failureReason?: string;
  gatewayTxnId?: string;
}

export interface PaymentWebhookEvent {
  eventId: string;
  intentId?: string;
  transferCode?: string;
  status: 'PAID' | 'FAILED';
  amount: number;
  gatewayTxnId?: string;
  receivedAt: string;
  result: 'applied' | 'duplicate' | 'rejected';
  note?: string;
}

/** Chữ ký HMAC-SHA256 của cổng thanh toán (sandbox dùng PAYMENT_WEBHOOK_SECRET) */
export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

export function verifyWebhookSignature(rawBody: string, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(signWebhookPayload(rawBody, secret), 'hex');
  const given = Buffer.from(signature, 'hex');
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export function verifySepaySignature(rawBody: Buffer | undefined, signature: string | undefined, timestamp: string | undefined, secret: string): boolean {
  if (!rawBody?.length || !signature || !timestamp || !/^\d{10}$/.test(timestamp) ||
      !/^sha256=[a-f0-9]{64}$/i.test(signature) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}

/**
 * Generates an EMVCo-style VietQR payload string for Vietnam NAPAS 24/7 transfer
 * and renders a scannable QR data URL via the `qrcode` library.
 */
function tlv(id: string, val: string): string {
  const len = String(Buffer.byteLength(val, 'utf8')).padStart(2, '0');
  return `${id}${len}${val}`;
}

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(params: {
  bankBin: string;
  accountNumber: string;
  amount: number;
  transferMemo: string;
}): string {
  const beneficiaryInfo = tlv('00', params.bankBin) + tlv('01', params.accountNumber);
  const merchantAccountInfo =
    tlv('00', 'A000000727') +
    tlv('01', beneficiaryInfo) +
    tlv('02', 'QRIBFTTA');

  const additionalData = tlv('08', params.transferMemo);

  const withoutCrc =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv('38', merchantAccountInfo) +
    tlv('53', '704') +
    tlv('54', String(Math.round(params.amount))) +
    tlv('58', 'VN') +
    tlv('62', additionalData) +
    '6304';

  return `${withoutCrc}${crc16Ccitt(withoutCrc)}`;
}

export async function createPaymentIntentRecord(params: {
  classId: string;
  classCode: string;
  tutorId: string;
  amount: number;
  method: PaymentMethod;
  deadlineIso?: string;
  offerId?: string;
  sandbox: boolean;
  sepayTest?: boolean;
  sepayLive?: boolean;
}): Promise<PaymentIntent> {
  const shortHex = crypto.randomBytes(2).toString('hex').toUpperCase();
  const cleanCode = params.classCode.replace(/[^A-Z0-9]/gi, '').slice(-6);
  const transferCode = `TT${cleanCode}${shortHex}`;
  const bank = params.sandbox || params.sepayTest ? undefined :
    params.sepayLive ? getSepayLiveConfig()?.bank : getPaymentBank();
  if (!params.sandbox && !params.sepayTest && !bank) throw new Error('Thiếu cấu hình ngân hàng thụ hưởng.');

  const qrPayload = bank ? buildVietQrPayload({
    bankBin: bank.bin,
    accountNumber: bank.number,
    amount: params.amount,
    transferMemo: transferCode,
  }) : '';

  const qrDataUrl = qrPayload ? await QRCode.toDataURL(qrPayload, {
    width: 260,
    margin: 2,
    color: {
      dark: '#0F241D',
      light: '#FFFFFF',
    },
  }) : '';

  const expiresAt =
    params.deadlineIso && new Date(params.deadlineIso).getTime() > Date.now()
      ? params.deadlineIso
      : new Date(Date.now() + 30 * 60 * 1000).toISOString();

  return {
    id: `pi-${crypto.randomUUID()}`,
    classId: params.classId,
    classCode: params.classCode,
    tutorId: params.tutorId,
    amount: params.amount,
    method: params.method,
    transferCode,
    bankName: bank?.bank || '',
    bankAccountNumber: bank?.number || '',
    bankAccountName: bank?.name || '',
    qrPayload,
    qrDataUrl,
    confirmationOtp: String(crypto.randomInt(100000, 999999)),
    status: 'pending',
    createdAt: new Date().toISOString(),
    expiresAt,
    offerId: params.offerId,
    sandbox: params.sandbox,
    sepayTest: params.sepayTest || false,
    sepayLive: params.sepayLive || false,
  };
}

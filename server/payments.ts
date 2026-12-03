import crypto from 'node:crypto';
import QRCode from 'qrcode';

export type PaymentMethod = 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa';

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
}): Promise<PaymentIntent> {
  const shortHex = crypto.randomBytes(2).toString('hex').toUpperCase();
  const cleanCode = params.classCode.replace(/[^A-Z0-9]/gi, '').slice(-6);
  const transferCode = `TT${cleanCode}${shortHex}`;
  const bankBin = '970436'; // Vietcombank NAPAS BIN
  const bankAccountNumber = '102899004568';
  const bankName = 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)';
  const bankAccountName = 'CONG TY CO PHAN GIAO DUC TIKTEACH';

  const qrPayload = buildVietQrPayload({
    bankBin,
    accountNumber: bankAccountNumber,
    amount: params.amount,
    transferMemo: transferCode,
  });

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 260,
    margin: 2,
    color: {
      dark: '#0F241D',
      light: '#FFFFFF',
    },
  });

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
    bankName,
    bankAccountNumber,
    bankAccountName,
    qrPayload,
    qrDataUrl,
    confirmationOtp: String(crypto.randomInt(100000, 999999)),
    status: 'pending',
    createdAt: new Date().toISOString(),
    expiresAt,
    offerId: params.offerId,
  };
}

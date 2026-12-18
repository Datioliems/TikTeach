import { canReviewIdentity, manualCheck, reviewLabels, reviewVersion } from './src/utils/manualReview';
import { formatPlacementRate, MAX_PLACEMENT_FEE_RATE, MIN_PLACEMENT_FEE_RATE } from './src/utils/placementFee';
import { MANUAL_COMPARISON, NOT_DECLARED, NOT_READ, normalizeOcrDate } from './src/utils/ocrFields';
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  clearSessionCookie,
  createOtpCode,
  extractSessionFromRequest,
  hashPassword,
  SessionClaims,
  parseCookies,
  setSessionCookie,
  signSessionToken,
  validatePasswordComplexity,
  verifyPassword,
} from './server/auth';
import { isDisabledSampleAccount, TikTeachServerDb } from './server/db';
import { mailEnabled, sendOtpMailInBackground } from './server/mailer';
import {
  GOOGLE_STATE_COOKIE,
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  googleEnabled,
  newNonce,
  safeNextPath,
  type GoogleFlowState,
} from './server/google-auth';
import {
  extractCccdWithGemini,
  isCccdOcrConfigured,
  OCR_UNAVAILABLE_MESSAGE,
  maskCccdNumber,
  normalizeVietnameseName,
  parseBase64DataUrl,
} from './server/ocr';
import {
  createPaymentIntentRecord,
  getPaymentMode,
  getSepayTestConfig,
  getSepayLiveConfig,
  getSepayLiveClassCode,
  SEPAY_LIVE_PILOT_AMOUNT,
  verifySepaySignature,
  PaymentIntent,
  PaymentMethod,
  verifyWebhookSignature,
} from './server/payments';
import {
  activeOfferForClass,
  categorizeReason,
  cfg,
  checkTutorCompleteness,
  computeMatch,
  computePlacementFee,
  hoursFromNowIso,
  newId,
  nextCode,
  ratingToReputationDelta,
  rerankApplications,
  scanPostContent,
  validatePostFields,
} from './server/workflow';
import type { ParsedImageData } from './server/ocr';
import {
  AccountRestriction,
  AppNotification,
  ClassApplication,
  ClassMessage,
  ClassOffer,
  ClassPosting,
  OfficialSchedule,
  OfficialScheduleSlot,
  PostModerationEvent,
  RefundMode,
  ReviewRecord,
  SettlementOutcome,
  SideConfirmation,
  SystemConfig,
  TransactionRecord,
  TrialLog,
  TrialSchedule,
  TutorDocument,
  TutorProfile,
  UserRole,
} from './src/types/tikteach';
import { isValidTutorFee, PROPOSED_TUTOR_FEE_ERROR, TUTOR_FEE_ERROR } from './src/utils/tutorProfile';
import { reviewStages } from './src/utils/classAccess';
import { formatClassSchedule, validClassSchedule } from './src/utils/classSchedule';
import { detectContactViolation } from './src/utils/format';
import { DAY_MS, hasCompletedTrial, isConfirmedSide, refundBlockReason, trialExceedsProtection, trialLogBlockReason, trialStart } from './src/utils/trialPolicy';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const db = new TikTeachServerDb();

/**
 * Công cụ demo (chuyển vai trò không cần mật khẩu, xóa dữ liệu) rất nguy hiểm khi có link công khai.
 * - ENABLE_DEMO_TOOLS=false: tắt hẳn.
 * - Mặc định: bật khi chạy dev, nhưng TỪ CHỐI request đi qua proxy/tunnel (Cloudflare, Render, ...),
 *   tức là chỉ người ngồi ở máy chạy server mới dùng được.
 * - ENABLE_DEMO_TOOLS=public: cho cả request qua proxy (chỉ dùng khi biết rõ rủi ro).
 */
const DEMO_TOOLS_BLOCKED =
  'Chế độ chuyển vai trò nhanh và đặt lại dữ liệu chỉ dùng được trên máy chạy server. Vui lòng đăng nhập bằng tài khoản.';
function demoToolsAllowed(req: Request): boolean {
  const mode = (process.env.ENABLE_DEMO_TOOLS || '').toLowerCase();
  if (mode === 'false' || mode === '0') return false;
  if (mode === 'public') return true;
  if (IS_PROD && mode !== 'true') return false;
  const proxied = ['cf-connecting-ip', 'cf-ray', 'x-forwarded-for', 'x-forwarded-host', 'forwarded', 'x-real-ip'].some(
    (h) => req.headers[h] !== undefined
  );
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');
  return local && !proxied;
}

interface AuthedRequest extends Request {
  sessionClaims?: SessionClaims | null;
  authViaCookie?: boolean;
}

function attachSession(req: AuthedRequest, _res: Response, next: NextFunction) {
  const { claims, viaCookie } = extractSessionFromRequest(req);
  req.sessionClaims = claims && !isDisabledSampleAccount(claims.sub) ? claims : null;
  req.authViaCookie = viaCookie;
  next();
}

function csrfGuard(req: AuthedRequest, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.authViaCookie) {
    const xRequestedWith = req.headers['x-requested-with'];
    if (xRequestedWith !== 'TikTeach') {
      return res.status(403).json({
        ok: false,
        error: 'Yêu cầu thiếu tiêu đề xác thực phiên hợp lệ.',
      });
    }
  }
  return next();
}

function requireAuth(allowedRoles?: Exclude<UserRole, 'guest'>[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const claims = req.sessionClaims;
    if (!claims || claims.role === 'guest') {
      return res.status(401).json({
        ok: false,
        error: 'Vui lòng đăng nhập để thực hiện thao tác này.',
      });
    }
    if (allowedRoles && !allowedRoles.includes(claims.role as Exclude<UserRole, 'guest'>)) {
      return res.status(403).json({
        ok: false,
        error: 'Tài khoản hiện tại không có quyền thực hiện thao tác này.',
      });
    }
    const account = db.state.accounts.find((a) => a.id === claims.sub);
    if (!account) {
      return res.status(401).json({ ok: false, error: 'Phiên đăng nhập không hợp lệ.' });
    }
    if (account.restriction === 'Chặn' && req.method !== 'GET') {
      return res.status(403).json({
        ok: false,
        error: account.restrictionReason || 'Tài khoản đã bị chặn do vi phạm quy định.',
      });
    }
    if (account.restriction === 'Tạm hạn chế') {
      // Allow read-only or appeal actions; block core protected submissions
      if (req.path.includes('/apply') || req.path.includes('/payments/create-intent')) {
        return res.status(403).json({
          ok: false,
          error:
            account.restrictionReason ||
            'Tài khoản đang bị tạm hạn chế và chưa thể thực hiện giao dịch này.',
        });
      }
    }
    return next();
  };
}

function getTutorForAccount(accountId?: string) {
  if (!accountId) return undefined;
  return db.state.tutors.find((t) => t.userId === accountId);
}

/* ============================================================================
 * HELPERS NGHIỆP VỤ DÙNG CHUNG (thông báo theo người, nhật ký, uy tín, hạn chót)
 * ========================================================================== */
let broadcastRef: (payload: unknown, filterClassId?: string) => void = () => undefined;

const ROLE_LABEL: Record<Exclude<UserRole, 'guest'>, string> = {
  parent: 'Phụ huynh',
  tutor: 'Gia sư',
  admin: 'Quản trị viên',
};

function actorOf(req: AuthedRequest) {
  const acc = db.state.accounts.find((a) => a.id === req.sessionClaims?.sub);
  const role = (req.sessionClaims?.role || 'guest') as UserRole;
  return {
    id: acc?.id || '',
    name: acc?.fullName || 'Hệ thống',
    role,
    roleLabel: role === 'guest' ? 'Khách' : ROLE_LABEL[role],
  };
}

/** HĐ31: mọi thao tác quan trọng đều ghi nhật ký */
function audit(actor: string, actorRole: string, action: string, target: string, detail: string) {
  db.state.auditLogs = [
    { id: newId('aud'), actor, actorRole, action, target, detail, createdAt: new Date().toISOString() },
    ...db.state.auditLogs,
  ];
}

function tutorAccountId(tutorId?: string) {
  return db.state.tutors.find((t) => t.id === tutorId)?.userId;
}

type NotifyPayload = Omit<
  AppNotification,
  'id' | 'targetRole' | 'read' | 'createdAt' | 'channelsDelivered' | 'targetAccountId'
>;

/** Gửi thông báo tới đúng một tài khoản (trước đây gửi cho cả vai trò) */
function notifyAccount(accountId: string | undefined, partial: NotifyPayload) {
  if (!accountId) return;
  const acc = db.state.accounts.find((a) => a.id === accountId);
  if (!acc) return;
  pushNotification(acc.role, { ...partial, targetAccountId: acc.id }, broadcastRef);
}

function notifyAdmins(partial: NotifyPayload) {
  pushNotification('admin', partial, broadcastRef);
}

const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n * 10) / 10));

/** HĐ30 (2.2.4): cộng/trừ điểm uy tín và điểm tích lũy qua sổ cái */
function applyReputation(accountId: string | undefined, delta: number, points: number, reason: string, classId?: string) {
  const acc = db.state.accounts.find((a) => a.id === accountId);
  if (!acc || (!delta && !points)) return;
  acc.reputationScore = clampScore(acc.reputationScore + delta);
  acc.rewardPoints = Math.max(0, (acc.rewardPoints || 0) + points);
  const tutor = getTutorForAccount(acc.id);
  if (tutor) tutor.reputationScore = acc.reputationScore;
  db.state.reputationEvents = [
    { id: newId('rep'), accountId: acc.id, delta, points, reason, classId, createdAt: new Date().toISOString() },
    ...(db.state.reputationEvents || []),
  ];
}

/** Người gọi là phụ huynh chủ lớp hay gia sư được giao lớp? */
function partyOf(req: AuthedRequest, cls: ClassPosting): 'parent' | 'tutor' | null {
  const claims = req.sessionClaims;
  if (!claims) return null;
  if (claims.role === 'parent' && cls.parentId === claims.sub) return 'parent';
  if (claims.role === 'tutor') {
    const tutor = getTutorForAccount(claims.sub);
    if (tutor && cls.assignedTutorId === tutor.id) return 'tutor';
  }
  return null;
}

function otherPartyAccountId(cls: ClassPosting, side: 'parent' | 'tutor') {
  return side === 'parent' ? tutorAccountId(cls.assignedTutorId) : cls.parentId;
}

/** HĐ31: đổi trạng thái lớp luôn kèm nhật ký */
function setClassStatus(cls: ClassPosting, next: ClassPosting['status'], reason: string) {
  if (cls.status === next) return;
  audit('Hệ thống', 'Hệ thống', 'Chuyển trạng thái lớp', cls.code, `${cls.status} → ${next}. ${reason}`);
  cls.status = next;
}

function currentTrialSchedule(classId: string) {
  return db.state.trialSchedules.find((s) => s.classId === classId && !s.superseded);
}

function currentPlacementTransaction(cls: ClassPosting) {
  return db.state.transactions.find((tx) =>
    tx.classId === cls.id && tx.tutorId === cls.assignedTutorId &&
    tx.escrowStatus === 'Đang ký quỹ' && ['Thành công', 'Đang hoàn tiền'].includes(tx.status)
  );
}

function eligibleOfferCandidate(cls: ClassPosting, tutorId: string) {
  const application = db.state.applications.find(
    (item) => item.classId === cls.id && item.tutorId === tutorId && item.status === 'Đã nộp'
  );
  const tutor = db.state.tutors.find((item) => item.id === tutorId);
  if (!application || !tutor || tutor.isBusyElsewhere || ['Tạm hạn chế', 'Chặn'].includes(tutor.restriction)) return;
  return { application, tutor };
}

function inviteNextTutor(cls: ClassPosting): boolean {
  if (cls.unlockedAt || activeOfferForClass(db.state, cls.id)) return false;
  for (const tutorId of cls.selectedTutorIds) {
    const candidate = eligibleOfferCandidate(cls, tutorId);
    if (!candidate) continue;
    const { application, tutor } = candidate;
    const fee = computePlacementFee(cls, application, db.state.config);
    if (getSepayLiveClassCode() === cls.code) fee.feeAmount = SEPAY_LIVE_PILOT_AMOUNT;
    const hours = cfg(db.state.config, 'offerResponseHours');
    const offer: ClassOffer = {
      id: newId('offer'),
      classId: cls.id,
      applicationId: application.id,
      tutorId,
      roundNo: (db.state.offers || []).filter((item) => item.classId === cls.id).length + 1,
      status: 'Chờ gia sư phản hồi',
      sentAt: new Date().toISOString(),
      respondDeadline: hoursFromNowIso(hours),
      ...fee,
    };
    db.state.offers = [offer, ...(db.state.offers || [])];
    application.status = 'Được mời nhận lớp';
    cls.assignedTutorId = tutorId;
    cls.activeOfferId = offer.id;
    cls.paymentDeadline = undefined;
    setClassStatus(cls, 'Được chọn', `Mời ${tutor.fullName} theo thứ tự ưu tiên`);
    notifyAccount(tutor.userId, {
      title: `Bạn được chọn cho lớp ${cls.code}`,
      actor: cls.parentName,
      actionRequired: `Phản hồi trong ${hours} giờ. Phí dự kiến: ${fee.feeAmount.toLocaleString('vi-VN')} đ.`,
      deadlineText: `Còn ${hours} giờ`,
      linkTo: `/gia-su/lop/${cls.id}/thanh-toan`,
    });
    audit('Hệ thống', 'Hệ thống', 'Gửi lời mời nhận lớp', cls.code, `${tutor.fullName}, vòng ${offer.roundNo}.`);
    return true;
  }
  return false;
}

function reopenSelection(cls: ClassPosting, reason: string) {
  cls.assignedTutorId = undefined;
  cls.activeOfferId = undefined;
  cls.paymentDeadline = undefined;
  if (inviteNextTutor(cls)) {
    notifyAccount(cls.parentId, {
      title: `Lớp ${cls.code}: đã mời gia sư tiếp theo`,
      actor: 'Hệ thống',
      actionRequired: reason,
      linkTo: `/phu-huynh/bai-dang/${cls.id}`,
    });
    return;
  }
  cls.selectedTutorIds = [];
  const hasCandidates = db.state.applications.some((a) => a.classId === cls.id && a.status === 'Đã nộp');
  setClassStatus(cls, hasCandidates ? 'Đã ứng tuyển' : 'Đang tuyển', reason);
  notifyAccount(cls.parentId, {
    title: `Lớp ${cls.code}: cần chọn lại gia sư`,
    actor: 'Hệ thống',
    actionRequired: `${reason}. Vui lòng chọn ứng viên khác trong danh sách.`,
    linkTo: `/phu-huynh/bai-dang/${cls.id}`,
  });
}

function autoConfirmParentTrial(schedule: TrialSchedule, now: number): boolean {
  if (schedule.superseded || schedule.proposedByRole === 'parent' ||
      schedule.parentStatus !== 'Chờ phản hồi' ||
      (schedule.tutorStatus && !isConfirmedSide(schedule.tutorStatus))) return false;
  const cls = db.state.classes.find((item) => item.id === schedule.classId);
  if (cls?.status !== 'Chờ dạy thử') return false;
  const cutoff = trialStart(schedule.date, schedule.time) - DAY_MS;
  if (!Number.isFinite(cutoff)) return false;

  const autoConfirmAt = new Date(cutoff).toISOString();
  const corrected = schedule.autoConfirmAt !== autoConfirmAt;
  schedule.autoConfirmAt = autoConfirmAt;
  if (now < cutoff) return corrected;

  schedule.parentStatus = 'Đã tự xác nhận';
  audit('Hệ thống', 'Hệ thống', 'Tự xác nhận lịch dạy thử cho phụ huynh', cls.code, 'Phụ huynh chưa phản hồi trước buổi dạy thử 24 giờ.');
  for (const side of ['parent', 'tutor'] as const) {
    const rolePath = side === 'parent' ? 'phu-huynh' : 'gia-su';
    notifyAccount(side === 'parent' ? cls.parentId : tutorAccountId(cls.assignedTutorId), {
      title: 'Đã tự xác nhận lịch dạy thử lớp ' + cls.code,
      actor: 'Hệ thống',
      actionRequired: 'Chuẩn bị buổi dạy thử theo lịch đã ghi',
      linkTo: '/' + rolePath + '/lop/' + cls.id + '/day-thu',
    });
  }
  return true;
}

/** Quét hạn chót: lời mời, hạn thanh toán, tự xác nhận lịch dạy thử, hạn minh chứng */
function sweepDeadlines(): boolean {
  const now = Date.now();
  let changed = false;

  for (const offer of db.state.offers || []) {
    const cls = db.state.classes.find((c) => c.id === offer.classId);
    const app = db.state.applications.find((a) => a.id === offer.applicationId);
    if (!cls) continue;
    if (offer.status === 'Chờ gia sư phản hồi' && Date.parse(offer.respondDeadline) <= now) {
      offer.status = 'Hết hạn phản hồi';
      if (app) app.status = 'Hết hạn phản hồi';
      reopenSelection(cls, 'Gia sư không phản hồi yêu cầu nhận lớp đúng hạn');
      changed = true;
    } else if (offer.status === 'Chờ thanh toán' && offer.paymentDeadline && Date.parse(offer.paymentDeadline) <= now) {
      offer.status = 'Quá hạn thanh toán';
      if (app) app.status = 'Hết hạn phản hồi';
      for (const intent of db.paymentIntents.values()) {
        if (intent.offerId === offer.id && intent.status === 'pending') intent.status = 'expired';
      }
      notifyAccount(offer.tutorId ? tutorAccountId(offer.tutorId) : undefined, {
        title: `Lớp ${cls.code}: đã quá hạn thanh toán phí nhận lớp`,
        actor: 'Hệ thống',
        actionRequired: 'Lời mời nhận lớp đã hết hiệu lực',
        linkTo: '/gia-su/lop-cua-toi',
      });
      reopenSelection(cls, 'Gia sư chưa thanh toán phí nhận lớp đúng hạn');
      changed = true;
    }
  }

  for (const schedule of db.state.trialSchedules) {
    if (autoConfirmParentTrial(schedule, now)) changed = true;
  }

  for (const d of db.state.disputes) {
    if (d.status !== 'Cần bổ sung thông tin' || !d.evidenceDeadline || Date.parse(d.evidenceDeadline) > now) continue;
    d.status = 'Đang mở';
    d.timeline = [
      ...(d.timeline || []),
      { at: new Date().toISOString(), actor: 'Hệ thống', label: 'Hết hạn bổ sung minh chứng, chuyển QTV xử lý với dữ liệu hiện có' },
    ];
    changed = true;
  }
  return changed;
}

/** Nhận dữ liệu tệp base64 (ảnh hoặc PDF) */
function parseUploadDataUrl(
  dataUrl: unknown,
  maxBytes: number,
  allowPdf: boolean
): { ok: true; mimeType: string; data: Buffer } | { ok: false; error: string } {
  if (typeof dataUrl !== 'string') return { ok: false, error: 'Tệp tải lên không hợp lệ.' };
  const m = dataUrl.match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return { ok: false, error: 'Tệp tải lên không hợp lệ.' };
  let mimeType = m[1].toLowerCase();
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  const allowed = ['image/jpeg', 'image/png', 'image/webp', ...(allowPdf ? ['application/pdf'] : [])];
  if (!allowed.includes(mimeType)) {
    return { ok: false, error: `Chỉ hỗ trợ ${allowPdf ? 'JPG, PNG, WebP hoặc PDF' : 'JPG, PNG hoặc WebP'}.` };
  }
  const data = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (!data.length) return { ok: false, error: 'Tệp rỗng hoặc bị lỗi.' };
  if (data.length > maxBytes) return { ok: false, error: `Tệp vượt quá ${Math.round(maxBytes / 1048576)} MB.` };
  return { ok: true, mimeType, data };
}

/** Ảnh CCCD: nhận base64 mới hoặc URL /api/files/... đã lưu trước đó của chính gia sư */
async function resolveCccdImage(
  input: unknown,
  tutorId: string,
  maxBytes: number
): Promise<{ ok: true; parsed: ParsedImageData; fileUrl?: string; dataUrl?: string } | { ok: false; error: string }> {
  if (typeof input === 'string' && input.startsWith('/api/files/')) {
    const meta = db.getFile(input.slice('/api/files/'.length))?.meta;
    if (!meta || meta.tutorId !== tutorId || meta.purpose !== 'cccd') {
      return { ok: false, error: 'Ảnh căn cước đã lưu không hợp lệ.' };
    }
    const file = await db.readFile(meta.id);
    if (!file) return { ok: false, error: 'Không đọc được ảnh căn cước đã lưu, vui lòng tải lại ảnh.' };
    const buf = file.data;
    return {
      ok: true,
      fileUrl: input,
      parsed: {
        mimeType: meta.mimeType as ParsedImageData['mimeType'],
        base64Data: buf.toString('base64'),
        byteLength: buf.length,
      },
    };
  }
  const parsed = parseBase64DataUrl(String(input || ''), maxBytes);
  if (!parsed.ok) return parsed;
  return { ok: true, parsed: parsed.data, dataUrl: String(input) };
}

function storeCccdImage(accountId: string, tutorId: string, side: 'front' | 'back', img: ParsedImageData): string {
  const meta = db.saveFile({
    ownerAccountId: accountId,
    purpose: 'cccd',
    fileName: `cccd-${side}`,
    mimeType: img.mimeType,
    data: Buffer.from(img.base64Data, 'base64'),
    tutorId,
  });
  return `/api/files/${meta.id}`;
}

function pushTutorHistory(
  tutor: TutorProfile,
  step: NonNullable<TutorProfile['verificationHistory']>[number]['step'],
  actor: string,
  result: string,
  note?: string
) {
  tutor.verificationHistory = [
    ...(tutor.verificationHistory || []),
    { submissionNo: tutor.submissionNo || 0, at: new Date().toISOString(), actor, step, result, note },
  ];
}

function buildViewerState(claims?: SessionClaims | null) {
  const role: UserRole = claims?.role || 'guest';
  const tutor = claims?.sub ? getTutorForAccount(claims.sub) : undefined;
  const viewer = db.sanitizeStateForViewer({
    role,
    accountId: claims?.sub,
    tutorId: tutor?.id,
  });
  return role === 'tutor' ? {
    ...viewer,
    paymentModes: Object.fromEntries(viewer.classes.map((cls) => [cls.id, getPaymentMode(cls.code)])),
  } : viewer;
}

function pushNotification(
  targetRole: Exclude<UserRole, 'guest'>,
  partial: Omit<AppNotification, 'id' | 'targetRole' | 'read' | 'createdAt' | 'channelsDelivered'>,
  broadcastFn: (payload: unknown) => void
) {
  const targetAccounts = partial.targetAccountId
    ? db.state.accounts.filter((a) => a.id === partial.targetAccountId)
    : db.state.accounts.filter((a) => a.role === targetRole);
  const channels: ('in-app' | 'email' | 'sms')[] = ['in-app'];
  if (targetAccounts.some((a) => a.notifyEmail)) channels.push('email');
  if (targetAccounts.some((a) => a.notifySms)) channels.push('sms');

  const noti: AppNotification = {
    id: `noti-${Date.now()}-${crypto.randomInt(100, 999)}`,
    targetRole,
    read: false,
    createdAt: new Date().toISOString(),
    channelsDelivered: channels,
    ...partial,
  };
  db.state.notifications = [noti, ...db.state.notifications];
  // Thông báo riêng: chỉ báo client tải lại state đã lọc (không phát nội dung cho mọi kết nối)
  broadcastFn({ type: 'state:updated' });
  return noti;
}

async function startServer() {
  await db.init();
  const app = express();
  const server = http.createServer(app);

  // WebSocket Server attached to HTTP server on port 3000 (/ws)
  const wss = new WebSocketServer({ server, path: '/ws' });
  const wsClients = new Set<{
    ws: WebSocket;
    classIds: Set<string>;
    role: UserRole;
  }>();

  const broadcastWs = (payload: unknown, filterClassId?: string) => {
    const raw = JSON.stringify(payload);
    for (const client of wsClients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (filterClassId && !client.classIds.has(filterClassId)) continue;
      client.ws.send(raw);
    }
  };

  broadcastRef = broadcastWs;

  wss.on('connection', (ws) => {
    const clientEntry = {
      ws,
      classIds: new Set<string>(),
      role: 'guest' as UserRole,
    };
    wsClients.add(clientEntry);

    ws.send(JSON.stringify({ type: 'ws:connected', serverTime: new Date().toISOString() }));

    ws.on('message', (rawMsg) => {
      try {
        const msg = JSON.parse(String(rawMsg));
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'subscribe' && typeof msg.classId === 'string') {
          clientEntry.classIds.add(msg.classId);
          if (msg.role) clientEntry.role = msg.role;
        } else if (msg.type === 'unsubscribe' && typeof msg.classId === 'string') {
          clientEntry.classIds.delete(msg.classId);
        } else if (
          msg.type === 'chat:typing' &&
          typeof msg.classId === 'string' &&
          typeof msg.senderRole === 'string'
        ) {
          broadcastWs(
            {
              type: 'chat:typing',
              classId: msg.classId,
              senderRole: msg.senderRole,
              senderName: String(msg.senderName || ''),
              isTyping: Boolean(msg.isTyping),
            },
            msg.classId
          );
        }
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('close', () => {
      wsClients.delete(clientEntry);
    });
  });

  // Security headers compatible with AI Studio iframe
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    express.json({
      limit: '15mb',
      verify: (req, _res, buf) => {
        // Giữ nguyên thân request để kiểm chữ ký HMAC của webhook thanh toán
        if ((req as Request).url?.startsWith('/api/payments/webhook')) {
          (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
        }
        if (/^\/api\/payments\/sepay-(test|live)\/webhook$/.test((req as Request).url?.split('?')[0] || '')) {
          (req as Request & { sepayRawBody?: Buffer }).sepayRawBody = buf;
        }
      },
    })
  );
  app.use(attachSession);
  app.use('/api', csrfGuard);
  app.use('/api', (_req, _res, next) => {
    if (sweepDeadlines()) {
      db.persistState();
      db.persistSecrets();
      broadcastWs({ type: 'state:updated' });
    }
    next();
  });
  setInterval(() => {
    if (sweepDeadlines()) {
      db.persistState();
      db.persistSecrets();
      broadcastWs({ type: 'state:updated' });
    }
  }, 60_000).unref();

  /* ==========================================================================
   * HEALTH & BOOTSTRAP
   * ======================================================================== */
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'ready', time: new Date().toISOString() });
  });

  app.get('/api/bootstrap', (req: AuthedRequest, res) => {
    res.json({
      ok: true,
      state: buildViewerState(req.sessionClaims),
      authenticatedAccountId: req.sessionClaims?.sub || null,
    });
  });

  /* ==========================================================================
   * AUTHENTICATION & SECURITY ROUTES (2 PORTALS + DUAL CUSTOMER ROLES)
   * ======================================================================== */
  /** Tạo tài khoản (và hồ sơ gia sư rỗng nếu là gia sư). Dùng chung cho đăng ký thường và Google. */
  function createAccountRecord(input: {
    role: 'parent' | 'tutor';
    fullName: string;
    email: string;
    phone: string;
    emailVerified: boolean;
    authProvider?: 'google';
    avatarUrl?: string;
  }): string {
    const { role, fullName, email: cleanEmail, phone: cleanPhone } = input;
    const nowIso = new Date().toISOString();
    const newAccId = `acc-${Date.now()}`;
    db.state.accounts.push({
      id: newAccId,
      role,
      authProvider: input.authProvider,
      fullName,
      email: cleanEmail,
      phone: cleanPhone,
      restriction: 'Bình thường',
      reputationScore: 80,
      reputationFactors: ['Tài khoản mới khởi tạo'],
      violations: [],
      notifyEmail: true,
      notifySms: true,
      notifyInApp: true,
      emailVerified: input.emailVerified,
      lastLoginAt: nowIso,
    });

    if (role === 'tutor') {
      const newTutorId = `tutor-${Date.now()}`;
      db.state.tutors.push({
        id: newTutorId,
        userId: newAccId,
        fullName,
        avatarUrl: input.avatarUrl || '',
        university: '',
        major: '',
        studyYear: 'Năm 3',
        homeDistrict: 'Cầu Giấy',
        subjects: [],
        grades: [],
        districts: [],
        availability: [],
        expectedFee: 200000,
        bio: '',
        credentials: '',
        ocrStatus: 'Chờ xử lý',
        maskedCccd: 'Chưa cập nhật',
        ocrFields: [],
        reputationScore: 80,
        completedClasses: 0,
        reputationBreakdown: [{ label: 'Hồ sơ mới đăng ký', score: '80 điểm khởi đầu' }],
        restriction: 'Bình thường',
      });
    }
    return newAccId;
  }

  const otpUnavailableMessage = 'Dịch vụ gửi mã qua email chưa sẵn sàng. Vui lòng thử lại sau.';

  app.post('/api/auth/register', (req, res) => {
    const { role, fullName, email, phone, password } = req.body || {};
    if (role !== 'parent' && role !== 'tutor') {
      return res.status(400).json({ ok: false, error: 'Vai trò đăng ký không hợp lệ.' });
    }
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập họ và tên đầy đủ.' });
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ ok: false, error: 'Email chưa đúng định dạng.' });
    }
    const cleanPhone = typeof phone === 'string' ? phone.replace(/\s+/g, '') : '';
    if (!/^(0|\+?84)[35789]\d{8}$/.test(cleanPhone)) {
      return res.status(400).json({
        ok: false,
        error: 'Số điện thoại cần có 10 chữ số hợp lệ tại Việt Nam.',
      });
    }
    const pwErr = validatePasswordComplexity(password);
    if (pwErr) {
      return res.status(400).json({ ok: false, error: pwErr });
    }

    const staffEmailMatch = db.state.accounts.some(
      (a) => a.role === 'admin' && a.email.toLowerCase() === cleanEmail
    );
    if (staffEmailMatch) {
      return res.status(409).json({
        ok: false,
        error: 'Email này thuộc Cổng Nhân viên hệ thống, vui lòng dùng email khác cho tài khoản Khách.',
      });
    }

    const sameRoleEmailExists = db.state.accounts.some(
      (a) => !isDisabledSampleAccount(a.id) && a.email.toLowerCase() === cleanEmail && a.role === role
    );
    if (sameRoleEmailExists) {
      return res.status(409).json({
        ok: false,
        code: 'DUPLICATE_ROLE_EMAIL',
        error:
          role === 'parent'
            ? 'Email này đã có tài khoản Phụ huynh. Bạn có thể đăng nhập hoặc dùng email này đăng ký thêm vai trò Gia sư.'
            : 'Email này đã có tài khoản Gia sư. Bạn có thể đăng nhập hoặc dùng email này đăng ký thêm vai trò Phụ huynh.',
      });
    }

    const phoneUsedByOtherPerson = db.state.accounts.some(
      (a) => !isDisabledSampleAccount(a.id) && a.phone === cleanPhone && a.email.toLowerCase() !== cleanEmail
    );
    if (phoneUsedByOtherPerson) {
      return res.status(409).json({
        ok: false,
        error: 'Số điện thoại này đã được liên kết với một tài khoản khác.',
      });
    }

    const peerAccount = db.state.accounts.find(
      (a) => !isDisabledSampleAccount(a.id) && a.email.toLowerCase() === cleanEmail && (a.role === 'parent' || a.role === 'tutor')
    );

    const nowIso = new Date().toISOString();
    if (!mailEnabled()) return res.status(503).json({ ok: false, error: otpUnavailableMessage });
    const newAccId = `acc-${Date.now()}-${crypto.randomInt(10, 99)}`;
    db.state.accounts.push({
      id: newAccId,
      role,
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      restriction: 'Bình thường',
      reputationScore: 80,
      reputationFactors: peerAccount
        ? ['Tài khoản mới khởi tạo', 'Liên kết cùng email hồ sơ khách']
        : ['Tài khoản mới khởi tạo'],
      violations: [],
      notifyEmail: true,
      notifySms: true,
      notifyInApp: true,
      emailVerified: Boolean(peerAccount?.emailVerified),
      lastLoginAt: nowIso,
    });

    if (role === 'tutor') {
      const newTutorId = `tutor-${Date.now()}-${crypto.randomInt(10, 99)}`;
      db.state.tutors.push({
        id: newTutorId,
        userId: newAccId,
        fullName: fullName.trim(),
        avatarUrl: '',
        university: '',
        major: '',
        studyYear: 'Năm 3',
        homeDistrict: 'Cầu Giấy',
        subjects: [],
        grades: [],
        districts: [],
        availability: [],
        expectedFee: 200000,
        bio: '',
        credentials: '',
        ocrStatus: 'Chờ xử lý',
        maskedCccd: 'Chưa cập nhật',
        ocrFields: [],
        reputationScore: 80,
        completedClasses: 0,
        reputationBreakdown: [{ label: 'Hồ sơ mới đăng ký', score: '80 điểm khởi đầu' }],
        restriction: 'Bình thường',
      });
    }

    db.secrets.credentials[newAccId] = {
      accountId: newAccId,
      passwordHash: hashPassword(password),
      emailVerified: Boolean(peerAccount?.emailVerified),
    };

    const verifyOtp = createOtpCode(cleanEmail, 'verify-email');
    db.secrets.otps[`verify:${role}:${cleanEmail}`] = verifyOtp;
    sendOtpMailInBackground(cleanEmail, verifyOtp.code, 'verify-email');

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: fullName.trim(),
        actorRole: role === 'tutor' ? 'Gia sư' : 'Phụ huynh',
        action: peerAccount ? 'Đăng ký thêm vai trò trên cùng email' : 'Đăng ký tài khoản mới',
        target: `${cleanEmail} (${role === 'tutor' ? 'Gia sư' : 'Phụ huynh'})`,
        detail: 'Khởi tạo mật khẩu mã hóa và gửi mã xác thực email 6 chữ số.',
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];

    db.persistState();
    db.persistSecrets();

    const token = signSessionToken(newAccId, role);
    setSessionCookie(req, res, token);

    return res.status(201).json({
      ok: true,
      token,
      accountId: newAccId,
      state: buildViewerState({ sub: newAccId, role, exp: Date.now() + 3600_000 }),
    });
  });

  app.post('/api/auth/verify-email-otp', requireAuth(), (req: AuthedRequest, res) => {
    const { code } = req.body || {};
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims?.sub);
    if (!acc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản.' });

    const scopedKey = `verify:${acc.role}:${acc.email.toLowerCase()}`;
    const otp = db.secrets.otps[scopedKey];
    if (!otp || otp.expiresAt < Date.now()) {
      return res.status(400).json({
        ok: false,
        error: 'Mã xác thực email đã hết hạn. Vui lòng yêu cầu gửi mã mới.',
      });
    }
    if (otp.attempts >= 5) {
      delete db.secrets.otps[scopedKey];
      db.persistSecrets();
      return res.status(429).json({
        ok: false,
        error: 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
      });
    }
    if (String(code || '').trim() !== otp.code) {
      otp.attempts += 1;
      db.persistSecrets();
      return res.status(400).json({ ok: false, error: 'Mã xác thực email chưa chính xác.' });
    }

    delete db.secrets.otps[scopedKey];
    acc.emailVerified = true;
    if (db.secrets.credentials[acc.id]) {
      db.secrets.credentials[acc.id].emailVerified = true;
    }
    db.persistState();
    db.persistSecrets();

    return res.json({
      ok: true,
      state: buildViewerState(req.sessionClaims),
    });
  });

  app.post('/api/auth/resend-email-otp', requireAuth(), (req: AuthedRequest, res) => {
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims?.sub);
    if (!acc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản.' });
    if (!mailEnabled()) return res.status(503).json({ ok: false, error: otpUnavailableMessage });
    const verifyOtp = createOtpCode(acc.email, 'verify-email');
    db.secrets.otps[`verify:${acc.role}:${acc.email.toLowerCase()}`] = verifyOtp;
    sendOtpMailInBackground(acc.email, verifyOtp.code, 'verify-email');
    db.persistSecrets();
    return res.json({
      ok: true,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password, portalRole } = req.body || {};
    if (typeof identifier !== 'string' || !identifier.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        ok: false,
        error: 'Vui lòng nhập đầy đủ email hoặc số điện thoại và mật khẩu.',
      });
    }
    if (portalRole !== undefined && !['parent', 'tutor', 'admin'].includes(portalRole)) {
      return res.status(400).json({ ok: false, error: 'Cổng đăng nhập không hợp lệ.' });
    }

    const clean = identifier.trim().toLowerCase();
    const rawTrimmed = identifier.trim();
    const allMatches = db.state.accounts.filter(
      (a) => !isDisabledSampleAccount(a.id) && (a.email.toLowerCase() === clean || a.phone === rawTrimmed)
    );

    if (allMatches.length === 0) {
      return res.status(401).json({
        ok: false,
        error: 'Email hoặc mật khẩu chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      });
    }

    let matched = portalRole
      ? allMatches.find((a) => a.role === portalRole)
      : allMatches.find((a) => {
          const sec = db.secrets.credentials[a.id];
          return Boolean(sec && verifyPassword(password, sec.passwordHash));
        }) || allMatches[0];

    if (!matched && portalRole) {
      const hasAdmin = allMatches.some((a) => a.role === 'admin');
      const hasParent = allMatches.some((a) => a.role === 'parent');
      const hasTutor = allMatches.some((a) => a.role === 'tutor');

      if (portalRole === 'admin') {
        return res.status(403).json({
          ok: false,
          error: 'Tài khoản này thuộc Cổng Khách (Phụ huynh / Gia sư), vui lòng đăng nhập tại Cổng Khách.',
        });
      }
      if (hasAdmin && !hasParent && !hasTutor) {
        return res.status(403).json({
          ok: false,
          error: 'Tài khoản nhân viên hệ thống vui lòng đăng nhập ở Cổng Nhân viên hệ thống.',
        });
      }
      if (portalRole === 'parent' && hasTutor) {
        return res.status(401).json({
          ok: false,
          error: 'Email này hiện đã đăng ký vai trò Gia sư, chưa có tài khoản Phụ huynh. Hãy chuyển sang tab Gia sư hoặc đăng ký thêm vai trò Phụ huynh.',
        });
      }
      if (portalRole === 'tutor' && hasParent) {
        return res.status(401).json({
          ok: false,
          error: 'Email này hiện đã đăng ký vai trò Phụ huynh, chưa có tài khoản Gia sư. Hãy chuyển sang tab Phụ huynh hoặc đăng ký thêm vai trò Gia sư.',
        });
      }
      return res.status(401).json({
        ok: false,
        error: 'Email hoặc mật khẩu chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      });
    }

    if (!matched) {
      return res.status(401).json({
        ok: false,
        error: 'Email hoặc mật khẩu chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      });
    }

    const secret = db.secrets.credentials[matched.id];
    if (!secret || !verifyPassword(password, secret.passwordHash)) {
      return res.status(401).json({
        ok: false,
        error: 'Email hoặc mật khẩu chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      });
    }

    if (matched.restriction === 'Tạm hạn chế' || matched.restriction === 'Chặn') {
      return res.status(403).json({
        ok: false,
        restrictedMsg:
          matched.restrictionReason ||
          'Tài khoản đang bị tạm hạn chế. Vui lòng liên hệ quantri@tikteach.vn để được kiểm tra lại.',
      });
    }

    matched.lastLoginAt = new Date().toISOString();
    db.persistState();

    const token = signSessionToken(matched.id, matched.role);
    setSessionCookie(req, res, token);

    const defaultDest =
      matched.role === 'parent'
        ? '/phu-huynh/bai-dang'
        : matched.role === 'tutor'
        ? '/gia-su/lop-cua-toi'
        : '/quan-tri';

    return res.json({
      ok: true,
      token,
      redirectTo: defaultDest,
      state: buildViewerState({ sub: matched.id, role: matched.role, exp: Date.now() + 3600_000 }),
    });
  });

  app.post('/api/auth/switch-customer-role', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const targetRole = req.body?.targetRole;
    if (targetRole !== 'parent' && targetRole !== 'tutor') {
      return res.status(400).json({ ok: false, error: 'Vai trò chuyển đổi không hợp lệ.' });
    }
    const currentAcc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    if (!currentAcc) {
      return res.status(401).json({ ok: false, error: 'Phiên đăng nhập không hợp lệ.' });
    }
    const peerAcc = db.state.accounts.find(
      (a) => !isDisabledSampleAccount(a.id) && a.email.toLowerCase() === currentAcc.email.toLowerCase() && a.role === targetRole
    );
    if (!peerAcc) {
      return res.status(404).json({
        ok: false,
        needsActivation: true,
        error:
          targetRole === 'tutor'
            ? 'Email này chưa kích hoạt vai trò Gia sư.'
            : 'Email này chưa kích hoạt vai trò Phụ huynh.',
      });
    }
    if (peerAcc.restriction === 'Tạm hạn chế' || peerAcc.restriction === 'Chặn') {
      return res.status(403).json({
        ok: false,
        error: peerAcc.restrictionReason || 'Tài khoản vai trò này đang bị tạm hạn chế.',
      });
    }

    peerAcc.lastLoginAt = new Date().toISOString();
    db.persistState();

    const token = signSessionToken(peerAcc.id, peerAcc.role);
    setSessionCookie(req, res, token);
    return res.json({
      ok: true,
      token,
      state: buildViewerState({ sub: peerAcc.id, role: peerAcc.role, exp: Date.now() + 3600_000 }),
    });
  });

  app.post('/api/auth/activate-peer-role', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const targetRole = req.body?.targetRole;
    if (targetRole !== 'parent' && targetRole !== 'tutor') {
      return res.status(400).json({ ok: false, error: 'Vai trò đăng ký thêm không hợp lệ.' });
    }
    const currentAcc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    if (!currentAcc) {
      return res.status(401).json({ ok: false, error: 'Phiên đăng nhập không hợp lệ.' });
    }

    const existing = db.state.accounts.find(
      (a) => !isDisabledSampleAccount(a.id) && a.email.toLowerCase() === currentAcc.email.toLowerCase() && a.role === targetRole
    );
    if (existing) {
      const token = signSessionToken(existing.id, existing.role);
      setSessionCookie(req, res, token);
      return res.json({
        ok: true,
        token,
        state: buildViewerState({ sub: existing.id, role: existing.role, exp: Date.now() + 3600_000 }),
      });
    }

    const nowIso = new Date().toISOString();
    const newAccId = `acc-${Date.now()}-${crypto.randomInt(10, 99)}`;
    db.state.accounts.push({
      id: newAccId,
      role: targetRole,
      fullName: currentAcc.fullName,
      email: currentAcc.email,
      phone: currentAcc.phone,
      restriction: 'Bình thường',
      reputationScore: 80,
      reputationFactors: ['Kích hoạt vai trò song song từ cùng email khách'],
      violations: [],
      notifyEmail: currentAcc.notifyEmail,
      notifySms: currentAcc.notifySms,
      notifyInApp: currentAcc.notifyInApp,
      emailVerified: Boolean(currentAcc.emailVerified),
      lastLoginAt: nowIso,
    });

    if (targetRole === 'tutor') {
      const newTutorId = `tutor-${Date.now()}-${crypto.randomInt(10, 99)}`;
      db.state.tutors.push({
        id: newTutorId,
        userId: newAccId,
        fullName: currentAcc.fullName,
        avatarUrl: '',
        university: '',
        major: '',
        studyYear: 'Năm 3',
        homeDistrict: 'Cầu Giấy',
        subjects: [],
        grades: [],
        districts: [],
        availability: [],
        expectedFee: 200000,
        bio: '',
        credentials: '',
        ocrStatus: 'Chờ xử lý',
        maskedCccd: 'Chưa cập nhật',
        ocrFields: [],
        reputationScore: 80,
        completedClasses: 0,
        reputationBreakdown: [{ label: 'Hồ sơ mới kích hoạt', score: '80 điểm khởi đầu' }],
        restriction: 'Bình thường',
      });
    }

    const currentSecret = db.secrets.credentials[currentAcc.id];
    db.secrets.credentials[newAccId] = {
      accountId: newAccId,
      passwordHash: currentSecret
        ? currentSecret.passwordHash
        : hashPassword(crypto.randomBytes(32).toString('hex')),
      emailVerified: Boolean(currentAcc.emailVerified),
    };

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: currentAcc.fullName,
        actorRole: targetRole === 'tutor' ? 'Gia sư' : 'Phụ huynh',
        action: 'Kích hoạt thêm vai trò trên cùng email',
        target: `${currentAcc.email} (${targetRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'})`,
        detail: `Dùng chung email ${currentAcc.email} cho cả Phụ huynh và Gia sư.`,
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];

    db.persistState();
    db.persistSecrets();

    const token = signSessionToken(newAccId, targetRole);
    setSessionCookie(req, res, token);

    return res.status(201).json({
      ok: true,
      token,
      state: buildViewerState({ sub: newAccId, role: targetRole, exp: Date.now() + 3600_000 }),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({
      ok: true,
      state: buildViewerState(null),
    });
  });

  // ---- Đăng nhập bằng Google ----------------------------------------------------------
  app.get('/api/auth/google/config', (_req, res) => {
    res.json({ ok: true, enabled: googleEnabled() });
  });

  const googleStateCookie = (req: Request, value: string, maxAgeSec: number) => {
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    return [
      `${GOOGLE_STATE_COOKIE}=${value}`,
      'Path=/api/auth/google',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
      ...(secure ? ['Secure'] : []),
    ].join('; ');
  };

  // Bắt đầu: /api/auth/google?vaiTro=parent|tutor&tiepTuc=/duong-dan
  // Có vaiTro = được phép tạo tài khoản mới nếu email Google chưa có; không có = chỉ đăng nhập.
  app.get('/api/auth/google', (req, res) => {
    if (!googleEnabled()) {
      return res.redirect(`/dang-nhap?loiGoogle=${encodeURIComponent('Đăng nhập Google chưa được cấu hình.')}`);
    }
    const roleParam = req.query.vaiTro;
    const flow: GoogleFlowState = {
      nonce: newNonce(),
      role: roleParam === 'parent' || roleParam === 'tutor' ? roleParam : undefined,
      next: safeNextPath(req.query.tiepTuc),
      exp: Date.now() + 10 * 60_000,
    };
    res.setHeader(
      'Set-Cookie',
      googleStateCookie(req, Buffer.from(JSON.stringify(flow)).toString('base64url'), 600)
    );
    return res.redirect(buildGoogleAuthUrl(req, flow.nonce));
  });

  app.get('/api/auth/google/callback', async (req, res) => {
    // Xoá cookie state sau khi dùng (append để không đè cookie phiên đăng nhập).
    const clearState = () => res.append('Set-Cookie', googleStateCookie(req, '', 0));
    const fail = (msg: string, page = '/dang-nhap') => {
      clearState();
      return res.redirect(`${page}?loiGoogle=${encodeURIComponent(msg)}`);
    };

    let flow: GoogleFlowState | null = null;
    try {
      const raw = parseCookies(req)[GOOGLE_STATE_COOKIE];
      flow = raw ? (JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as GoogleFlowState) : null;
    } catch {
      flow = null;
    }
    if (req.query.error) return fail('Bạn đã hủy đăng nhập bằng Google.');
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!flow || flow.exp < Date.now() || !code || req.query.state !== flow.nonce) {
      return fail('Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.');
    }

    let profile;
    try {
      profile = await exchangeGoogleCode(req, code);
    } catch (err) {
      console.error('[google] Đổi mã thất bại:', (err as Error).message);
      return fail('Không xác thực được với Google. Vui lòng thử lại.');
    }

    let account = db.state.accounts.find(
      (a) =>
        !isDisabledSampleAccount(a.id) &&
        a.email.toLowerCase() === profile.email &&
        (!flow?.role || a.role === flow.role)
    );
    let created = false;
    if (!account) {
      if (!flow.role) {
        clearState();
        return res.redirect(
          `/dang-ky?googleEmail=${encodeURIComponent(profile.email)}&loiGoogle=${encodeURIComponent(
            'Email Google này chưa có tài khoản TikTeach. Chọn vai trò rồi bấm "Đăng ký với Google".'
          )}`
        );
      }
      const newId = createAccountRecord({
        role: flow.role,
        fullName: profile.name,
        email: profile.email,
        phone: '',
        emailVerified: true,
        authProvider: 'google',
        avatarUrl: profile.picture,
      });
      account = db.state.accounts.find((a) => a.id === newId)!;
      created = true;
    }

    if (account.restriction === 'Tạm hạn chế' || account.restriction === 'Chặn') {
      return fail(
        account.restrictionReason ||
          'Tài khoản đang bị tạm hạn chế. Vui lòng liên hệ quantri@tikteach.vn để được kiểm tra lại.'
      );
    }

    const nowIso = new Date().toISOString();
    account.lastLoginAt = nowIso;
    if (!account.emailVerified) {
      account.emailVerified = true; // Google đã xác minh email này
      if (db.secrets.credentials[account.id]) db.secrets.credentials[account.id].emailVerified = true;
    }
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: account.fullName,
        actorRole: account.role === 'admin' ? 'Quản trị viên' : account.role === 'tutor' ? 'Gia sư' : 'Phụ huynh',
        action: created ? 'Đăng ký tài khoản bằng Google' : 'Đăng nhập bằng Google',
        target: account.email,
        detail: created
          ? 'Tạo tài khoản từ hồ sơ Google (email đã được Google xác minh).'
          : 'Xác thực qua Google OAuth.',
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    db.persistSecrets();

    setSessionCookie(req, res, signSessionToken(account.id, account.role));
    clearState();
    const dest = created
      ? account.role === 'parent'
        ? '/phu-huynh/dang-bai'
        : '/gia-su/ho-so'
      : flow.next ||
        (account.role === 'parent' ? '/phu-huynh/bai-dang' : account.role === 'tutor' ? '/gia-su/lop-cua-toi' : '/quan-tri');
    return res.redirect(dest);
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const cleanEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const requestedRole = req.body?.role;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập email hợp lệ.' });
    }
    if (!mailEnabled()) return res.status(503).json({ ok: false, error: otpUnavailableMessage });
    const message = 'Nếu email thuộc một tài khoản TikTeach, hệ thống sẽ gửi mã có hiệu lực trong 15 phút. Hãy kiểm tra cả thư rác.';
    const matched = db.state.accounts.find(
      (a) =>
        !isDisabledSampleAccount(a.id) &&
        a.email.toLowerCase() === cleanEmail &&
        (['parent', 'tutor', 'admin'].includes(requestedRole)
          ? a.role === requestedRole
          : a.role !== 'admin')
    );
    if (!matched) {
      return res.json({
        ok: true,
        message,
      });
    }

    const otp = createOtpCode(cleanEmail, 'reset-password');
    const roleScope = ['parent', 'tutor', 'admin'].includes(requestedRole) ? requestedRole : 'any';
    db.secrets.otps[`reset:${roleScope}:${cleanEmail}`] = otp;
    db.persistSecrets();
    sendOtpMailInBackground(cleanEmail, otp.code, 'reset-password');

    return res.json({
      ok: true,
      message,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const cleanEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = req.body?.newPassword;
    const requestedRole = req.body?.role;

    const pwErr = validatePasswordComplexity(newPassword);
    if (pwErr) {
      return res.status(400).json({ ok: false, error: pwErr });
    }

    const roleScope = ['parent', 'tutor', 'admin'].includes(requestedRole) ? requestedRole : 'any';
    const scopedKey = `reset:${roleScope}:${cleanEmail}`;
    const key = scopedKey;
    const otp = db.secrets.otps[key];
    if (!otp) {
      return res.status(400).json({
        ok: false,
        expired: true,
        error: 'Chưa có yêu cầu đặt lại mật khẩu hoặc mã đã được sử dụng.',
      });
    }
    if (otp.expiresAt < Date.now()) {
      delete db.secrets.otps[key];
      db.persistSecrets();
      return res.status(400).json({
        ok: false,
        expired: true,
        error: 'Mã OTP đặt lại mật khẩu đã hết hạn (15 phút). Vui lòng yêu cầu gửi lại mã mới.',
      });
    }
    if (otp.attempts >= 5) {
      delete db.secrets.otps[key];
      db.persistSecrets();
      return res.status(429).json({
        ok: false,
        expired: true,
        error: 'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.',
      });
    }
    if (code !== otp.code) {
      otp.attempts += 1;
      db.persistSecrets();
      return res.status(400).json({
        ok: false,
        error: `Mã OTP chưa chính xác (còn ${5 - otp.attempts} lần thử).`,
      });
    }

    const matchedAccounts = db.state.accounts.filter(
      (a) =>
        !isDisabledSampleAccount(a.id) &&
        a.email.toLowerCase() === cleanEmail &&
        (['parent', 'tutor', 'admin'].includes(requestedRole) ? a.role === requestedRole : a.role !== 'admin')
    );

    if (matchedAccounts.length === 0) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản phù hợp với vai trò đã chọn.' });
    }
    const targets = matchedAccounts;

    const newHash = hashPassword(newPassword);
    for (const acc of targets) {
      db.secrets.credentials[acc.id] = {
        accountId: acc.id,
        passwordHash: newHash,
        emailVerified: acc.emailVerified ?? true,
      };
    }
    delete db.secrets.otps[key];

    const primary = targets[0];
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: primary.fullName,
        actorRole:
          primary.role === 'admin'
            ? 'Quản trị viên'
            : primary.role === 'tutor'
            ? 'Gia sư'
            : 'Phụ huynh',
        action: 'Đặt lại mật khẩu qua OTP',
        target: primary.email,
        detail: 'Mật khẩu đã được băm scrypt mới và vô hiệu hóa mã OTP cũ.',
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    db.persistSecrets();

    return res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth(), (req: AuthedRequest, res) => {
    const { oldPassword, newPassword } = req.body || {};
    const accId = req.sessionClaims!.sub;
    const acc = db.state.accounts.find((a) => a.id === accId);
    const secret = db.secrets.credentials[accId];
    if (!acc || !secret) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản.' });
    }
    if (typeof oldPassword !== 'string' || !verifyPassword(oldPassword, secret.passwordHash)) {
      return res.status(400).json({
        ok: false,
        error: 'Mật khẩu hiện tại chưa chính xác.',
      });
    }
    const pwErr = validatePasswordComplexity(newPassword);
    if (pwErr) {
      return res.status(400).json({ ok: false, error: pwErr });
    }
    secret.passwordHash = hashPassword(newPassword);
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: acc.fullName,
        actorRole:
          acc.role === 'admin'
            ? 'Quản trị viên'
            : acc.role === 'tutor'
            ? 'Gia sư'
            : 'Phụ huynh',
        action: 'Đổi mật khẩu tài khoản',
        target: acc.email,
        detail: 'Xác thực mật khẩu cũ thành công và cập nhật mật khẩu mới.',
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    db.persistSecrets();
    return res.json({ ok: true });
  });

  // Preview-mode quick switch strictly scoped to Customer Portal (Staff must authenticate)
  app.post('/api/auth/switch-role', (req, res) => {
    const role = req.body?.role as UserRole;
    if (role === 'admin') {
      return res.status(403).json({
        ok: false,
        error: 'Nhân viên hệ thống vui lòng đăng nhập xác thực tại Cổng Nhân viên hệ thống.',
      });
    }
    if (!['guest', 'parent', 'tutor'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'Vai trò không hợp lệ.' });
    }
    if (role === 'guest') {
      clearSessionCookie(req, res);
      return res.json({ ok: true, token: null, state: buildViewerState(null) });
    }
    // Đăng nhập không cần mật khẩu: chỉ cho phép trên máy chạy server
    if (!demoToolsAllowed(req)) {
      return res.status(403).json({ ok: false, error: DEMO_TOOLS_BLOCKED });
    }
    const defaultAccountId = role === 'parent' ? 'acc-parent-1' : 'acc-tutor-1';
    const acc =
      db.state.accounts.find((a) => a.id === defaultAccountId) ||
      db.state.accounts.find((a) => a.role === role);
    if (!acc) {
      return res.status(404).json({ ok: false, error: 'Không có tài khoản cho vai trò này.' });
    }
    const token = signSessionToken(acc.id, acc.role);
    setSessionCookie(req, res, token);
    return res.json({
      ok: true,
      token,
      state: buildViewerState({ sub: acc.id, role: acc.role, exp: Date.now() + 3600_000 }),
    });
  });

  app.post('/api/demo/reset', (req, res) => {
    // Xóa toàn bộ dữ liệu: chỉ cho phép trên máy chạy server
    if (!demoToolsAllowed(req)) {
      return res.status(403).json({ ok: false, error: DEMO_TOOLS_BLOCKED });
    }
    db.resetAll();
    clearSessionCookie(req, res);
    broadcastWs({ type: 'state:updated' });
    return res.json({
      ok: true,
      token: null,
      state: buildViewerState(null),
    });
  });

  /* ==========================================================================
   * ACCOUNT SETTINGS
   * ======================================================================== */
  app.post('/api/account/settings', requireAuth(), (req: AuthedRequest, res) => {
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    if (!acc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản.' });
    const { fullName, phone, notifyEmail, notifySms, notifyInApp } = req.body || {};
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      acc.fullName = fullName.trim();
      const tutor = getTutorForAccount(acc.id);
      if (tutor) tutor.fullName = acc.fullName;
    }
    if (typeof phone === 'string' && phone.trim()) {
      acc.phone = phone.trim();
    }
    acc.notifyEmail = Boolean(notifyEmail);
    acc.notifySms = Boolean(notifySms);
    acc.notifyInApp = Boolean(notifyInApp);
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * PARENT CLASS WORKFLOWS
   * ======================================================================== */
  /* --------------------------------------------------------------------------
   * 2.2.1 HĐ7: tạo bài — kiểm tra dữ liệu, quét từ khóa, lưu "Chờ duyệt"
   * ------------------------------------------------------------------------ */
  app.post('/api/classes', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const parentAcc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    if (!parentAcc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản phụ huynh.' });

    const body = req.body || {};
    const missing = validatePostFields(body);
    if (missing.length) {
      return res.status(400).json({ ok: false, error: `Thiếu hoặc sai thông tin: ${missing.join(', ')}.` });
    }
    const { subject, grade, district, mode, sessionsPerWeek, feePerSession, requirements, studentNote, tutorPreference } =
      body;
    const incomingSlots: unknown = body.scheduleSlots;
    const scheduleSlots = validClassSchedule(incomingSlots)
      ? incomingSlots.map(({ weekday, start, end }) => ({ weekday, start, end }))
      : undefined;
    const scheduleText = scheduleSlots ? formatClassSchedule(scheduleSlots) : body.scheduleText;
    const leakMsg =
      detectContactViolation(String(district)) || detectContactViolation(String(requirements)) ||
      detectContactViolation(String(studentNote || '')) ||
      detectContactViolation(String(scheduleText));
    if (leakMsg) {
      return res.status(400).json({ ok: false, error: leakMsg });
    }

    const nowIso = new Date().toISOString();
    const autoCheck = scanPostContent(
      [String(requirements), String(studentNote || ''), String(scheduleText)],
      cfg(db.state.config, 'moderationKeywords'),
      1
    );
    const snapshot = {
      scheduleText: String(scheduleText),
      requirements: String(requirements),
      studentNote: String(studentNote || ''),
      feePerSession: Number(feePerSession),
    };
    const approvalDeadline = hoursFromNowIso(24);
    const newCls: ClassPosting = {
      id: newId('cls'),
      code: nextCode('TT-2026-', db.state.classes.map((c) => c.code)),
      parentId: parentAcc.id,
      parentName: parentAcc.fullName,
      subject: String(subject),
      grade: String(grade),
      district: String(district).trim(),
      mode: mode === 'Trực tuyến' ? 'Trực tuyến' : 'Trực tiếp',
      scheduleText: snapshot.scheduleText,
      scheduleSlots,
      tutorPreference,
      sessionsPerWeek: Number(sessionsPerWeek),
      feePerSession: Number(feePerSession),
      requirements: snapshot.requirements,
      studentNote: snapshot.studentNote,
      status: 'Đang tuyển',
      moderationStatus: 'Chờ duyệt',
      createdAt: nowIso,
      approvalDeadline,
      // Cửa sổ ứng tuyển chỉ mở khi QTV duyệt (HĐ12); giá trị này là dự kiến
      applicationDeadline: new Date(
        Date.parse(approvalDeadline) + cfg(db.state.config, 'applicationWindowHours') * 3600 * 1000
      ).toISOString(),
      selectedTutorIds: [],
      protectedParentPhoneRef: parentAcc.phone,
      parentConfirmation: { submitted: false },
      tutorConfirmation: { submitted: false },
      revision: 1,
      autoCheck,
      maxApplicants: cfg(db.state.config, 'maxApplicants'),
      moderationHistory: [{ revision: 1, at: nowIso, actor: parentAcc.fullName, action: 'Gửi bài', snapshot }],
    };

    db.state.classes = [newCls, ...db.state.classes];
    const flagText = autoCheck.flags.map((f) => `${f.keyword} (${f.category})`).join(', ');
    notifyAdmins({
      title: `${autoCheck.passed ? '' : '[Cần chú ý] '}Bài đăng mới ${newCls.code} (${newCls.subject} ${newCls.grade}) cần duyệt`,
      actor: parentAcc.fullName,
      actionRequired: autoCheck.passed
        ? 'Kiểm duyệt nội dung trong 24 giờ'
        : `Hệ thống phát hiện từ khóa nghi vấn: ${flagText}`,
      deadlineText: 'Còn 24 giờ',
      linkTo: '/quan-tri/bai-dang',
    });
    audit(
      parentAcc.fullName,
      'Phụ huynh',
      'Đăng bài tìm gia sư',
      `${newCls.code} (${newCls.subject} ${newCls.grade})`,
      autoCheck.passed ? 'Quét tự động đạt, vào hàng chờ duyệt 24 giờ.' : `Quét tự động gắn cờ: ${flagText}.`
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });

    return res.status(201).json({
      ok: true,
      createdClass: newCls,
      state: buildViewerState(req.sessionClaims),
    });
  });

  /* 2.2.1 HĐ11 → HĐ7: phụ huynh sửa theo yêu cầu và gửi lại (quét lại từ đầu) */
  app.patch('/api/classes/:id/resubmit', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu bài đăng này.' });
    }
    if (!['Yêu cầu sửa', 'Chờ duyệt'].includes(cls.moderationStatus)) {
      return res.status(409).json({ ok: false, error: 'Chỉ sửa được bài đang chờ duyệt hoặc được yêu cầu chỉnh sửa.' });
    }
    const patch = req.body || {};
    const merged: Record<string, unknown> = {
      subject: cls.subject,
      grade: cls.grade,
      district: patch.district ?? cls.district,
      scheduleText: patch.scheduleText ?? cls.scheduleText,
      requirements: patch.requirements ?? cls.requirements,
      studentNote: patch.studentNote ?? cls.studentNote,
      feePerSession: patch.feePerSession ?? cls.feePerSession,
      sessionsPerWeek: patch.sessionsPerWeek ?? cls.sessionsPerWeek,
    };
    const missing = validatePostFields(merged);
    if (missing.length) {
      return res.status(400).json({ ok: false, error: `Thiếu hoặc sai thông tin: ${missing.join(', ')}.` });
    }
    const leakMsg =
      detectContactViolation(String(merged.district)) || detectContactViolation(String(merged.requirements)) ||
      detectContactViolation(String(merged.studentNote || '')) ||
      detectContactViolation(String(merged.scheduleText));
    if (leakMsg) return res.status(400).json({ ok: false, error: leakMsg });

    cls.district = String(merged.district).trim();
    if (cls.scheduleText !== String(merged.scheduleText) || cls.sessionsPerWeek !== Number(merged.sessionsPerWeek)) {
      cls.scheduleSlots = undefined;
    }
    cls.scheduleText = String(merged.scheduleText);
    cls.requirements = String(merged.requirements);
    cls.studentNote = String(merged.studentNote || '');
    cls.feePerSession = Number(merged.feePerSession);
    cls.sessionsPerWeek = Number(merged.sessionsPerWeek);
    if (patch.mode === 'Trực tuyến' || patch.mode === 'Trực tiếp') cls.mode = patch.mode;

    const revision = (cls.revision || 1) + 1;
    const nowIso = new Date().toISOString();
    cls.revision = revision;
    cls.autoCheck = scanPostContent(
      [cls.requirements, cls.studentNote, cls.scheduleText],
      cfg(db.state.config, 'moderationKeywords'),
      revision
    );
    cls.moderationStatus = 'Chờ duyệt';
    cls.moderationReason = undefined;
    cls.approvalDeadline = hoursFromNowIso(24);
    cls.moderationHistory = [
      ...(cls.moderationHistory || []),
      {
        revision,
        at: nowIso,
        actor: cls.parentName,
        action: 'Gửi lại',
        snapshot: {
          scheduleText: cls.scheduleText,
          requirements: cls.requirements,
          studentNote: cls.studentNote,
          feePerSession: cls.feePerSession,
        },
      },
    ];
    notifyAdmins({
      title: `${cls.autoCheck.passed ? '' : '[Cần chú ý] '}Bài ${cls.code} đã được sửa và gửi lại (lần ${revision})`,
      actor: cls.parentName,
      actionRequired: 'Kiểm duyệt lại nội dung trong 24 giờ',
      linkTo: '/quan-tri/bai-dang',
    });
    audit(cls.parentName, 'Phụ huynh', 'Sửa và gửi lại bài đăng', cls.code, `Phiên bản ${revision}, quét tự động ${cls.autoCheck.passed ? 'đạt' : 'gắn cờ'}.`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/close', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu bài đăng này.' });
    }
    if (cls.unlockedAt) {
      return res.status(409).json({
        ok: false,
        error: 'Lớp đã ghép gia sư. Vui lòng xác nhận "Không tiếp tục" sau dạy thử hoặc gửi khiếu nại để được xử lý.',
      });
    }
    const reason = String(req.body?.reason || 'Phụ huynh chủ động đóng bài.');
    const offer = activeOfferForClass(db.state, cls.id);
    if (offer) {
      offer.status = 'Đã hủy';
      for (const intent of db.paymentIntents.values()) {
        if (intent.offerId === offer.id && intent.status === 'pending') intent.status = 'expired';
      }
      notifyAccount(tutorAccountId(offer.tutorId), {
        title: `Lớp ${cls.code} đã được phụ huynh đóng`,
        actor: cls.parentName,
        actionRequired: 'Lời mời nhận lớp không còn hiệu lực',
        linkTo: '/gia-su/lop-cua-toi',
      });
    }
    cls.activeOfferId = undefined;
    cls.assignedTutorId = undefined;
    cls.paymentDeadline = undefined;
    cls.selectedTutorIds = [];
    cls.cancelReason = reason;
    setClassStatus(cls, 'Đã hủy', reason);
    audit(cls.parentName, 'Phụ huynh', 'Đóng bài đăng', cls.code, reason);
    db.persistState();
    db.persistSecrets();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/complete', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((item) => item.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (partyOf(req, cls) !== 'parent') {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu lớp học này.' });
    }
    if (cls.status === 'Đã kết thúc') return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
    if (cls.status !== 'Dạy chính thức') {
      return res.status(409).json({ ok: false, error: 'Chỉ có thể kết thúc lớp đang dạy chính thức.' });
    }
    const note = String(req.body?.note || '').trim().slice(0, 500);
    if (!note) return res.status(400).json({ ok: false, error: 'Vui lòng ghi lý do kết thúc lớp.' });
    const actor = actorOf(req);
    setClassStatus(cls, 'Đã kết thúc', note);
    audit(actor.name, actor.roleLabel, 'Kết thúc lớp chính thức', cls.code, note);
    notifyAccount(tutorAccountId(cls.assignedTutorId), {
      title: 'Phụ huynh đã kết thúc lớp ' + cls.code,
      actor: actor.name,
      actionRequired: note + '. Bạn có thể gửi đánh giá về lớp.',
      linkTo: '/gia-su/lop-cua-toi?tab=ket-thuc',
    });
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* --------------------------------------------------------------------------
   * 2.2.3 HĐ5–HĐ7: phụ huynh chọn tối đa ba gia sư, mời theo thứ tự ưu tiên.
   * ------------------------------------------------------------------------ */
  app.post('/api/classes/:id/select-tutors', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu bài đăng này.' });
    }
    const tutorIds: unknown = req.body?.orderedTutorIds ??
      (typeof req.body?.tutorId === 'string' ? [req.body.tutorId] : []);
    if (!Array.isArray(tutorIds) || tutorIds.length < 1 || tutorIds.length > 3 ||
        tutorIds.some((id) => typeof id !== 'string' || !id.trim()) ||
        new Set(tutorIds).size !== tutorIds.length) {
      return res.status(400).json({ ok: false, error: 'Vui lòng chọn từ 1 đến 3 gia sư khác nhau.' });
    }
    if (cls.moderationStatus !== 'Đã duyệt' || !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Lớp không ở giai đoạn chọn gia sư.' });
    }
    if (cls.unlockedAt || activeOfferForClass(db.state, cls.id)) {
      return res.status(409).json({ ok: false, error: 'Đang chờ gia sư đã chọn phản hồi, chưa thể chọn người khác.' });
    }
    if (tutorIds.some((id) => !eligibleOfferCandidate(cls, id))) {
      return res.status(409).json({ ok: false, error: 'Có gia sư trong danh sách đã chọn không còn khả dụng.' });
    }
    cls.selectedTutorIds = tutorIds;
    inviteNextTutor(cls);
    audit(cls.parentName, 'Phụ huynh', 'Chọn gia sư', cls.code, `Thứ tự ưu tiên: ${tutorIds.join(', ')}.`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * TUTOR WORKFLOWS (PROFILE, REAL GEMINI OCR, APPLY, REAL VIETQR PAYMENT)
   * ======================================================================== */
  /* 2.2.2 HĐ2: hồ sơ gia sư (học vấn, chuyên môn, kinh nghiệm, học phí) */
  app.patch('/api/tutors/profile', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const patch = req.body || {};
    const updated = { ...tutor };
    const stringFields = ['university', 'major', 'studyYear', 'homeDistrict', 'bio', 'credentials', 'educationLevel', 'experienceText'] as const;
    const listFields = ['subjects', 'grades', 'districts', 'availability'] as const;
    for (const key of stringFields) {
      if (patch[key] !== undefined) updated[key] = String(patch[key]).slice(0, 2000);
    }
    for (const key of listFields) {
      if (patch[key] !== undefined) {
        if (!Array.isArray(patch[key])) return res.status(400).json({ ok: false, error: `Trường ${key} không hợp lệ.` });
        updated[key] = (patch[key] as unknown[]).map(String).filter(Boolean).slice(0, 30);
      }
    }
    if (patch.expectedFee !== undefined) {
      const fee = Number(patch.expectedFee);
      if (!isValidTutorFee(fee)) return res.status(400).json({ ok: false, error: TUTOR_FEE_ERROR });
      updated.expectedFee = fee;
    }
    if (patch.fullName !== undefined && String(patch.fullName).trim() !== tutor.fullName) {
      // Họ tên phải khớp CCCD: đã xác minh / đang chờ thẩm định thì không tự đổi được
      if (['Đã xác minh', 'Chờ thẩm định', 'Chuyển kiểm duyệt thủ công'].includes(tutor.ocrStatus)) {
        return res.status(409).json({
          ok: false,
          error: 'Họ tên đã dùng để đối chiếu CCCD nên không thể tự đổi. Vui lòng gửi yêu cầu tới Quản trị viên.',
        });
      }
      const name = String(patch.fullName).trim().replace(/\s+/g, ' ');
      if (name.length < 2 || name.length > 80) return res.status(400).json({ ok: false, error: 'Họ tên phải từ 2 đến 80 ký tự.' });
      updated.fullName = name;
    }
    if (patch.experienceYears !== undefined) {
      const years = Number(patch.experienceYears);
      if (!Number.isFinite(years) || years < 0 || years > 50) return res.status(400).json({ ok: false, error: 'Số năm kinh nghiệm không hợp lệ.' });
      updated.experienceYears = years;
    }
    updated.profileMissingFields = checkTutorCompleteness(updated);
    if (updated.fullName !== tutor.fullName) {
      const acc = db.state.accounts.find((a) => a.id === tutor.userId);
      if (acc) acc.fullName = updated.fullName;
    }
    Object.assign(tutor, updated);
    audit(tutor.fullName, 'Gia sư', 'Cập nhật hồ sơ gia sư', tutor.id, `Còn thiếu: ${updated.profileMissingFields.join(', ') || 'không'}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* Ảnh đại diện gia sư: chỉ nhận ảnh, lưu đĩa, xem công khai qua /api/avatars/:id */
  app.post('/api/tutors/avatar', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const parsed = parseUploadDataUrl(req.body?.dataUrl, Math.min(db.state.config.maxUploadMb || 5, 2) * 1048576, false);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error });
    const meta = db.saveFile({
      ownerAccountId: tutor.userId,
      purpose: 'avatar',
      fileName: String(req.body?.fileName || 'avatar'),
      mimeType: parsed.mimeType,
      data: parsed.data,
      tutorId: tutor.id,
    });
    const oldId = tutor.avatarUrl?.startsWith('/api/avatars/') ? tutor.avatarUrl.slice('/api/avatars/'.length) : '';
    if (oldId) db.deleteFile(oldId);
    tutor.avatarUrl = `/api/avatars/${meta.id}`;
    audit(tutor.fullName, 'Gia sư', 'Cập nhật ảnh đại diện', tutor.id, meta.fileName);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, avatarUrl: tutor.avatarUrl, state: buildViewerState(req.sessionClaims) });
  });

  app.get('/api/avatars/:id', async (req, res) => {
    if (db.getFile(req.params.id)?.meta.purpose !== 'avatar') {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy ảnh.' });
    }
    const file = await db.readFile(req.params.id);
    if (!file) return res.status(404).json({ ok: false, error: 'Không tìm thấy ảnh.' });
    res.setHeader('Content-Type', file.meta.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(file.data);
  });

  /* 2.2.2 HĐ2: tải bằng cấp / chứng chỉ (lưu tệp trên đĩa, không nhét vào JSON) */
  app.post('/api/tutors/documents', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const { docType, title, fileName, dataUrl } = req.body || {};
    const types: TutorDocument['docType'][] = ['Bằng cấp', 'Chứng chỉ', 'Thẻ sinh viên', 'Bảng điểm', 'Khác'];
    if (!types.includes(docType)) return res.status(400).json({ ok: false, error: 'Loại giấy tờ không hợp lệ.' });
    if (!String(title || '').trim()) return res.status(400).json({ ok: false, error: 'Vui lòng nhập tên bằng cấp/chứng chỉ.' });
    if ((tutor.documents || []).length >= 10) return res.status(400).json({ ok: false, error: 'Tối đa 10 tệp giấy tờ.' });
    const parsed = parseUploadDataUrl(dataUrl, (db.state.config.maxUploadMb || 5) * 1048576, true);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error });
    const meta = db.saveFile({
      ownerAccountId: tutor.userId,
      purpose: 'tutor-document',
      fileName: String(fileName || title),
      mimeType: parsed.mimeType,
      data: parsed.data,
      tutorId: tutor.id,
    });
    const doc: TutorDocument = {
      id: meta.id,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
      uploadedAt: meta.uploadedAt,
      docType,
      title: String(title).trim().slice(0, 160),
    };
    tutor.documents = [...(tutor.documents || []), doc];
    tutor.profileMissingFields = checkTutorCompleteness(tutor);
    audit(tutor.fullName, 'Gia sư', 'Tải giấy tờ hồ sơ', tutor.id, `${docType}: ${doc.title}`);
    db.persistState();
    return res.json({ ok: true, document: doc, state: buildViewerState(req.sessionClaims) });
  });

  app.delete('/api/tutors/documents/:id', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    if (tutor.ocrStatus === 'Đã xác minh' || tutor.ocrStatus === 'Chờ thẩm định') {
      return res.status(409).json({ ok: false, error: 'Không thể xóa giấy tờ khi hồ sơ đang chờ thẩm định hoặc đã xác minh.' });
    }
    tutor.documents = (tutor.documents || []).filter((d) => d.id !== req.params.id);
    tutor.profileMissingFields = checkTutorCompleteness(tutor);
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* Tải tệp có kiểm tra quyền: CCCD/bằng cấp chỉ cho chủ hồ sơ + QTV; minh chứng cho các bên của lớp + QTV */
  app.get('/api/files/:id', requireAuth(), async (req: AuthedRequest, res) => {
    const meta = db.getFile(req.params.id)?.meta;
    if (!meta) return res.status(404).json({ ok: false, error: 'Không tìm thấy tệp.' });
    const claims = req.sessionClaims!;
    let allowed = claims.role === 'admin' || meta.ownerAccountId === claims.sub;
    if (!allowed && meta.classId && meta.purpose !== 'evidence') {
      const cls = db.state.classes.find((c) => c.id === meta.classId);
      allowed = Boolean(cls && partyOf(req, cls));
    }
    if (!allowed) return res.status(403).json({ ok: false, error: 'Bạn không có quyền xem tệp này.' });
    if (claims.role === 'admin' && meta.purpose === 'cccd') {
      audit(actorOf(req).name, 'Quản trị viên', 'Mở ảnh căn cước đối chiếu (POL30)', meta.tutorId || '', meta.fileName);
      db.persistState();
    }
    const file = await db.readFile(meta.id);
    if (!file) return res.status(404).json({ ok: false, error: 'Tệp không còn trong kho lưu trữ.' });
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(meta.fileName)}`);
    return res.send(file.data);
  });

  /* Tải minh chứng cho hồ sơ xử lý lớp học (HĐ20–HĐ21) */
  app.post('/api/uploads/evidence', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, fileName, dataUrl } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (!partyOf(req, cls)) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    const parsed = parseUploadDataUrl(dataUrl, (db.state.config.maxUploadMb || 5) * 1048576, true);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error });
    const meta = db.saveFile({
      ownerAccountId: req.sessionClaims!.sub,
      purpose: 'evidence',
      fileName: String(fileName || 'minh-chung'),
      mimeType: parsed.mimeType,
      data: parsed.data,
      classId: cls.id,
    });
    return res.json({ ok: true, file: { id: meta.id, fileName: meta.fileName, sizeBytes: meta.sizeBytes } });
  });

  app.get('/api/ocr/status', requireAuth(['tutor']), (_req, res) => {
    res.set('Cache-Control', 'no-store');
    return res.json({ ok: true, available: isCccdOcrConfigured() });
  });

  app.post('/api/ocr/verify', requireAuth(['tutor']), async (req: AuthedRequest, res) => {
    if (!isCccdOcrConfigured()) {
      return res.status(503).json({
        ok: false,
        code: 'GEMINI_CONFIG_MISSING',
        error: OCR_UNAVAILABLE_MESSAGE,
        canSubmitManualReview: true,
      });
    }
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { frontImage, backImage, declaredDob, declaredCccd } = req.body || {};
    const maxBytes = (db.state.config.maxUploadMb || 5) * 1024 * 1024;
    if (tutor.ocrStatus === 'Đã xác minh' || tutor.ocrStatus === 'Chờ thẩm định') {
      return res.status(409).json({ ok: false, error: `Hồ sơ đang ở trạng thái "${tutor.ocrStatus}", không cần nộp lại.` });
    }
    // HĐ3–HĐ4 (2.2.2): kiểm tra hồ sơ đủ trước khi xác thực giấy tờ
    const missingFields = checkTutorCompleteness(tutor);
    tutor.profileMissingFields = missingFields;
    if (missingFields.length) {
      tutor.ocrStatus = 'Cần bổ sung';
      tutor.ocrNote = `Hồ sơ còn thiếu: ${missingFields.join(', ')}. Vui lòng bổ sung tại trang Hồ sơ rồi nộp lại.`;
      pushTutorHistory(tutor, 'Kiểm tra tự động', 'Hệ thống', 'Thiếu thông tin', missingFields.join(', '));
      db.persistState();
      return res.status(422).json({
        ok: false,
        code: 'PROFILE_INCOMPLETE',
        error: tutor.ocrNote,
        missingFields,
        state: buildViewerState(req.sessionClaims),
      });
    }
    const front = await resolveCccdImage(frontImage, tutor.id, maxBytes);
    if (!front.ok) {
      return res.status(400).json({ ok: false, error: front.error });
    }
    const back = backImage ? await resolveCccdImage(backImage, tutor.id, maxBytes) : undefined;
    if (back && !back.ok) {
      return res.status(400).json({ ok: false, error: back.error });
    }

    // Ảnh CCCD lưu ra đĩa, hồ sơ chỉ giữ đường dẫn có kiểm tra quyền (POL30)
    tutor.frontImageUrl = front.fileUrl || storeCccdImage(tutor.userId, tutor.id, 'front', front.parsed);
    if (back?.ok) tutor.backImageUrl = back.fileUrl || storeCccdImage(tutor.userId, tutor.id, 'back', back.parsed);
    tutor.ocrExtractedAt = undefined;
    tutor.ocrConfidenceNote = undefined;
    tutor.ocrFields = [];
    tutor.maskedCccd = 'Chưa cập nhật';
    tutor.submissionNo = (tutor.submissionNo || 0) + 1;
    pushTutorHistory(tutor, 'Nộp hồ sơ', tutor.fullName, 'Đã nộp hồ sơ và ảnh CCCD');

    const submission = tutor.submissionNo;
    const extraction = await extractCccdWithGemini(front.parsed, back?.ok ? back.parsed : undefined);

    if (submission !== tutor.submissionNo) return res.status(409).json({ok:false,error:'Hồ sơ đã thay đổi.'});
    if (!extraction.ok) {
      db.persistState();
      return res.status(extraction.code === 'GEMINI_CONFIG_MISSING' ? 503 : 502).json({
        ok: false,
        code: extraction.code,
        error: extraction.error,
        canSubmitManualReview: true,
        state: buildViewerState(req.sessionClaims),
      });
    }

    const r = extraction.result;
    if (r.imageQuality === 'ok' && (r.fullName || r.dateOfBirth || r.idNumber)) tutor.ocrExtractedAt = new Date().toISOString();
    const declaredName = tutor.fullName.trim();
    const extractedName = r.fullName.trim();
    const declaredNameNorm = normalizeVietnameseName(declaredName);
    const nameMatched = Boolean(declaredNameNorm) && normalizeVietnameseName(extractedName) === declaredNameNorm;
    const cleanDeclaredCccd = typeof declaredCccd === 'string' ? declaredCccd.replace(/\D/g, '') : '';
    const extractedCccd = /^\d{12}$/.test(r.idNumber) ? r.idNumber : '';
    const cccdMatched = Boolean(cleanDeclaredCccd && extractedCccd && cleanDeclaredCccd === extractedCccd);
    const rawDeclaredDob = typeof declaredDob === 'string' ? declaredDob.trim() : '';
    const cleanDeclaredDob = normalizeOcrDate(rawDeclaredDob);
    const extractedDob = normalizeOcrDate(r.dateOfBirth);
    const dobMatched = Boolean(cleanDeclaredDob && extractedDob && cleanDeclaredDob === extractedDob);
    const maskedExtracted = extractedCccd ? maskCccdNumber(extractedCccd) : '';

    tutor.maskedCccd = maskedExtracted || (cleanDeclaredCccd ? maskCccdNumber(cleanDeclaredCccd) : 'Chưa cập nhật');
    tutor.ocrConfidenceNote = r.confidenceNote;
    tutor.ocrFields = [
      { field: 'Họ và tên', declared: declaredName || NOT_DECLARED, extracted: extractedName || NOT_READ, matched: nameMatched },
      { field: 'Ngày sinh', declared: cleanDeclaredDob || rawDeclaredDob || NOT_DECLARED, extracted: extractedDob || NOT_READ, matched: dobMatched },
      {
        field: 'Số định danh',
        declared: cleanDeclaredCccd ? maskCccdNumber(cleanDeclaredCccd) : NOT_DECLARED,
        extracted: maskedExtracted || NOT_READ,
        matched: cccdMatched,
      },
    ];

    if (r.imageQuality === 'not_id_card' || r.imageQuality === 'blurry' || r.imageQuality === 'glare') {
      tutor.ocrStatus = 'Cần bổ sung';
      tutor.ocrNote =
        r.imageQuality === 'not_id_card'
          ? 'Ảnh tải lên chưa đúng định dạng thẻ Căn cước công dân. Vui lòng chụp lại rõ nét cả 4 góc thẻ.'
          : `Ảnh chưa đủ rõ nét (${r.confidenceNote || r.imageQuality}). Vui lòng chụp lại ở nơi đủ sáng hoặc gửi kiểm duyệt thủ công.`;
    } else if (nameMatched && (cccdMatched || (!cleanDeclaredCccd && extractedCccd)) && (dobMatched || (!rawDeclaredDob && extractedDob))) {
      // HĐ4 → HĐ7: OCR khớp vẫn phải qua QTV thẩm định, chưa được ứng tuyển ngay
      tutor.ocrStatus = 'Chờ thẩm định';
      tutor.ocrNote = cleanDeclaredCccd && rawDeclaredDob
        ? 'Các trường đã khai báo khớp với dữ liệu OCR. Hồ sơ chờ quản trị viên thẩm định.'
        : 'OCR đã đọc căn cước. Các trường chưa khai báo sẽ do quản trị viên đối chiếu khi thẩm định.';
      notifyAdmins({
        title: `Hồ sơ gia sư ${tutor.fullName} chờ thẩm định (đã quét căn cước)`,
        actor: tutor.fullName,
        actionRequired: 'Thẩm định hồ sơ, đối chiếu giấy tờ và phê duyệt / từ chối',
        linkTo: '/quan-tri/ho-so',
      });
    } else {
      // HĐ4 → HĐ6: OCR không khớp → gia sư chụp/tải lại
      tutor.ocrStatus = 'Cần bổ sung';
      tutor.ocrNote =
        'Thông tin trên CCCD chưa khớp với hồ sơ khai báo. Vui lòng kiểm tra lại họ tên, ngày sinh, số định danh rồi chụp/tải lại CCCD, hoặc gửi kiểm duyệt thủ công.';
    }
    pushTutorHistory(tutor, 'OCR', 'Hệ thống', tutor.ocrStatus, r.imageQuality);

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: tutor.fullName,
        actorRole: 'Gia sư',
        action: 'Xác minh căn cước OCR thực tế',
        target: tutor.id,
        detail: `Kết quả: ${tutor.ocrStatus} (${r.imageQuality})`,
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });

    return res.json({
      ok: true,
      ocrStatus: tutor.ocrStatus,
      state: buildViewerState(req.sessionClaims),
    });
  });

  app.post('/api/ocr/manual-submit', requireAuth(['tutor']), async (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { frontImage, backImage, declaredDob, declaredCccd } = req.body || {};
    const maxBytes = (db.state.config.maxUploadMb || 5) * 1024 * 1024;
    if (['Đã xác minh', 'Chờ thẩm định', 'Chuyển kiểm duyệt thủ công'].includes(tutor.ocrStatus)) {
      return res.status(409).json({ ok: false, error: `Hồ sơ đang ở trạng thái "${tutor.ocrStatus}", không cần nộp lại.` });
    }
    const missingFields = checkTutorCompleteness(tutor);
    tutor.profileMissingFields = missingFields;
    if (missingFields.length) {
      return res.status(422).json({
        ok: false,
        code: 'PROFILE_INCOMPLETE',
        error: `Hồ sơ còn thiếu: ${missingFields.join(', ')}. Vui lòng bổ sung tại trang Hồ sơ rồi nộp lại.`,
        missingFields,
      });
    }
    const rawDob = typeof declaredDob === 'string' ? declaredDob.trim() : '';
    const manualDob = normalizeOcrDate(rawDob);
    const manualCccd = typeof declaredCccd === 'string' ? declaredCccd.trim() : '';
    if (rawDob && !manualDob) {
      return res.status(400).json({ ok: false, error: 'Ngày sinh cần có định dạng ngày/tháng/năm, ví dụ 12/05/2001.' });
    }
    if (manualCccd && !/^\d{12}$/.test(manualCccd)) {
      return res.status(400).json({ ok: false, error: 'Số căn cước cần đủ 12 chữ số nếu khai báo.' });
    }

    const frontSource = frontImage || tutor.frontImageUrl;
    if (!frontSource) {
      return res.status(400).json({ ok: false, error: 'Vui lòng tải lên ít nhất ảnh mặt trước căn cước.' });
    }
    const version = reviewVersion(tutor);
    const previousStatus = tutor.ocrStatus;
    const front = await resolveCccdImage(frontSource, tutor.id, maxBytes);
    if (!front.ok) return res.status(400).json({ ok: false, error: front.error });
    const back = backImage ? await resolveCccdImage(backImage, tutor.id, maxBytes) : undefined;
    if (back && !back.ok) return res.status(400).json({ ok: false, error: back.error });
    if (getTutorForAccount(req.sessionClaims!.sub) !== tutor || reviewVersion(tutor) !== version ||
        tutor.ocrStatus !== previousStatus || checkTutorCompleteness(tutor).length) {
      return res.status(409).json({ ok: false, error: 'Hồ sơ vừa thay đổi. Hãy tải lại trước khi gửi.' });
    }

    if (!front.fileUrl) {
      // Khi gia sư thay ảnh mặt trước, ảnh mặt sau cũ chỉ giữ nếu được gửi kèm.
      tutor.backImageUrl = undefined;
    }
    tutor.frontImageUrl = front.fileUrl || storeCccdImage(tutor.userId, tutor.id, 'front', front.parsed);
    if (back?.ok) tutor.backImageUrl = back.fileUrl || storeCccdImage(tutor.userId, tutor.id, 'back', back.parsed);
    const masked = manualCccd ? maskCccdNumber(manualCccd) : 'Chưa cập nhật';
    tutor.maskedCccd = masked;
    tutor.ocrStatus = 'Chuyển kiểm duyệt thủ công';
    tutor.ocrExtractedAt = undefined;
    tutor.ocrConfidenceNote = undefined;
    tutor.ocrNote = 'Gia sư đã gửi ảnh căn cước để kiểm duyệt thủ công.';
    tutor.submissionNo = (tutor.submissionNo || 0) + 1;
    pushTutorHistory(tutor, 'Nộp hồ sơ', tutor.fullName, 'Gửi kiểm duyệt thủ công');
    tutor.ocrFields = [
      { field: 'Họ và tên', declared: tutor.fullName, extracted: MANUAL_COMPARISON, matched: false },
      { field: 'Ngày sinh', declared: manualDob || NOT_DECLARED, extracted: MANUAL_COMPARISON, matched: false },
      { field: 'Số định danh', declared: manualCccd ? masked : NOT_DECLARED, extracted: MANUAL_COMPARISON, matched: false },
    ];

    pushNotification(
      'admin',
      {
        title: `${tutor.fullName} gửi ảnh CCCD kiểm duyệt thủ công`,
        actor: tutor.fullName,
        actionRequired: 'Đối chiếu ảnh và duyệt hồ sơ gia sư',
        linkTo: '/quan-tri/ho-so',
      },
      broadcastWs
    );
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: tutor.fullName,
        actorRole: 'Gia sư',
        action: 'Gửi ảnh CCCD kiểm duyệt thủ công',
        target: tutor.id,
        detail: 'Đã lưu ảnh đối chiếu bảo mật theo POL30.',
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* --------------------------------------------------------------------------
   * 2.2.3 HĐ2–HĐ4: ứng tuyển — kiểm tra điều kiện (BR03), tính matchScore, xếp hạng (BR04)
   * ------------------------------------------------------------------------ */
  app.post('/api/tutors/apply', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    if (tutor.restriction === 'Tạm hạn chế' || tutor.restriction === 'Chặn') {
      return res.status(403).json({ ok: false, error: 'Tài khoản đang bị hạn chế nên tạm thời chưa thể ứng tuyển.' });
    }
    if (tutor.ocrStatus !== 'Đã xác minh') {
      return res.status(403).json({ ok: false, error: 'Hồ sơ cần được Quản trị viên xác minh trước khi ứng tuyển.' });
    }
    const { classId, intro, availableSlots, proposedFee } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (cls.moderationStatus !== 'Đã duyệt' || !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Lớp này đã chốt gia sư hoặc ngừng tuyển.' });
    }
    const now = Date.now();
    if ((cls.applicationOpenAt && Date.parse(cls.applicationOpenAt) > now) || Date.parse(cls.applicationDeadline) < now) {
      return res.status(409).json({ ok: false, error: 'Lớp này đã hết thời gian nhận hồ sơ ứng tuyển.' });
    }
    const classApps = db.state.applications.filter((a) => a.classId === cls.id);
    if (classApps.some((a) => a.tutorId === tutor.id)) {
      return res.status(409).json({ ok: false, error: 'Bạn đã gửi hồ sơ cho lớp này rồi.' });
    }
    const maxApplicants = cls.maxApplicants || cfg(db.state.config, 'maxApplicants');
    if (classApps.length >= maxApplicants) {
      return res.status(409).json({ ok: false, error: `Lớp đã đủ ${maxApplicants} ứng viên (BR03).` });
    }
    const introText = String(intro || '').trim();
    if (introText.length < 20) {
      return res.status(400).json({ ok: false, error: 'Thư giới thiệu cần tối thiểu 20 ký tự.' });
    }
    const fee = Number(proposedFee ?? tutor.expectedFee);
    if (!isValidTutorFee(fee)) {
      return res.status(400).json({ ok: false, error: PROPOSED_TUTOR_FEE_ERROR });
    }
    const slots = Array.isArray(availableSlots) ? availableSlots.map(String).slice(0, 14) : [];
    const match = computeMatch(tutor, cls, fee, slots);
    const application: ClassApplication = {
      id: newId('app'),
      classId: cls.id,
      tutorId: tutor.id,
      intro: introText.slice(0, 2000),
      availableSlots: slots,
      createdAt: new Date().toISOString(),
      matchScore: match.score,
      matchCriteria: match.criteria,
      proposedFee: fee,
      status: 'Đã nộp',
    };
    db.state.applications.push(application);
    rerankApplications(db.state, cls.id);
    if (cls.status === 'Đang tuyển') setClassStatus(cls, 'Đã ứng tuyển', 'Có ứng viên đầu tiên');

    notifyAccount(cls.parentId, {
      title: `Gia sư ${tutor.fullName} ứng tuyển lớp ${cls.code} (${classApps.length + 1}/${maxApplicants})`,
      actor: tutor.fullName,
      actionRequired: `Điểm phù hợp ${match.score}/100, xếp hạng #${application.rankNo}. Xem hồ sơ và chọn 1 gia sư.`,
      linkTo: `/phu-huynh/bai-dang/${cls.id}`,
    });
    audit(tutor.fullName, 'Gia sư', 'Ứng tuyển lớp', cls.code, `matchScore ${match.score}, rankScore ${application.rankScore}, học phí đề xuất ${fee}.`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, application, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.3 HĐ8: gia sư xác nhận / từ chối yêu cầu nhận lớp */
  app.post('/api/offers/:id/respond', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    const offer = (db.state.offers || []).find((o) => o.id === req.params.id);
    if (!tutor || !offer || offer.tutorId !== tutor.id) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy yêu cầu nhận lớp.' });
    }
    if (offer.status !== 'Chờ gia sư phản hồi') {
      return res.status(409).json({ ok: false, error: `Yêu cầu này đã ở trạng thái "${offer.status}".` });
    }
    if (Date.parse(offer.respondDeadline) <= Date.now()) {
      return res.status(410).json({ ok: false, error: 'Yêu cầu nhận lớp đã hết hạn phản hồi.' });
    }
    const cls = db.state.classes.find((c) => c.id === offer.classId)!;
    const application = db.state.applications.find((a) => a.id === offer.applicationId);
    const { decision, reason } = req.body || {};
    if (cls.activeOfferId !== offer.id) {
      return res.status(409).json({ ok: false, error: 'Lời mời này không còn hiệu lực.' });
    }

    if (decision === 'accept') {
      offer.respondedAt = new Date().toISOString();
      offer.status = 'Chờ thanh toán';
      offer.paymentDeadline = hoursFromNowIso(db.state.config.paymentDeadlineHours);
      if (application) application.status = 'Đã nhận lời';
      cls.paymentDeadline = offer.paymentDeadline;
      setClassStatus(cls, 'Chờ thanh toán', `${tutor.fullName} xác nhận nhận lớp`);
      notifyAccount(cls.parentId, {
        title: `${tutor.fullName} đã xác nhận nhận lớp ${cls.code}`,
        actor: tutor.fullName,
        actionRequired: 'Chờ gia sư thanh toán phí nhận lớp để mở thông tin liên hệ',
        linkTo: `/phu-huynh/bai-dang/${cls.id}`,
      });
      audit(tutor.fullName, 'Gia sư', 'Xác nhận nhận lớp', cls.code, `Hạn thanh toán ${offer.paymentDeadline}.`);
    } else if (decision === 'decline') {
      const why = String(reason || '').trim();
      if (!why) return res.status(400).json({ ok: false, error: 'Vui lòng nêu lý do từ chối nhận lớp.' });
      offer.respondedAt = new Date().toISOString();
      offer.status = 'Gia sư từ chối';
      offer.declineReason = why;
      if (application) application.status = 'Từ chối lời mời';
      audit(tutor.fullName, 'Gia sư', 'Từ chối nhận lớp', cls.code, why);
      reopenSelection(cls, `${tutor.fullName} từ chối nhận lớp: ${why}`);
    } else {
      return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    }
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* --------------------------------------------------------------------------
   * 2.2.3 HĐ9–HĐ11: thanh toán phí nhận lớp
   * ------------------------------------------------------------------------ */
  app.post('/api/payments/create-intent', requireAuth(['tutor']), async (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const { classId, method } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const offer = activeOfferForClass(db.state, cls.id);
    if (!offer || offer.tutorId !== tutor.id) {
      return res.status(403).json({ ok: false, error: 'Lớp này hiện không thuộc quyền thanh toán của bạn.' });
    }
    if (offer.status !== 'Chờ thanh toán') {
      return res.status(409).json({ ok: false, error: 'Vui lòng xác nhận nhận lớp trước khi thanh toán.' });
    }
    if (offer.paymentDeadline && Date.parse(offer.paymentDeadline) <= Date.now()) {
      return res.status(410).json({ ok: false, error: 'Thời hạn thanh toán lớp này đã kết thúc.' });
    }
    const mode = getPaymentMode(cls.code);
    if (mode === 'unavailable') {
      return res.status(503).json({ ok: false, error: 'Thanh toán chưa khả dụng. Vui lòng liên hệ hỗ trợ TikTeach.' });
    }
    const sandboxPayments = mode === 'sandbox';
    const sepayTest = mode === 'sepay-test';
    const sepayLive = mode === 'vietqr' && getSepayLiveClassCode() === cls.code;
    if (sepayLive && offer.feeAmount !== SEPAY_LIVE_PILOT_AMOUNT) {
      return res.status(409).json({ ok: false, error: 'Lời mời chưa được tạo với mức phí thử VietQR 10.000 đ.' });
    }
    const validMethods: PaymentMethod[] = ['Chuyển khoản VietQR', 'Ví điện tử', 'Thẻ nội địa'];
    const chosenMethod: PaymentMethod = validMethods.includes(method) ? method : 'Chuyển khoản VietQR';
    if (!sandboxPayments && chosenMethod !== 'Chuyển khoản VietQR') {
      return res.status(400).json({ ok: false, error: 'Phương thức này chỉ hỗ trợ ở môi trường thử nghiệm.' });
    }

    // Idempotency: tái sử dụng phiên còn hạn của cùng lời mời + phương thức, tránh sinh nhiều mã chuyển khoản
    let intent = [...db.paymentIntents.values()].find(
      (i) => i.offerId === offer.id && i.method === chosenMethod && i.sandbox === sandboxPayments && Boolean(i.sepayTest) === sepayTest && Boolean(i.sepayLive) === sepayLive &&
        i.status === 'pending' && Date.parse(i.expiresAt) > Date.now()
    );
    if (!intent) {
      const created = await createPaymentIntentRecord({
        classId: cls.id,
        classCode: cls.code,
        tutorId: tutor.id,
        amount: offer.feeAmount,
        method: chosenMethod,
        deadlineIso: offer.paymentDeadline,
        offerId: offer.id,
        sandbox: sandboxPayments,
        sepayTest,
        sepayLive,
      });
      if (cls.activeOfferId !== offer.id || offer.status !== 'Chờ thanh toán' ||
          Date.parse(created.expiresAt) <= Date.now()) {
        return res.status(409).json({ ok: false, error: 'Lời mời không còn hiệu lực.' });
      }
      intent = [...db.paymentIntents.values()].find(
        (item) => item.offerId === offer.id && item.method === chosenMethod && item.sandbox === sandboxPayments && Boolean(item.sepayTest) === sepayTest && Boolean(item.sepayLive) === sepayLive &&
          item.status === 'pending' && Date.parse(item.expiresAt) > Date.now()
      );
      if (!intent) {
        intent = created;
        db.paymentIntents.set(intent.id, intent);
        db.persistSecrets();
      }
    }
    return res.json({
      ok: true,
      intent: {
        id: intent.id,
        classId: intent.classId,
        classCode: intent.classCode,
        amount: intent.amount,
        method: intent.method,
        transferCode: intent.transferCode,
        bankName: intent.bankName,
        bankAccountNumber: intent.bankAccountNumber,
        bankAccountName: intent.bankAccountName,
        qrPayload: intent.qrPayload,
        qrDataUrl: intent.qrDataUrl,
        expiresAt: intent.expiresAt,
        feeRate: offer.feeRate,
        monthlyFeeBase: offer.monthlyFeeBase,
        // Sandbox: OTP xác thực thẻ/ví hiển thị để thử nghiệm
        sandboxAllowed: sandboxPayments,
        sepayTest,
        sandboxOtpPreview: sandboxPayments ? intent.confirmationOtp : undefined,
      },
    });
  });

  /**
   * HĐ10–HĐ11: áp kết quả thanh toán (dùng chung cho webhook cổng và nút xác nhận sandbox).
   * Idempotent: gọi lại với phiên đã "paid" chỉ trả giao dịch cũ, không ghi nhận lần hai.
   */
  const applyPaymentResult = (
    intent: PaymentIntent,
    result: { status: 'PAID' | 'FAILED'; amount: number; gatewayTxnId: string; source: string; failureReason?: string }
  ): { ok: true; duplicate?: boolean; transaction?: TransactionRecord } | { ok: false; code: number; error: string } => {
    if (intent.status === 'paid') {
      const existing = db.state.transactions.find((t) => t.gatewayTxnId === intent.gatewayTxnId || t.transferCode === intent.transferCode);
      return { ok: true, duplicate: true, transaction: existing };
    }
    const cls = db.state.classes.find((c) => c.id === intent.classId);
    const offer = (db.state.offers || []).find((o) => o.id === intent.offerId);
    if (!cls || !offer) return { ok: false, code: 404, error: 'Không tìm thấy lớp hoặc lời mời nhận lớp.' };

    if (cls.activeOfferId !== offer.id || offer.tutorId !== intent.tutorId ||
        offer.status !== 'Chờ thanh toán' || cls.unlockedAt ||
        intent.status !== 'pending' || Date.parse(intent.expiresAt) <= Date.now()) {
      if (result.status === 'PAID' && ['webhook', 'sepay-live'].includes(result.source)) {
        audit('Cổng thanh toán', 'Hệ thống', 'Cần đối soát thanh toán', cls.code, intent.transferCode);
        notifyAdmins({
          title: `Cần đối soát giao dịch ${intent.transferCode}`,
          actor: 'Cổng thanh toán',
          actionRequired: 'Cổng báo đã thu tiền cho phiên không còn hiệu lực. Kiểm tra và hoàn tiền nếu đã thu.',
          linkTo: '/quan-tri/giao-dich',
        });
      }
      return { ok: false, code: 409, error: 'Phiên thanh toán không còn hiệu lực.' };
    }
    if (result.status === 'FAILED') {
      intent.status = 'failed';
      intent.failureReason = result.failureReason || 'Cổng thanh toán báo thất bại';
      notifyAccount(tutorAccountId(intent.tutorId), {
        title: `Thanh toán lớp ${cls.code} chưa thành công`,
        actor: 'Cổng thanh toán',
        actionRequired: `${intent.failureReason}. Bạn có thể thử lại trước hạn thanh toán.`,
        linkTo: `/gia-su/lop/${cls.id}/thanh-toan`,
      });
      audit('Cổng thanh toán', 'Hệ thống', 'Thanh toán thất bại', cls.code, `${intent.transferCode}: ${intent.failureReason}`);
      return { ok: false, code: 402, error: intent.failureReason };
    }
    if (result.amount !== intent.amount) {
      audit('Cổng thanh toán', 'Hệ thống', 'Đối soát lệch số tiền', cls.code, `Nhận ${result.amount}, cần ${intent.amount}.`);
      notifyAdmins({
        title: `Đối soát lệch tiền giao dịch ${intent.transferCode}`,
        actor: 'Cổng thanh toán',
        actionRequired: `Nhận ${result.amount.toLocaleString('vi-VN')} đ, cần ${intent.amount.toLocaleString('vi-VN')} đ`,
        linkTo: '/quan-tri/giao-dich',
      });
      return { ok: false, code: 409, error: 'Số tiền thanh toán không khớp, giao dịch được chuyển đối soát thủ công.' };
    }
    const nowIso = new Date().toISOString();
    intent.status = 'paid';
    intent.gatewayTxnId = result.gatewayTxnId;
    offer.status = 'Đã thanh toán';
    const tutor = db.state.tutors.find((t) => t.id === intent.tutorId);
    for (const a of db.state.applications) {
      if (a.classId !== cls.id) continue;
      if (a.id === offer.applicationId) a.status = 'Đã nhận lớp';
      else if (a.status === 'Đã nộp') {
        a.status = 'Không được chọn';
        notifyAccount(tutorAccountId(a.tutorId), {
          title: `Lớp ${cls.code} đã có gia sư nhận`,
          actor: 'Hệ thống',
          actionRequired: 'Cảm ơn bạn đã ứng tuyển, hãy tìm lớp phù hợp khác',
          linkTo: '/lop-hoc',
        });
      }
    }
    cls.unlockedAt = nowIso;
    cls.paymentDeadline = undefined;
    cls.activeOfferId = undefined;
    setClassStatus(cls, 'Đã mở thông tin', 'Thanh toán thành công, mở khóa thông tin liên hệ (BR02)');

    const tx: TransactionRecord = {
      id: newId('tx'),
      receiptCode: nextCode('HD-2026-', db.state.transactions.map((t) => t.receiptCode), 4),
      classId: cls.id,
      classTitle: `${cls.subject} ${cls.grade} — ${cls.district} (${cls.code})`,
      tutorId: intent.tutorId,
      tutorName: tutor?.fullName || 'Gia sư',
      amount: intent.amount,
      method: intent.method,
      status: 'Thành công',
      paidAt: nowIso,
      refundEligible: true,
      refundStatus: 'Chưa yêu cầu',
      transferCode: intent.transferCode,
      qrPayload: intent.qrPayload,
      offerId: offer.id,
      escrowStatus: 'Đang ký quỹ',
      gatewayTxnId: result.gatewayTxnId,
      reconciledAt: nowIso,
      refundTimeline: [{ time: nowIso, label: `Thanh toán thành công qua ${result.source}, phí được ký quỹ` }],
    };
    db.state.transactions = [tx, ...db.state.transactions];
    audit(tx.tutorName, 'Gia sư', 'Thanh toán phí nhận lớp & mở thông tin (BR02)', cls.code, `${intent.amount.toLocaleString('vi-VN')} đ (${intent.method} · ${intent.transferCode} · ${result.source}).`);
    notifyAccount(cls.parentId, {
      title: `Gia sư ${tx.tutorName} đã hoàn tất phí nhận lớp ${cls.code}`,
      actor: tx.tutorName,
      actionRequired: 'Thông tin liên hệ đã mở. Trao đổi và đề xuất lịch dạy thử.',
      linkTo: `/lop/${cls.id}/tin-nhan`,
    });
    notifyAccount(tutor?.userId, {
      title: `Đã mở thông tin liên hệ lớp ${cls.code}`,
      actor: 'Hệ thống',
      actionRequired: 'Trao đổi với phụ huynh và đề xuất lịch dạy thử',
      linkTo: `/gia-su/lop/${cls.id}/day-thu`,
    });
    return { ok: true, transaction: tx };
  };

  /* Sandbox: mô phỏng cổng gọi lại sau khi gia sư bấm "Đã thanh toán" */
  app.post('/api/payments/confirm', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const { intentId, otpCode, cardLast4 } = req.body || {};
    const intent = typeof intentId === 'string' ? db.paymentIntents.get(intentId) : undefined;
    if (!intent || intent.tutorId !== tutor.id) {
      return res.status(404).json({ ok: false, error: 'Phiên thanh toán không tồn tại hoặc đã hết hạn. Vui lòng tạo mã thanh toán mới.' });
    }
    if (!intent.sandbox || getPaymentMode(intent.classCode) !== 'sandbox') {
      return res.status(403).json({ ok: false, error: 'Giao dịch đang chờ đối soát từ cổng thanh toán.' });
    }
    if (intent.status !== 'paid' && Date.parse(intent.expiresAt) <= Date.now()) {
      intent.status = 'expired';
      db.persistSecrets();
      return res.status(410).json({ ok: false, error: 'Mã thanh toán đã hết hạn.' });
    }
    if (intent.status !== 'paid' && intent.method === 'Thẻ nội địa') {
      if (typeof cardLast4 !== 'string' || !/^\d{4}$/.test(cardLast4)) {
        return res.status(400).json({ ok: false, error: 'Vui lòng nhập đúng 4 số cuối thẻ nội địa để xác thực.' });
      }
      if (String(otpCode || '').trim() !== intent.confirmationOtp) {
        return res.status(400).json({ ok: false, error: 'Mã OTP xác thực thẻ ngân hàng chưa chính xác.' });
      }
    }
    const eventId = `sandbox-${intent.id}`;
    const outcome = applyPaymentResult(intent, {
      status: 'PAID',
      amount: intent.amount,
      gatewayTxnId: `SBX-${intent.transferCode}`,
      source: 'sandbox',
    });
    db.secrets.webhookEvents = [
      ...(db.secrets.webhookEvents || []),
      {
        eventId,
        intentId: intent.id,
        status: 'PAID',
        amount: intent.amount,
        gatewayTxnId: `SBX-${intent.transferCode}`,
        receivedAt: new Date().toISOString(),
        result: outcome.ok ? (outcome.duplicate ? 'duplicate' : 'applied') : 'rejected',
      },
    ];
    db.persistSecrets();
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    if (!outcome.ok) return res.status(outcome.code).json({ ok: false, error: outcome.error });
    const cls = db.state.classes.find((c) => c.id === intent.classId);
    return res.json({
      ok: true,
      transaction: outcome.transaction,
      unlockedPhone: cls?.protectedParentPhoneRef,
      state: buildViewerState(req.sessionClaims),
    });
  });

  /* HĐ10: webhook từ cổng thanh toán — kiểm chữ ký HMAC, chống trùng theo eventId, đối soát số tiền */
  app.post('/api/payments/webhook', (req: AuthedRequest & { rawBody?: string }, res) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!secret) return res.status(503).json({ ok: false, error: 'Kênh webhook chưa được cấu hình.' });
    const signature = req.headers['x-tikteach-signature'];
    if (!verifyWebhookSignature(req.rawBody || '', typeof signature === 'string' ? signature : undefined, secret)) {
      return res.status(401).json({ ok: false, error: 'Chữ ký webhook không hợp lệ.' });
    }
    const { eventId, intentId, transferCode, status, amount, gatewayTxnId, failureReason } = req.body || {};
    if (typeof eventId !== 'string' || !['PAID', 'FAILED'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Dữ liệu webhook không hợp lệ.' });
    }
    const seen = (db.secrets.webhookEvents || []).find((e) => e.eventId === eventId);
    if (seen) return res.json({ ok: true, duplicate: true, result: seen.result });

    const intent =
      (typeof intentId === 'string' && db.paymentIntents.get(intentId)) ||
      [...db.paymentIntents.values()].find((i) => i.transferCode === transferCode);
    let resultLabel: 'applied' | 'duplicate' | 'rejected' = 'rejected';
    let note: string | undefined;
    if (!intent || intent.sandbox || intent.sepayTest || intent.sepayLive) {
      note = 'Không tìm thấy phiên thanh toán';
    } else {
      const outcome = applyPaymentResult(intent, {
        status,
        amount: Number(amount),
        gatewayTxnId: String(gatewayTxnId || eventId),
        source: 'webhook',
        failureReason: typeof failureReason === 'string' ? failureReason : undefined,
      });
      resultLabel = outcome.ok ? (outcome.duplicate ? 'duplicate' : 'applied') : 'rejected';
      if (!outcome.ok) note = outcome.error;
    }
    db.secrets.webhookEvents = [
      ...(db.secrets.webhookEvents || []),
      {
        eventId,
        intentId: intent?.id,
        transferCode,
        status,
        amount: Number(amount),
        gatewayTxnId,
        receivedAt: new Date().toISOString(),
        result: resultLabel,
        note,
      },
    ];
    db.persistSecrets();
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    // Trả 200 cho cả trường hợp bị từ chối nghiệp vụ để cổng không gửi lại vô hạn
    return res.json({ ok: true, result: resultLabel, note });
  });

  app.post(['/api/payments/sepay-test/webhook', '/api/payments/sepay-live/webhook'], async (req: Request & { sepayRawBody?: Buffer }, res) => {
    const isTest = req.path === '/api/payments/sepay-test/webhook';
    const live = isTest ? undefined : getSepayLiveConfig();
    const config = isTest ? getSepayTestConfig() : live;
    if (!config) return res.status(503).json({ success: false, message: 'Chưa cấu hình kênh SePay này.' });
    if (!verifySepaySignature(req.sepayRawBody, req.get('x-sepay-signature'), req.get('x-sepay-timestamp'), config.secret)) {
      return res.status(401).json({ success: false, message: 'Chữ ký SePay không hợp lệ hoặc đã hết hạn.' });
    }
    const { id, accountNumber, transferType, transferAmount, code, content } = req.body || {};
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(transferAmount) || transferAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Dữ liệu giao dịch SePay không hợp lệ.' });
    }
    if (accountNumber !== config.accountNumber || transferType !== 'in') {
      return res.status(201).json({ success: true, result: 'ignored' });
    }

    const source = isTest ? 'sepay-test' : 'sepay-live';
    const eventId = source + '-' + id;
    const gatewayTxnId = (isTest ? 'SBX-SEPAY-' : 'SEPAY-LIVE-') + id;
    const events = db.secrets.webhookEvents || [];
    const existing = events.find((event) => event.eventId === eventId);
    if (!existing) {
      const memoCodes = new Set(typeof content === 'string' ? content.toUpperCase().match(/\bTT[A-Z0-9]{5,10}\b/g) || [] : []);
      if (typeof code === 'string' && code.trim()) memoCodes.add(code.trim().toUpperCase());
      const matches = [...db.paymentIntents.values()].filter((intent) =>
        memoCodes.has(intent.transferCode) && (isTest
          ? intent.sepayTest && getPaymentMode(intent.classCode) === 'sepay-test'
          : intent.sepayLive && !intent.sandbox && !intent.sepayTest && intent.classCode === live?.classCode &&
            intent.bankAccountNumber === live.accountNumber && getPaymentMode(intent.classCode) === 'vietqr')
      );
      if (matches.length !== 1) return res.status(201).json({ success: true, result: 'ignored' });
      const [intent] = matches;
      const extraTransfer = !isTest && intent.status === 'paid' && intent.gatewayTxnId !== gatewayTxnId;
      if (extraTransfer) {
        audit('SePay', 'Hệ thống', 'Cần đối soát khoản chuyển thêm', intent.classCode, intent.transferCode + ' · ' + gatewayTxnId);
        notifyAdmins({
          title: 'Cần đối soát khoản chuyển thêm ' + intent.transferCode,
          actor: 'SePay',
          actionRequired: 'Phiên đã thanh toán. Kiểm tra khoản chuyển thêm trong SePay.',
          linkTo: '/quan-tri/giao-dich',
        });
      }
      const outcome = extraTransfer
        ? { ok: false as const, error: 'Phiên đã thanh toán bằng giao dịch khác.' }
        : applyPaymentResult(intent, { status: 'PAID', amount: transferAmount, gatewayTxnId, source });
      db.secrets.webhookEvents = [...events, {
        eventId, intentId: intent.id, transferCode: intent.transferCode, status: 'PAID', amount: transferAmount, gatewayTxnId,
        receivedAt: new Date().toISOString(), result: outcome.ok ? (outcome.duplicate ? 'duplicate' : 'applied') : 'rejected',
        note: outcome.ok ? undefined : outcome.error,
      }];
      db.persistSecrets();
      db.persistState();
    }
    try {
      await db.flush();
    } catch {
      return res.status(503).json({ success: false, message: 'Chưa lưu được kết quả đối soát SePay.' });
    }
    if (!existing) broadcastWs({ type: 'state:updated' });
    return res.status(201).json({ success: true, result: existing ? 'duplicate' : db.secrets.webhookEvents?.find((event) => event.eventId === eventId)?.result });
  });

  /* --------------------------------------------------------------------------
   * 2.2.4 HĐ3–HĐ6: gia sư ghi lịch dạy thử để phụ huynh phản hồi
   * ------------------------------------------------------------------------ */
  app.post('/api/classes/:id/trial-schedule', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (!cls.unlockedAt || !['Đã mở thông tin', 'Chờ dạy thử'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Lớp không ở giai đoạn sắp xếp dạy thử.' });
    }
    if (hasCompletedTrial(cls, db.state.trialLogs)) {
      return res.status(409).json({ ok: false, error: 'Buổi dạy thử đã diễn ra, không thể đổi lịch.' });
    }
    const { date, time, mode, location, riskAck, note, trialSessions } = req.body || {};
    const timeStr = String(time || '19:00');
    const startsAt = trialStart(String(date || ''), timeStr);
    if (!Number.isFinite(startsAt) || startsAt <= Date.now()) {
      return res.status(400).json({ ok: false, error: 'Ngày giờ dạy thử không hợp lệ hoặc đã qua.' });
    }
    const cutoff = startsAt - DAY_MS;
    const isOver = trialExceedsProtection(cls.unlockedAt, String(date), timeStr);
    if (isOver && riskAck !== true) {
      return res.status(400).json({
        ok: false,
        error: 'Lịch dạy thử cách thời điểm mở liên hệ quá 14 ngày. Hãy xác nhận điều kiện hoàn phí trước khi lưu.',
      });
    }
    const nowIso = new Date().toISOString();
    for (const s of db.state.trialSchedules) if (s.classId === cls.id) s.superseded = true;
    const nextSch: TrialSchedule = {
      id: newId('sch'),
      classId: cls.id,
      date: String(date),
      time: timeStr,
      mode: mode === 'Trực tuyến' ? 'Trực tuyến' : 'Trực tiếp',
      location: String(location || '').slice(0, 300),
      proposedAt: nowIso,
      autoConfirmAt: new Date(cutoff).toISOString(),
      isOver14Days: isOver,
      tutorRiskAckAt: isOver ? nowIso : undefined,
      proposedByRole: 'tutor',
      parentStatus: 'Chờ phản hồi',
      tutorStatus: 'Đã xác nhận',
      trialSessions: Math.min(3, Math.max(1, Number(trialSessions) || 1)),
      note: note ? String(note).slice(0, 500) : undefined,
    };
    db.state.trialSchedules = [nextSch, ...db.state.trialSchedules];
    setClassStatus(cls, 'Chờ dạy thử', 'Gia sư ghi lịch dạy thử ' + date + ' ' + timeStr);
    const actor = actorOf(req);
    if (!autoConfirmParentTrial(nextSch, Date.now())) {
      notifyAccount(cls.parentId, {
        title: 'Gia sư ghi lịch dạy thử lớp ' + cls.code + ': ' + date + ' ' + timeStr,
        actor: actor.name,
        actionRequired: 'Xác nhận đồng ý hoặc từ chối kèm lý do',
        deadlineText: 'Tự xác nhận trước buổi học 24 giờ',
        linkTo: '/phu-huynh/lop/' + cls.id + '/day-thu',
      });
    }
    audit(actor.name, actor.roleLabel, 'Đề xuất lịch dạy thử', cls.code, `${date} ${timeStr} · ${nextSch.mode} · ${nextSch.location}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/trial-respond', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (cls.status !== 'Chờ dạy thử') {
      return res.status(409).json({ ok: false, error: 'Lớp không ở giai đoạn xác nhận lịch dạy thử.' });
    }
    const sch = currentTrialSchedule(cls.id);
    if (!sch) return res.status(404).json({ ok: false, error: 'Chưa có lịch dạy thử nào được đề xuất.' });
    const statusKey = side === 'parent' ? 'parentStatus' : 'tutorStatus';
    if (sch[statusKey] !== 'Chờ phản hồi') {
      return res.status(409).json({ ok: false, error: 'Bạn đã phản hồi lịch này rồi.' });
    }
    const { decision, rejectReason, parentRiskAck, riskAck } = req.body || {};
    if (decision !== 'Đã xác nhận' && decision !== 'Từ chối') {
      return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    }
    const why = String(rejectReason || '').trim();
    if (decision === 'Từ chối' && !why) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nêu lý do không đồng ý để bên kia đề xuất lại.' });
    }
    const nowIso = new Date().toISOString();
    sch[statusKey] = decision;
    if (decision === 'Từ chối') sch.rejectReason = why;
    if (parentRiskAck || riskAck) {
      if (side === 'parent') sch.parentRiskAckAt = nowIso;
      else sch.tutorRiskAckAt = nowIso;
    }
    const actor = actorOf(req);
    const other = otherPartyAccountId(cls, side);
    const otherLink = side === 'parent' ? `/gia-su/lop/${cls.id}/day-thu` : `/phu-huynh/lop/${cls.id}/day-thu`;
    if (decision === 'Từ chối') {
      setClassStatus(cls, 'Đã mở thông tin', `${actor.roleLabel} không đồng ý lịch dạy thử: ${why}`);
      notifyAccount(other, {
        title: `${actor.roleLabel} không đồng ý lịch dạy thử lớp ${cls.code}`,
        actor: actor.name,
        actionRequired: `Lý do: ${why}. Vui lòng trao đổi và đề xuất lịch mới.`,
        linkTo: otherLink,
      });
    } else if (isConfirmedSide(sch.parentStatus) && isConfirmedSide(sch.tutorStatus)) {
      for (const acc of [cls.parentId, tutorAccountId(cls.assignedTutorId)]) {
        notifyAccount(acc, {
          title: `Lịch dạy thử lớp ${cls.code} đã được xác lập: ${sch.date} ${sch.time}`,
          actor: 'Hệ thống',
          actionRequired: 'Chuẩn bị buổi dạy thử theo lịch đã thống nhất',
          linkTo: acc === cls.parentId ? `/phu-huynh/lop/${cls.id}/day-thu` : `/gia-su/lop/${cls.id}/day-thu`,
        });
      }
    }
    audit(actor.name, actor.roleLabel, `Phản hồi lịch dạy thử: ${decision}`, cls.code, why || `${sch.date} ${sch.time}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.4 HĐ8: gia sư ghi kết quả buổi dạy thử (chỉ khi lịch đã được hai bên xác nhận) */
  app.post('/api/classes/:id/trial-logs', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (partyOf(req, cls) !== 'tutor') return res.status(403).json({ ok: false, error: 'Bạn không phải gia sư của lớp này.' });
    const sch = currentTrialSchedule(cls.id);
    const blocked = trialLogBlockReason(cls.status, sch);
    if (!sch || blocked) return res.status(409).json({ ok: false, error: blocked });
    const { durationMinutes, content, tutorComment, completed } = req.body || {};
    if (!String(content || '').trim()) return res.status(400).json({ ok: false, error: 'Vui lòng nhập nội dung đã dạy.' });
    const log: TrialLog = {
      id: newId('log'),
      classId: cls.id,
      sessionDate: sch.date,
      durationMinutes: Math.max(0, Number(durationMinutes) || 60),
      content: String(content).slice(0, 2000),
      tutorComment: String(tutorComment || '').slice(0, 2000),
      completed: Boolean(completed),
      sessionType: 'Dạy thử',
      parentConfirmation: 'Chờ xác nhận',
      createdAt: new Date().toISOString(),
    };
    db.state.trialLogs = [log, ...db.state.trialLogs];
    if (log.completed) {
      notifyAccount(cls.parentId, {
        title: `Gia sư đã cập nhật kết quả dạy thử lớp ${cls.code}`,
        actor: actorOf(req).name,
        actionRequired: 'Xác nhận tiếp tục học chính thức hoặc không tiếp tục',
        linkTo: `/lop/${cls.id}/xac-nhan`,
      });
    }
    audit(actorOf(req).name, 'Gia sư', 'Ghi nhật ký dạy thử', cls.code, `${log.sessionDate} · ${log.durationMinutes} phút · ${log.completed ? 'hoàn thành' : 'chưa hoàn thành'}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.4 HĐ13–HĐ14: lịch học chính thức (một bên đề xuất, bên kia đồng ý) */
  app.post('/api/classes/:id/official-schedule', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (cls.status !== 'Dạy chính thức') {
      return res.status(409).json({ ok: false, error: 'Chỉ tạo lịch chính thức khi lớp đã chuyển sang dạy chính thức.' });
    }
    const { startDate, slots, mode, location, note } = req.body || {};
    const todayYmd = new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(startDate || '')) || startDate < todayYmd) {
      return res.status(400).json({ ok: false, error: 'Ngày bắt đầu không hợp lệ.' });
    }
    const cleanSlots: OfficialScheduleSlot[] = Array.isArray(slots)
      ? slots
          .map((s: Record<string, unknown>) => ({ weekday: Number(s.weekday), start: String(s.start || ''), end: String(s.end || '') }))
          .filter((s) => s.weekday >= 1 && s.weekday <= 7 && /^\d{2}:\d{2}$/.test(s.start) && /^\d{2}:\d{2}$/.test(s.end) && s.end > s.start)
      : [];
    if (!cleanSlots.length || cleanSlots.length !== (Array.isArray(slots) ? slots.length : 0)) {
      return res.status(400).json({ ok: false, error: 'Khung giờ học không hợp lệ (cần thứ 1–7, giờ kết thúc sau giờ bắt đầu).' });
    }
    const list = (db.state.officialSchedules ||= []);
    for (const s of list) if (s.classId === cls.id && s.status === 'Chờ xác nhận') s.status = 'Đã thay thế';
    const nowIso = new Date().toISOString();
    const sched: OfficialSchedule = {
      id: newId('osch'),
      classId: cls.id,
      version: list.filter((s) => s.classId === cls.id).length + 1,
      startDate: String(startDate),
      slots: cleanSlots,
      sessionsPerWeek: cleanSlots.length,
      mode: mode === 'Trực tuyến' ? 'Trực tuyến' : 'Trực tiếp',
      location: String(location || '').slice(0, 300),
      note: note ? String(note).slice(0, 500) : undefined,
      proposedByRole: side,
      proposedAt: nowIso,
      parentAgreedAt: side === 'parent' ? nowIso : undefined,
      tutorAgreedAt: side === 'tutor' ? nowIso : undefined,
      status: 'Chờ xác nhận',
    };
    db.state.officialSchedules = [sched, ...list];
    const actor = actorOf(req);
    notifyAccount(otherPartyAccountId(cls, side), {
      title: `${actor.roleLabel} đề xuất lịch học chính thức lớp ${cls.code}`,
      actor: actor.name,
      actionRequired: 'Xem và đồng ý hoặc từ chối lịch học chính thức',
      linkTo: side === 'tutor' ? `/phu-huynh/lop/${cls.id}/day-thu` : `/gia-su/lop/${cls.id}/day-thu`,
    });
    audit(actor.name, actor.roleLabel, 'Đề xuất lịch học chính thức', cls.code, `Từ ${sched.startDate}, ${sched.sessionsPerWeek} buổi/tuần`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/official-schedules/:id/respond', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const sched = (db.state.officialSchedules || []).find((s) => s.id === req.params.id);
    const cls = sched && db.state.classes.find((c) => c.id === sched.classId);
    if (!sched || !cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lịch học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (sched.status !== 'Chờ xác nhận' || sched.proposedByRole === side) {
      return res.status(409).json({ ok: false, error: 'Lịch này không chờ bạn xác nhận.' });
    }
    const { decision, reason } = req.body || {};
    const actor = actorOf(req);
    const nowIso = new Date().toISOString();
    if (decision === 'agree') {
      if (side === 'parent') sched.parentAgreedAt = nowIso;
      else sched.tutorAgreedAt = nowIso;
      for (const s of db.state.officialSchedules || []) {
        if (s.classId === cls.id && s.status === 'Đã chốt') s.status = 'Đã thay thế';
      }
      sched.status = 'Đã chốt';
      const dayLabel = (d: number) => (d === 7 ? 'CN' : `T${d + 1}`);
      cls.sessionsPerWeek = sched.sessionsPerWeek;
      cls.scheduleText = sched.slots.map((s) => `${dayLabel(s.weekday)} ${s.start}–${s.end}`).join(', ');
      for (const acc of [cls.parentId, tutorAccountId(cls.assignedTutorId)]) {
        notifyAccount(acc, {
          title: `Lịch học chính thức lớp ${cls.code} đã được lưu`,
          actor: 'Hệ thống',
          actionRequired: `Bắt đầu từ ${sched.startDate}: ${cls.scheduleText}`,
          linkTo: acc === cls.parentId ? `/phu-huynh/lop/${cls.id}/day-thu` : `/gia-su/lop/${cls.id}/day-thu`,
        });
      }
    } else if (decision === 'reject') {
      const why = String(reason || '').trim();
      if (!why) return res.status(400).json({ ok: false, error: 'Vui lòng nêu lý do không đồng ý.' });
      sched.status = 'Bị từ chối';
      sched.rejectReason = why;
      notifyAccount(otherPartyAccountId(cls, side), {
        title: `${actor.roleLabel} chưa đồng ý lịch học chính thức lớp ${cls.code}`,
        actor: actor.name,
        actionRequired: `Lý do: ${why}. Vui lòng đề xuất lịch khác.`,
        linkTo: side === 'parent' ? `/gia-su/lop/${cls.id}/day-thu` : `/phu-huynh/lop/${cls.id}/day-thu`,
      });
    } else {
      return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    }
    audit(actor.name, actor.roleLabel, `Phản hồi lịch chính thức: ${decision === 'agree' ? 'Đồng ý' : 'Từ chối'}`, cls.code, String(reason || ''));
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.4 HĐ15: nhật ký buổi học chính thức + phụ huynh xác nhận */
  app.post('/api/classes/:id/lesson-logs', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (partyOf(req, cls) !== 'tutor') return res.status(403).json({ ok: false, error: 'Bạn không phải gia sư của lớp này.' });
    if (cls.status !== 'Dạy chính thức') return res.status(409).json({ ok: false, error: 'Lớp chưa ở trạng thái dạy chính thức.' });
    if (!(db.state.officialSchedules || []).some((s) => s.classId === cls.id && s.status === 'Đã chốt')) {
      return res.status(409).json({ ok: false, error: 'Cần chốt lịch học chính thức trước khi ghi nhật ký buổi học.' });
    }
    const { sessionDate, durationMinutes, content, tutorComment, completed } = req.body || {};
    if (!String(content || '').trim()) return res.status(400).json({ ok: false, error: 'Vui lòng nhập nội dung buổi học.' });
    const log: TrialLog = {
      id: newId('lesson'),
      classId: cls.id,
      sessionDate: String(sessionDate || new Date().toISOString().slice(0, 10)),
      durationMinutes: Math.max(0, Number(durationMinutes) || 90),
      content: String(content).slice(0, 2000),
      tutorComment: String(tutorComment || '').slice(0, 2000),
      completed: completed === undefined ? true : Boolean(completed),
      sessionType: 'Chính thức',
      parentConfirmation: 'Chờ xác nhận',
      createdAt: new Date().toISOString(),
    };
    db.state.trialLogs = [log, ...db.state.trialLogs];
    notifyAccount(cls.parentId, {
      title: `Nhật ký buổi học ${log.sessionDate} lớp ${cls.code}`,
      actor: actorOf(req).name,
      actionRequired: 'Xác nhận buổi học hoặc phản hồi nếu có vấn đề',
      linkTo: `/phu-huynh/lop/${cls.id}/day-thu`,
    });
    audit(actorOf(req).name, 'Gia sư', 'Ghi nhật ký buổi học chính thức', cls.code, `${log.sessionDate} · ${log.durationMinutes} phút`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/lesson-logs/:id/confirm', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const log = db.state.trialLogs.find((l) => l.id === req.params.id);
    const cls = log && db.state.classes.find((c) => c.id === log.classId);
    if (!log || !cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy nhật ký buổi học.' });
    if (partyOf(req, cls) !== 'parent') return res.status(403).json({ ok: false, error: 'Bạn không phải phụ huynh của lớp này.' });
    if (log.parentConfirmation && log.parentConfirmation !== 'Chờ xác nhận') {
      return res.status(409).json({ ok: false, error: 'Buổi học này đã được xác nhận.' });
    }
    const { decision, feedback, escalate } = req.body || {};
    const text = String(feedback || '').trim();
    if (decision === 'issue' && !text) return res.status(400).json({ ok: false, error: 'Vui lòng mô tả vấn đề phát sinh.' });
    if (decision !== 'confirm' && decision !== 'issue') return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    log.parentConfirmation = decision === 'confirm' ? 'Đã xác nhận' : 'Có phản hồi';
    log.parentFeedback = text || undefined;
    log.confirmedAt = new Date().toISOString();
    const actor = actorOf(req);
    if (decision === 'issue') {
      notifyAccount(tutorAccountId(cls.assignedTutorId), {
        title: `Phụ huynh phản hồi về buổi học ${log.sessionDate} lớp ${cls.code}`,
        actor: actor.name,
        actionRequired: text,
        linkTo: `/gia-su/lop/${cls.id}/day-thu`,
      });
      if (escalate) {
        const nowIso = new Date().toISOString();
        db.state.disputes = [
          {
            id: newId('dsp'),
            classId: cls.id,
            classCode: cls.code,
            reporterRole: 'parent',
            reporterName: actor.name,
            reporterAccountId: actor.id,
            category: 'Vấn đề trong quá trình học',
            caseType: 'Trong quá trình học',
            description: `Buổi ${log.sessionDate}: ${text}`,
            evidenceFiles: [],
            status: 'Đang mở',
            createdAt: nowIso,
            timeline: [{ at: nowIso, actor: actor.name, label: 'Mở hồ sơ từ phản hồi buổi học' }],
          },
          ...db.state.disputes,
        ];
        notifyAdmins({
          title: `Phản hồi buổi học lớp ${cls.code} cần xử lý`,
          actor: actor.name,
          actionRequired: 'Đánh giá phản hồi và hướng xử lý',
          linkTo: '/quan-tri/khieu-nai',
        });
      }
    }
    audit(actor.name, 'Phụ huynh', `Xác nhận buổi học: ${log.parentConfirmation}`, cls.code, text || log.sessionDate);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/transactions/:id/refund-request', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    const tx = db.state.transactions.find((t) => t.id === req.params.id);
    if (!tx || !tutor || tx.tutorId !== tutor.id) return res.status(404).json({ ok: false, error: 'Không tìm thấy giao dịch.' });
    if (tx.status !== 'Thành công' || tx.escrowStatus !== 'Đang ký quỹ') {
      return res.status(409).json({ ok: false, error: 'Giao dịch không còn ở trạng thái có thể yêu cầu hoàn phí.' });
    }
    const cls = db.state.classes.find((item) => item.id === tx.classId);
    if (!cls || currentPlacementTransaction(cls)?.id !== tx.id ||
        !['Đã mở thông tin', 'Chờ dạy thử', 'Chờ xử lý'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Giao dịch không thuộc lượt nhận lớp hiện tại.' });
    }
    const blocked = refundBlockReason(cls, db.state.trialSchedules);
    if (blocked) return res.status(409).json({ ok: false, error: blocked });
    const reason = String(req.body?.reason || '').trim();
    if (!reason) return res.status(400).json({ ok: false, error: 'Vui lòng nêu lý do yêu cầu hoàn phí.' });
    const nowIso = new Date().toISOString();
    tx.status = 'Đang hoàn tiền';
    tx.refundStatus = 'Đang xem xét';
    tx.refundReason = reason;
    setClassStatus(cls, 'Chờ xử lý', 'Gia sư yêu cầu hoàn phí, chờ quản trị viên đối soát');
    tx.refundTimeline = [...(tx.refundTimeline || []), { time: nowIso, label: 'Gia sư gửi yêu cầu hoàn tiền' }];
    notifyAdmins({
      title: `Yêu cầu hoàn tiền giao dịch ${tx.receiptCode}`,
      actor: tx.tutorName,
      actionRequired: 'Đối soát điều kiện hoàn phí',
      linkTo: '/quan-tri/giao-dich',
    });
    audit(tx.tutorName, 'Gia sư', 'Yêu cầu hoàn phí', tx.receiptCode, reason);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* --------------------------------------------------------------------------
   * 2.2.4 HĐ9–HĐ22: xác nhận sau dạy thử, phân loại lý do, mở hồ sơ xử lý
   * ------------------------------------------------------------------------ */
  app.post('/api/classes/:id/post-trial-confirm', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (!['Chờ dạy thử', 'Chờ xử lý'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Lớp không ở giai đoạn xác nhận sau dạy thử.' });
    }
    if (!hasCompletedTrial(cls, db.state.trialLogs)) {
      return res.status(409).json({ ok: false, error: 'Gia sư chưa cập nhật kết quả buổi dạy thử.' });
    }
    const mine = side === 'parent' ? cls.parentConfirmation : cls.tutorConfirmation;
    if (mine.submitted) return res.status(409).json({ ok: false, error: 'Bạn đã gửi xác nhận cho lớp này.' });

    const payload = req.body || {};
    const decision = payload.decision;
    if (decision !== 'Tiếp tục' && decision !== 'Không tiếp tục') {
      return res.status(400).json({ ok: false, error: 'Vui lòng chọn Tiếp tục hoặc Không tiếp tục.' });
    }
    const actor = actorOf(req);
    const nowIso = new Date().toISOString();
    const sideData: SideConfirmation = { submitted: true, decision, submittedAt: nowIso };
    let requiresEvidence = false;

    if (decision === 'Không tiếp tục') {
      const reason = String(payload.reason || '').trim();
      const otherText = String(payload.otherReasonText || '').trim();
      if (!reason && !otherText) {
        return res.status(400).json({ ok: false, error: 'Vui lòng chọn hoặc nhập lý do không tiếp tục (HĐ17).' });
      }
      const options = side === 'parent' ? db.state.config.parentRejectReasons : db.state.config.tutorRejectReasons;
      const { category, involvesOtherParty } = categorizeReason(reason || otherText, options);
      const evidenceFileIds: string[] = Array.isArray(payload.evidenceFileIds)
        ? payload.evidenceFileIds.filter((id: unknown) => {
            const f = typeof id === 'string' ? db.getFile(id) : undefined;
            return f && f.meta.classId === cls.id && f.meta.ownerAccountId === actor.id;
          })
        : [];
      const evidenceNote = String(payload.evidenceNote || '').trim();
      requiresEvidence = involvesOtherParty && !evidenceNote && evidenceFileIds.length === 0;
      Object.assign(sideData, {
        reason: reason || 'Lý do khác',
        otherReasonText: otherText || undefined,
        involvesOtherParty,
        reasonCategory: category,
        evidenceNote: evidenceNote || undefined,
        evidenceFileIds,
        evidenceFileName: evidenceFileIds.map((id) => db.getFile(id)?.meta.fileName).filter(Boolean).join(', ') || undefined,
      });
    }
    if (side === 'parent') cls.parentConfirmation = sideData;
    else cls.tutorConfirmation = sideData;

    const other = side === 'parent' ? cls.tutorConfirmation : cls.parentConfirmation;
    const otherAcc = otherPartyAccountId(cls, side);

    if (decision === 'Không tiếp tục') {
      // HĐ16 + HĐ22: ghi nhận "Chờ xử lý", mở (hoặc bổ sung vào) hồ sơ xử lý
      setClassStatus(cls, 'Chờ xử lý', `${actor.roleLabel} không tiếp tục sau dạy thử (${sideData.reasonCategory})`);
      const evidenceDeadline = requiresEvidence ? hoursFromNowIso(cfg(db.state.config, 'evidenceDeadlineHours')) : undefined;
      const description = [
        `${actor.roleLabel}: ${sideData.reason}${sideData.otherReasonText ? ` — ${sideData.otherReasonText}` : ''}`,
        sideData.evidenceNote ? `Mô tả: ${sideData.evidenceNote}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      let dispute = db.state.disputes.find((d) => d.id === cls.caseId);
      if (!dispute) {
        dispute = {
          id: newId('dsp'),
          classId: cls.id,
          classCode: cls.code,
          reporterRole: side,
          reporterName: actor.name,
          reporterAccountId: actor.id,
          category: sideData.reasonCategory || 'Lý do khác',
          caseType: 'Sau dạy thử',
          reasonCategory: sideData.reasonCategory,
          description,
          evidenceFiles: sideData.evidenceFileName ? sideData.evidenceFileName.split(', ') : [],
          evidenceFileIds: sideData.evidenceFileIds,
          status: requiresEvidence ? 'Cần bổ sung thông tin' : 'Đang mở',
          requiresEvidence,
          evidenceDeadline,
          createdAt: nowIso,
          timeline: [{ at: nowIso, actor: actor.name, label: `Mở hồ sơ: ${sideData.reasonCategory}` }],
        };
        db.state.disputes = [dispute, ...db.state.disputes];
        cls.caseId = dispute.id;
      } else {
        dispute.description = `${dispute.description}\n${description}`;
        dispute.evidenceFileIds = [...(dispute.evidenceFileIds || []), ...(sideData.evidenceFileIds || [])];
        dispute.timeline = [...(dispute.timeline || []), { at: nowIso, actor: actor.name, label: `Bổ sung ý kiến: ${sideData.reasonCategory}` }];
        if (requiresEvidence) {
          dispute.status = 'Cần bổ sung thông tin';
          dispute.requiresEvidence = true;
          dispute.evidenceDeadline = evidenceDeadline;
        }
      }
      if (requiresEvidence) {
        dispute.adminRequestNote = `Lý do liên quan đến bên còn lại. Vui lòng gửi minh chứng (ảnh tin nhắn, lịch sử trao đổi, ghi chú buổi học, biên nhận) hoặc mô tả chi tiết trước ${new Date(evidenceDeadline!).toLocaleString('vi-VN')}.`;
        notifyAccount(actor.id, {
          title: `Cần bổ sung minh chứng cho lớp ${cls.code}`,
          actor: 'Hệ thống',
          actionRequired: dispute.adminRequestNote,
          deadlineText: `Còn ${cfg(db.state.config, 'evidenceDeadlineHours')} giờ`,
          linkTo: '/khieu-nai',
        });
      }
      notifyAdmins({
        title: `Lớp ${cls.code} không tiếp tục sau dạy thử`,
        actor: actor.name,
        actionRequired: `Nhóm lý do: ${sideData.reasonCategory}. Đánh giá hồ sơ và kết luận.`,
        linkTo: '/quan-tri/sau-day-thu',
      });
      notifyAccount(otherAcc, {
        title: `${actor.roleLabel} không tiếp tục lớp ${cls.code}`,
        actor: actor.name,
        actionRequired: other.submitted ? 'Hồ sơ đang được QTV xử lý' : 'Vui lòng gửi xác nhận/ý kiến của bạn sau dạy thử',
        linkTo: `/lop/${cls.id}/xac-nhan`,
      });
    } else if (other.submitted && other.decision === 'Tiếp tục') {
      const tx = currentPlacementTransaction(cls);
      if (tx?.status === 'Đang hoàn tiền') {
        audit(actor.name, actor.roleLabel, 'Xác nhận tiếp tục', cls.code, 'Đợi quản trị viên xử lý yêu cầu hoàn phí.');
        db.persistState();
        broadcastWs({ type: 'state:updated' });
        return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
      }
      // HĐ11 → HĐ12: cả hai đồng ý
      cls.officialStartedAt = nowIso;
      setClassStatus(cls, 'Dạy chính thức', 'Hai bên đồng ý tiếp tục sau dạy thử');
      if (tx) {
        tx.escrowStatus = 'Đã giải ngân';
        tx.refundEligible = false;
        tx.refundTimeline = [...(tx.refundTimeline || []), { time: nowIso, label: 'Lớp chính thức, giải ngân phí ký quỹ' }];
      }
      applyReputation(cls.parentId, 1, 20, 'Hoàn tất dạy thử, lớp chuyển chính thức', cls.id);
      applyReputation(tutorAccountId(cls.assignedTutorId), 2, 50, 'Hoàn tất dạy thử, lớp chuyển chính thức', cls.id);
      for (const acc of [cls.parentId, tutorAccountId(cls.assignedTutorId)]) {
        notifyAccount(acc, {
          title: `Lớp ${cls.code} chuyển sang dạy chính thức`,
          actor: 'Hệ thống',
          actionRequired: 'Thống nhất và lưu lịch học chính thức',
          linkTo: acc === cls.parentId ? `/phu-huynh/lop/${cls.id}/day-thu` : `/gia-su/lop/${cls.id}/day-thu`,
        });
      }
    } else if (!other.submitted) {
      notifyAccount(otherAcc, {
        title: `${actor.roleLabel} đã xác nhận tiếp tục lớp ${cls.code}`,
        actor: actor.name,
        actionRequired: 'Vui lòng gửi xác nhận của bạn sau dạy thử',
        linkTo: `/lop/${cls.id}/xac-nhan`,
      });
    } else {
      // Bên kia đã từ chối trước: ghi ý kiến vào hồ sơ đang mở
      const dispute = db.state.disputes.find((d) => d.id === cls.caseId);
      if (dispute) {
        dispute.timeline = [...(dispute.timeline || []), { at: nowIso, actor: actor.name, label: `${actor.roleLabel} muốn tiếp tục lớp` }];
      }
    }
    audit(actor.name, actor.roleLabel, `Xác nhận sau dạy thử: ${decision}`, cls.code, sideData.reasonCategory ? `${sideData.reasonCategory}: ${sideData.reason}` : 'Đồng ý tiếp tục');
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, requiresEvidence, state: buildViewerState(req.sessionClaims) });
  });

  const canReadNotification = (notice: (typeof db.state.notifications)[number], claims: SessionClaims) =>
    notice.targetRole === claims.role && (notice.targetAccountId === claims.sub || (claims.role === 'admin' && !notice.targetAccountId));

  app.post('/api/notifications/read', requireAuth(), (req: AuthedRequest, res) => {
    const { notiId } = req.body || {};
    const notice = db.state.notifications.find((item) =>
      item.id === notiId && canReadNotification(item, req.sessionClaims!)
    );
    if (!notice) return res.status(404).json({ ok: false, error: 'Không tìm thấy thông báo của bạn.' });
    notice.read = true;
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/notifications/read-all', requireAuth(), (req: AuthedRequest, res) => {
    for (const notice of db.state.notifications) {
      if (canReadNotification(notice, req.sessionClaims!)) notice.read = true;
    }
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/messages', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, content, attachmentName, attachmentUrl } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (!partyOf(req, cls)) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    const isUnlocked =
      Boolean(cls.unlockedAt) ||
      ['Đã mở thông tin', 'Chờ dạy thử', 'Dạy chính thức', 'Chờ xử lý', 'Đã kết thúc'].includes(cls.status);
    if (!isUnlocked) {
      return res.status(403).json({
        ok: false,
        error: 'Kênh tin nhắn chỉ mở sau khi lớp hoàn tất thanh toán phí nhận lớp.',
      });
    }

    const cleanContent = typeof content === 'string' ? content.trim() : '';
    if (!cleanContent && !attachmentName) {
      return res.status(400).json({ ok: false, error: 'Nội dung tin nhắn không được trống.' });
    }

    let safeAttachmentUrl: string | undefined;
    if (typeof attachmentUrl === 'string' && attachmentUrl) {
      const parsed = parseBase64DataUrl(attachmentUrl, 3 * 1024 * 1024);
      if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error });
      safeAttachmentUrl = attachmentUrl;
    }

    const senderRole = req.sessionClaims!.role === 'tutor' ? 'tutor' : 'parent';
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    const senderName = acc?.fullName || (senderRole === 'tutor' ? 'Gia sư' : 'Phụ huynh');
    const nowIso = new Date().toISOString();

    const policyWarning = detectContactViolation(cleanContent) || undefined;

    const msg: ClassMessage = {
      id: `msg-${Date.now()}-${crypto.randomInt(100, 999)}`,
      classId: cls.id,
      senderRole,
      senderName,
      content: cleanContent,
      createdAt: nowIso,
      attachmentName: typeof attachmentName === 'string' ? attachmentName : undefined,
      attachmentUrl: safeAttachmentUrl,
      readBy: [senderRole],
      policyWarning,
    };

    db.state.messages.push(msg);
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: senderName,
        actorRole: senderRole === 'tutor' ? 'Gia sư' : 'Phụ huynh',
        action: 'Gửi tin nhắn trong lớp (POL30)',
        target: cls.code,
        detail: `Tin nhắn dài ${cleanContent.length} ký tự${attachmentName ? ` · đính kèm ${attachmentName}` : ''}.`,
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];

    notifyAccount(otherPartyAccountId(cls, senderRole),
      {
        title: `Tin nhắn mới trong lớp ${cls.code} từ ${senderName}`,
        actor: senderName,
        actionRequired: 'Xem và phản hồi trong khung tin nhắn lớp',
        linkTo: `/lop/${cls.id}/tin-nhan`,
      }
    );

    db.persistState();
    broadcastWs({ type: 'chat:message', message: msg }, cls.id);

    return res.status(201).json({
      ok: true,
      message: msg,
      state: buildViewerState(req.sessionClaims),
    });
  });

  app.post('/api/messages/:classId/read', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const readerRole = req.sessionClaims!.role === 'tutor' ? 'tutor' : 'parent';
    const classId = req.params.classId;
    let changed = false;
    db.state.messages = db.state.messages.map((m) => {
      if (m.classId !== classId) return m;
      const existing = m.readBy || [];
      if (existing.includes(readerRole)) return m;
      changed = true;
      return { ...m, readBy: [...existing, readerRole] };
    });
    if (changed) {
      db.persistState();
      broadcastWs({ type: 'chat:read', classId, readerRole }, classId);
    }
    return res.json({ ok: true });
  });

  function checkedEvidence(input: unknown, classId: string, owner: string): string[] | null {
    if (input === undefined) return [];
    if (!Array.isArray(input) || !input.every(id => {
      const meta = typeof id === 'string' ? db.getFile(id)?.meta : undefined;
      return meta?.purpose === 'evidence' && meta.classId === classId && meta.ownerAccountId === owner;
    })) return null;
    return [...new Set<string>(input)];
  }

  app.post('/api/disputes', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, category, description, evidenceFiles, evidenceFileIds, caseType } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn không thuộc lớp học này.' });
    if (!String(description || '').trim()) return res.status(400).json({ ok: false, error: 'Vui lòng mô tả sự việc.' });
    const actor = actorOf(req);
    const nowIso = new Date().toISOString();
    const ids = checkedEvidence(evidenceFileIds, cls.id, req.sessionClaims!.sub);
    if (!ids) return res.status(400).json({ok:false,error:'Minh chứng không thuộc tài khoản hoặc lớp này.'});
    const proposedTrial = req.body.proposedTrial;
    if (proposedTrial !== undefined) {
      if (side !== 'parent') return res.status(403).json({ok:false,error:'Chỉ phụ huynh được đề xuất lịch.'});
      const stamp = typeof proposedTrial === 'string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(proposedTrial)
        ? Date.parse(proposedTrial + ':00+07:00') : NaN;
      if (!Number.isFinite(stamp) || stamp <= Date.now() || new Date(stamp+7*3600000).toISOString().slice(0,16)!==proposedTrial ||
          !cls.assignedTutorId || !['Đã mở thông tin','Chờ dạy thử','Chờ xử lý'].includes(cls.status))
        return res.status(400).json({ok:false,error:'Chọn lịch tương lai cho lớp đang chờ dạy thử hoặc bỏ trống lịch.'});
    }
    const types = ['Sau dạy thử', 'Trong quá trình học', 'Thanh toán', 'Khác'];
    db.state.disputes = [
      {
        id: newId('dsp'),
        classId: cls.id,
        classCode: cls.code,
        reporterRole: side,
        reporterName: actor.name,
        proposedTrial,
        placementTutorId: cls.assignedTutorId ?? null,
        reporterAccountId: actor.id,
        category: String(category || 'Khác'),
        caseType: types.includes(caseType) ? caseType : cls.status === 'Dạy chính thức' ? 'Trong quá trình học' : 'Khác',
        description: String(description).slice(0, 4000),
        evidenceFiles: [
          ...ids.map((id) => db.getFile(id)!.meta.fileName),
        ],
        evidenceFileIds: ids,
        status: 'Đang mở',
        createdAt: nowIso,
        timeline: [{ at: nowIso, actor: actor.name, label: proposedTrial ? 'Gửi khiếu nại và đề xuất lịch ' + proposedTrial : 'Gửi khiếu nại' }],
      },
      ...db.state.disputes,
    ];
    notifyAdmins({
      title: `Khiếu nại mới từ ${actor.name} (${cls.code})`,
      actor: actor.name,
      actionRequired: 'Đánh giá minh chứng và kết luận',
      linkTo: '/quan-tri/khieu-nai',
    });
    notifyAccount(otherPartyAccountId(cls, side), {
      title: `Lớp ${cls.code} có khiếu nại mới`,
      actor: 'Hệ thống',
      actionRequired: 'QTV có thể liên hệ để xác minh. Bạn có thể bổ sung thông tin tại mục Khiếu nại.',
      linkTo: '/khieu-nai',
    });
    audit(actor.name, actor.roleLabel, 'Gửi khiếu nại', cls.code, String(category || ''));
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.4 HĐ21: gửi minh chứng / mô tả bổ sung */
  app.post('/api/disputes/:id/supplement', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const d = db.state.disputes.find((x) => x.id === req.params.id);
    const cls = d && db.state.classes.find((c) => c.id === d.classId);
    if (!d || !cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ.' });
    if (d.reporterAccountId !== req.sessionClaims!.sub && (!partyOf(req, cls) ||
        (req.sessionClaims!.role === 'tutor' && d.placementTutorId !== undefined && d.placementTutorId !== cls.assignedTutorId))) {
      return res.status(403).json({ ok: false, error: 'Bạn không thuộc hồ sơ này.' });
    }
    if (d.status === 'Đã giải quyết') return res.status(409).json({ ok: false, error: 'Hồ sơ đã được kết luận.' });
    const { note, fileName, evidenceFileIds } = req.body || {};
    const ids = checkedEvidence(evidenceFileIds, cls.id, req.sessionClaims!.sub);
    if (!ids) return res.status(400).json({ok:false,error:'Minh chứng không thuộc tài khoản hoặc lớp này.'});
    if (!String(note || '').trim() && !ids.length) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập mô tả hoặc đính kèm minh chứng.' });
    }
    const actor = actorOf(req);
    const nowIso = new Date().toISOString();
    d.status = 'Đang mở';
    d.supplementNote = [d.supplementNote, String(note || '').trim()].filter(Boolean).join('\n');
    d.evidenceFileIds = [...(d.evidenceFileIds || []), ...ids];
    d.evidenceFiles = [
      ...d.evidenceFiles,
      ...ids.map((id) => db.getFile(id)!.meta.fileName),
    ];
    d.timeline = [...(d.timeline || []), { at: nowIso, actor: actor.name, label: `Bổ sung minh chứng (${ids.length} tệp)` }];
    notifyAdmins({
      title: `Hồ sơ ${d.classCode} đã được bổ sung minh chứng`,
      actor: actor.name,
      actionRequired: 'Đánh giá tính xác thực và kết luận',
      linkTo: d.caseType === 'Sau dạy thử' ? '/quan-tri/sau-day-thu' : '/quan-tri/khieu-nai',
    });
    audit(actor.name, actor.roleLabel, 'Bổ sung minh chứng', d.classCode, String(note || ''));
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.4 HĐ29–HĐ30: đánh giá theo giai đoạn, cập nhật điểm uy tín tự động */
  app.post('/api/reviews', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, rating, comment, stage } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const side = partyOf(req, cls);
    if (!side) return res.status(403).json({ ok: false, error: 'Bạn chỉ có thể đánh giá lớp mà mình tham gia.' });
    const stars = Number(rating);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ ok: false, error: 'Số sao phải từ 1 đến 5.' });
    }
    const allowed = reviewStages(cls, db.state.trialLogs);
    if (stage !== undefined && !allowed.includes(stage)) {
      return res.status(409).json({ ok: false, error: 'Lớp chưa đủ điều kiện đánh giá ở giai đoạn đã chọn.' });
    }
    const chosen = (stage ?? allowed.at(-1)) as ReviewRecord['stage'];
    if (!chosen) return res.status(409).json({ ok: false, error: 'Lớp chưa đến giai đoạn được đánh giá.' });

    const actor = actorOf(req);
    if (db.state.reviews.some((r) => r.classId === cls.id && r.fromAccountId === actor.id && r.stage === chosen)) {
      return res.status(409).json({ ok: false, error: `Bạn đã đánh giá giai đoạn "${chosen}" của lớp này.` });
    }
    const tutor = db.state.tutors.find((t) => t.id === cls.assignedTutorId);
    const targetAccountId = side === 'parent' ? tutor?.userId : cls.parentId;
    if (!targetAccountId) return res.status(409).json({ ok: false, error: 'Lớp chưa có bên còn lại để đánh giá.' });
    const review: ReviewRecord = {
      id: newId('rev'),
      classId: cls.id,
      classTitle: `${cls.subject} ${cls.grade} — ${cls.district}`,
      fromRole: side,
      fromName: actor.name,
      fromAccountId: actor.id,
      targetTutorId: side === 'parent' ? tutor?.id : undefined,
      targetAccountId,
      targetName: side === 'parent' ? tutor?.fullName || 'Gia sư' : cls.parentName,
      rating: stars,
      comment: String(comment || '').slice(0, 2000),
      createdAt: new Date().toISOString(),
      stage: chosen,
    };
    db.state.reviews = [review, ...db.state.reviews];
    if (tutor && side === 'parent') {
      const ratings = db.state.reviews.filter((r) => r.targetTutorId === tutor.id).map((r) => r.rating);
      tutor.avgRating = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100;
    }
    applyReputation(targetAccountId, ratingToReputationDelta(stars), 0, `Nhận đánh giá ${stars} sao (${chosen})`, cls.id);
    applyReputation(actor.id, 0, 10, `Gửi đánh giá ${chosen}`, cls.id);
    notifyAccount(targetAccountId, {
      title: `Bạn nhận đánh giá ${stars} sao cho lớp ${cls.code}`,
      actor: actor.name,
      actionRequired: 'Xem chi tiết đánh giá và điểm uy tín',
      linkTo: '/danh-gia',
    });
    audit(actor.name, actor.roleLabel, 'Gửi đánh giá', cls.code, `${stars} sao · ${chosen}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * ADMIN WORKFLOWS
   * ======================================================================== */
  /* 2.2.1 HĐ8–HĐ13: QTV phê duyệt / yêu cầu sửa / từ chối / chặn vi phạm */
  app.post('/api/admin/classes/:id/moderate', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { reason, restrictionLevel } = req.body || {};
    let action: string = req.body?.action;
    if (action === 'Cảnh báo tài khoản') action = 'Chặn vi phạm'; // tương thích giao diện cũ
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.status === 'Đã hủy') {
      return res.status(409).json({ ok: false, error: 'Bài đăng đã đóng và không thể kiểm duyệt.' });
    }
    if (cls.moderationStatus !== 'Chờ duyệt') {
      return res.status(409).json({ ok: false, error: `Bài đăng đang ở trạng thái "${cls.moderationStatus}", không cần duyệt.` });
    }
    if (!['Đã duyệt', 'Yêu cầu sửa', 'Từ chối', 'Chặn vi phạm'].includes(action)) {
      return res.status(400).json({ ok: false, error: 'Hành động kiểm duyệt không hợp lệ.' });
    }
    const why = String(reason || '').trim();
    if (action !== 'Đã duyệt' && !why) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập lý do để gửi cho phụ huynh.' });
    }
    const admin = actorOf(req);
    const nowIso = new Date().toISOString();
    const historyAction = (action === 'Đã duyệt' ? 'Phê duyệt' : action) as PostModerationEvent['action'];
    cls.moderationHistory = [
      ...(cls.moderationHistory || []),
      { revision: cls.revision || 1, at: nowIso, actor: admin.name, action: historyAction, reason: why || undefined },
    ];

    if (action === 'Đã duyệt') {
      // HĐ10 + HĐ12: công khai và mở cửa sổ ứng tuyển tính từ lúc duyệt
      cls.moderationStatus = 'Đã duyệt';
      cls.moderationReason = undefined;
      cls.approvedAt = nowIso;
      cls.applicationOpenAt = nowIso;
      cls.applicationDeadline = hoursFromNowIso(cfg(db.state.config, 'applicationWindowHours'));
      setClassStatus(cls, 'Đang tuyển', 'Bài đăng được duyệt, mở cửa sổ ứng tuyển');
      notifyAccount(cls.parentId, {
        title: `Bài đăng ${cls.code} đã được duyệt và công khai`,
        actor: admin.name,
        actionRequired: `Nhận hồ sơ ứng tuyển đến ${new Date(cls.applicationDeadline).toLocaleString('vi-VN')} (tối đa ${cls.maxApplicants || 5} ứng viên)`,
        linkTo: `/phu-huynh/bai-dang/${cls.id}`,
      });
    } else if (action === 'Yêu cầu sửa') {
      // HĐ11: phụ huynh nhận lý do, sửa và gửi lại
      cls.moderationStatus = 'Yêu cầu sửa';
      cls.moderationReason = why;
      notifyAccount(cls.parentId, {
        title: `Bài đăng ${cls.code} cần chỉnh sửa`,
        actor: admin.name,
        actionRequired: `Lý do: ${why}. Vui lòng cập nhật và gửi lại.`,
        linkTo: `/phu-huynh/bai-dang/${cls.id}`,
      });
    } else if (action === 'Từ chối') {
      cls.moderationStatus = 'Từ chối';
      cls.moderationReason = why;
      cls.cancelReason = why;
      setClassStatus(cls, 'Đã hủy', `Bài đăng bị từ chối: ${why}`);
      notifyAccount(cls.parentId, {
        title: `Bài đăng ${cls.code} bị từ chối`,
        actor: admin.name,
        actionRequired: `Lý do: ${why}`,
        linkTo: `/phu-huynh/bai-dang/${cls.id}`,
      });
    } else {
      // HĐ13: chặn bài + chặn/hạn chế tài khoản vi phạm, ghi hồ sơ vi phạm
      const level: AccountRestriction = ['Cảnh báo', 'Tạm hạn chế', 'Chặn'].includes(restrictionLevel) ? restrictionLevel : 'Chặn';
      cls.moderationStatus = 'Bị chặn';
      cls.moderationReason = why;
      cls.cancelReason = why;
      setClassStatus(cls, 'Đã hủy', `Bài đăng vi phạm: ${why}`);
      const acc = db.state.accounts.find((a) => a.id === cls.parentId);
      if (acc) {
        acc.restriction = level;
        acc.restrictionReason = why;
        acc.violations = [{ id: newId('vio'), date: nowIso, note: `Bài ${cls.code}: ${why}`, level }, ...acc.violations];
        applyReputation(acc.id, level === 'Chặn' ? -20 : level === 'Tạm hạn chế' ? -10 : -5, 0, `Vi phạm nội quy đăng bài (${cls.code})`, cls.id);
      }
      notifyAccount(cls.parentId, {
        title: `Bài đăng ${cls.code} bị chặn do vi phạm`,
        actor: admin.name,
        actionRequired: `Lý do: ${why}. Tài khoản: ${level}.`,
        linkTo: '/cai-dat',
      });
    }
    audit(admin.name, 'Quản trị viên', `Kiểm duyệt bài: ${action}`, cls.code, why || 'Đạt chuẩn POL01/POL02.');
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* 2.2.2 HĐ7–HĐ10: QTV thẩm định hồ sơ gia sư */
  app.post('/api/admin/tutors/:id/ocr-review', requireAuth(['admin']), async (req: AuthedRequest, res) => {
    const { action, note } = req.body || {};
    const tutor = db.state.tutors.find((t) => t.id === req.params.id);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    if (!canReviewIdentity(tutor)) {
      return res.status(409).json({ ok: false, error: `Hồ sơ đang ở trạng thái "${tutor.ocrStatus}", không chờ thẩm định.` });
    }
    if (!['Đã xác minh', 'Cần bổ sung', 'Từ chối'].includes(action)) {
      return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    }
    const review = req.body?.review;
    const error = manualCheck(tutor, review, action === 'Đã xác minh');
    if (error) return res.status(400).json({ok:false,error});
    const why = action === 'Đã xác minh' ? 'Quản trị viên đã kiểm tra ảnh căn cước.' : String(note || '').trim();
    if (why.length > 500 || /(?:\d[\s.-]*){9}/.test(why)) {
      return res.status(400).json({ok:false,error:'Lý do tối đa 500 ký tự. Không nhập số định danh.'});
    }
    const detail = reviewLabels.map((field,i) =>
      (i === 2 ? field + ' (chỉ phần hiển thị)' : field) + ' — ' + review.checks[i]).join(' · ');
    const record = 'Đối chiếu thủ công · ' + detail + ' · ' + why;
    if (action !== 'Đã xác minh' && !why) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập lý do để gia sư chỉnh sửa.' });
    }
    if (action === 'Đã xác minh') {
      const version = reviewVersion(tutor);
      const status = tutor.ocrStatus;
      const front = await resolveCccdImage(tutor.frontImageUrl, tutor.id, (db.state.config.maxUploadMb || 5) * 1024 * 1024);
      if (!front.ok) return res.status(422).json({ ok: false, error: front.error });
      if (!db.state.tutors.includes(tutor) || reviewVersion(tutor) !== version || tutor.ocrStatus !== status) {
        return res.status(409).json({ ok: false, error: 'Hồ sơ vừa thay đổi. Hãy tải lại và đối chiếu lại ảnh.' });
      }
      const check = manualCheck(tutor, review, true);
      if (check) return res.status(400).json({ ok: false, error: check });
      const missing = checkTutorCompleteness(tutor);
      if (missing.length) {
        return res.status(409).json({ ok: false, error: `Hồ sơ còn thiếu: ${missing.join(', ')}. Hãy chọn "Cần bổ sung".` });
      }
    }
    const admin = actorOf(req);
    const nowIso = new Date().toISOString();
    tutor.ocrStatus = action;
    tutor.ocrNote = why || 'Hồ sơ đã được Quản trị viên thẩm định và xác minh.';
    if (action === 'Đã xác minh') {
      tutor.verifiedAt = nowIso;
      tutor.verifiedBy = admin.name;
      tutor.rejectionReason = undefined;
      pushTutorHistory(tutor, 'QTV phê duyệt', admin.name, 'Đã xác minh', record);
    } else if (action === 'Từ chối') {
      tutor.rejectionReason = why;
      pushTutorHistory(tutor, 'QTV từ chối', admin.name, 'Từ chối', record);
    } else {
      pushTutorHistory(tutor, 'QTV yêu cầu bổ sung', admin.name, 'Cần bổ sung', record);
    }
    audit(admin.name, 'Quản trị viên', `Thẩm định hồ sơ gia sư: ${action}`, tutor.id,
      'QTV ' + admin.id + ' · Lần nộp ' + (tutor.submissionNo || 0) + ' · ' + (tutor.ocrExtractedAt || 'Không có mốc OCR') + ' · ' + record);
    notifyAccount(tutor.userId, {
      title: `Kết quả thẩm định hồ sơ: ${tutor.ocrStatus}`,
      actor: admin.name,
      actionRequired:
        action === 'Đã xác minh'
          ? 'Hồ sơ đã được xác minh, bạn có thể ứng tuyển các lớp đang mở'
          : `Lý do: ${why}. Vui lòng chỉnh sửa hồ sơ và nộp lại.`,
      linkTo: action === 'Đã xác minh' ? '/lop-hoc' : '/gia-su/xac-minh',
    });
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  let scanning = false;
  app.post('/api/admin/tutors/:id/scan-id', requireAuth(['admin']), async (req: AuthedRequest, res) => {
    const tutor = db.state.tutors.find(t => t.id === req.params.id);
    if (!tutor?.frontImageUrl?.startsWith('/api/files/')) return res.status(422).json({ok:false,error:'Chưa có ảnh mặt trước lưu trong hồ sơ.'});
    if (!['Chờ thẩm định','Chuyển kiểm duyệt thủ công','Cần bổ sung','Chờ xử lý'].includes(tutor.ocrStatus)) {
      return res.status(409).json({ok:false,error:'Hồ sơ đã được xử lý.'});
    }
    if (scanning) return res.status(429).json({ok:false,error:'Đang quét hồ sơ khác. Vui lòng thử lại sau.'});
    const {frontImageUrl, submissionNo, ocrStatus, fullName} = tutor;
    const actor = actorOf(req);
    scanning = true;
    try {
      audit(actor.name, actor.roleLabel, 'Quét OCR căn cước', tutor.id, 'Đọc ảnh mặt trước trên máy chủ TikTeach');
      db.persistState();
      const file = await resolveCccdImage(frontImageUrl, tutor.id, 5*1024*1024);
      if (!file.ok) return res.status(422).json({ok:false,error:file.error});
      const {readLocalId} = await import('./server/local-id');
      const result = await readLocalId(file.parsed);
      if (!result || !(result.fullName || result.idNumber || result.dateOfBirth)) {
        return res.status(422).json({ok:false,error:'Chưa đọc được dữ liệu. Kiểm tra ảnh hoặc đối chiếu thủ công.'});
      }
      if (!db.state.tutors.includes(tutor) || tutor.frontImageUrl !== frontImageUrl || tutor.submissionNo !== submissionNo ||
          tutor.ocrStatus !== ocrStatus || tutor.fullName !== fullName) return res.status(409).json({ok:false,error:'Hồ sơ đã thay đổi. Hãy tải lại.'});
      const declared = (key:string) => tutor.ocrFields.find(f=>f.field===key)?.declared || NOT_DECLARED;
      const dob = declared('Ngày sinh');
      const num = result.idNumber ? maskCccdNumber(result.idNumber) : NOT_READ;
      tutor.ocrFields = [
        {field:'Họ và tên', declared:fullName, extracted:result.fullName || NOT_READ, matched:!!result.fullName && fullName.trim().toUpperCase() === result.fullName.toUpperCase()},
        {field:'Ngày sinh', declared:dob, extracted:result.dateOfBirth || NOT_READ, matched:!!result.dateOfBirth && normalizeOcrDate(dob)===result.dateOfBirth},
        {field:'Số định danh', declared:declared('Số định danh'), extracted:num, matched:false},
      ];
      if (result.idNumber) tutor.maskedCccd = num;
      tutor.ocrExtractedAt = new Date().toISOString();
      tutor.ocrConfidenceNote = 'OCR cục bộ • Kiểm tra dấu tiếng Việt và đối chiếu số định danh trên ảnh trước khi duyệt.';
      pushTutorHistory(tutor, 'OCR', actor.name, tutor.ocrStatus, 'Đọc ảnh cục bộ, chờ đối chiếu');
      db.persistState();
      broadcastWs({type:'state:updated'});
      return res.json({ok:true,state:buildViewerState(req.sessionClaims)});
    } catch {
      return res.status(502).json({ok:false,error:'Không đọc được ảnh trên máy chủ. Hãy thử lại hoặc duyệt thủ công.'});
    } finally { scanning = false; }
  });

  app.post('/api/admin/tutors/:id/view-id-image', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const tutor = db.state.tutors.find((t) => t.id === req.params.id);
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: actorOf(req).name,
        actorRole: 'Quản trị viên',
        action: 'Mở ảnh căn cước đối chiếu (POL30)',
        target: tutor ? `${tutor.fullName} (${tutor.maskedCccd})` : req.params.id,
        detail: 'Ghi nhận lượt truy cập xem ảnh căn cước phục vụ kiểm duyệt.',
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* --------------------------------------------------------------------------
   * 2.2.4 HĐ23–HĐ28: QTV kết luận hồ sơ sau dạy thử
   *  - hướng xử lý lớp: hủy / kết thúc sau dạy thử / mở lại tìm GS khác / tiếp tục chính thức
   *  - giao dịch: hoàn 100% / hoàn một phần / giữ phí
   *  - bên có lỗi: cảnh báo / hạn chế / chặn + ghi vi phạm + trừ uy tín
   *  - thông báo kết quả cho cả hai bên
   * ------------------------------------------------------------------------ */
  app.post('/api/admin/classes/:id/settle', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp.' });
    if (cls.status !== 'Chờ xử lý') {
      return res.status(409).json({ ok: false, error: 'Lớp không ở trạng thái chờ xử lý.' });
    }
    const outcomes: SettlementOutcome[] = ['Hoàn tiền', 'Không hoàn tiền', 'Hủy lớp', 'Mở lại lớp', 'Kết thúc sau dạy thử', 'Tiếp tục dạy chính thức'];
    const outcome = body.outcome as SettlementOutcome;
    if (!outcomes.includes(outcome)) return res.status(400).json({ ok: false, error: 'Hướng xử lý không hợp lệ.' });
    if (outcome === 'Tiếp tục dạy chính thức' &&
        (!cls.assignedTutorId || !cls.unlockedAt || !cls.parentConfirmation.submitted ||
        cls.parentConfirmation.decision !== 'Tiếp tục' || !cls.tutorConfirmation.submitted ||
        cls.tutorConfirmation.decision !== 'Tiếp tục')) {
      return res.status(409).json({ ok: false, error: 'Cần cả phụ huynh và gia sư xác nhận tiếp tục sau dạy thử.' });
    }
    const note = String(body.note || '').trim();
    if (!note) return res.status(400).json({ ok: false, error: 'Vui lòng ghi biên bản xử lý.' });
    const refundModes: RefundMode[] = ['Hoàn 100%', 'Hoàn một phần', 'Giữ phí', 'Không áp dụng'];
    const refundMode: RefundMode =
      outcome === 'Hoàn tiền'
        ? 'Hoàn 100%'
        : outcome === 'Không hoàn tiền'
        ? 'Giữ phí'
        : outcome === 'Tiếp tục dạy chính thức'
        ? 'Không áp dụng'
        : refundModes.includes(body.refundMode)
        ? body.refundMode
        : 'Hoàn 100%';
    const atFault: 'parent' | 'tutor' | 'none' = ['parent', 'tutor'].includes(body.atFault) ? body.atFault : 'none';
    const penaltyLevel: AccountRestriction | undefined = ['Cảnh báo', 'Tạm hạn chế', 'Chặn'].includes(body.penaltyLevel)
      ? body.penaltyLevel
      : undefined;
    const tx = currentPlacementTransaction(cls);
    if (tx && refundMode === 'Không áp dụng' && outcome !== 'Tiếp tục dạy chính thức') {
      return res.status(400).json({ ok: false, error: 'Cần quyết định xử lý khoản phí đang ký quỹ.' });
    }
    let refundAmount = 0;
    if (refundMode === 'Hoàn 100%') refundAmount = tx?.amount || 0;
    if (refundMode === 'Hoàn một phần') {
      refundAmount = Math.round(Number(body.refundAmount) || 0);
      if (!tx || refundAmount <= 0 || refundAmount >= tx.amount) {
        return res.status(400).json({ ok: false, error: 'Số tiền hoàn một phần phải lớn hơn 0 và nhỏ hơn số đã thanh toán.' });
      }
    }

    const blocked = refundAmount > 0 && refundBlockReason(cls, db.state.trialSchedules, tx);
    if (blocked) return res.status(409).json({ ok: false, error: blocked });
    const admin = actorOf(req);
    const nowIso = new Date().toISOString();
    const tutorAcc = tutorAccountId(cls.assignedTutorId);

    if (refundAmount > 0 && !tx?.gatewayTxnId?.startsWith('SBX-')) {
      return res.status(409).json({ ok: false, error: 'Chưa có kết quả hoàn tiền từ cổng thanh toán để ghi nhận.' });
    }

    // HĐ26: xử lý giao dịch
    if (tx && refundMode !== 'Không áp dụng') {
      if (refundAmount > 0) {
        tx.status = 'Đã hoàn tiền';
        tx.refundStatus = 'Đã hoàn tiền';
        tx.escrowStatus = 'Đã hoàn';
        tx.refundedAmount = refundAmount;
        tx.refundTimeline = [
          ...(tx.refundTimeline || []),
          {
            time: nowIso,
            label: `${refundMode === 'Hoàn 100%' ? 'Hoàn 100%' : `Hoàn ${refundAmount.toLocaleString('vi-VN')} đ`} — lệnh hoàn qua cổng sandbox`,
          },
        ];
      } else {
        tx.status = 'Thành công';
        tx.refundStatus = 'Từ chối hoàn tiền';
        tx.escrowStatus = 'Giữ lại theo chính sách';
        tx.refundTimeline = [...(tx.refundTimeline || []), { time: nowIso, label: `Giữ phí theo chính sách: ${note}` }];
      }
      tx.refundEligible = false;
    } else if (tx && outcome === 'Tiếp tục dạy chính thức') {
      tx.status = 'Thành công';
      tx.escrowStatus = 'Đã giải ngân';
      tx.refundEligible = false;
      if (tx.refundStatus === 'Đang xem xét') tx.refundStatus = 'Từ chối hoàn tiền';
      tx.refundTimeline = [...(tx.refundTimeline || []), { time: nowIso, label: 'Lớp tiếp tục chính thức, giải ngân phí' }];
    }

    // HĐ25: trạng thái lớp
    if (outcome === 'Mở lại lớp') {
      const prevTutor = cls.assignedTutorId;
      for (const a of db.state.applications) {
        if (a.classId !== cls.id) continue;
        if (a.tutorId === prevTutor) a.status = 'Không được chọn';
        else if (a.status === 'Không được chọn') a.status = 'Đã nộp';
      }
      cls.assignedTutorId = undefined;
      cls.unlockedAt = undefined;
      cls.selectedTutorIds = [];
      cls.activeOfferId = undefined;
      cls.paymentDeadline = undefined;
      // The previous case remains in history and is closed below.
      cls.parentConfirmation = { submitted: false };
      cls.tutorConfirmation = { submitted: false };
      cls.applicationOpenAt = nowIso;
      cls.applicationDeadline = hoursFromNowIso(cfg(db.state.config, 'applicationWindowHours'));
      for (const s of db.state.trialSchedules) if (s.classId === cls.id) s.superseded = true;
      const hasCandidates = db.state.applications.some((a) => a.classId === cls.id && a.status === 'Đã nộp');
      setClassStatus(cls, hasCandidates ? 'Đã ứng tuyển' : 'Đang tuyển', `QTV mở lại lớp, hỗ trợ tìm gia sư khác: ${note}`);
    } else if (outcome === 'Tiếp tục dạy chính thức') {
      cls.officialStartedAt = nowIso;
      setClassStatus(cls, 'Dạy chính thức', `QTV kết luận tiếp tục: ${note}`);
    } else if (outcome === 'Hủy lớp') {
      cls.cancelReason = note;
      setClassStatus(cls, 'Đã hủy', `QTV hủy lớp: ${note}`);
    } else {
      cls.cancelReason = note;
      setClassStatus(cls, 'Kết thúc sau dạy thử', `QTV kết luận: ${note}`);
    }

    // HĐ27 + HĐ30: vi phạm và điểm uy tín
    const faultAccountId = atFault === 'parent' ? cls.parentId : atFault === 'tutor' ? tutorAcc : undefined;
    const innocentAccountId = atFault === 'parent' ? tutorAcc : atFault === 'tutor' ? cls.parentId : undefined;
    if (faultAccountId) {
      const acc = db.state.accounts.find((a) => a.id === faultAccountId);
      if (acc) {
        const level = penaltyLevel || 'Cảnh báo';
        acc.violations = [{ id: newId('vio'), date: nowIso, note: `Lớp ${cls.code}: ${note}`, level }, ...acc.violations];
        if (penaltyLevel) {
          acc.restriction = penaltyLevel;
          acc.restrictionReason = note;
          const tutor = getTutorForAccount(acc.id);
          if (tutor) tutor.restriction = penaltyLevel;
        }
        applyReputation(acc.id, penaltyLevel === 'Chặn' ? -20 : penaltyLevel === 'Tạm hạn chế' ? -10 : -5, 0, `Vi phạm sau dạy thử (${cls.code})`, cls.id);
      }
      applyReputation(innocentAccountId, 1, 10, `Hợp tác cung cấp thông tin xử lý (${cls.code})`, cls.id);
    }

    cls.settlementDecision = {
      outcome,
      note,
      decidedBy: admin.name,
      decidedAt: nowIso,
      refundMode,
      refundAmount,
      atFault,
      penaltyLevel,
      authenticity: body.authenticity ? String(body.authenticity) : undefined,
    };

    // HĐ22–HĐ23: đóng hồ sơ xử lý
    for (const d of db.state.disputes) {
      if (d.classId !== cls.id || d.status === 'Đã giải quyết' || (d.id !== cls.caseId && d.caseType !== 'Sau dạy thử')) continue;
      d.status = 'Đã giải quyết';
      d.resolution = {
        verdict: `${outcome} · ${refundMode}${refundAmount ? ` (${refundAmount.toLocaleString('vi-VN')} đ)` : ''} · ${note}`,
        authenticity: String(body.authenticity || 'Đã đối chiếu hồ sơ lớp'),
        decidedBy: admin.name,
        decidedAt: nowIso,
      };
      d.timeline = [...(d.timeline || []), { at: nowIso, actor: admin.name, label: `Kết luận: ${outcome}` }];
    }
    if (outcome === 'Mở lại lớp') cls.caseId = undefined;

    // HĐ28: thông báo kết quả cho hai bên, mời đánh giá (HĐ29)
    const summary = `${outcome} · ${refundMode}${refundAmount ? ` ${refundAmount.toLocaleString('vi-VN')} đ` : ''}${faultAccountId ? ` · Ghi nhận lỗi: ${atFault === 'parent' ? 'phụ huynh' : 'gia sư'}` : ''}`;
    for (const acc of [cls.parentId, tutorAcc]) {
      notifyAccount(acc, {
        title: `Kết quả xử lý lớp ${cls.code}: ${outcome}`,
        actor: admin.name,
        actionRequired: `${summary}. ${note}${['Đã hủy', 'Kết thúc sau dạy thử'].includes(cls.status) ? ' Bạn có thể gửi đánh giá về lớp.' : ''}`,
        linkTo: '/danh-gia',
      });
    }
    audit(admin.name, 'Quản trị viên', `Kết luận sau dạy thử: ${outcome}`, cls.code, `${summary}. ${note}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/disputes/:id/resolve', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { authenticity, verdict, requestMoreInfo } = req.body || {};
    const d = db.state.disputes.find((x) => x.id === req.params.id);
    if (!d) return res.status(404).json({ ok: false, error: 'Không tìm thấy khiếu nại.' });
    const admin = actorOf(req);
    const nowIso = new Date().toISOString();
    const cls = db.state.classes.find((c) => c.id === d.classId);
    const parties = [cls?.parentId, tutorAccountId(cls?.assignedTutorId), d.reporterAccountId];
    if (requestMoreInfo) {
      // HĐ20: QTV yêu cầu bổ sung minh chứng
      const note = String(requestMoreInfo).trim();
      d.status = 'Cần bổ sung thông tin';
      d.adminRequestNote = note;
      d.requiresEvidence = true;
      d.evidenceDeadline = hoursFromNowIso(cfg(db.state.config, 'evidenceDeadlineHours'));
      d.timeline = [...(d.timeline || []), { at: nowIso, actor: admin.name, label: `Yêu cầu bổ sung: ${note}` }];
      for (const acc of new Set(parties)) {
        notifyAccount(acc, {
          title: `QTV yêu cầu bổ sung minh chứng (${d.classCode})`,
          actor: admin.name,
          actionRequired: note,
          deadlineText: `Còn ${cfg(db.state.config, 'evidenceDeadlineHours')} giờ`,
          linkTo: '/khieu-nai',
        });
      }
    } else {
      if (!String(verdict || '').trim()) return res.status(400).json({ ok: false, error: 'Vui lòng nhập kết luận.' });
      d.status = 'Đã giải quyết';
      d.resolution = {
        authenticity: String(authenticity || ''),
        verdict: String(verdict),
        decidedBy: admin.name,
        decidedAt: nowIso,
      };
      d.timeline = [...(d.timeline || []), { at: nowIso, actor: admin.name, label: 'Kết luận khiếu nại' }];
      for (const acc of new Set(parties)) {
        notifyAccount(acc, {
          title: `Kết luận khiếu nại lớp ${d.classCode}`,
          actor: admin.name,
          actionRequired: `${authenticity || ''}: ${verdict}`,
          linkTo: '/khieu-nai',
        });
      }
    }
    audit(admin.name, 'Quản trị viên', requestMoreInfo ? 'Yêu cầu bổ sung minh chứng' : 'Kết luận khiếu nại', d.classCode, `${authenticity || ''}: ${verdict || requestMoreInfo}`);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/accounts/:id/restriction', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { restriction, reason, reputationDelta } = req.body || {};
    const acc = db.state.accounts.find((a) => a.id === req.params.id);
    if (!acc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản.' });
    if (!['Bình thường', 'Cảnh báo', 'Tạm hạn chế', 'Chặn'].includes(restriction)) {
      return res.status(400).json({ ok: false, error: 'Mức hạn chế không hợp lệ.' });
    }
    const why = String(reason || '').trim();
    if (restriction !== 'Bình thường' && !why) return res.status(400).json({ ok: false, error: 'Vui lòng nhập lý do.' });
    const admin = actorOf(req);
    const nowIso = new Date().toISOString();
    acc.restriction = restriction;
    acc.restrictionReason = restriction === 'Bình thường' ? undefined : why;
    if (restriction !== 'Bình thường') {
      acc.violations = [{ id: newId('vio'), date: nowIso, note: why, level: String(restriction) }, ...acc.violations];
    }
    const tutor = getTutorForAccount(acc.id);
    if (tutor) tutor.restriction = restriction;
    applyReputation(acc.id, Number(reputationDelta) || 0, 0, `QTV điều chỉnh: ${why || restriction}`);
    notifyAccount(acc.id, {
      title: `Trạng thái tài khoản: ${restriction}`,
      actor: admin.name,
      actionRequired: why || 'Tài khoản đã trở lại bình thường',
      linkTo: '/cai-dat',
    });
    audit(admin.name, 'Quản trị viên', `Cập nhật hạn chế tài khoản: ${restriction}`, acc.id, why);
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.put('/api/admin/config', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const incoming = (req.body || {}) as Partial<SystemConfig>;
    const next: SystemConfig = { ...db.state.config, ...incoming };
    const errors: string[] = [];
    if (!Number.isSafeInteger(next.placementFee) || next.placementFee < 0) errors.push('Phí tối thiểu không hợp lệ');
    const rate = Number(next.placementFeeRate ?? MIN_PLACEMENT_FEE_RATE);
    if (!(rate >= MIN_PLACEMENT_FEE_RATE && rate <= MAX_PLACEMENT_FEE_RATE)) errors.push('Tỷ lệ phí nhận lớp phải trong khoảng 30–35% (BR01)');
    const maxApp = Number(next.maxApplicants ?? 5);
    if (!Number.isInteger(maxApp) || maxApp < 1 || maxApp > 5) errors.push('Số ứng viên tối đa phải từ 1 đến 5 (BR03)');
    const w = Number(next.rankWeightMatch ?? 0.7);
    if (!(w >= 0 && w <= 1)) errors.push('Trọng số xếp hạng phải trong khoảng 0–1');
    for (const key of ['paymentDeadlineHours', 'maxUploadMb'] as const) {
      if (!(Number(next[key]) > 0)) errors.push(`${key} phải lớn hơn 0`);
    }
    for (const key of ['applicationWindowHours', 'offerResponseHours', 'evidenceDeadlineHours'] as const) {
      const v = next[key];
      if (v !== undefined && (!Number.isInteger(Number(v)) || Number(v) < 1)) {
        errors.push(`${key} phải là số nguyên giờ ≥ 1`);
      }
    }
    if (errors.length) return res.status(400).json({ ok: false, error: errors.join('; ') });
    db.state.config = { ...next, placementFeeRate: rate };
    const admin = actorOf(req);
    audit(
      admin.name,
      'Quản trị viên',
      'Cập nhật cấu hình tham số hệ thống',
      'SystemConfig',
      `Tỷ lệ phí ${formatPlacementRate(rate)} (tối thiểu ${next.placementFee} đ) · Tối đa ${maxApp} ứng viên · Hạn TT ${next.paymentDeadlineHours}h · Mốc dạy thử 14 ngày`
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * VITE DEV MIDDLEWARE / PRODUCTION STATIC DIST
   * ======================================================================== */
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/ws') return next();
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not built');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TikTeach đang chạy — mở trình duyệt: http://localhost:${PORT}`);
  });
}

// Tắt server: ghi nốt dữ liệu/tệp đang chờ rồi mới thoát
let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] Nhận ${signal}, đang ghi nốt dữ liệu...`);
    db.close().finally(() => process.exit(0));
  });
}

startServer().catch((err) => {
  console.error('Failed to start TikTeach server:', err);
  process.exit(1);
});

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
  setSessionCookie,
  signSessionToken,
  validatePasswordComplexity,
  verifyPassword,
} from './server/auth';
import { TikTeachServerDb } from './server/db';
import {
  extractCccdWithGemini,
  maskCccdNumber,
  normalizeVietnameseName,
  parseBase64DataUrl,
} from './server/ocr';
import { createPaymentIntentRecord, PaymentMethod } from './server/payments';
import {
  AccountRestriction,
  AppNotification,
  ClassMessage,
  ClassPosting,
  SystemConfig,
  UserRole,
} from './src/types/tikteach';
import { daysBetween, detectContactViolation } from './src/utils/format';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const otpMailConfigured = () => Boolean(process.env.RESEND_API_KEY?.trim() && process.env.MAIL_FROM?.trim());
const otpUnavailable = 'Dịch vụ gửi mã qua email chưa sẵn sàng. Vui lòng thử lại sau.';

async function sendAccountOtp(email: string, code: string, subject: string) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM?.trim(),
      to: [email],
      subject,
      text: `Mã TikTeach của bạn là ${code}. Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu mã, hãy bỏ qua email này.`,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Email API HTTP ${response.status}`);
}

function queueAccountOtp(email: string, code: string, subject: string) {
  if (!otpMailConfigured()) return;
  void sendAccountOtp(email, code, subject).catch(error => {
    console.error('[OTP email]', error instanceof Error ? error.name : 'MailError');
  });
}


const db = new TikTeachServerDb();

interface AuthedRequest extends Request {
  sessionClaims?: SessionClaims | null;
  authViaCookie?: boolean;
}

function attachSession(req: AuthedRequest, _res: Response, next: NextFunction) {
  const { claims, viaCookie } = extractSessionFromRequest(req);
  req.sessionClaims = claims;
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
    if (account.restriction === 'Tạm hạn chế' || account.restriction === 'Chặn') {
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

function buildViewerState(claims?: SessionClaims | null) {
  const role: UserRole = claims?.role || 'guest';
  const tutor = claims?.sub ? getTutorForAccount(claims.sub) : undefined;
  return db.sanitizeStateForViewer({
    role,
    accountId: claims?.sub,
    tutorId: tutor?.id,
  });
}

function pushNotification(
  targetRole: Exclude<UserRole, 'guest'>,
  partial: Omit<AppNotification, 'id' | 'targetRole' | 'read' | 'createdAt' | 'channelsDelivered'>,
  broadcastFn: (payload: unknown) => void
) {
  const targetAccounts = db.state.accounts.filter((a) => a.role === targetRole);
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
  broadcastFn({ type: 'notification:new', notification: noti });
  return noti;
}

async function startServer() {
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

  app.use(express.json({ limit: '15mb' }));
  app.use(attachSession);
  app.use('/api', csrfGuard);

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
      (a) => a.email.toLowerCase() === cleanEmail && a.role === role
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
      (a) => a.phone === cleanPhone && a.email.toLowerCase() !== cleanEmail
    );
    if (phoneUsedByOtherPerson) {
      return res.status(409).json({
        ok: false,
        error: 'Số điện thoại này đã được liên kết với một tài khoản khác.',
      });
    }

    const peerAccount = db.state.accounts.find(
      (a) => a.email.toLowerCase() === cleanEmail && (a.role === 'parent' || a.role === 'tutor')
    );

    const nowIso = new Date().toISOString();
    if (!otpMailConfigured()) return res.status(503).json({ ok: false, error: otpUnavailable });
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
        avatarUrl: db.state.tutors[0]?.avatarUrl || '',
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
    queueAccountOtp(cleanEmail, verifyOtp.code, "Xác thực email TikTeach");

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
    const legacyKey = `verify:${acc.email.toLowerCase()}`;
    const key = db.secrets.otps[scopedKey] ? scopedKey : legacyKey;
    const otp = db.secrets.otps[key];
    if (!otp || otp.expiresAt < Date.now()) {
      return res.status(400).json({
        ok: false,
        error: 'Mã xác thực email đã hết hạn. Vui lòng yêu cầu gửi mã mới.',
      });
    }
    if (otp.attempts >= 5) {
      delete db.secrets.otps[key];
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

    delete db.secrets.otps[key];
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
    if (!otpMailConfigured()) return res.status(503).json({ ok: false, error: otpUnavailable });
    const verifyOtp = createOtpCode(acc.email, 'verify-email');
    db.secrets.otps[`verify:${acc.role}:${acc.email.toLowerCase()}`] = verifyOtp;
    queueAccountOtp(acc.email, verifyOtp.code, "Xác thực email TikTeach");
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
      (a) => a.email.toLowerCase() === clean || a.phone === rawTrimmed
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
      (a) => a.email.toLowerCase() === currentAcc.email.toLowerCase() && a.role === targetRole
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
      (a) => a.email.toLowerCase() === currentAcc.email.toLowerCase() && a.role === targetRole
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
        avatarUrl: db.state.tutors[0]?.avatarUrl || '',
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
      passwordHash: currentSecret ? currentSecret.passwordHash : hashPassword('TikTeach2026'),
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

  app.post('/api/auth/forgot-password', (req, res) => {
    const cleanEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const requestedRole = req.body?.role;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập email hợp lệ.' });
    }
    if (!otpMailConfigured()) return res.status(503).json({ ok: false, error: otpUnavailable });
    const message = 'Nếu email thuộc tài khoản TikTeach, hệ thống sẽ gửi mã có hiệu lực trong 15 phút. Hãy kiểm tra cả thư rác.';
    const matched = db.state.accounts.find(
      (a) =>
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
    queueAccountOtp(cleanEmail, otp.code, "Đặt lại mật khẩu TikTeach");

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
    const legacyKey = `reset:${cleanEmail}`;
    const key = db.secrets.otps[scopedKey]
      ? scopedKey
      : db.secrets.otps[`reset:any:${cleanEmail}`]
      ? `reset:any:${cleanEmail}`
      : legacyKey;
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
  app.post('/api/classes', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const parentAcc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    if (!parentAcc) return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản phụ huynh.' });

    const {
      subject,
      grade,
      district,
      mode,
      scheduleText,
      sessionsPerWeek,
      feePerSession,
      requirements,
      studentNote,
    } = req.body || {};

    if (!subject || !grade || !district || !scheduleText || !requirements) {
      return res.status(400).json({ ok: false, error: 'Thiếu thông tin bắt buộc của lớp học.' });
    }
    const leakMsg = detectContactViolation(String(requirements)) || detectContactViolation(String(studentNote || ''));
    if (leakMsg) {
      return res.status(400).json({ ok: false, error: leakMsg });
    }

    const nowIso = new Date().toISOString();
    const nextNum = db.state.classes.length + 1;
    const newCls: ClassPosting = {
      id: `cls-${Date.now()}`,
      code: `TT-2026-${String(nextNum).padStart(2, '0')}`,
      parentId: parentAcc.id,
      parentName: parentAcc.fullName,
      subject: String(subject),
      grade: String(grade),
      district: String(district),
      mode: mode === 'Trực tuyến' ? 'Trực tuyến' : 'Trực tiếp',
      scheduleText: String(scheduleText),
      sessionsPerWeek: Number(sessionsPerWeek) || 2,
      feePerSession: Math.max(100000, Number(feePerSession) || 200000),
      requirements: String(requirements),
      studentNote: String(studentNote || ''),
      status: 'Đang tuyển',
      moderationStatus: 'Chờ duyệt',
      createdAt: nowIso,
      approvalDeadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      applicationDeadline: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
      selectedTutorIds: [],
      protectedParentPhoneRef: parentAcc.phone,
      parentConfirmation: { submitted: false },
      tutorConfirmation: { submitted: false },
    };

    db.state.classes = [newCls, ...db.state.classes];
    pushNotification(
      'admin',
      {
        title: `Bài đăng mới ${newCls.code} (${newCls.subject} ${newCls.grade}) cần duyệt`,
        actor: parentAcc.fullName,
        actionRequired: 'Kiểm duyệt nội dung trong 24 giờ',
        deadlineText: 'Còn 24 giờ',
        linkTo: '/quan-tri/bai-dang',
      },
      broadcastWs
    );
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: parentAcc.fullName,
        actorRole: 'Phụ huynh',
        action: 'Đăng bài tìm gia sư',
        target: `${newCls.code} (${newCls.subject} ${newCls.grade})`,
        detail: 'Chuyển vào hàng chờ kiểm duyệt 24 giờ.',
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });

    return res.status(201).json({
      ok: true,
      createdClass: newCls,
      state: buildViewerState(req.sessionClaims),
    });
  });

  app.patch('/api/classes/:id/resubmit', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu bài đăng này.' });
    }
    const { scheduleText, requirements } = req.body || {};
    if (typeof scheduleText === 'string') cls.scheduleText = scheduleText;
    if (typeof requirements === 'string') cls.requirements = requirements;
    cls.moderationStatus = 'Chờ duyệt';
    cls.moderationReason = undefined;
    cls.approvalDeadline = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: cls.parentName,
        actorRole: 'Phụ huynh',
        action: 'Sửa và gửi lại bài đăng',
        target: cls.code,
        detail: 'Gửi lại vào hàng chờ duyệt 24 giờ.',
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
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
    cls.status = 'Đã hủy';
    cls.cancelReason = String(req.body?.reason || 'Phụ huynh chủ động đóng bài.');
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: cls.parentName,
        actorRole: 'Phụ huynh',
        action: 'Đóng bài đăng',
        target: cls.code,
        detail: cls.cancelReason,
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/select-tutors', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu bài đăng này.' });
    }
    const orderedTutorIds = Array.isArray(req.body?.orderedTutorIds)
      ? (req.body.orderedTutorIds as string[])
      : [];
    if (orderedTutorIds.length === 0) {
      return res.status(400).json({ ok: false, error: 'Vui lòng chọn ít nhất 1 gia sư.' });
    }
    if (orderedTutorIds.length > 3) {
      return res.status(400).json({ ok: false, error: 'Chỉ chọn tối đa 3 gia sư cho mỗi lớp.' });
    }
    if (cls.assignedTutorId) {
      return res.status(409).json({ ok: false, error: 'Lớp này đã chốt gia sư và đang chờ thanh toán.' });
    }
    const primaryTutorId = orderedTutorIds[0];
    const tutorObj = db.state.tutors.find((t) => t.id === primaryTutorId);
    if (tutorObj?.isBusyElsewhere) {
      return res.status(409).json({
        ok: false,
        error: `${tutorObj.fullName} vừa nhận lớp khác và không còn khả dụng.`,
      });
    }

    const payDeadline = new Date(
      Date.now() + db.state.config.paymentDeadlineHours * 3600 * 1000
    ).toISOString();

    cls.selectedTutorIds = orderedTutorIds;
    cls.assignedTutorId = primaryTutorId;
    cls.status = 'Được chọn';
    cls.paymentDeadline = payDeadline;

    pushNotification(
      'tutor',
      {
        title: `Bạn được chọn ưu tiên số 1 cho lớp ${cls.code}`,
        actor: cls.parentName,
        actionRequired: `Thanh toán phí nhận lớp trong ${db.state.config.paymentDeadlineHours} giờ`,
        deadlineText: `Còn ${db.state.config.paymentDeadlineHours} giờ`,
        linkTo: `/gia-su/lop/${cls.id}/thanh-toan`,
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/trial-respond', requireAuth(['parent']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (cls.parentId !== req.sessionClaims!.sub) {
      return res.status(403).json({ ok: false, error: 'Bạn không sở hữu lớp này.' });
    }
    const { decision, rejectReason, parentRiskAck } = req.body || {};
    if (decision !== 'Đã xác nhận' && decision !== 'Từ chối') {
      return res.status(400).json({ ok: false, error: 'Quyết định không hợp lệ.' });
    }
    const nowIso = new Date().toISOString();
    db.state.trialSchedules = db.state.trialSchedules.map((s) =>
      s.classId === cls.id
        ? {
            ...s,
            parentStatus: decision,
            rejectReason: decision === 'Từ chối' ? String(rejectReason || '') : undefined,
            parentRiskAckAt: parentRiskAck ? nowIso : s.parentRiskAckAt,
          }
        : s
    );
    cls.status = decision === 'Đã xác nhận' ? 'Chờ dạy thử' : 'Đã mở thông tin';

    pushNotification(
      'tutor',
      {
        title:
          decision === 'Đã xác nhận'
            ? `Phụ huynh đã xác nhận lịch dạy thử (${cls.code})`
            : `Phụ huynh đề nghị đổi lịch dạy thử (${cls.code})`,
        actor: cls.parentName,
        actionRequired:
          decision === 'Đã xác nhận'
            ? 'Chuẩn bị buổi dạy thử và ghi nhật ký'
            : 'Đề xuất lịch mới',
        linkTo: `/gia-su/lop/${cls.id}/day-thu`,
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * TUTOR WORKFLOWS (PROFILE, REAL GEMINI OCR, APPLY, REAL VIETQR PAYMENT)
   * ======================================================================== */
  app.patch('/api/tutors/profile', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const patch = req.body || {};
    const allowedFields = [
      'university',
      'major',
      'studyYear',
      'homeDistrict',
      'subjects',
      'grades',
      'districts',
      'availability',
      'expectedFee',
      'bio',
      'credentials',
    ] as const;
    for (const key of allowedFields) {
      if (patch[key] !== undefined) {
        (tutor as unknown as Record<string, unknown>)[key] = patch[key];
      }
    }
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/ocr/verify', requireAuth(['tutor']), async (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { frontImage, backImage, declaredDob, declaredCccd } = req.body || {};
    const maxBytes = (db.state.config.maxUploadMb || 5) * 1024 * 1024;
    const parsedFront = parseBase64DataUrl(frontImage, maxBytes);
    if (!parsedFront.ok) {
      return res.status(400).json({ ok: false, error: parsedFront.error });
    }

    let parsedBack: ReturnType<typeof parseBase64DataUrl> | undefined;
    if (backImage) {
      parsedBack = parseBase64DataUrl(backImage, maxBytes);
      if (!parsedBack.ok) {
        return res.status(400).json({ ok: false, error: parsedBack.error });
      }
    }

    // Store real uploaded photos on tutor record for POL30 admin review
    tutor.frontImageUrl = frontImage;
    if (backImage) tutor.backImageUrl = backImage;
    tutor.ocrExtractedAt = new Date().toISOString();

    const extraction = await extractCccdWithGemini(
      parsedFront.data,
      parsedBack?.ok ? parsedBack.data : undefined
    );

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
    const declaredNameNorm = normalizeVietnameseName(tutor.fullName);
    const extractedNameNorm = normalizeVietnameseName(r.fullName);
    const nameMatched =
      Boolean(extractedNameNorm) &&
      (extractedNameNorm === declaredNameNorm ||
        extractedNameNorm.includes(declaredNameNorm) ||
        declaredNameNorm.includes(extractedNameNorm));

    const cleanDeclaredCccd =
      typeof declaredCccd === 'string' ? declaredCccd.replace(/\D/g, '') : '';
    const cccdMatched =
      r.idNumber.length >= 9 &&
      (!cleanDeclaredCccd || cleanDeclaredCccd === r.idNumber);

    const dobMatched =
      Boolean(r.dateOfBirth) &&
      (!declaredDob || String(declaredDob).trim() === r.dateOfBirth);

    const maskedExtracted = maskCccdNumber(r.idNumber || cleanDeclaredCccd);
    tutor.maskedCccd = maskedExtracted;
    tutor.ocrConfidenceNote = r.confidenceNote;
    tutor.ocrFields = [
      {
        field: 'Họ và tên',
        declared: tutor.fullName,
        extracted: r.fullName || 'Không đọc được',
        matched: nameMatched,
      },
      {
        field: 'Ngày sinh',
        declared: declaredDob ? String(declaredDob).trim() : r.dateOfBirth || 'Theo CCCD',
        extracted: r.dateOfBirth || 'Không đọc được',
        matched: dobMatched,
      },
      {
        field: 'Số định danh',
        declared: cleanDeclaredCccd ? maskCccdNumber(cleanDeclaredCccd) : maskedExtracted,
        extracted: maskedExtracted,
        matched: cccdMatched,
      },
    ];

    if (r.imageQuality === 'not_id_card' || r.imageQuality === 'blurry' || r.imageQuality === 'glare') {
      tutor.ocrStatus = 'Cần bổ sung';
      tutor.ocrNote =
        r.imageQuality === 'not_id_card'
          ? 'Ảnh tải lên chưa đúng định dạng thẻ Căn cước công dân. Vui lòng chụp lại rõ nét cả 4 góc thẻ.'
          : `Ảnh chưa đủ rõ nét (${r.confidenceNote || r.imageQuality}). Vui lòng chụp lại ở nơi đủ sáng hoặc gửi kiểm duyệt thủ công.`;
    } else if (nameMatched && cccdMatched && dobMatched) {
      tutor.ocrStatus = 'Đã xác minh';
      tutor.ocrNote = `Đối chiếu tự động bằng Vision OCR khớp thông tin. ${r.confidenceNote || ''}`.trim();
    } else {
      tutor.ocrStatus = 'Chuyển kiểm duyệt thủ công';
      tutor.ocrNote =
        'Một số trường thông tin chưa trùng khớp hoàn toàn hoặc thiếu nét, hệ thống đã chuyển Quản trị viên đối chiếu thủ công.';
      pushNotification(
        'admin',
        {
          title: `Hồ sơ OCR của ${tutor.fullName} cần kiểm duyệt thủ công`,
          actor: tutor.fullName,
          actionRequired: 'Mở ảnh CCCD đối chiếu và xác nhận',
          linkTo: '/quan-tri/ho-so',
        },
        broadcastWs
      );
    }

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

  app.post('/api/ocr/manual-submit', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { frontImage, backImage, declaredDob, declaredCccd } = req.body || {};
    const maxBytes = (db.state.config.maxUploadMb || 5) * 1024 * 1024;
    if (frontImage) {
      const parsedFront = parseBase64DataUrl(frontImage, maxBytes);
      if (!parsedFront.ok) return res.status(400).json({ ok: false, error: parsedFront.error });
      tutor.frontImageUrl = frontImage;
    }
    if (backImage) {
      const parsedBack = parseBase64DataUrl(backImage, maxBytes);
      if (!parsedBack.ok) return res.status(400).json({ ok: false, error: parsedBack.error });
      tutor.backImageUrl = backImage;
    }
    if (!tutor.frontImageUrl) {
      return res.status(400).json({ ok: false, error: 'Vui lòng tải lên ít nhất ảnh mặt trước căn cước.' });
    }

    const masked = declaredCccd ? maskCccdNumber(String(declaredCccd)) : tutor.maskedCccd;
    tutor.maskedCccd = masked;
    tutor.ocrStatus = 'Chuyển kiểm duyệt thủ công';
    tutor.ocrExtractedAt = new Date().toISOString();
    tutor.ocrNote = 'Gia sư đã gửi ảnh CCCD hai mặt vào hàng chờ Quản trị viên kiểm duyệt thủ công.';
    tutor.ocrFields = [
      { field: 'Họ và tên', declared: tutor.fullName, extracted: 'Chờ đối chiếu thủ công', matched: false },
      { field: 'Ngày sinh', declared: String(declaredDob || 'Chờ đối chiếu'), extracted: 'Chờ đối chiếu thủ công', matched: false },
      { field: 'Số định danh', declared: masked, extracted: 'Chờ đối chiếu thủ công', matched: false },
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

  app.post('/api/tutors/apply', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    if (tutor.restriction === 'Tạm hạn chế' || tutor.restriction === 'Chặn') {
      return res.status(403).json({
        ok: false,
        error: 'Tài khoản đang bị hạn chế nên tạm thời chưa thể ứng tuyển.',
      });
    }
    if (tutor.ocrStatus !== 'Đã xác minh') {
      return res.status(403).json({
        ok: false,
        error: 'Cần hoàn tất xác minh căn cước OCR trước khi ứng tuyển.',
      });
    }
    const { classId, intro, availableSlots } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (!['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status)) {
      return res.status(409).json({ ok: false, error: 'Lớp này đã chốt gia sư hoặc ngừng tuyển.' });
    }
    const already = db.state.applications.some(
      (a) => a.classId === classId && a.tutorId === tutor.id
    );
    if (already) {
      return res.status(409).json({ ok: false, error: 'Bạn đã gửi hồ sơ cho lớp này rồi.' });
    }

    const nowIso = new Date().toISOString();
    db.state.applications.push({
      id: `app-${Date.now()}`,
      classId,
      tutorId: tutor.id,
      intro: String(intro || '').trim(),
      availableSlots: Array.isArray(availableSlots) ? availableSlots : [],
      createdAt: nowIso,
      matchScore: 92,
      matchCriteria: [
        { label: 'Môn học và cấp lớp phù hợp', points: 35, detail: `Dạy ${cls.subject}` },
        { label: 'Khu vực ưu tiên', points: 25, detail: cls.district },
        { label: 'Mức học phí phù hợp', points: 17, detail: 'Trong khoảng dự kiến' },
        { label: `Đã xác minh OCR · Uy tín ${tutor.reputationScore}`, points: 15, detail: `${tutor.completedClasses} lớp hoàn thành` },
      ],
    });
    if (cls.status === 'Đang tuyển') cls.status = 'Đã ứng tuyển';

    pushNotification(
      'parent',
      {
        title: `Gia sư ${tutor.fullName} vừa ứng tuyển lớp ${cls.code}`,
        actor: tutor.fullName,
        actionRequired: 'Xem hồ sơ và chọn tối đa 3 gia sư',
        linkTo: `/phu-huynh/bai-dang/${classId}`,
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/payments/create-intent', requireAuth(['tutor']), async (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { classId, method } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (cls.assignedTutorId !== tutor.id) {
      return res.status(403).json({
        ok: false,
        error: 'Lớp này hiện không thuộc quyền thanh toán của bạn.',
      });
    }
    if (cls.unlockedAt) {
      return res.status(409).json({
        ok: false,
        error: 'Lớp này đã được thanh toán và mở thông tin trước đó.',
      });
    }
    if (cls.paymentDeadline && new Date(cls.paymentDeadline).getTime() <= Date.now()) {
      return res.status(410).json({
        ok: false,
        error: 'Thời hạn thanh toán lớp này đã kết thúc.',
      });
    }

    const validMethods: PaymentMethod[] = ['Chuyển khoản VietQR', 'Ví điện tử', 'Thẻ nội địa'];
    const chosenMethod: PaymentMethod = validMethods.includes(method)
      ? method
      : 'Chuyển khoản VietQR';

    const intent = await createPaymentIntentRecord({
      classId: cls.id,
      classCode: cls.code,
      tutorId: tutor.id,
      amount: db.state.config.placementFee,
      method: chosenMethod,
      deadlineIso: cls.paymentDeadline,
    });
    db.paymentIntents.set(intent.id, intent);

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
        // Sandbox confirmation OTP for card/wallet step-up
        sandboxOtpPreview: intent.confirmationOtp,
      },
    });
  });

  app.post('/api/payments/confirm', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tutor = getTutorForAccount(req.sessionClaims!.sub);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });

    const { intentId, otpCode, cardLast4 } = req.body || {};
    const intent = typeof intentId === 'string' ? db.paymentIntents.get(intentId) : undefined;
    if (!intent || intent.tutorId !== tutor.id) {
      return res.status(404).json({
        ok: false,
        error: 'Phiên thanh toán không tồn tại hoặc đã hết hạn. Vui lòng tạo mã thanh toán mới.',
      });
    }
    if (intent.status === 'paid') {
      return res.status(409).json({ ok: false, error: 'Giao dịch này đã được ghi nhận trước đó.' });
    }
    if (new Date(intent.expiresAt).getTime() <= Date.now()) {
      intent.status = 'expired';
      return res.status(410).json({ ok: false, error: 'Mã thanh toán đã hết hạn.' });
    }
    if (intent.method === 'Thẻ nội địa') {
      if (typeof cardLast4 !== 'string' || !/^\d{4}$/.test(cardLast4)) {
        return res.status(400).json({ ok: false, error: 'Vui lòng nhập đúng 4 số cuối thẻ nội địa để xác thực.' });
      }
      if (String(otpCode || '').trim() !== intent.confirmationOtp) {
        return res.status(400).json({ ok: false, error: 'Mã OTP xác thực thẻ ngân hàng chưa chính xác.' });
      }
    }

    const cls = db.state.classes.find((c) => c.id === intent.classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    if (cls.unlockedAt) {
      return res.status(409).json({ ok: false, error: 'Lớp này đã mở thông tin trước đó.' });
    }
    if (cls.paymentDeadline && new Date(cls.paymentDeadline).getTime() <= Date.now()) {
      return res.status(410).json({ ok: false, error: 'Thời hạn thanh toán lớp đã kết thúc.' });
    }

    const nowIso = new Date().toISOString();
    intent.status = 'paid';
    cls.status = 'Đã mở thông tin';
    cls.unlockedAt = nowIso;

    const tx = {
      id: `tx-${Date.now()}`,
      receiptCode: `HD-2026-${String(db.state.transactions.length + 110).padStart(4, '0')}`,
      classId: cls.id,
      classTitle: `${cls.subject} ${cls.grade} — ${cls.district} (${cls.code})`,
      tutorId: tutor.id,
      tutorName: tutor.fullName,
      amount: intent.amount,
      method: intent.method,
      status: 'Thành công' as const,
      paidAt: nowIso,
      refundEligible: true,
      refundStatus: 'Chưa yêu cầu' as const,
      transferCode: intent.transferCode,
      qrPayload: intent.qrPayload,
      qrDataUrl: intent.qrDataUrl,
    };
    db.state.transactions = [tx, ...db.state.transactions];
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: tutor.fullName,
        actorRole: 'Gia sư',
        action: 'Thanh toán phí nhận lớp & mở thông tin (POL10)',
        target: cls.code,
        detail: `Thanh toán ${intent.amount.toLocaleString('vi-VN')} đ (${intent.method} · ${intent.transferCode}).`,
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];

    pushNotification(
      'parent',
      {
        title: `Gia sư ${tutor.fullName} đã hoàn tất phí nhận lớp ${cls.code}`,
        actor: tutor.fullName,
        actionRequired: 'Chờ gia sư đề xuất lịch dạy thử và trao đổi qua tin nhắn lớp',
        linkTo: `/lop/${cls.id}/tin-nhan`,
      },
      broadcastWs
    );

    db.persistState();
    broadcastWs({ type: 'state:updated' });

    return res.json({
      ok: true,
      transaction: tx,
      unlockedPhone: cls.protectedParentPhoneRef,
      state: buildViewerState(req.sessionClaims),
    });
  });

  app.post('/api/classes/:id/trial-schedule', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const { date, time, mode, location, riskAck } = req.body || {};
    const todayYmd = new Date().toISOString().slice(0, 10);
    if (!date || date < todayYmd) {
      return res.status(400).json({ ok: false, error: 'Không thể chọn ngày dạy thử trong quá khứ.' });
    }
    const refStart = cls.unlockedAt || new Date().toISOString();
    const diffDays = daysBetween(refStart, date);
    const isOver14 = diffDays > db.state.config.trialWarningDays;
    if (isOver14 && !riskAck) {
      return res.status(400).json({
        ok: false,
        error: `Lịch hẹn cách ngày mở thông tin ${diffDays} ngày (quá mốc ${db.state.config.trialWarningDays} ngày). Vui lòng xác nhận lưu ý hoàn tiền.`,
      });
    }
    const nowIso = new Date().toISOString();
    const autoConfirmAt = new Date(
      new Date(`${date}T${time || '19:00'}:00`).getTime() - 24 * 3600 * 1000
    ).toISOString();

    const nextSch = {
      id: `sch-${Date.now()}`,
      classId: cls.id,
      date: String(date),
      time: String(time || '19:00'),
      mode: mode === 'Trực tuyến' ? ('Trực tuyến' as const) : ('Trực tiếp' as const),
      location: String(location || ''),
      proposedAt: nowIso,
      autoConfirmAt,
      isOver14Days: isOver14,
      tutorRiskAckAt: isOver14 ? nowIso : undefined,
      parentStatus: 'Chờ phản hồi' as const,
    };

    const exists = db.state.trialSchedules.some((s) => s.classId === cls.id);
    db.state.trialSchedules = exists
      ? db.state.trialSchedules.map((s) => (s.classId === cls.id ? nextSch : s))
      : [...db.state.trialSchedules, nextSch];
    cls.status = 'Chờ dạy thử';

    pushNotification(
      'parent',
      {
        title: `Gia sư đề xuất lịch dạy thử lớp ${cls.code}`,
        actor: 'Gia sư',
        actionRequired: 'Xác nhận hoặc từ chối lịch dạy thử',
        deadlineText: isOver14 ? 'Cảnh báo lịch > 14 ngày' : 'Tự xác nhận trước 1 ngày',
        linkTo: `/phu-huynh/lop/${cls.id}/day-thu`,
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/classes/:id/trial-logs', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const { sessionDate, durationMinutes, content, tutorComment, completed } = req.body || {};
    db.state.trialLogs = [
      {
        id: `log-${Date.now()}`,
        classId: cls.id,
        sessionDate: String(sessionDate || new Date().toISOString().slice(0, 10)),
        durationMinutes: Number(durationMinutes) || 60,
        content: String(content || ''),
        tutorComment: String(tutorComment || ''),
        completed: Boolean(completed),
      },
      ...db.state.trialLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/transactions/:id/refund-request', requireAuth(['tutor']), (req: AuthedRequest, res) => {
    const tx = db.state.transactions.find((t) => t.id === req.params.id);
    if (!tx) return res.status(404).json({ ok: false, error: 'Không tìm thấy giao dịch.' });
    const nowIso = new Date().toISOString();
    tx.status = 'Đang hoàn tiền';
    tx.refundStatus = 'Đang xem xét';
    tx.refundReason = String(req.body?.reason || '');
    tx.refundTimeline = [
      ...(tx.refundTimeline || [{ time: tx.paidAt, label: 'Thanh toán phí nhận lớp' }]),
      { time: nowIso, label: 'Gia sư gửi yêu cầu hoàn tiền' },
    ];
    pushNotification(
      'admin',
      {
        title: `Yêu cầu hoàn tiền giao dịch ${tx.receiptCode}`,
        actor: tx.tutorName,
        actionRequired: 'Đối soát điều kiện hoàn phí',
        linkTo: '/quan-tri/giao-dich',
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * SHARED WORKFLOWS: POST-TRIAL, NOTIFICATIONS, REAL-TIME MESSAGES, DISPUTES
   * ======================================================================== */
  app.post('/api/classes/:id/post-trial-confirm', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
    const role = req.sessionClaims!.role === 'tutor' ? 'tutor' : 'parent';
    const payload = req.body || {};
    const sideData = {
      submitted: true,
      decision: payload.decision === 'Không tiếp tục' ? ('Không tiếp tục' as const) : ('Tiếp tục' as const),
      reason: payload.reason,
      otherReasonText: payload.otherReasonText,
      involvesOtherParty: Boolean(payload.involvesOtherParty),
      evidenceNote: payload.evidenceNote,
      evidenceFileName: payload.evidenceFileName,
      submittedAt: new Date().toISOString(),
    };
    if (role === 'parent') cls.parentConfirmation = sideData;
    else cls.tutorConfirmation = sideData;

    if (cls.parentConfirmation.submitted && cls.tutorConfirmation.submitted) {
      if (cls.parentConfirmation.decision === 'Tiếp tục' && cls.tutorConfirmation.decision === 'Tiếp tục') {
        cls.status = 'Dạy chính thức';
      } else {
        cls.status = 'Chờ xử lý';
      }
    }
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/notifications/read', requireAuth(), (req: AuthedRequest, res) => {
    const { notiId } = req.body || {};
    db.state.notifications = db.state.notifications.map((n) =>
      n.id === notiId ? { ...n, read: true } : n
    );
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/notifications/read-all', requireAuth(), (req: AuthedRequest, res) => {
    const role = req.sessionClaims!.role;
    db.state.notifications = db.state.notifications.map((n) =>
      n.targetRole === role ? { ...n, read: true } : n
    );
    db.persistState();
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/messages', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, content, attachmentName, attachmentUrl } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp học.' });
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

    pushNotification(
      senderRole === 'tutor' ? 'parent' : 'tutor',
      {
        title: `Tin nhắn mới trong lớp ${cls.code} từ ${senderName}`,
        actor: senderName,
        actionRequired: 'Xem và phản hồi trong khung tin nhắn lớp',
        linkTo: `/lop/${cls.id}/tin-nhan`,
      },
      broadcastWs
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

  app.post('/api/disputes', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, category, description, evidenceFiles } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    const reporterRole = req.sessionClaims!.role === 'tutor' ? 'tutor' : 'parent';
    const reporterName = acc?.fullName || 'Thành viên';
    const nowIso = new Date().toISOString();

    db.state.disputes = [
      {
        id: `dsp-${Date.now()}`,
        classId: String(classId),
        classCode: cls?.code || String(classId),
        reporterRole,
        reporterName,
        category: String(category || ''),
        description: String(description || ''),
        evidenceFiles: Array.isArray(evidenceFiles) ? evidenceFiles : [],
        status: 'Đang mở',
        createdAt: nowIso,
      },
      ...db.state.disputes,
    ];
    pushNotification(
      'admin',
      {
        title: `Khiếu nại mới từ ${reporterName} (${cls?.code || ''})`,
        actor: reporterName,
        actionRequired: 'Đánh giá minh chứng và kết luận',
        linkTo: '/quan-tri/khieu-nai',
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/disputes/:id/supplement', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { note, fileName } = req.body || {};
    db.state.disputes = db.state.disputes.map((d) =>
      d.id === req.params.id
        ? {
            ...d,
            status: 'Đang mở',
            supplementNote: String(note || ''),
            evidenceFiles: fileName ? [...d.evidenceFiles, String(fileName)] : d.evidenceFiles,
          }
        : d
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/reviews', requireAuth(['parent', 'tutor']), (req: AuthedRequest, res) => {
    const { classId, rating, comment } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === classId);
    const tutor = db.state.tutors.find((t) => t.id === cls?.assignedTutorId);
    const fromRole = req.sessionClaims!.role === 'tutor' ? 'tutor' : 'parent';
    const acc = db.state.accounts.find((a) => a.id === req.sessionClaims!.sub);
    const fromName = acc?.fullName || (fromRole === 'tutor' ? 'Gia sư' : 'Phụ huynh');
    const targetName =
      fromRole === 'tutor' ? cls?.parentName || 'Phụ huynh' : tutor?.fullName || 'Gia sư';

    db.state.reviews = [
      {
        id: `rev-${Date.now()}`,
        classId: String(classId),
        classTitle: `${cls?.subject || ''} ${cls?.grade || ''} — ${cls?.district || ''}`,
        fromRole,
        fromName,
        targetTutorId: fromRole === 'parent' ? tutor?.id : undefined,
        targetName,
        rating: Math.min(5, Math.max(1, Number(rating) || 5)),
        comment: String(comment || ''),
        createdAt: new Date().toISOString(),
      },
      ...db.state.reviews,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  /* ==========================================================================
   * ADMIN WORKFLOWS
   * ======================================================================== */
  app.post('/api/admin/classes/:id/moderate', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { action, reason, restrictionLevel } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy bài đăng.' });

    const nowIso = new Date().toISOString();
    if (action === 'Cảnh báo tài khoản') {
      cls.status = 'Đã hủy';
      cls.moderationStatus = 'Từ chối';
      cls.moderationReason = String(reason || '');
      db.state.accounts = db.state.accounts.map((a) =>
        a.id === cls.parentId
          ? {
              ...a,
              restriction: (restrictionLevel || 'Cảnh báo') as AccountRestriction,
              restrictionReason: String(reason || ''),
              violations: [
                {
                  id: `vio-${Date.now()}`,
                  date: nowIso,
                  note: String(reason || ''),
                  level: String(restrictionLevel || 'Cảnh báo'),
                },
                ...a.violations,
              ],
            }
          : a
      );
    } else {
      cls.moderationStatus = action;
      cls.moderationReason = action === 'Đã duyệt' ? undefined : String(reason || '');
      if (action === 'Từ chối') {
        cls.status = 'Đã hủy';
        cls.cancelReason = String(reason || '');
      }
    }

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: `Kiểm duyệt bài: ${action}`,
        target: cls.code,
        detail: String(reason || 'Đạt chuẩn POL01/POL02.'),
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/tutors/:id/ocr-review', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { action, note } = req.body || {};
    const tutor = db.state.tutors.find((t) => t.id === req.params.id);
    if (!tutor) return res.status(404).json({ ok: false, error: 'Không tìm thấy hồ sơ gia sư.' });
    const nowIso = new Date().toISOString();
    tutor.ocrStatus =
      action === 'Đã xác minh'
        ? 'Đã xác minh'
        : action === 'Cần bổ sung'
        ? 'Cần bổ sung'
        : 'Chuyển kiểm duyệt thủ công';
    tutor.ocrNote = String(note || '');

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: `Duyệt hồ sơ OCR: ${action}`,
        target: tutor.id,
        detail: String(note || ''),
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    pushNotification(
      'tutor',
      {
        title: `Kết quả kiểm duyệt OCR: ${tutor.ocrStatus}`,
        actor: db.state.currentAdminName,
        actionRequired:
          tutor.ocrStatus === 'Đã xác minh'
            ? 'Bạn đã có thể ứng tuyển các lớp đang mở'
            : 'Kiểm tra ghi chú và bổ sung ảnh căn cước',
        linkTo: '/gia-su/xac-minh',
      },
      broadcastWs
    );
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/tutors/:id/view-id-image', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const tutor = db.state.tutors.find((t) => t.id === req.params.id);
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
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

  app.post('/api/admin/classes/:id/settle', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { outcome, note, over14DayException } = req.body || {};
    const cls = db.state.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ ok: false, error: 'Không tìm thấy lớp.' });
    const nowIso = new Date().toISOString();

    if (outcome === 'Mở lại lớp') {
      cls.status = 'Đang tuyển';
      cls.assignedTutorId = undefined;
      cls.unlockedAt = undefined;
      cls.selectedTutorIds = [];
      cls.parentConfirmation = { submitted: false };
      cls.tutorConfirmation = { submitted: false };
    } else if (outcome === 'Hủy lớp') {
      cls.status = 'Đã hủy';
      cls.cancelReason = String(note || '');
    } else {
      cls.status = 'Đã kết thúc';
    }
    cls.settlementDecision = {
      outcome,
      note: String(note || ''),
      decidedBy: db.state.currentAdminName,
      decidedAt: nowIso,
      over14DayException: Boolean(over14DayException),
    };

    db.state.transactions = db.state.transactions.map((tx) => {
      if (tx.classId !== cls.id) return tx;
      if (outcome === 'Hoàn tiền') {
        return {
          ...tx,
          status: 'Đã hoàn tiền',
          refundStatus: 'Đã hoàn tiền',
          refundTimeline: [
            ...(tx.refundTimeline || []),
            {
              time: nowIso,
              label: over14DayException
                ? 'Đã duyệt hoàn tiền (trường hợp ngoại lệ > 14 ngày)'
                : 'Đã duyệt hoàn tiền 100%',
            },
          ],
        };
      }
      if (outcome === 'Không hoàn tiền') {
        return {
          ...tx,
          status: 'Thành công',
          refundStatus: 'Từ chối hoàn tiền',
          refundTimeline: [
            ...(tx.refundTimeline || []),
            { time: nowIso, label: `Không hoàn tiền: ${note}` },
          ],
        };
      }
      return tx;
    });

    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: `Kết luận sau dạy thử: ${outcome}`,
        target: cls.code,
        detail: String(note || ''),
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/disputes/:id/resolve', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { authenticity, verdict } = req.body || {};
    const nowIso = new Date().toISOString();
    db.state.disputes = db.state.disputes.map((d) =>
      d.id === req.params.id
        ? {
            ...d,
            status: 'Đã giải quyết',
            resolution: {
              authenticity: String(authenticity || ''),
              verdict: String(verdict || ''),
              decidedBy: db.state.currentAdminName,
              decidedAt: nowIso,
            },
          }
        : d
    );
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: 'Kết luận khiếu nại',
        target: req.params.id,
        detail: `${authenticity}: ${verdict}`,
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.post('/api/admin/accounts/:id/restriction', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const { restriction, reason, reputationDelta } = req.body || {};
    const nowIso = new Date().toISOString();
    const accountId = req.params.id;
    db.state.accounts = db.state.accounts.map((a) =>
      a.id === accountId
        ? {
            ...a,
            restriction,
            restrictionReason: restriction === 'Bình thường' ? undefined : String(reason || ''),
            reputationScore: Math.max(0, Math.min(100, a.reputationScore + (Number(reputationDelta) || 0))),
            violations:
              restriction === 'Bình thường'
                ? a.violations
                : [
                    {
                      id: `vio-${Date.now()}`,
                      date: nowIso,
                      note: String(reason || ''),
                      level: String(restriction),
                    },
                    ...a.violations,
                  ],
          }
        : a
    );
    db.state.tutors = db.state.tutors.map((t) =>
      t.userId === accountId
        ? {
            ...t,
            restriction,
            reputationScore: Math.max(0, Math.min(100, t.reputationScore + (Number(reputationDelta) || 0))),
          }
        : t
    );
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: `Cập nhật hạn chế tài khoản: ${restriction}`,
        target: accountId,
        detail: String(reason || ''),
        createdAt: nowIso,
      },
      ...db.state.auditLogs,
    ];
    db.persistState();
    broadcastWs({ type: 'state:updated' });
    return res.json({ ok: true, state: buildViewerState(req.sessionClaims) });
  });

  app.put('/api/admin/config', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const nextConfig = req.body as SystemConfig;
    if (!nextConfig || typeof nextConfig.placementFee !== 'number') {
      return res.status(400).json({ ok: false, error: 'Tham số cấu hình không hợp lệ.' });
    }
    db.state.config = nextConfig;
    db.state.auditLogs = [
      {
        id: `aud-${Date.now()}`,
        actor: db.state.currentAdminName,
        actorRole: 'Quản trị viên',
        action: 'Cập nhật cấu hình tham số hệ thống',
        target: 'SystemConfig',
        detail: `Phí nhận lớp: ${nextConfig.placementFee} đ · Hạn TT: ${nextConfig.paymentDeadlineHours}h · Mốc dạy thử: ${nextConfig.trialWarningDays} ngày`,
        createdAt: new Date().toISOString(),
      },
      ...db.state.auditLogs,
    ];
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
    console.log(`TikTeach server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TikTeach server:', err);
  process.exit(1);
});

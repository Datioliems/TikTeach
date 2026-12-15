import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createSeedState, LEGACY_IMAGE_MAP } from '../data/seedData';
import {
  AccountRecord,
  AccountRestriction,
  AppNotification,
  ClassMessage,
  ClassPosting,
  DisputeRecord,
  OfficialScheduleSlot,
  RefundMode,
  ReviewRecord,
  SettlementOutcome,
  SystemConfig,
  TikTeachState,
  TutorDocument,
  UserRole,
  ViewSimMode,
} from '../types/tikteach';
import { daysBetween } from '../utils/format';

const SHORTLIST_STORAGE_KEY = 'tikteach_shortlist_v1';

export interface PaymentIntentPreview {
  id: string;
  classId: string;
  classCode: string;
  amount: number;
  method: 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa';
  transferCode: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  qrPayload: string;
  qrDataUrl: string;
  expiresAt: string;
  sandboxAllowed?: boolean;
  sandboxOtpPreview?: string;
  /** BR01: tỷ lệ phí và học phí tháng đầu dùng để tính */
  feeRate?: number;
  monthlyFeeBase?: number;
}

/** Kết quả chung của một thao tác ghi dữ liệu */
export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface TikTeachContextValue {
  state: TikTeachState;
  currentPath: string;
  queryParams: URLSearchParams;
  viewSimMode: ViewSimMode;
  liveMessage: string;
  shortlistedClassIds: string[];
  shortlistOpen: boolean;
  wsConnected: boolean;
  typingByClass: Record<string, { senderName: string; senderRole: string } | null>;
  browserNotiPermission: NotificationPermission | 'unsupported';
  currentAccount: AccountRecord | null;
  peerCustomerRole: 'parent' | 'tutor' | null;
  hasPeerCustomerAccount: boolean;
  setViewSimMode: (mode: ViewSimMode) => void;
  setShortlistOpen: (open: boolean) => void;
  toggleShortlistClass: (classId: string, openDrawer?: boolean) => void;
  moveShortlistClass: (classId: string, dir: 'up' | 'down') => void;
  clearShortlist: () => void;
  announce: (msg: string) => void;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  switchRole: (role: UserRole) => void;
  switchCustomerRole: (targetRole: 'parent' | 'tutor') => Promise<{ ok: boolean; error?: string; needsActivation?: boolean }>;
  activatePeerRole: (targetRole: 'parent' | 'tutor') => Promise<{ ok: boolean; error?: string }>;
  resetDemoData: () => Promise<void>;
  refreshState: () => Promise<void>;
  // Auth & Security (PG-04..07)
  registerAccount: (payload: {
    role: 'parent' | 'tutor';
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; code?: string; verificationOtpPreview?: string }>;
  verifyEmailOtp: (code: string) => Promise<{ ok: boolean; error?: string }>;
  resendEmailOtp: () => Promise<{ ok: boolean; error?: string; verificationOtpPreview?: string }>;
  loginAccount: (
    identifier: string,
    password: string,
    portalRole?: 'parent' | 'tutor' | 'admin'
  ) => Promise<{ ok: boolean; error?: string; restrictedMsg?: string; redirectTo?: string }>;
  forgotPasswordRequest: (
    email: string,
    role: 'auto' | 'parent' | 'tutor' | 'admin'
  ) => Promise<{
    ok: boolean;
    error?: string;
    message?: string;
    expiresAt?: string;
    previewInboxOtp?: string;
  }>;
  resetPasswordWithOtp: (payload: {
    email: string;
    code: string;
    newPassword: string;
    role: 'auto' | 'parent' | 'tutor' | 'admin';
  }) => Promise<{ ok: boolean; error?: string; expired?: boolean }>;
  changePassword: (payload: {
    oldPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateAccountSettings: (payload: {
    fullName: string;
    phone: string;
    notifyEmail: boolean;
    notifySms: boolean;
    notifyInApp: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  // Parent Class Flows (PG-08..11) — mọi thao tác đều chờ server xác nhận
  updateDraftPost: (patch: Partial<TikTeachState['draftPost']>) => void;
  submitNewClass: () => Promise<ActionResult & { createdClass?: ClassPosting }>;
  resubmitClass: (classId: string, patch: Partial<ClassPosting>) => Promise<ActionResult>;
  closeClassPost: (classId: string, reason: string) => Promise<ActionResult>;
  /** 2.2.3 HĐ6: chọn MỘT gia sư (mảng giữ để tương thích, chỉ dùng phần tử đầu) */
  selectTutorsForClass: (classId: string, orderedTutorIds: string[]) => Promise<ActionResult>;
  /** 2.2.4 HĐ5: phụ huynh hoặc gia sư phản hồi lịch dạy thử */
  respondTrialSchedule: (
    classId: string,
    decision: 'Đã xác nhận' | 'Từ chối',
    rejectReason?: string,
    riskAck?: boolean
  ) => Promise<ActionResult>;
  // Tutor Flows (PG-13..19)
  updateTutorProfile: (patch: Partial<TikTeachState['tutors'][0]>) => Promise<ActionResult>;
  uploadTutorDocument: (payload: {
    docType: TutorDocument['docType'];
    title: string;
    fileName: string;
    dataUrl: string;
  }) => Promise<ActionResult>;
  deleteTutorDocument: (documentId: string) => Promise<ActionResult>;
  /** Ảnh đại diện: tải lên server, trả URL công khai */
  uploadTutorAvatar: (fileName: string, dataUrl: string) => Promise<ActionResult>;
  submitOcrVerification: (payload: {
    frontImage: string;
    backImage?: string;
    declaredDob?: string;
    declaredCccd?: string;
  }) => Promise<{
    ok: boolean;
    ocrStatus?: string;
    code?: string;
    error?: string;
    canSubmitManualReview?: boolean;
    missingFields?: string[];
  }>;
  submitManualOcrReview: (payload: {
    frontImage?: string;
    backImage?: string;
    declaredDob?: string;
    declaredCccd?: string;
  }) => Promise<{ ok: boolean; error?: string; missingFields?: string[] }>;
  applyToClass: (
    classId: string,
    intro: string,
    availableSlots: string[],
    proposedFee?: number
  ) => Promise<ActionResult>;
  /** 2.2.3 HĐ8 */
  respondClassOffer: (offerId: string, decision: 'accept' | 'decline', reason?: string) => Promise<ActionResult>;
  createPaymentIntent: (
    classId: string,
    method: 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa'
  ) => Promise<{ ok: boolean; intent?: PaymentIntentPreview; error?: string }>;
  confirmPaymentIntent: (
    intentId: string,
    extra?: { otpCode?: string; cardLast4?: string }
  ) => Promise<{ ok: boolean; error?: string; unlockedPhone?: string }>;
  /** 2.2.4 HĐ3: phụ huynh hoặc gia sư đề xuất lịch dạy thử */
  proposeTrialSchedule: (
    classId: string,
    payload: {
      date: string;
      time: string;
      mode: 'Trực tiếp' | 'Trực tuyến';
      location: string;
      riskAck: boolean;
      note?: string;
    }
  ) => Promise<ActionResult>;
  addTrialLog: (
    classId: string,
    payload: {
      sessionDate: string;
      durationMinutes: number;
      content: string;
      tutorComment: string;
      completed: boolean;
    }
  ) => Promise<ActionResult>;
  /** 2.2.4 HĐ13–HĐ14 */
  proposeOfficialSchedule: (
    classId: string,
    payload: {
      startDate: string;
      slots: OfficialScheduleSlot[];
      mode: 'Trực tiếp' | 'Trực tuyến';
      location: string;
      note?: string;
    }
  ) => Promise<ActionResult>;
  respondOfficialSchedule: (scheduleId: string, decision: 'agree' | 'reject', reason?: string) => Promise<ActionResult>;
  /** 2.2.4 HĐ15 */
  addLessonLog: (
    classId: string,
    payload: { sessionDate: string; durationMinutes: number; content: string; tutorComment: string }
  ) => Promise<ActionResult>;
  confirmLessonLog: (
    logId: string,
    decision: 'confirm' | 'issue',
    feedback?: string,
    escalate?: boolean
  ) => Promise<ActionResult>;
  /** HĐ20–HĐ21: tải minh chứng, trả id tệp để đính kèm */
  uploadEvidence: (
    classId: string,
    fileName: string,
    dataUrl: string
  ) => Promise<ActionResult & { file?: { id: string; fileName: string; sizeBytes: number } }>;
  requestRefund: (txId: string, reason: string) => Promise<ActionResult>;
  // Shared Workflows (PG-12, 20, 21, 22, 23)
  submitPostTrialConfirmation: (
    classId: string,
    role: 'parent' | 'tutor',
    payload: {
      decision: 'Tiếp tục' | 'Không tiếp tục';
      reason?: string;
      otherReasonText?: string;
      involvesOtherParty?: boolean;
      evidenceNote?: string;
      evidenceFileName?: string;
      evidenceFileIds?: string[];
    }
  ) => Promise<ActionResult & { requiresEvidence?: boolean }>;
  markNotificationRead: (notiId: string) => void;
  markAllNotificationsRead: () => void;
  requestBrowserNotificationPermission: () => Promise<void>;
  sendClassMessage: (
    classId: string,
    content: string,
    attachment?: { name: string; url: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  markClassMessagesRead: (classId: string) => void;
  subscribeClassRoom: (classId: string) => void;
  sendTypingStatus: (classId: string, isTyping: boolean) => void;
  submitDispute: (payload: {
    classId: string;
    category: string;
    description: string;
    evidenceFiles: string[];
    evidenceFileIds?: string[];
    caseType?: DisputeRecord['caseType'];
  }) => Promise<ActionResult>;
  supplementDispute: (
    disputeId: string,
    note: string,
    fileName?: string,
    evidenceFileIds?: string[]
  ) => Promise<ActionResult>;
  submitReview: (payload: {
    classId: string;
    rating: number;
    comment: string;
    stage?: ReviewRecord['stage'];
  }) => Promise<ActionResult>;
  // Admin Workflows (PG-25..33)
  moderateClassPost: (
    classId: string,
    action: 'Đã duyệt' | 'Yêu cầu sửa' | 'Từ chối' | 'Chặn vi phạm',
    reason: string,
    restrictionLevel?: AccountRestriction
  ) => Promise<ActionResult>;
  reviewOcrProfile: (
    tutorId: string,
    action: 'Đã xác minh' | 'Cần bổ sung' | 'Từ chối',
    note: string
  ) => Promise<ActionResult>;
  recordAdminIdImageView: (tutorId: string) => void;
  /** 2.2.4 HĐ23–HĐ28 */
  settlePostTrialClass: (
    classId: string,
    outcome: SettlementOutcome,
    note: string,
    over14DayException?: boolean,
    extra?: {
      refundMode?: RefundMode;
      refundAmount?: number;
      atFault?: 'parent' | 'tutor' | 'none';
      penaltyLevel?: AccountRestriction;
      authenticity?: string;
    }
  ) => Promise<ActionResult>;
  resolveDispute: (
    disputeId: string,
    authenticity: string,
    verdict: string,
    requestMoreInfo?: string
  ) => Promise<ActionResult>;
  updateAccountRestriction: (
    accountId: string,
    restriction: AccountRestriction,
    reason: string,
    reputationDelta?: number
  ) => Promise<ActionResult>;
  updateSystemConfig: (nextConfig: SystemConfig) => Promise<ActionResult>;
}

const TikTeachContext = createContext<TikTeachContextValue | null>(null);

function normalizeServerState(incoming: TikTeachState): TikTeachState {
  return {
    ...incoming,
    tutors: incoming.tutors.map((t) => ({
      ...t,
      avatarUrl: LEGACY_IMAGE_MAP[t.avatarUrl] || t.avatarUrl,
    })),
  };
}

function loadInitialShortlist(): string[] {
  try {
    const raw = window.localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
    }
  } catch {
    // ignore
  }
  return ['cls-1'];
}

export const TikTeachProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<TikTeachState>(() => createSeedState());
  const [urlState, setUrlState] = useState(() => ({
    path: window.location.pathname || '/',
    search: window.location.search || '',
  }));
  const [viewSimMode, setViewSimMode] = useState<ViewSimMode>('normal');
  const [liveMessage, setLiveMessage] = useState('');
  const [shortlistedClassIds, setShortlistedClassIds] = useState<string[]>(loadInitialShortlist);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [typingByClass, setTypingByClass] = useState<
    Record<string, { senderName: string; senderRole: string } | null>
  >({});
  const [browserNotiPermission, setBrowserNotiPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  // In-memory Bearer token ONLY (never persisted to localStorage/sessionStorage)
  const authTokenRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const subscribedRoomsRef = useRef<Set<string>>(new Set());
  const stateRef = useRef<TikTeachState>(state);
  stateRef.current = state;

  const apiFetch = useCallback(
    async <T = Record<string, unknown>>(
      path: string,
      options: RequestInit = {}
    ): Promise<T & { ok: boolean; error?: string; state?: TikTeachState }> => {
      const headers = new Headers(options.headers || {});
      headers.set('X-Requested-With', 'TikTeach');
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (authTokenRef.current) {
        headers.set('Authorization', `Bearer ${authTokenRef.current}`);
      }
      const res = await fetch(path, {
        ...options,
        headers,
        credentials: 'include',
      });
      const json = (await res.json().catch(() => ({}))) as T & {
        ok?: boolean;
        error?: string;
        state?: TikTeachState;
      };
      if (json.state) {
        setState(normalizeServerState(json.state));
      }
      return {
        ...json,
        ok: Boolean(res.ok && (json.ok ?? true)),
      };
    },
    []
  );

  const refreshState = useCallback(async () => {
    try {
      const res = await apiFetch<{ state: TikTeachState }>('/api/bootstrap', { method: 'GET' });
      if (res.ok && res.state) {
        setState(normalizeServerState(res.state));
      }
    } catch {
      // keep current state on transient network glitch
    }
  }, [apiFetch]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  // WebSocket live connection (/ws) with reconnection & room sync
  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let backoffMs = 800;

    const connectWs = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        backoffMs = 800;
        for (const classId of subscribedRoomsRef.current) {
          ws.send(
            JSON.stringify({
              type: 'subscribe',
              classId,
              role: stateRef.current.currentRole,
            })
          );
        }
      };

      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(String(evt.data));
          if (!payload || typeof payload !== 'object') return;

          if (payload.type === 'chat:message' && payload.message) {
            const incoming = payload.message as ClassMessage;
            setState((prev) => {
              if (prev.messages.some((m) => m.id === incoming.id)) return prev;
              return {
                ...prev,
                messages: [...prev.messages, incoming],
              };
            });
          } else if (payload.type === 'chat:read' && payload.classId && payload.readerRole) {
            setState((prev) => ({
              ...prev,
              messages: prev.messages.map((m) => {
                if (m.classId !== payload.classId) return m;
                const existing = m.readBy || [];
                if (existing.includes(payload.readerRole)) return m;
                return { ...m, readBy: [...existing, payload.readerRole] };
              }),
            }));
          } else if (payload.type === 'chat:typing' && payload.classId) {
            const clsId = String(payload.classId);
            if (payload.senderRole !== stateRef.current.currentRole) {
              setTypingByClass((prev) => ({
                ...prev,
                [clsId]: payload.isTyping
                  ? {
                      senderName: String(payload.senderName || ''),
                      senderRole: String(payload.senderRole || ''),
                    }
                  : null,
              }));
            }
          } else if (payload.type === 'notification:new' && payload.notification) {
            const noti = payload.notification as AppNotification;
            setState((prev) => {
              if (prev.notifications.some((n) => n.id === noti.id)) return prev;
              return {
                ...prev,
                notifications: [noti, ...prev.notifications],
              };
            });
            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              window.Notification.permission === 'granted' &&
              noti.targetRole === stateRef.current.currentRole
            ) {
              try {
                new window.Notification(noti.title, { body: noti.actionRequired });
              } catch {
                // ignore browser notification restrictions
              }
            }
          } else if (payload.type === 'state:updated') {
            void refreshState();
          }
        } catch {
          // ignore malformed WS packet
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        wsRef.current = null;
        if (!closed) {
          reconnectTimer = setTimeout(() => {
            backoffMs = Math.min(8000, backoffMs * 1.6);
            connectWs();
          }, backoffMs);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connectWs();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [refreshState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(shortlistedClassIds));
    } catch {
      // ignore
    }
  }, [shortlistedClassIds]);

  useEffect(() => {
    const onPopState = () => {
      setUrlState({
        path: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const announce = useCallback((msg: string) => {
    setLiveMessage(msg);
  }, []);

  const toggleShortlistClass = useCallback(
    (classId: string, openDrawer = false) => {
      setShortlistedClassIds((prev) => {
        const exists = prev.includes(classId);
        const next = exists ? prev.filter((id) => id !== classId) : [...prev, classId];
        announce(exists ? 'Đã gỡ lớp khỏi danh sách quan tâm.' : 'Đã lưu lớp vào danh sách quan tâm.');
        return next;
      });
      if (openDrawer) setShortlistOpen(true);
    },
    [announce]
  );

  const moveShortlistClass = useCallback((classId: string, dir: 'up' | 'down') => {
    setShortlistedClassIds((prev) => {
      const idx = prev.indexOf(classId);
      if (idx === -1) return prev;
      const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return next;
    });
  }, []);

  const clearShortlist = useCallback(() => {
    setShortlistedClassIds([]);
    announce('Đã làm trống danh sách lớp quan tâm.');
  }, [announce]);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const targetUrl = new URL(to, window.location.origin);
    const nextPath = targetUrl.pathname || '/';
    const nextSearch = targetUrl.search || '';
    const full = `${nextPath}${nextSearch}`;
    if (opts?.replace) {
      window.history.replaceState({}, '', full);
    } else {
      window.history.pushState({}, '', full);
    }
    setUrlState({ path: nextPath, search: nextSearch });
    if (targetUrl.hash) {
      setTimeout(() => {
        document.querySelector(targetUrl.hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const switchRole = useCallback(
    (role: UserRole) => {
      if (role === 'admin') {
        navigate('/nhan-vien/dang-nhap');
        announce('Vui lòng đăng nhập tại Cổng Nhân viên hệ thống.');
        return;
      }
      setState((prev) => ({ ...prev, currentRole: role }));
      void apiFetch<{ token: string | null }>('/api/auth/switch-role', {
        method: 'POST',
        body: JSON.stringify({ role }),
      }).then((res) => {
        if (res.ok) {
          authTokenRef.current = res.token || null;
          return;
        }
        // Bị từ chối (ví dụ mở qua link công khai): trả lại state thật và chuyển sang đăng nhập
        void refreshState();
        announce(res.error || 'Không thể chuyển vai trò, vui lòng đăng nhập.');
        navigate('/dang-nhap');
      });
      const label =
        role === 'guest'
          ? 'Khách chưa đăng nhập'
          : role === 'parent'
          ? 'Phụ huynh'
          : 'Gia sư';
      announce(`Đã chuyển sang góc nhìn ${label}.`);
    },
    [apiFetch, announce, refreshState, navigate]
  );

  const resetDemoData = useCallback(async () => {
    authTokenRef.current = null;
    setViewSimMode('normal');
    setShortlistedClassIds(['cls-1']);
    const res = await apiFetch('/api/demo/reset', { method: 'POST' });
    announce(res.ok ? 'Đã đặt lại dữ liệu hệ thống TikTeach về trạng thái ban đầu.' : res.error || 'Không thể đặt lại dữ liệu.');
  }, [apiFetch, announce]);

  const registerAccount: TikTeachContextValue['registerAccount'] = useCallback(
    async ({ role, fullName, email, phone, password }) => {
      const res = await apiFetch<{
        token?: string;
        code?: string;
        verificationOtpPreview?: string;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ role, fullName, email, phone, password }),
      });
      if (!res.ok) {
        return {
          ok: false,
          code: res.code,
          error: res.error || 'Không thể tạo tài khoản.',
        };
      }
      if (res.token) authTokenRef.current = res.token;
      announce('Tạo tài khoản thành công.');
      return {
        ok: true,
        verificationOtpPreview: res.verificationOtpPreview,
      };
    },
    [apiFetch, announce]
  );

  const verifyEmailOtp: TikTeachContextValue['verifyEmailOtp'] = useCallback(
    async (code) => {
      const res = await apiFetch('/api/auth/verify-email-otp', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      if (!res.ok) return { ok: false, error: res.error || 'Mã xác thực chưa đúng.' };
      announce('Đã xác thực địa chỉ email thành công.');
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const resendEmailOtp: TikTeachContextValue['resendEmailOtp'] = useCallback(async () => {
    const res = await apiFetch<{ verificationOtpPreview?: string }>(
      '/api/auth/resend-email-otp',
      { method: 'POST' }
    );
    return {
      ok: res.ok,
      error: res.error,
      verificationOtpPreview: res.verificationOtpPreview,
    };
  }, [apiFetch]);

  const loginAccount: TikTeachContextValue['loginAccount'] = useCallback(
    async (identifier, password, portalRole) => {
      const res = await apiFetch<{
        token?: string;
        redirectTo?: string;
        restrictedMsg?: string;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, portalRole }),
      });
      if (!res.ok) {
        return {
          ok: false,
          error: res.error,
          restrictedMsg: res.restrictedMsg,
        };
      }
      if (res.token) authTokenRef.current = res.token;
      const redirectTo = stateRef.current.postLoginRedirect || res.redirectTo || '/';
      setState((prev) => ({ ...prev, postLoginRedirect: null }));
      announce('Đăng nhập thành công.');
      return { ok: true, redirectTo };
    },
    [apiFetch, announce]
  );

  const switchCustomerRole: TikTeachContextValue['switchCustomerRole'] = useCallback(
    async (targetRole) => {
      const res = await apiFetch<{ token?: string; needsActivation?: boolean }>(
        '/api/auth/switch-customer-role',
        {
          method: 'POST',
          body: JSON.stringify({ targetRole }),
        }
      );
      if (!res.ok) {
        return { ok: false, error: res.error, needsActivation: res.needsActivation };
      }
      if (res.token) authTokenRef.current = res.token;
      announce(
        targetRole === 'tutor'
          ? 'Đã chuyển sang vai trò Gia sư trên cùng email.'
          : 'Đã chuyển sang vai trò Phụ huynh trên cùng email.'
      );
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const activatePeerRole: TikTeachContextValue['activatePeerRole'] = useCallback(
    async (targetRole) => {
      const res = await apiFetch<{ token?: string }>('/api/auth/activate-peer-role', {
        method: 'POST',
        body: JSON.stringify({ targetRole }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Không thể kích hoạt vai trò mới.' };
      }
      if (res.token) authTokenRef.current = res.token;
      announce(
        targetRole === 'tutor'
          ? 'Đã đăng ký và kích hoạt thêm vai trò Gia sư bằng email của bạn.'
          : 'Đã đăng ký và kích hoạt thêm vai trò Phụ huynh bằng email của bạn.'
      );
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const forgotPasswordRequest: TikTeachContextValue['forgotPasswordRequest'] = useCallback(
    async (email, role) => {
      const res = await apiFetch<{
        message?: string;
        expiresAt?: string;
        previewInboxOtp?: string;
      }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      });
      return {
        ok: res.ok,
        error: res.error,
        message: res.message,
        expiresAt: res.expiresAt,
        previewInboxOtp: res.previewInboxOtp,
      };
    },
    [apiFetch]
  );

  const resetPasswordWithOtp: TikTeachContextValue['resetPasswordWithOtp'] = useCallback(
    async ({ email, code, newPassword, role }) => {
      const res = await apiFetch<{ expired?: boolean }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword, role }),
      });
      if (res.ok) announce('Đã đặt lại mật khẩu thành công.');
      return { ok: res.ok, error: res.error, expired: res.expired };
    },
    [apiFetch, announce]
  );

  const changePassword: TikTeachContextValue['changePassword'] = useCallback(
    async ({ oldPassword, newPassword }) => {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      return { ok: res.ok, error: res.error };
    },
    [apiFetch]
  );

  const logout = useCallback(async () => {
    authTokenRef.current = null;
    await apiFetch('/api/auth/logout', { method: 'POST' });
    navigate('/');
    announce('Đã đăng xuất khỏi tài khoản.');
  }, [apiFetch, navigate, announce]);

  const updateAccountSettings: TikTeachContextValue['updateAccountSettings'] = useCallback(
    async (payload) => {
      const res = await apiFetch('/api/account/settings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) announce('Đã lưu cài đặt tài khoản thành công.');
      return { ok: res.ok, error: res.error };
    },
    [apiFetch, announce]
  );

  const updateDraftPost: TikTeachContextValue['updateDraftPost'] = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      draftPost: { ...prev.draftPost, ...patch },
    }));
  }, []);

  /** Gọi API ghi dữ liệu: server là nguồn sự thật, lỗi nghiệp vụ được báo cho người dùng */
  const mutate = useCallback(
    async <T = Record<string, unknown>>(
      path: string,
      method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
      body: unknown,
      successMsg?: string
    ): Promise<ActionResult & T> => {
      try {
        const res = await apiFetch<T>(path, {
          method,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!res.ok) {
          const error = res.error || 'Thao tác chưa thành công, vui lòng thử lại.';
          announce(error);
          return { ...res, ok: false, error };
        }
        if (successMsg) announce(successMsg);
        return { ...res, ok: true };
      } catch {
        const error = 'Mất kết nối tới máy chủ, vui lòng thử lại.';
        announce(error);
        return { ok: false, error } as ActionResult & T;
      }
    },
    [apiFetch, announce]
  );

  const submitNewClass: TikTeachContextValue['submitNewClass'] = useCallback(
    () =>
      mutate<{ createdClass?: ClassPosting }>(
        '/api/classes',
        'POST',
        stateRef.current.draftPost,
        'Đã gửi bài đăng. Quản trị viên sẽ duyệt trong 24 giờ.'
      ),
    [mutate]
  );

  const resubmitClass: TikTeachContextValue['resubmitClass'] = useCallback(
    (classId, patch) =>
      mutate(`/api/classes/${classId}/resubmit`, 'PATCH', patch, 'Đã sửa và gửi lại bài đăng để quản trị viên kiểm duyệt.'),
    [mutate]
  );

  const closeClassPost: TikTeachContextValue['closeClassPost'] = useCallback(
    (classId, reason) => mutate(`/api/classes/${classId}/close`, 'POST', { reason }, 'Đã đóng bài đăng lớp học.'),
    [mutate]
  );

  const selectTutorsForClass: TikTeachContextValue['selectTutorsForClass'] = useCallback(
    async (classId, orderedTutorIds) => {
      return mutate(
        `/api/classes/${classId}/select-tutors`,
        'POST',
        { orderedTutorIds },
        'Đã gửi yêu cầu nhận lớp. Gia sư cần xác nhận trước khi thanh toán phí nhận lớp.'
      );
    },
    [mutate]
  );

  const respondTrialSchedule: TikTeachContextValue['respondTrialSchedule'] = useCallback(
    (classId, decision, rejectReason, riskAck) =>
      mutate(
        `/api/classes/${classId}/trial-respond`,
        'POST',
        { decision, rejectReason, riskAck },
        decision === 'Đã xác nhận' ? 'Đã xác nhận lịch dạy thử.' : 'Đã gửi lý do để bên kia đề xuất lịch mới.'
      ),
    [mutate]
  );

  const updateTutorProfile: TikTeachContextValue['updateTutorProfile'] = useCallback(
    (patch) => mutate('/api/tutors/profile', 'PATCH', patch, 'Đã lưu thông tin hồ sơ gia sư.'),
    [mutate]
  );

  const uploadTutorDocument: TikTeachContextValue['uploadTutorDocument'] = useCallback(
    (payload) => mutate('/api/tutors/documents', 'POST', payload, `Đã tải lên ${payload.docType.toLowerCase()}.`),
    [mutate]
  );

  const uploadTutorAvatar: TikTeachContextValue['uploadTutorAvatar'] = useCallback(
    (fileName, dataUrl) => mutate('/api/tutors/avatar', 'POST', { fileName, dataUrl }, 'Đã cập nhật ảnh đại diện.'),
    [mutate]
  );

  const deleteTutorDocument: TikTeachContextValue['deleteTutorDocument'] = useCallback(
    (documentId) => mutate(`/api/tutors/documents/${documentId}`, 'DELETE', undefined, 'Đã xóa giấy tờ.'),
    [mutate]
  );

  const submitOcrVerification: TikTeachContextValue['submitOcrVerification'] = useCallback(
    async (payload) => {
      const res = await apiFetch<{
        ocrStatus?: string;
        code?: string;
        canSubmitManualReview?: boolean;
        missingFields?: string[];
      }>('/api/ocr/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return {
          ok: false,
          code: res.code,
          error: res.error || 'Không thể phân tích ảnh căn cước.',
          canSubmitManualReview: res.canSubmitManualReview,
          missingFields: res.missingFields,
        };
      }
      announce(
        res.ocrStatus === 'Chờ thẩm định'
          ? 'OCR khớp thông tin. Hồ sơ đang chờ quản trị viên thẩm định.'
          : `Kết quả đối chiếu: ${res.ocrStatus}.`
      );
      return { ok: true, ocrStatus: res.ocrStatus };
    },
    [apiFetch, announce]
  );

  const submitManualOcrReview: TikTeachContextValue['submitManualOcrReview'] = useCallback(
    (payload) =>
      mutate<{ missingFields?: string[] }>(
        '/api/ocr/manual-submit',
        'POST',
        payload,
        'Đã gửi ảnh CCCD vào hàng chờ quản trị viên kiểm duyệt thủ công.'
      ),
    [mutate]
  );

  const applyToClass: TikTeachContextValue['applyToClass'] = useCallback(
    async (classId, intro, availableSlots, proposedFee) => {
      const tutor = stateRef.current.tutors.find((t) => t.id === stateRef.current.currentTutorId);
      if (!tutor) return { ok: false, error: 'Không tìm thấy hồ sơ gia sư.' };
      if (tutor.ocrStatus !== 'Đã xác minh') {
        return { ok: false, error: 'Hồ sơ cần được quản trị viên xác minh trước khi ứng tuyển.' };
      }
      return mutate(
        '/api/tutors/apply',
        'POST',
        { classId, intro, availableSlots, proposedFee: proposedFee ?? tutor.expectedFee },
        'Đã gửi hồ sơ ứng tuyển. Hệ thống đã tính điểm phù hợp và xếp hạng.'
      );
    },
    [mutate]
  );

  const respondClassOffer: TikTeachContextValue['respondClassOffer'] = useCallback(
    (offerId, decision, reason) =>
      mutate(
        `/api/offers/${offerId}/respond`,
        'POST',
        { decision, reason },
        decision === 'accept'
          ? 'Đã xác nhận nhận lớp. Vui lòng thanh toán phí nhận lớp trước hạn.'
          : 'Đã từ chối nhận lớp. Phụ huynh sẽ chọn ứng viên khác.'
      ),
    [mutate]
  );

  const createPaymentIntent: TikTeachContextValue['createPaymentIntent'] = useCallback(
    async (classId, method) => {
      const res = await apiFetch<{ intent?: PaymentIntentPreview }>(
        '/api/payments/create-intent',
        {
          method: 'POST',
          body: JSON.stringify({ classId, method }),
        }
      );
      if (!res.ok || !res.intent) {
        return { ok: false, error: res.error || 'Không thể khởi tạo phiên thanh toán.' };
      }
      return { ok: true, intent: res.intent };
    },
    [apiFetch]
  );

  const confirmPaymentIntent: TikTeachContextValue['confirmPaymentIntent'] = useCallback(
    async (intentId, extra) => {
      const res = await apiFetch<{ unlockedPhone?: string }>('/api/payments/confirm', {
        method: 'POST',
        body: JSON.stringify({ intentId, ...extra }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Thanh toán chưa được xác nhận.' };
      }
      announce('Thanh toán thành công. Phí được ký quỹ, thông tin liên hệ đã mở.');
      return { ok: true, unlockedPhone: res.unlockedPhone };
    },
    [apiFetch, announce]
  );

  const proposeTrialSchedule: TikTeachContextValue['proposeTrialSchedule'] = useCallback(
    async (classId, payload) => {
      const todayYmd = new Date().toISOString().slice(0, 10);
      if (payload.date < todayYmd) {
        return { ok: false, error: 'Không thể chọn ngày dạy thử trong quá khứ.' };
      }
      const cls = stateRef.current.classes.find((c) => c.id === classId);
      const refStart = cls?.unlockedAt || new Date().toISOString();
      const diffDays = daysBetween(refStart, payload.date);
      const limit = stateRef.current.config.trialWarningDays;
      if (diffDays > limit && !payload.riskAck) {
        return {
          ok: false,
          error: `Lịch hẹn cách ngày mở thông tin ${diffDays} ngày (quá mốc ${limit} ngày). Vui lòng xác nhận bạn đã hiểu lưu ý hoàn tiền trước khi gửi.`,
        };
      }
      return mutate(
        `/api/classes/${classId}/trial-schedule`,
        'POST',
        payload,
        'Đã gửi đề xuất lịch dạy thử, chờ bên còn lại xác nhận.'
      );
    },
    [mutate]
  );

  const addTrialLog: TikTeachContextValue['addTrialLog'] = useCallback(
    (classId, payload) => mutate(`/api/classes/${classId}/trial-logs`, 'POST', payload, 'Đã lưu nhật ký buổi dạy thử.'),
    [mutate]
  );

  const proposeOfficialSchedule: TikTeachContextValue['proposeOfficialSchedule'] = useCallback(
    (classId, payload) =>
      mutate(`/api/classes/${classId}/official-schedule`, 'POST', payload, 'Đã gửi đề xuất lịch học chính thức.'),
    [mutate]
  );

  const respondOfficialSchedule: TikTeachContextValue['respondOfficialSchedule'] = useCallback(
    (scheduleId, decision, reason) =>
      mutate(
        `/api/official-schedules/${scheduleId}/respond`,
        'POST',
        { decision, reason },
        decision === 'agree' ? 'Đã chốt lịch học chính thức.' : 'Đã gửi lý do chưa đồng ý lịch học.'
      ),
    [mutate]
  );

  const addLessonLog: TikTeachContextValue['addLessonLog'] = useCallback(
    (classId, payload) => mutate(`/api/classes/${classId}/lesson-logs`, 'POST', payload, 'Đã lưu nhật ký buổi học.'),
    [mutate]
  );

  const confirmLessonLog: TikTeachContextValue['confirmLessonLog'] = useCallback(
    (logId, decision, feedback, escalate) =>
      mutate(
        `/api/lesson-logs/${logId}/confirm`,
        'POST',
        { decision, feedback, escalate },
        decision === 'confirm' ? 'Đã xác nhận buổi học.' : 'Đã gửi phản hồi về buổi học.'
      ),
    [mutate]
  );

  const uploadEvidence: TikTeachContextValue['uploadEvidence'] = useCallback(
    (classId, fileName, dataUrl) =>
      mutate<{ file?: { id: string; fileName: string; sizeBytes: number } }>(
        '/api/uploads/evidence',
        'POST',
        { classId, fileName, dataUrl },
        `Đã tải lên minh chứng ${fileName}.`
      ),
    [mutate]
  );

  const requestRefund: TikTeachContextValue['requestRefund'] = useCallback(
    (txId, reason) =>
      mutate(`/api/transactions/${txId}/refund-request`, 'POST', { reason }, 'Đã gửi yêu cầu hoàn tiền tới quản trị viên.'),
    [mutate]
  );

  const submitPostTrialConfirmation: TikTeachContextValue['submitPostTrialConfirmation'] = useCallback(
    (classId, _role, payload) =>
      mutate<{ requiresEvidence?: boolean }>(
        `/api/classes/${classId}/post-trial-confirm`,
        'POST',
        payload,
        'Đã ghi nhận xác nhận sau dạy thử của bạn.'
      ),
    [mutate]
  );

  const markNotificationRead = useCallback(
    (notiId: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === notiId ? { ...n, read: true } : n)),
      }));
      void apiFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ notiId }),
      });
    },
    [apiFetch]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.targetRole === prev.currentRole ? { ...n, read: true } : n
      ),
    }));
    void apiFetch('/api/notifications/read-all', { method: 'POST' });
    announce('Đã đánh dấu tất cả thông báo là đã đọc.');
  }, [apiFetch, announce]);

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotiPermission('unsupported');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserNotiPermission(perm);
      if (perm === 'granted') {
        announce('Đã bật thông báo đẩy trên trình duyệt.');
      }
    } catch {
      // ignore
    }
  }, [announce]);

  const subscribeClassRoom = useCallback((classId: string) => {
    subscribedRoomsRef.current.add(classId);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'subscribe',
          classId,
          role: stateRef.current.currentRole,
        })
      );
    }
  }, []);

  const sendTypingStatus = useCallback((classId: string, isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const role = stateRef.current.currentRole === 'tutor' ? 'tutor' : 'parent';
      const senderName =
        role === 'tutor'
          ? stateRef.current.tutors.find((t) => t.id === stateRef.current.currentTutorId)
              ?.fullName || 'Gia sư'
          : stateRef.current.accounts.find((a) => a.id === stateRef.current.currentParentId)
              ?.fullName || 'Phụ huynh';
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:typing',
          classId,
          senderRole: role,
          senderName,
          isTyping,
        })
      );
    }
  }, []);

  const markClassMessagesRead = useCallback(
    (classId: string) => {
      void apiFetch(`/api/messages/${classId}/read`, { method: 'POST' });
    },
    [apiFetch]
  );

  const sendClassMessage: TikTeachContextValue['sendClassMessage'] = useCallback(
    async (classId, content, attachment) => {
      const res = await apiFetch<{ message?: ClassMessage }>('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          classId,
          content,
          attachmentName: attachment?.name,
          attachmentUrl: attachment?.url,
        }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Không thể gửi tin nhắn.' };
      }
      announce('Đã gửi tin nhắn.');
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const submitDispute: TikTeachContextValue['submitDispute'] = useCallback(
    (payload) => mutate('/api/disputes', 'POST', payload, 'Đã gửi khiếu nại và lưu minh chứng.'),
    [mutate]
  );

  const supplementDispute: TikTeachContextValue['supplementDispute'] = useCallback(
    (disputeId, note, fileName, evidenceFileIds) =>
      mutate(
        `/api/disputes/${disputeId}/supplement`,
        'POST',
        { note, fileName, evidenceFileIds },
        'Đã bổ sung minh chứng cho hồ sơ.'
      ),
    [mutate]
  );

  const submitReview: TikTeachContextValue['submitReview'] = useCallback(
    (payload) => mutate('/api/reviews', 'POST', payload, 'Đã gửi đánh giá, điểm uy tín được cập nhật tự động.'),
    [mutate]
  );

  const moderateClassPost: TikTeachContextValue['moderateClassPost'] = useCallback(
    (classId, action, reason, restrictionLevel) =>
      mutate(
        `/api/admin/classes/${classId}/moderate`,
        'POST',
        { action, reason, restrictionLevel },
        `Đã cập nhật trạng thái kiểm duyệt: ${action}.`
      ),
    [mutate]
  );

  const reviewOcrProfile: TikTeachContextValue['reviewOcrProfile'] = useCallback(
    (tutorId, action, note) =>
      mutate(`/api/admin/tutors/${tutorId}/ocr-review`, 'POST', { action, note }, `Đã thẩm định hồ sơ: ${action}.`),
    [mutate]
  );

  const recordAdminIdImageView = useCallback(
    (tutorId: string) => {
      void apiFetch(`/api/admin/tutors/${tutorId}/view-id-image`, {
        method: 'POST',
      });
    },
    [apiFetch]
  );

  const settlePostTrialClass: TikTeachContextValue['settlePostTrialClass'] = useCallback(
    (classId, outcome, note, over14DayException, extra) =>
      mutate(
        `/api/admin/classes/${classId}/settle`,
        'POST',
        { outcome, note, over14DayException, ...extra },
        `Đã lưu kết luận "${outcome}" và thông báo cho hai bên.`
      ),
    [mutate]
  );

  const resolveDispute: TikTeachContextValue['resolveDispute'] = useCallback(
    (disputeId, authenticity, verdict, requestMoreInfo) =>
      mutate(
        `/api/admin/disputes/${disputeId}/resolve`,
        'POST',
        { authenticity, verdict, requestMoreInfo },
        requestMoreInfo ? 'Đã yêu cầu các bên bổ sung minh chứng.' : 'Đã ghi nhận kết luận khiếu nại.'
      ),
    [mutate]
  );

  const updateAccountRestriction: TikTeachContextValue['updateAccountRestriction'] = useCallback(
    (accountId, restriction, reason, reputationDelta = 0) =>
      mutate(
        `/api/admin/accounts/${accountId}/restriction`,
        'POST',
        { restriction, reason, reputationDelta },
        `Đã cập nhật trạng thái tài khoản sang ${restriction}.`
      ),
    [mutate]
  );

  const updateSystemConfig: TikTeachContextValue['updateSystemConfig'] = useCallback(
    (nextConfig) =>
      mutate('/api/admin/config', 'PUT', nextConfig, 'Đã cập nhật cấu hình tham số và ghi nhật ký hệ thống.'),
    [mutate]
  );

  const queryParams = new URLSearchParams(urlState.search);

  const currentAccount: AccountRecord | null = (() => {
    if (state.currentRole === 'guest') return null;
    if (state.currentAccountId) {
      const found = state.accounts.find((a) => a.id === state.currentAccountId);
      if (found) return found;
    }
    if (state.currentRole === 'parent') {
      return state.accounts.find((a) => a.id === state.currentParentId) || state.accounts.find((a) => a.role === 'parent') || null;
    }
    if (state.currentRole === 'tutor') {
      const t = state.tutors.find((x) => x.id === state.currentTutorId);
      return (t ? state.accounts.find((a) => a.id === t.userId) : null) || state.accounts.find((a) => a.role === 'tutor') || null;
    }
    return state.accounts.find((a) => a.role === 'admin') || null;
  })();

  const peerCustomerRole: 'parent' | 'tutor' | null =
    currentAccount && (currentAccount.role === 'parent' || currentAccount.role === 'tutor')
      ? currentAccount.role === 'parent'
        ? 'tutor'
        : 'parent'
      : null;

  const hasPeerCustomerAccount = Boolean(
    currentAccount &&
      peerCustomerRole &&
      (state.hasPeerCustomerAccount ??
        state.accounts.some(
          (a) =>
            a.email.toLowerCase() === currentAccount.email.toLowerCase() &&
            a.role === peerCustomerRole
        ))
  );

  return (
    <TikTeachContext.Provider
      value={{
        state,
        currentPath: urlState.path,
        queryParams,
        viewSimMode,
        liveMessage,
        shortlistedClassIds,
        shortlistOpen,
        wsConnected,
        typingByClass,
        browserNotiPermission,
        currentAccount,
        peerCustomerRole,
        hasPeerCustomerAccount,
        setViewSimMode,
        setShortlistOpen,
        toggleShortlistClass,
        moveShortlistClass,
        clearShortlist,
        announce,
        navigate,
        switchRole,
        switchCustomerRole,
        activatePeerRole,
        resetDemoData,
        refreshState,
        registerAccount,
        verifyEmailOtp,
        resendEmailOtp,
        loginAccount,
        forgotPasswordRequest,
        resetPasswordWithOtp,
        changePassword,
        logout,
        updateAccountSettings,
        updateDraftPost,
        submitNewClass,
        resubmitClass,
        closeClassPost,
        selectTutorsForClass,
        respondTrialSchedule,
        updateTutorProfile,
        uploadTutorDocument,
        uploadTutorAvatar,
        deleteTutorDocument,
        submitOcrVerification,
        submitManualOcrReview,
        applyToClass,
        respondClassOffer,
        createPaymentIntent,
        confirmPaymentIntent,
        proposeTrialSchedule,
        addTrialLog,
        proposeOfficialSchedule,
        respondOfficialSchedule,
        addLessonLog,
        confirmLessonLog,
        uploadEvidence,
        requestRefund,
        submitPostTrialConfirmation,
        markNotificationRead,
        markAllNotificationsRead,
        requestBrowserNotificationPermission,
        sendClassMessage,
        markClassMessagesRead,
        subscribeClassRoom,
        sendTypingStatus,
        submitDispute,
        supplementDispute,
        submitReview,
        moderateClassPost,
        reviewOcrProfile,
        recordAdminIdImageView,
        settlePostTrialClass,
        resolveDispute,
        updateAccountRestriction,
        updateSystemConfig,
      }}
    >
      {children}
    </TikTeachContext.Provider>
  );
};

export function useTikTeach(): TikTeachContextValue {
  const ctx = useContext(TikTeachContext);
  if (!ctx) throw new Error('useTikTeach must be used inside TikTeachProvider');
  return ctx;
}

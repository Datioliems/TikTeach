import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createSeedState, LEGACY_IMAGE_MAP } from '../data/seedData';
import {
  AccountRecord,
  AccountRestriction,
  AppNotification,
  ClassMessage,
  ClassPosting,
  SystemConfig,
  TikTeachState,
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
  sandboxOtpPreview?: string;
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
    role?: 'parent' | 'tutor' | 'admin'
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
    role?: 'parent' | 'tutor' | 'admin';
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
  // Parent Class Flows (PG-08..11)
  updateDraftPost: (patch: Partial<TikTeachState['draftPost']>) => void;
  submitNewClass: () => ClassPosting;
  resubmitClass: (classId: string, patch: Partial<ClassPosting>) => void;
  closeClassPost: (classId: string, reason: string) => void;
  selectTutorsForClass: (
    classId: string,
    orderedTutorIds: string[]
  ) => { ok: boolean; error?: string };
  respondTrialSchedule: (
    classId: string,
    decision: 'Đã xác nhận' | 'Từ chối',
    rejectReason?: string,
    parentRiskAck?: boolean
  ) => void;
  // Tutor Flows (PG-13..19)
  updateTutorProfile: (patch: Partial<TikTeachState['tutors'][0]>) => void;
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
  }>;
  submitManualOcrReview: (payload: {
    frontImage?: string;
    backImage?: string;
    declaredDob?: string;
    declaredCccd?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  applyToClass: (
    classId: string,
    intro: string,
    availableSlots: string[]
  ) => { ok: boolean; error?: string };
  createPaymentIntent: (
    classId: string,
    method: 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa'
  ) => Promise<{ ok: boolean; intent?: PaymentIntentPreview; error?: string }>;
  confirmPaymentIntent: (
    intentId: string,
    extra?: { otpCode?: string; cardLast4?: string }
  ) => Promise<{ ok: boolean; error?: string; unlockedPhone?: string }>;
  proposeTrialSchedule: (
    classId: string,
    payload: {
      date: string;
      time: string;
      mode: 'Trực tiếp' | 'Trực tuyến';
      location: string;
      riskAck: boolean;
    }
  ) => { ok: boolean; error?: string };
  addTrialLog: (
    classId: string,
    payload: {
      sessionDate: string;
      durationMinutes: number;
      content: string;
      tutorComment: string;
      completed: boolean;
    }
  ) => void;
  requestRefund: (txId: string, reason: string) => void;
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
    }
  ) => void;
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
  }) => void;
  supplementDispute: (disputeId: string, note: string, fileName?: string) => void;
  submitReview: (payload: { classId: string; rating: number; comment: string }) => void;
  // Admin Workflows (PG-25..33)
  moderateClassPost: (
    classId: string,
    action: 'Đã duyệt' | 'Yêu cầu sửa' | 'Từ chối' | 'Cảnh báo tài khoản',
    reason: string,
    restrictionLevel?: AccountRestriction
  ) => void;
  reviewOcrProfile: (
    tutorId: string,
    action: 'Đã xác minh' | 'Cần bổ sung' | 'Từ chối',
    note: string
  ) => void;
  recordAdminIdImageView: (tutorId: string) => void;
  settlePostTrialClass: (
    classId: string,
    outcome: 'Hoàn tiền' | 'Không hoàn tiền' | 'Hủy lớp' | 'Mở lại lớp',
    note: string,
    over14DayException?: boolean
  ) => void;
  resolveDispute: (disputeId: string, authenticity: string, verdict: string) => void;
  updateAccountRestriction: (
    accountId: string,
    restriction: AccountRestriction,
    reason: string,
    reputationDelta?: number
  ) => void;
  updateSystemConfig: (nextConfig: SystemConfig) => void;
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
        }
      });
      const label =
        role === 'guest'
          ? 'Khách chưa đăng nhập'
          : role === 'parent'
          ? 'Phụ huynh'
          : 'Gia sư';
      announce(`Đã chuyển sang góc nhìn ${label}.`);
    },
    [apiFetch, announce, navigate]
  );

  const resetDemoData = useCallback(async () => {
    authTokenRef.current = null;
    setViewSimMode('normal');
    setShortlistedClassIds(['cls-1']);
    await apiFetch('/api/demo/reset', { method: 'POST' });
    announce('Đã đặt lại dữ liệu hệ thống TikTeach về trạng thái ban đầu.');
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

  const submitNewClass = useCallback(() => {
    const nowIso = new Date().toISOString();
    const deadline24h = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const appDeadline = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const parentAcc =
      stateRef.current.accounts.find((a) => a.id === stateRef.current.currentParentId) ||
      stateRef.current.accounts[0];
    const nextNum = stateRef.current.classes.length + 1;
    const draft = stateRef.current.draftPost;
    const newCls: ClassPosting = {
      id: `cls-${Date.now()}`,
      code: `TT-2026-${String(nextNum).padStart(2, '0')}`,
      parentId: parentAcc.id,
      parentName: parentAcc.fullName,
      subject: draft.subject,
      grade: draft.grade,
      district: draft.district,
      mode: draft.mode,
      scheduleText: draft.scheduleText,
      sessionsPerWeek: draft.sessionsPerWeek,
      feePerSession: draft.feePerSession,
      requirements: draft.requirements,
      studentNote: draft.studentNote,
      status: 'Đang tuyển',
      moderationStatus: 'Chờ duyệt',
      createdAt: nowIso,
      approvalDeadline: deadline24h,
      applicationDeadline: appDeadline,
      selectedTutorIds: [],
      protectedParentPhoneRef: parentAcc.phone,
      parentConfirmation: { submitted: false },
      tutorConfirmation: { submitted: false },
    };

    setState((prev) => ({
      ...prev,
      classes: [newCls, ...prev.classes],
    }));

    void apiFetch('/api/classes', {
      method: 'POST',
      body: JSON.stringify(draft),
    });

    announce(`Đã gửi bài đăng ${newCls.code}. Quản trị viên sẽ duyệt trong 24 giờ.`);
    return newCls;
  }, [apiFetch, announce]);

  const resubmitClass: TikTeachContextValue['resubmitClass'] = useCallback(
    (classId, patch) => {
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId
            ? {
                ...c,
                ...patch,
                moderationStatus: 'Chờ duyệt',
                moderationReason: undefined,
                approvalDeadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
              }
            : c
        ),
      }));
      void apiFetch(`/api/classes/${classId}/resubmit`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      announce('Đã sửa và gửi lại bài đăng để quản trị viên kiểm duyệt.');
    },
    [apiFetch, announce]
  );

  const closeClassPost: TikTeachContextValue['closeClassPost'] = useCallback(
    (classId, reason) => {
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId ? { ...c, status: 'Đã hủy', cancelReason: reason } : c
        ),
      }));
      void apiFetch(`/api/classes/${classId}/close`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      announce('Đã đóng bài đăng lớp học.');
    },
    [apiFetch, announce]
  );

  const selectTutorsForClass: TikTeachContextValue['selectTutorsForClass'] = useCallback(
    (classId, orderedTutorIds) => {
      const cls = stateRef.current.classes.find((c) => c.id === classId);
      if (!cls) return { ok: false, error: 'Không tìm thấy bài đăng.' };
      if (orderedTutorIds.length === 0) {
        return { ok: false, error: 'Vui lòng chọn ít nhất 1 gia sư trước khi gửi lựa chọn.' };
      }
      if (orderedTutorIds.length > 3) {
        return { ok: false, error: 'Bạn chỉ có thể chọn tối đa 3 gia sư cho mỗi lớp.' };
      }
      if (cls.assignedTutorId) {
        return { ok: false, error: 'Lớp này đã chốt gia sư và đang chờ thanh toán.' };
      }
      const primaryTutorId = orderedTutorIds[0];
      const tutorObj = stateRef.current.tutors.find((t) => t.id === primaryTutorId);
      if (tutorObj?.isBusyElsewhere) {
        return {
          ok: false,
          error: `${tutorObj.fullName} vừa nhận lớp khác và không còn khả dụng.`,
        };
      }
      const payDeadline = new Date(
        Date.now() + stateRef.current.config.paymentDeadlineHours * 3600 * 1000
      ).toISOString();

      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId
            ? {
                ...c,
                selectedTutorIds: orderedTutorIds,
                assignedTutorId: primaryTutorId,
                status: 'Được chọn',
                paymentDeadline: payDeadline,
              }
            : c
        ),
      }));

      void apiFetch(`/api/classes/${classId}/select-tutors`, {
        method: 'POST',
        body: JSON.stringify({ orderedTutorIds }),
      });
      announce(
        `Đã chốt lựa chọn gia sư ưu tiên cho lớp ${cls.code}. Hệ thống đã mở thời hạn thanh toán.`
      );
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const respondTrialSchedule: TikTeachContextValue['respondTrialSchedule'] = useCallback(
    (classId, decision, rejectReason, parentRiskAck) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        trialSchedules: prev.trialSchedules.map((s) =>
          s.classId === classId
            ? {
                ...s,
                parentStatus: decision,
                rejectReason: decision === 'Từ chối' ? rejectReason : undefined,
                parentRiskAckAt: parentRiskAck ? nowIso : s.parentRiskAckAt,
              }
            : s
        ),
        classes: prev.classes.map((c) =>
          c.id === classId
            ? { ...c, status: decision === 'Đã xác nhận' ? 'Chờ dạy thử' : 'Đã mở thông tin' }
            : c
        ),
      }));
      void apiFetch(`/api/classes/${classId}/trial-respond`, {
        method: 'POST',
        body: JSON.stringify({ decision, rejectReason, parentRiskAck }),
      });
      announce(
        decision === 'Đã xác nhận'
          ? 'Đã xác nhận lịch dạy thử.'
          : 'Đã gửi lý do từ chối để gia sư đề xuất lại lịch mới.'
      );
    },
    [apiFetch, announce]
  );

  const updateTutorProfile: TikTeachContextValue['updateTutorProfile'] = useCallback(
    (patch) => {
      setState((prev) => ({
        ...prev,
        tutors: prev.tutors.map((t) => (t.id === prev.currentTutorId ? { ...t, ...patch } : t)),
      }));
      void apiFetch('/api/tutors/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      announce('Đã lưu thông tin hồ sơ gia sư.');
    },
    [apiFetch, announce]
  );

  const submitOcrVerification: TikTeachContextValue['submitOcrVerification'] = useCallback(
    async (payload) => {
      const res = await apiFetch<{
        ocrStatus?: string;
        code?: string;
        canSubmitManualReview?: boolean;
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
        };
      }
      announce('Đã hoàn tất đối chiếu căn cước OCR.');
      return { ok: true, ocrStatus: res.ocrStatus };
    },
    [apiFetch, announce]
  );

  const submitManualOcrReview: TikTeachContextValue['submitManualOcrReview'] = useCallback(
    async (payload) => {
      const res = await apiFetch('/api/ocr/manual-submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Không thể gửi ảnh kiểm duyệt thủ công.' };
      }
      announce('Đã gửi ảnh CCCD vào hàng chờ quản trị viên kiểm duyệt thủ công.');
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const applyToClass: TikTeachContextValue['applyToClass'] = useCallback(
    (classId, intro, availableSlots) => {
      const tutor = stateRef.current.tutors.find((t) => t.id === stateRef.current.currentTutorId);
      if (!tutor) return { ok: false, error: 'Không tìm thấy hồ sơ gia sư.' };
      if (tutor.restriction === 'Tạm hạn chế' || tutor.restriction === 'Chặn') {
        return { ok: false, error: 'Tài khoản đang bị hạn chế nên tạm thời chưa thể ứng tuyển.' };
      }
      if (tutor.ocrStatus !== 'Đã xác minh') {
        return { ok: false, error: 'Cần hoàn tất xác minh căn cước OCR trước khi ứng tuyển.' };
      }
      const already = stateRef.current.applications.some(
        (a) => a.classId === classId && a.tutorId === tutor.id
      );
      if (already) {
        return { ok: false, error: 'Bạn đã gửi hồ sơ cho lớp này rồi.' };
      }
      void apiFetch('/api/tutors/apply', {
        method: 'POST',
        body: JSON.stringify({ classId, intro, availableSlots }),
      });
      announce('Đã gửi hồ sơ ứng tuyển thành công.');
      return { ok: true };
    },
    [apiFetch, announce]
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
      announce('Thanh toán thành công. Số điện thoại phụ huynh đã được mở.');
      return { ok: true, unlockedPhone: res.unlockedPhone };
    },
    [apiFetch, announce]
  );

  const proposeTrialSchedule: TikTeachContextValue['proposeTrialSchedule'] = useCallback(
    (classId, payload) => {
      const todayYmd = new Date().toISOString().slice(0, 10);
      if (payload.date < todayYmd) {
        return { ok: false, error: 'Không thể chọn ngày dạy thử trong quá khứ.' };
      }
      const cls = stateRef.current.classes.find((c) => c.id === classId);
      const refStart = cls?.unlockedAt || new Date().toISOString();
      const diffDays = daysBetween(refStart, payload.date);
      const isOver14 = diffDays > stateRef.current.config.trialWarningDays;
      if (isOver14 && !payload.riskAck) {
        return {
          ok: false,
          error: `Lịch hẹn cách ngày mở thông tin ${diffDays} ngày (quá mốc ${stateRef.current.config.trialWarningDays} ngày). Vui lòng xác nhận bạn đã hiểu lưu ý hoàn tiền trước khi gửi.`,
        };
      }
      void apiFetch(`/api/classes/${classId}/trial-schedule`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      announce('Đã ghi lịch dạy thử và gửi thông báo tới phụ huynh.');
      return { ok: true };
    },
    [apiFetch, announce]
  );

  const addTrialLog: TikTeachContextValue['addTrialLog'] = useCallback(
    (classId, payload) => {
      void apiFetch(`/api/classes/${classId}/trial-logs`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      announce('Đã lưu nhật ký buổi dạy thử.');
    },
    [apiFetch, announce]
  );

  const requestRefund: TikTeachContextValue['requestRefund'] = useCallback(
    (txId, reason) => {
      void apiFetch(`/api/transactions/${txId}/refund-request`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      announce('Đã gửi yêu cầu hoàn tiền tới quản trị viên.');
    },
    [apiFetch, announce]
  );

  const submitPostTrialConfirmation: TikTeachContextValue['submitPostTrialConfirmation'] =
    useCallback(
      (classId, _role, payload) => {
        void apiFetch(`/api/classes/${classId}/post-trial-confirm`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        announce('Đã ghi nhận xác nhận sau dạy thử của bạn.');
      },
      [apiFetch, announce]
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
    (payload) => {
      void apiFetch('/api/disputes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      announce('Đã gửi khiếu nại và lưu minh chứng.');
    },
    [apiFetch, announce]
  );

  const supplementDispute: TikTeachContextValue['supplementDispute'] = useCallback(
    (disputeId, note, fileName) => {
      void apiFetch(`/api/disputes/${disputeId}/supplement`, {
        method: 'POST',
        body: JSON.stringify({ note, fileName }),
      });
      announce('Đã bổ sung thông tin cho khiếu nại.');
    },
    [apiFetch, announce]
  );

  const submitReview: TikTeachContextValue['submitReview'] = useCallback(
    (payload) => {
      void apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      announce('Đã gửi đánh giá và cập nhật hồ sơ uy tín.');
    },
    [apiFetch, announce]
  );

  const moderateClassPost: TikTeachContextValue['moderateClassPost'] = useCallback(
    (classId, action, reason, restrictionLevel) => {
      void apiFetch(`/api/admin/classes/${classId}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ action, reason, restrictionLevel }),
      });
      announce(`Đã cập nhật trạng thái kiểm duyệt: ${action}.`);
    },
    [apiFetch, announce]
  );

  const reviewOcrProfile: TikTeachContextValue['reviewOcrProfile'] = useCallback(
    (tutorId, action, note) => {
      void apiFetch(`/api/admin/tutors/${tutorId}/ocr-review`, {
        method: 'POST',
        body: JSON.stringify({ action, note }),
      });
      announce(`Đã xử lý hồ sơ OCR: ${action}.`);
    },
    [apiFetch, announce]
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
    (classId, outcome, note, over14DayException) => {
      void apiFetch(`/api/admin/classes/${classId}/settle`, {
        method: 'POST',
        body: JSON.stringify({ outcome, note, over14DayException }),
      });
      announce(`Đã lưu quyết định "${outcome}".`);
    },
    [apiFetch, announce]
  );

  const resolveDispute: TikTeachContextValue['resolveDispute'] = useCallback(
    (disputeId, authenticity, verdict) => {
      void apiFetch(`/api/admin/disputes/${disputeId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ authenticity, verdict }),
      });
      announce('Đã ghi nhận kết luận khiếu nại.');
    },
    [apiFetch, announce]
  );

  const updateAccountRestriction: TikTeachContextValue['updateAccountRestriction'] =
    useCallback(
      (accountId, restriction, reason, reputationDelta = 0) => {
        void apiFetch(`/api/admin/accounts/${accountId}/restriction`, {
          method: 'POST',
          body: JSON.stringify({ restriction, reason, reputationDelta }),
        });
        announce(`Đã cập nhật trạng thái tài khoản sang ${restriction}.`);
      },
      [apiFetch, announce]
    );

  const updateSystemConfig: TikTeachContextValue['updateSystemConfig'] = useCallback(
    (nextConfig) => {
      void apiFetch('/api/admin/config', {
        method: 'PUT',
        body: JSON.stringify(nextConfig),
      });
      announce('Đã cập nhật cấu hình tham số và ghi nhật ký hệ thống.');
    },
    [apiFetch, announce]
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
      state.accounts.some(
        (a) =>
          a.email.toLowerCase() === currentAccount.email.toLowerCase() &&
          a.role === peerCustomerRole
      )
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
        submitOcrVerification,
        submitManualOcrReview,
        applyToClass,
        createPaymentIntent,
        confirmPaymentIntent,
        proposeTrialSchedule,
        addTrialLog,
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

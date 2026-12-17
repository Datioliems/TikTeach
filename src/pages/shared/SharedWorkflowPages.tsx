import type { ClassPosting, ReviewRecord } from '../../types/tikteach';
import { isClassParticipant, reviewStages } from '../../utils/classAccess';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  ImagePlus,
  Lock,
  Radio,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useTikTeach } from '../../store/TikTeachContext';
import { usePerceivedLoading } from '../../components/ui/EditorialSkeletons';
import { StateGuard, StatusBadge } from '../../components/ui/SharedUI';
import { formatDateTimeVi, formatDateVi } from '../../utils/format';

/* ============================================================================
 * PG-07 · CÀI ĐẶT TÀI KHOẢN
 * ========================================================================== */
export const AccountSettingsPage: React.FC = () => {
  const {
    state,
    currentAccount,
    peerCustomerRole,
    hasPeerCustomerAccount,
    switchCustomerRole,
    activatePeerRole,
    navigate,
    updateAccountSettings,
    changePassword,
    viewSimMode,
  } = useTikTeach();
  const currentAccId =
    currentAccount?.id ||
    (state.currentRole === 'parent'
      ? state.currentParentId
      : state.currentRole === 'tutor'
      ? state.tutors.find((t) => t.id === state.currentTutorId)?.userId || 'acc-tutor-1'
      : 'acc-admin-1');

  const account = currentAccount || state.accounts.find((a) => a.id === currentAccId) || state.accounts[0];
  const [roleSwitchBusy, setRoleSwitchBusy] = useState(false);

  const [fullName, setFullName] = useState(account.fullName);
  const [phone, setPhone] = useState(account.phone);
  const [notifyEmail, setNotifyEmail] = useState(account.notifyEmail);
  const [notifySms, setNotifySms] = useState(account.notifySms);
  const [notifyInApp, setNotifyInApp] = useState(account.notifyInApp);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  useEffect(() => {
    setFullName(account.fullName);
    setPhone(account.phone);
    setNotifyEmail(account.notifyEmail);
    setNotifySms(account.notifySms);
    setNotifyInApp(account.notifyInApp);
    setDirty(false);
  }, [account.id, account.fullName, account.phone, account.notifyEmail, account.notifySms, account.notifyInApp]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveErr('');
    setSavedMsg('');
    if (viewSimMode === 'error') {
      setSaveErr('Không thể lưu cài đặt lúc này. Mọi thay đổi của bạn vẫn được giữ nguyên.');
      return;
    }
    if (newPw && !oldPw) {
      setSaveErr('Vui lòng nhập mật khẩu hiện tại để xác nhận đổi mật khẩu.');
      return;
    }
    if (newPw && (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/[0-9]/.test(newPw))) {
      setSaveErr('Mật khẩu mới cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.');
      return;
    }

    setSaving(true);
    const profileRes = await updateAccountSettings({
      fullName,
      phone,
      notifyEmail,
      notifySms,
      notifyInApp,
    });
    if (!profileRes.ok) {
      setSaving(false);
      setSaveErr(profileRes.error || 'Không thể lưu cài đặt tài khoản.');
      return;
    }

    if (newPw) {
      const pwRes = await changePassword({ oldPassword: oldPw, newPassword: newPw });
      if (!pwRes.ok) {
        setSaving(false);
        setSaveErr(pwRes.error || 'Mật khẩu hiện tại không đúng.');
        return;
      }
    }

    setSaving(false);
    setDirty(false);
    setOldPw('');
    setNewPw('');
    setSavedMsg(
      newPw
        ? 'Đã lưu thông tin, cập nhật mật khẩu mới và tùy chọn thông báo.'
        : 'Đã lưu thông tin và tùy chọn thông báo.'
    );
  };

  return (
    <div className="mx-auto max-w-[780px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <p className="tt-kicker text-[#1B5E4A]">
            {account.role === 'admin'
              ? 'Cổng Nhân viên hệ thống'
              : `Cổng Khách · ${account.role === 'parent' ? 'Phụ huynh' : 'Gia sư'}`}
          </p>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">Cài đặt tài khoản</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Cập nhật thông tin liên hệ, đổi mật khẩu và kênh nhận thông báo.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-semibold ${
            account.emailVerified !== false
              ? 'border-[#1B5E4A]/30 bg-[#E8F2EE] text-[#1B5E4A]'
              : 'border-[#9A3412]/30 bg-[#FDF0EA] text-[#9A3412]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{account.emailVerified !== false ? 'Email đã xác thực' : 'Email chưa xác thực'}</span>
        </span>
      </div>

      {currentAccount && (currentAccount.role === 'parent' || currentAccount.role === 'tutor') && peerCustomerRole && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1B5E4A]/30 bg-[#E8F2EE]/60 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-[#0F241D]">
              Email {currentAccount.email} — dùng chung Phụ huynh &amp; Gia sư
            </p>
            <p className="mt-0.5 text-[13px] text-[#51605A]">
              {hasPeerCustomerAccount
                ? `Email này đã kích hoạt cả hai vai trò Phụ huynh và Gia sư. Hiện tại bạn đang ở vai trò ${currentAccount.role === 'parent' ? 'Phụ huynh' : 'Gia sư'}.`
                : `Bạn có thể kích hoạt thêm vai trò ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'} trên cùng địa chỉ email này.`}
            </p>
          </div>
          <button
            type="button"
            disabled={roleSwitchBusy}
            onClick={async () => {
              setSaveErr('');
              setSavedMsg('');
              setRoleSwitchBusy(true);
              const res = hasPeerCustomerAccount
                ? await switchCustomerRole(peerCustomerRole)
                : await activatePeerRole(peerCustomerRole);
              setRoleSwitchBusy(false);
              if (!res.ok) {
                setSaveErr(res.error || 'Không thể chuyển vai trò.');
                return;
              }
              navigate(peerCustomerRole === 'parent' ? '/phu-huynh/bai-dang' : '/gia-su/ho-so');
            }}
            className="tt-press inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            <ArrowLeftRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
            <span>
              {roleSwitchBusy
                ? 'Đang xử lý…'
                : hasPeerCustomerAccount
                ? `Chuyển sang ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'}`
                : `Kích hoạt thêm ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'}`}
            </span>
          </button>
        </div>
      )}

      {savedMsg && (
        <div role="status" aria-live="polite" className="mt-5 rounded-xl border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] font-semibold text-[#235699]">
          {savedMsg}
        </div>
      )}
      {saveErr && (
        <div role="alert" className="mt-5 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-4 text-[15px] font-semibold text-[#C22E2E]">
          {saveErr}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-6 space-y-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="space-y-4">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Thông tin cá nhân</h2>
          <div>
            <label htmlFor="st-name" className="block text-[14px] font-semibold text-[#0F241D]">
              Họ và tên
            </label>
            <input
              id="st-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="st-phone" className="block text-[14px] font-semibold text-[#0F241D]">
              Số điện thoại
            </label>
            <input
              id="st-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setDirty(true);
              }}
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-[#D8DFDC] pt-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Đổi mật khẩu (tùy chọn)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="st-oldpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu hiện tại
              </label>
              <input
                id="st-oldpw"
                type="password"
                autoComplete="current-password"
                value={oldPw}
                onChange={(e) => {
                  setOldPw(e.target.value);
                  setDirty(true);
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            <div>
              <label htmlFor="st-newpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu mới
              </label>
              <input
                id="st-newpw"
                type="password"
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => {
                  setNewPw(e.target.value);
                  setDirty(true);
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#D8DFDC] pt-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Tùy chọn nhận thông báo</h2>
          {[
            { id: 'n-app', label: 'Thông báo trong ứng dụng theo từng bước lớp học', val: notifyInApp, set: setNotifyInApp },
            { id: 'n-email', label: 'Nhận email nhắc mốc thời hạn quan trọng', val: notifyEmail, set: setNotifyEmail },
            { id: 'n-sms', label: 'Nhận tin nhắn khi có lịch dạy thử hoặc chốt lớp', val: notifySms, set: setNotifySms },
          ].map((opt) => (
            <label key={opt.id} className="flex min-h-[44px] cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => {
                  opt.set(e.target.checked);
                  setDirty(true);
                }}
                className="h-5 w-5 accent-[#0F241D]"
              />
              <span className="text-[15px] text-[#0F241D]">{opt.label}</span>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#D8DFDC] pt-5">
          <button
            type="submit"
            disabled={saving}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
          {dirty && (
            <span className="text-[14px] font-medium text-[#9A3412]">
              Có thay đổi chưa lưu
            </span>
          )}
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
 * PG-12 · XÁC NHẬN SAU DẠY THỬ (BLIND CONFIRMATION)
 * ========================================================================== */
export const PostTrialConfirmationPage: React.FC<{ cls: ClassPosting }> = ({ cls }) => {
  const classId = cls.id;
  const { state, submitPostTrialConfirmation, navigate } = useTikTeach();
  const logs = state.trialLogs.filter((l) => l.classId === cls.id);

  const activeSide: 'parent' | 'tutor' = state.currentRole === 'tutor' ? 'tutor' : 'parent';
  const myConf = activeSide === 'parent' ? cls.parentConfirmation : cls.tutorConfirmation;
  const otherConf = activeSide === 'parent' ? cls.tutorConfirmation : cls.parentConfirmation;

  const reasonOptions =
    activeSide === 'parent'
      ? state.config.parentRejectReasons
      : state.config.tutorRejectReasons;

  const [decision, setDecision] = useState<'Tiếp tục' | 'Không tiếp tục'>('Tiếp tục');
  const [selectedReason, setSelectedReason] = useState('');
  const [otherText, setOtherText] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceFile, setEvidenceFile] = useState('');
  const [error, setError] = useState('');

  const chosenObj = reasonOptions.find((r) => r.label === selectedReason);
  const involvesOtherParty = Boolean(chosenObj?.involvesOtherParty);
  const bothSubmitted = cls.parentConfirmation.submitted && cls.tutorConfirmation.submitted;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (decision === 'Không tiếp tục') {
      if (!selectedReason) {
        setError('Vui lòng chọn một lý do trong danh sách.');
        return;
      }
      if (selectedReason === 'Lý do khác' && !otherText.trim()) {
        setError('Vui lòng nhập nội dung lý do khác.');
        return;
      }
      if (involvesOtherParty && evidenceNote.trim().length < 8) {
        setError('Với lý do liên quan đến bên còn lại, vui lòng mô tả chi tiết sự việc.');
        return;
      }
    }
    submitPostTrialConfirmation(cls.id, activeSide, {
      decision,
      reason: decision === 'Không tiếp tục' ? selectedReason : undefined,
      otherReasonText: selectedReason === 'Lý do khác' ? otherText.trim() : undefined,
      involvesOtherParty,
      evidenceNote: involvesOtherParty ? evidenceNote.trim() : undefined,
      evidenceFileName: evidenceFile || undefined,
    });
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
            {cls.code} · Góc nhìn {activeSide === 'parent' ? 'Phụ huynh' : 'Gia sư'}
          </span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Xác nhận sau dạy thử — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {/* Trial Log Summary */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
        <h2 className="text-[18px] font-bold text-[#0F241D]">Tóm tắt buổi dạy thử từ nhật ký</h2>
        {logs.length === 0 ? (
          <p className="mt-2 text-[15px] text-[#51605A]">Chưa có nhật ký chi tiết buổi dạy thử.</p>
        ) : (
          <div className="mt-3 space-y-2 text-[15px]">
            <p className="font-semibold text-[#0F241D]">{logs[0].content}</p>
            <p className="text-[#51605A]">{logs[0].tutorComment}</p>
          </div>
        )}
      </section>

      {/* Blind confirmation state */}
      {myConf.submitted ? (
        <section className="space-y-4 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <div className="rounded-lg border border-[#1B5E4A]/50 bg-[#E8F2EE]/50 p-4">
            <p className="font-bold text-[#0F241D]">
              Bạn đã gửi xác nhận: {myConf.decision}
            </p>
            {myConf.reason && <p className="mt-1 text-[14px]">Lý do: {myConf.reason}</p>}
          </div>

          {!bothSubmitted ? (
            <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[15px] text-[#9A3412]">
              <strong>Đang chờ {activeSide === 'parent' ? 'Gia sư' : 'Phụ huynh'} xác nhận.</strong>{' '}
              Quyết định của mỗi bên sẽ được giữ kín cho đến khi cả hai cùng gửi xong.
            </div>
          ) : (
            <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#0F241D]">
              <p className="font-bold text-[#235699]">
                Cả hai bên đã hoàn tất xác nhận → Lớp chuyển sang: {cls.status}
              </p>
              <p className="mt-1">
                Phản hồi bên còn lại: <strong>{otherConf.decision}</strong>
                {otherConf.reason ? ` (${otherConf.reason})` : ''}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {cls.status === 'Dạy chính thức' ? (
                  <a
                    href="/danh-gia"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/danh-gia');
                    }}
                    className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Đánh giá bên còn lại
                  </a>
                ) : (
                  <a
                    href="/khieu-nai"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/khieu-nai');
                    }}
                    className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Gửi khiếu nại / theo dõi xử lý
                  </a>
                )}
              </div>
            </div>
          )}
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <p className="text-[14px] text-[#51605A]">
            Xác nhận của mỗi bên được bảo mật độc lập cho đến khi cả hai cùng hoàn tất.
          </p>

          <fieldset>
            <legend className="text-[16px] font-bold text-[#0F241D]">Quyết định của bạn sau dạy thử</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(['Tiếp tục', 'Không tiếp tục'] as const).map((opt) => (
                <label
                  key={opt}
                  className={`tt-press flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-4 ${
                    decision === opt ? 'border-[#0F241D] bg-[#E8F2EE]/45' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                  }`}
                >
                  <input
                    type="radio"
                    name="pt-decision"
                    checked={decision === opt}
                    onChange={() => setDecision(opt)}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  <span className="font-bold text-[#0F241D]">{opt}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {decision === 'Không tiếp tục' && (
            <div className="space-y-4 border-t border-[#D8DFDC] pt-4">
              <fieldset>
                <legend className="text-[15px] font-bold text-[#0F241D]">
                  Chọn lý do ({activeSide === 'parent' ? 'Dành cho Phụ huynh' : 'Dành cho Gia sư'})
                </legend>
                <div className="mt-2 space-y-2">
                  {[...reasonOptions, { label: 'Lý do khác', involvesOtherParty: false }].map((r) => (
                    <label
                      key={r.label}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 ${
                        selectedReason === r.label ? 'border-[#0F241D] bg-[#ECEFED]' : 'border-[#D8DFDC] hover:bg-[#ECEFED]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pt-reason"
                        checked={selectedReason === r.label}
                        onChange={() => setSelectedReason(r.label)}
                        className="h-4 w-4 accent-[#0F241D]"
                      />
                      <span className="text-[15px] text-[#0F241D]">{r.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {selectedReason === 'Lý do khác' && (
                <div>
                  <label htmlFor="pt-other" className="block text-[14px] font-semibold text-[#0F241D]">
                    Nêu rõ lý do khác
                  </label>
                  <input
                    id="pt-other"
                    type="text"
                    value={otherText}
                    onChange={(e) => setOtherText(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
                  />
                </div>
              )}

              {involvesOtherParty && (
                <div className="space-y-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4">
                  <p className="text-[14px] font-bold text-[#9A3412]">
                    Lý do liên quan đến bên còn lại — vui lòng mô tả sự việc và đính kèm minh chứng nếu có
                  </p>
                  <div>
                    <label htmlFor="pt-evnote" className="block text-[14px] font-semibold text-[#0F241D]">
                      Mô tả sự việc cụ thể
                    </label>
                    <textarea
                      id="pt-evnote"
                      rows={3}
                      value={evidenceNote}
                      onChange={(e) => setEvidenceNote(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[15px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pt-evfile" className="block text-[14px] font-semibold text-[#0F241D]">
                      Tải lên minh chứng (tùy chọn)
                    </label>
                    <input
                      id="pt-evfile"
                      type="file"
                      onChange={(e) => setEvidenceFile(e.target.files?.[0]?.name || '')}
                      className="mt-1 block text-[14px]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && <p className="text-[14px] font-semibold text-[#C22E2E]">{error}</p>}

          <button
            type="submit"
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            Gửi xác nhận sau dạy thử
          </button>
        </form>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-20 · TRUNG TÂM THÔNG BÁO
 * ========================================================================== */
export const NotificationsPage: React.FC = () => {
  const {
    state,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
    wsConnected,
    browserNotiPermission,
    requestBrowserNotificationPermission,
  } = useTikTeach();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const isNotiLoading = usePerceivedLoading([filter], 150);

  const roleNotis = state.notifications.filter((n) =>
    state.currentRole === 'guest' ? true : n.targetRole === state.currentRole
  );
  const shown = filter === 'unread' ? roleNotis.filter((n) => !n.read) : roleNotis;

  const channelLabel = (ch: 'in-app' | 'email' | 'sms') =>
    ch === 'in-app' ? 'Trong ứng dụng' : ch === 'email' ? 'Email' : 'SMS';

  return (
    <div className="mx-auto max-w-[920px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[32px] font-bold text-[#0F241D]">Trung tâm thông báo</h1>
            {wsConnected && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1B5E4A]/30 bg-[#E8F2EE] px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đồng bộ trực tiếp</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {browserNotiPermission !== 'unsupported' && browserNotiPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => void requestBrowserNotificationPermission()}
              className="tt-press min-h-[44px] rounded-lg border border-[#1B5E4A] bg-[#E8F2EE] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#D7E9E2]"
            >
              {browserNotiPermission === 'denied'
                ? 'Thông báo trình duyệt đang tắt'
                : 'Bật thông báo trình duyệt'}
            </button>
          )}
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Đánh dấu tất cả đã đọc
          </button>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`tt-press min-h-[40px] rounded-lg px-5 text-[14px] font-semibold ${
            filter === 'all' ? 'bg-[#0F241D] text-white' : 'border border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
          }`}
        >
          Tất cả ({roleNotis.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`tt-press min-h-[40px] rounded-lg px-5 text-[14px] font-semibold ${
            filter === 'unread' ? 'bg-[#0F241D] text-white' : 'border border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
          }`}
        >
          Chưa đọc ({roleNotis.filter((n) => !n.read).length})
        </button>
      </div>

      <div className="mt-6">
        <StateGuard
          isLoading={isNotiLoading}
          loadingVariant="list"
          skeletonCount={4}
          isEmpty={shown.length === 0}
          emptyTitle="Chưa có thông báo."
        >
          <div className="divide-y divide-[#D8DFDC] overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
            {shown.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-center justify-between gap-4 p-5 ${
                  n.read ? 'bg-white' : 'bg-[#E8F2EE]/35'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[14px]">
                    <Bell className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                    <span className="font-semibold text-[#1B5E4A]">{n.actor}</span>
                    {!n.read && <span className="font-bold text-[#0F241D]">· Mới</span>}
                    {n.deadlineText && (
                      <span className="font-mono-tabular font-semibold text-[#9A3412]">
                        · {n.deadlineText}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[17px] font-bold text-[#0F241D]">{n.title}</p>
                  <p className="mt-0.5 text-[15px] text-[#51605A]">
                    Việc cần làm: {n.actionRequired} · {formatDateTimeVi(n.createdAt)}
                  </p>
                  {n.channelsDelivered && n.channelsDelivered.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {n.channelsDelivered.map((ch) => (
                        <span
                          key={ch}
                          className="rounded border border-[#D8DFDC] bg-[#F6F8F7] px-2 py-0.5 text-[12px] font-medium text-[#51605A]"
                        >
                          {channelLabel(ch)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={n.linkTo}
                  onClick={(e) => {
                    e.preventDefault();
                    markNotificationRead(n.id);
                    navigate(n.linkTo);
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Xử lý ngay
                </a>
              </div>
            ))}
          </div>
        </StateGuard>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-21 · TIN NHẮN TRONG LỚP
 * ========================================================================== */
export const ClassMessagingPage: React.FC<{ cls: ClassPosting }> = ({ cls }) => {
  const classId = cls.id;
  const {
    state,
    sendClassMessage,
    subscribeClassRoom,
    markClassMessagesRead,
    sendTypingStatus,
    typingByClass,
    wsConnected,
    viewSimMode,
  } = useTikTeach();

  const isUnlocked =
    Boolean(cls.unlockedAt) ||
    ['Đã mở thông tin', 'Chờ dạy thử', 'Dạy chính thức', 'Chờ xử lý', 'Đã kết thúc'].includes(
      cls.status
    );
  const classMsgs = state.messages.filter((m) => m.classId === cls.id);
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const typingTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isMessagesLoading = usePerceivedLoading([classId], 150) || viewSimMode === 'loading';

  const peerTyping = typingByClass[cls.id] || null;

  useEffect(() => {
    if (!isUnlocked) return;
    subscribeClassRoom(cls.id);
  }, [cls.id, isUnlocked, subscribeClassRoom]);

  useEffect(() => {
    if (!isUnlocked || classMsgs.length === 0) return;
    markClassMessagesRead(cls.id);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [cls.id, isUnlocked, classMsgs.length, markClassMessagesRead]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (isUnlocked) sendTypingStatus(cls.id, false);
    };
  }, [cls.id, isUnlocked, sendTypingStatus]);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!isUnlocked) return;
    sendTypingStatus(cls.id, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendTypingStatus(cls.id, false);
    }, 1800);
  };

  const handleAttachmentChange = (file?: File) => {
    if (!file) return;
    setSendError('');
    if (file.size > state.config.maxUploadMb * 1024 * 1024) {
      setSendError(`Tệp đính kèm vượt quá ${state.config.maxUploadMb} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ name: file.name, url: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !attachment) || sending) return;
    if (viewSimMode === 'error') {
      setSendError('Gửi tin nhắn thất bại do mất kết nối tạm thời. Nội dung của bạn vẫn được giữ nguyên.');
      return;
    }
    setSendError('');
    setSending(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    sendTypingStatus(cls.id, false);

    const res = await sendClassMessage(cls.id, text.trim(), attachment || undefined);
    setSending(false);
    if (!res.ok) {
      setSendError(res.error || 'Không thể gửi tin nhắn.');
      return;
    }
    setText('');
    setAttachment(null);
  };

  return (
    <div className="mx-auto max-w-[860px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Tin nhắn trong lớp — {cls.subject} {cls.grade}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {wsConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1B5E4A]/30 bg-[#E8F2EE] px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kênh trực tiếp</span>
            </span>
          )}
          <StatusBadge status={cls.status} />
        </div>
      </div>

      {!isUnlocked ? (
        <div className="mt-6 rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-6 text-[#0F241D]">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#9A3412]" aria-hidden="true" />
            <div>
              <h2 className="text-[18px] font-bold text-[#9A3412]">Khung tin nhắn chưa mở</h2>
              <p className="mt-1 text-[15px]">
                Kênh trao đổi trực tiếp trong lớp chỉ mở khi lớp đạt trạng thái Đã mở thông tin trở đi sau khi gia sư hoàn tất phí nhận lớp.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
          <div aria-live="polite" className="max-h-[440px] space-y-4 overflow-y-auto p-5">
            {isMessagesLoading ? (
              <div role="status" aria-busy="true" aria-label="Đang tải tin nhắn lớp" className="space-y-4">
                <span className="sr-only">Đang tải tin nhắn...</span>
                <div className="max-w-[75%] space-y-2 rounded-lg border border-[#D8DFDC] p-4">
                  <div className="tt-editorial-skeleton h-3.5 w-32 rounded" />
                  <div className="tt-editorial-skeleton h-4 w-64 rounded" />
                </div>
                <div className="ml-auto max-w-[75%] space-y-2 rounded-lg border border-[#D8DFDC] p-4">
                  <div className="tt-editorial-skeleton h-3.5 w-28 rounded" />
                  <div className="tt-editorial-skeleton h-4 w-56 rounded" />
                </div>
              </div>
            ) : classMsgs.length === 0 ? (
              <p className="text-[15px] text-[#51605A]">Chưa có tin nhắn nào trong lớp này.</p>
            ) : (
              classMsgs.map((m) => {
                const isOwnSide =
                  (state.currentRole === 'parent' && m.senderRole === 'parent') ||
                  (state.currentRole === 'tutor' && m.senderRole === 'tutor');
                const isSeenByPeer = Boolean(m.readBy && m.readBy.length >= 2);
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] rounded-lg border p-4 ${
                      m.senderRole === 'parent'
                        ? 'border-[#D8DFDC] bg-[#ECEFED]'
                        : 'ml-auto border-[#1B5E4A] bg-[#E8F2EE]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[13px] text-[#51605A]">
                      <span className="font-bold text-[#0F241D]">{m.senderName}</span>
                      <span className="font-mono-tabular">{formatDateTimeVi(m.createdAt)}</span>
                    </div>
                    {m.content && <p className="mt-1.5 whitespace-pre-wrap text-[15px] text-[#0F241D]">{m.content}</p>}
                    {m.attachmentUrl && (
                      <div className="mt-2.5 overflow-hidden rounded-lg border border-[#D8DFDC] bg-white p-2">
                        <img
                          src={m.attachmentUrl}
                          alt={m.attachmentName || 'Ảnh tài liệu đính kèm'}
                          className="max-h-56 w-auto rounded object-contain"
                        />
                        {m.attachmentName && (
                          <p className="mt-1 text-[12px] text-[#51605A]">{m.attachmentName}</p>
                        )}
                      </div>
                    )}
                    {m.policyWarning && (
                      <div className="mt-2 flex items-start gap-1.5 rounded border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-1.5 text-[12px] text-[#9A3412]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{m.policyWarning}</span>
                      </div>
                    )}
                    {isOwnSide && isSeenByPeer && (
                      <div className="mt-1.5 flex items-center justify-end gap-1 text-[12px] font-medium text-[#1B5E4A]">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Đã xem</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {peerTyping && (
              <div className="text-[13px] italic text-[#51605A]">
                {peerTyping.senderName} đang soạn tin nhắn...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="border-t border-[#D8DFDC] p-4">
            {sendError && (
              <div role="alert" className="mb-3 rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] text-[#C22E2E]">
                {sendError}
              </div>
            )}
            {attachment && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-2.5">
                <div className="flex items-center gap-3">
                  <img
                    src={attachment.url}
                    alt={attachment.name}
                    className="h-12 w-12 rounded border border-[#D8DFDC] object-cover"
                  />
                  <span className="text-[13px] font-medium text-[#0F241D]">{attachment.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#D8DFDC] bg-white text-[#51605A] hover:text-[#C22E2E]"
                  aria-label="Xóa ảnh đính kèm"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <label htmlFor="msg-input" className="block text-[14px] font-semibold text-[#0F241D]">
              Nội dung tin nhắn
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <label
                htmlFor="msg-attachment"
                className="tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                title="Đính kèm ảnh tài liệu"
              >
                <ImagePlus className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                <span className="hidden sm:inline">Ảnh tài liệu</span>
                <input
                  id="msg-attachment"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    handleAttachmentChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <input
                id="msg-input"
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="Nhập trao đổi về lịch học, tài liệu..."
                className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              <button
                type="submit"
                disabled={sending || (!text.trim() && !attachment)}
                className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{sending ? 'Đang gửi...' : sendError ? 'Gửi lại' : 'Gửi'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-22 · KHIẾU NẠI
 * ========================================================================== */
export const DisputesPage: React.FC = () => {
  const { state, submitDispute, supplementDispute, uploadEvidence } = useTikTeach();
  const [selectedClassId, setClassId] = useState('');
  const eligibleClasses = state.classes.filter((item) => isClassParticipant(state, item));
  const classId = eligibleClasses.some((item) => item.id === selectedClassId) ? selectedClassId : '';
  const [sending, setSending] = useState(false);
  const [category, setCategory] = useState('Gia sư vắng mặt hoặc đến trễ buổi dạy thử');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [supplementError, setSupplementError] = useState({id:'', message:''});
  const offerTrial = state.currentRole === 'parent' && eligibleClasses.some(c =>
    c.id === classId && c.assignedTutorId && ['Đã mở thông tin','Chờ dạy thử','Chờ xử lý'].includes(c.status));
  async function attach(form: HTMLFormElement, id: string) {
    const input = form.elements.namedItem('evidence') as HTMLInputElement;
    const ids: string[] = [];
    for (const file of Array.from(input.files || [])) {
      const data = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Không đọc được tệp minh chứng.'));
        reader.readAsDataURL(file);
      });
      const result = await uploadEvidence(id, file.name, data);
      if (!result.ok || !result.file) throw new Error(result.error || 'Không tải được minh chứng.');
      ids.push(result.file.id);
    }
    return ids;
  }
  const isDisputesLoading = usePerceivedLoading([], 170);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || !classId) return;
    const form = e.currentTarget;
    if (description.trim().length < 10) {
      setFormError('Vui lòng mô tả sự việc tối thiểu 10 ký tự.');
      return;
    }
    setFormError('');
    setSending(true);
    try {
      const proposedTrial = offerTrial ? String(new FormData(form).get('trial') || '') || undefined : undefined;
      const evidenceFileIds = await attach(form,classId);
      const result = await submitDispute({ classId, category, description: description.trim(), evidenceFiles: [], evidenceFileIds, proposedTrial });
      if (!result.ok) {
        setFormError(result.error || 'Chưa thể gửi khiếu nại. Vui lòng thử lại.');
        return;
      }
      setDescription('');
      form.reset();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không gửi được khiếu nại.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-8">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Khiếu nại và bảo vệ quyền lợi</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Gửi khiếu nại kèm bằng chứng (ảnh tin nhắn, lịch sử cuộc gọi, biên lai, ghi chú buổi học) và theo dõi tiến trình giải quyết.
        </p>
      </div>

      {/* My Disputes List */}
      <section>
        <h2 className="text-[20px] font-bold text-[#0F241D]">Khiếu nại của tôi</h2>
        <div className="mt-4">
          <StateGuard
            isLoading={isDisputesLoading}
            loadingVariant="list"
            skeletonCount={2}
            isEmpty={state.disputes.length === 0}
            emptyTitle="Chưa có khiếu nại nào."
          >
            <div className="space-y-4">
              {state.disputes.map((d) => (
            <article key={d.id} className="tt-surface-card rounded-xl border border-[#D8DFDC] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
                  {d.classCode} · {formatDateVi(d.createdAt)}
                </span>
                <span
                  className={`rounded-md border px-3 py-1 text-[14px] font-semibold ${
                    d.status === 'Đã giải quyết'
                      ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                      : d.status === 'Cần bổ sung thông tin'
                      ? 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                      : 'border-[#1B5E4A] bg-[#E8F2EE] text-[#0F241D]'
                  }`}
                >
                  {d.status}
                </span>
              </div>
              <h3 className="mt-2 text-[18px] font-bold text-[#0F241D]">{d.category}</h3>
              <p className="mt-1 text-[15px] text-[#51605A]">{d.description}</p>
              {d.evidenceFiles.length > 0 && (
                <p className="mt-2 text-[14px] text-[#0F241D]">
                  <strong>Minh chứng đã gửi:</strong> {d.evidenceFiles.join(', ')}
                </p>
              )}

              {d.proposedTrial && <p>Phụ huynh đề xuất dạy thử lúc {d.proposedTrial.replace('T',' ')} (giờ Việt Nam). Lịch chưa được xác nhận.</p>}
              {d.supplementNote && <p className="whitespace-pre-line">Bổ sung · {d.supplementNote}</p>}
              {d.status !== 'Đã giải quyết' && (
                <form className="mt-4 space-y-3 border-t pt-4" onSubmit={async e => {
                  e.preventDefault();
                  if (sending) return;
                  const form = e.currentTarget;
                  const note = String(new FormData(form).get('note') || '').trim();
                  setSending(true);
                  setSupplementError({id:'',message:''});
                  try {
                    const ids = await attach(form,d.classId);
                    if (!note && !ids.length) throw new Error('Nhập nội dung hoặc chọn tệp.');
                    const result = await supplementDispute(d.id,note,undefined,ids);
                    if (!result.ok) throw new Error(result.error || 'Chưa gửi được minh chứng.');
                    form.reset();
                  } catch (err) {
                    setSupplementError({id:d.id,message:err instanceof Error ? err.message : 'Vui lòng thử lại.'});
                  } finally { setSending(false); }
                }}>
                  {d.adminRequestNote && <p>Yêu cầu của quản trị viên · {d.adminRequestNote}</p>}
                  <label className="block">Bổ sung minh chứng
                    <textarea name="note" className="block w-full rounded-lg border p-2" placeholder="Mô tả thêm sự việc" />
                    <input type="file" multiple name="evidence" accept="image/png,image/jpeg,application/pdf" className="mt-2 block w-full" />
                  </label>
                  {supplementError.id === d.id && <p role="alert">{supplementError.message}</p>}
                  <button disabled={sending} className="rounded-lg bg-[#0F241D] px-5 py-2 text-white">Gửi bổ sung</button>
                </form>
              )}

              {d.resolution && (
                <div className="mt-4 rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[14px] text-[#0F241D]">
                  <p className="font-bold text-[#235699]">
                    Kết luận ngày {formatDateVi(d.resolution.decidedAt)}: {d.resolution.verdict}
                  </p>
                  <p className="mt-1">Đánh giá minh chứng: {d.resolution.authenticity}</p>
                </div>
              )}
            </article>
          ))}
            </div>
          </StateGuard>
        </div>
      </section>

      {/* New Dispute Form */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Tạo khiếu nại mới</h2>
        {eligibleClasses.length === 0 ? (
          <p className="mt-3 text-sm text-[#51605A]">Chưa có lớp liên quan đến tài khoản này để gửi khiếu nại.</p>
        ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dsp-cls" className="block text-[14px] font-semibold text-[#0F241D]">
                Lớp liên quan
              </label>
              <select
                id="dsp-cls"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
              >
                <option value="" disabled>Chọn lớp liên quan</option>
                {eligibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.subject} {c.grade}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dsp-cat" className="block text-[14px] font-semibold text-[#0F241D]">
                Loại vấn đề
              </label>
              <select
                id="dsp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
              >
                {[
                  'Gia sư vắng mặt hoặc đến trễ buổi dạy thử',
                  'Phụ huynh hủy lớp sau khi mở thông tin',
                  'Yêu cầu xem xét hoàn tiền ngoại lệ sau 14 ngày',
                  'Sai lệch thông tin hồ sơ / học phí',
                ].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="dsp-desc" className="block text-[14px] font-semibold text-[#0F241D]">
              Mô tả chi tiết sự việc (bắt buộc)
            </label>
            <textarea
              id="dsp-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
            />
          </div>

          <div>
            {offerTrial && <label className="mb-4 block font-semibold">Đề xuất lịch dạy thử (tùy chọn, giờ Việt Nam)
              <input type="datetime-local" key={classId} name="trial" className="my-2 block rounded-lg border p-2" />
              <span className="font-normal">Gia sư và quản trị viên sẽ xem đề xuất này. Lịch hiện tại và hạn hoàn phí vẫn giữ nguyên.</span>
            </label>}
            <label htmlFor="dsp-ev"  className="block text-[14px] font-semibold text-[#0F241D]">
              Tải bằng chứng (ảnh tin nhắn, lịch sử cuộc gọi, biên lai, ghi chú buổi học)
            </label>
            <input
              id="dsp-ev"
              type="file"
              multiple
              name="evidence"
              accept="image/png,image/jpeg,application/pdf"
              key={classId}
              className="mt-1.5 block text-[14px]"
            />
          </div>

          {formError && <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">{formError}</p>}

          <button
            type="submit"
            disabled={!classId || sending}
            className="tt-press min-h-[44px] disabled:opacity-60 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            {sending ? 'Đang gửi…' : 'Gửi khiếu nại'}
          </button>
        </form>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-23 · ĐÁNH GIÁ VÀ ĐIỂM UY TÍN
 * ========================================================================== */
export const RatingsAndReputationPage: React.FC = () => {
  const { state, submitReview } = useTikTeach();
  const activeAccount = state.accounts.find((account) => account.id === state.currentAccountId);
  const eligibleClasses = state.classes.filter((cls) => isClassParticipant(state, cls) && cls.assignedTutorId)
    .flatMap((cls) => reviewStages(cls, state.trialLogs).map((stage) => ({ cls, stage, key: cls.id + '/' + stage })))
    .filter(({ cls, stage }) => !state.reviews.some((review) =>
      review.classId === cls.id && review.stage === stage && review.fromAccountId === activeAccount?.id
    ));
  const [selectedClassId, setSelectedClassId] = useState('');
  const selected = eligibleClasses.find((item) => item.key === selectedClassId);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);
  const [sendingReview, setSendingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  if (!activeAccount) return <p className="m-6">Đăng nhập để xem điểm uy tín và đánh giá của bạn.</p>;

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Đánh giá và điểm uy tín</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Chọn lớp và giai đoạn em đã tham gia để gửi đánh giá.
        </p>
      </div>

      {/* My Reputation Breakdown */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="tt-caption text-[#51605A]">Điểm uy tín của bạn ({activeAccount.fullName})</p>
            <p className="font-display tabular-nums mt-1 text-[38px] font-bold leading-none text-[#C84B28]">
              {activeAccount.reputationScore}<span className="text-[20px] font-normal text-[#51605A]">/100</span>
            </p>
          </div>
          <span className="rounded-md border border-[#235699] bg-[#EBF2FB] px-3 py-1 text-[14px] font-semibold text-[#235699]">
            Trạng thái tài khoản: {activeAccount.restriction}
          </span>
        </div>
        <div className="mt-4 border-t border-[#D8DFDC] pt-4">
          <p className="text-[14px] font-bold text-[#0F241D]">Các yếu tố cấu thành điểm uy tín:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-[#51605A]">
            {activeAccount.reputationFactors.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Rating Form */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Đánh giá lớp đủ điều kiện</h2>
        {submittedOk && <p role="status" className="mt-2 text-sm font-semibold text-[#1B5E4A]">Đã gửi đánh giá thành công.</p>}
        {eligibleClasses.length === 0 ? (
          <p className="mt-3 text-[15px] text-[#51605A]">
            Chưa có giai đoạn nào đủ điều kiện để gửi thêm đánh giá.
          </p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!selected || !comment.trim() || sendingReview) return;
              setSendingReview(true);
              setReviewError('');
              setSubmittedOk(false);
              try {
                const result = await submitReview({ classId: selected.cls.id, stage: selected.stage, rating, comment: comment.trim() });
                if (!result.ok) {
                  setReviewError(result.error || 'Chưa thể gửi đánh giá.');
                  return;
                }
                setComment('');
                setSelectedClassId('');
                setSubmittedOk(true);
              } finally {
                setSendingReview(false);
              }
            }}
            className="mt-4 space-y-4"
          >
            {reviewError && <p role="alert" className="text-sm text-[#C22E2E]">{reviewError}</p>}

            <div>
              <label htmlFor="rv-cls" className="block text-[14px] font-semibold text-[#0F241D]">
                Chọn lớp học
              </label>
              <select
                id="rv-cls"
                value={selected?.key || ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
              >
                <option value="">Chọn lớp và giai đoạn</option>
                {eligibleClasses.map(({ cls, stage, key }) => (
                  <option key={key} value={key}>{cls.code} · {cls.subject} {cls.grade} · {stage}</option>
                ))}
              </select>
            </div>

            <fieldset>
              <legend className="text-[14px] font-semibold text-[#0F241D]">Chấm điểm từ 1 đến 5 sao</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <label
                    key={star}
                    className={`tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-4 text-[14px] font-semibold ${
                      rating === star ? 'border-[#0F241D] bg-[#E8F2EE]' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="star-rating"
                      value={star}
                      checked={rating === star}
                      onChange={() => setRating(star)}
                      className="h-4 w-4 accent-[#0F241D]"
                    />
                    <span>{star} sao</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="rv-comment" className="block text-[14px] font-semibold text-[#0F241D]">
                Nhận xét chi tiết
              </label>
              <textarea
                id="rv-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm giảng dạy và phối hợp trong lớp..."
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
              />
            </div>

            <button
              type="submit"
              disabled={!selected || sendingReview || !comment.trim()}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
            >
              Gửi đánh giá
            </button>
          </form>
        )}
      </section>

      {/* Review History */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Lịch sử đánh giá</h2>
        <div className="mt-4 space-y-3">
          {state.reviews.map((rev) => (
            <div key={rev.id} className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[#0F241D]">
                  {rev.fromName} đánh giá {rev.targetName} · {rev.classTitle}
                </p>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#F0C4B4] bg-[#FDF0EA] px-2 py-0.5 font-mono-tabular text-[13px] font-bold text-[#9A3412]">
                  <Star className="h-4 w-4 fill-[#E0633C] text-[#C84B28]" aria-hidden="true" />
                  <span>{rev.rating}/5</span>
                </span>
              </div>
              <p className="mt-1.5 text-[15px] text-[#0F241D]">{rev.comment}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-34 · TRANG LỖI, KHÔNG CÓ QUYỀN, BẢO TRÌ
 * ========================================================================== */
export const SystemStatusErrorPage: React.FC<{
  code: '403' | '404' | '500' | 'bao-tri';
}> = ({ code }) => {
  const { state, navigate } = useTikTeach();
  const homePath =
    state.currentRole === 'parent'
      ? '/phu-huynh/bai-dang'
      : state.currentRole === 'tutor'
      ? '/gia-su/lop-cua-toi'
      : state.currentRole === 'admin'
      ? '/quan-tri'
      : '/';

  const content =
    code === '403'
      ? {
          tag: 'Mã 403 · Không có quyền truy cập',
          title: 'Bạn chưa có quyền mở trang này',
          desc: 'Trang bạn vừa truy cập dành cho vai trò khác hoặc yêu cầu đăng nhập đúng tài khoản.',
          next: 'Kiểm tra lại vai trò đang sử dụng hoặc quay về màn hình chính của bạn.',
        }
      : code === '500'
      ? {
          tag: 'Mã 500 · Gián đoạn tạm thời',
          title: 'Hệ thống đang gặp sự cố xử lý',
          desc: 'Yêu cầu của bạn tạm thời chưa thể hoàn tất. Dữ liệu đã lưu của bạn vẫn an toàn.',
          next: 'Vui lòng tải lại trang hoặc quay về bảng điều khiển sau ít phút.',
        }
      : code === 'bao-tri'
      ? {
          tag: 'Bảo trì có kế hoạch',
          title: 'TikTeach đang nâng cấp hệ thống định kỳ',
          desc: 'Hệ thống tạm ngưng tiếp nhận thao tác mới để bảo đảm độ ổn định dữ liệu.',
          next: 'Thời điểm dự kiến mở lại: 02:30 ngày 01/12/2026 (giờ Việt Nam).',
        }
      : {
          tag: 'Mã 404 · Không tìm thấy trang',
          title: 'Đường dẫn này không tồn tại hoặc đã được thay đổi',
          desc: 'Liên kết lớp học hoặc trang bạn đang tìm có thể đã hết hạn hoặc bị gõ nhầm.',
          next: 'Hãy quay về trang chủ hoặc danh sách lớp đang tuyển.',
        };

  return (
    <div className="mx-auto max-w-[680px] px-4 py-16 sm:px-6">
      <div className="rounded-xl border border-[#0F241D] bg-white p-8 shadow-[var(--shadow-surface)]">
        <p className="inline-flex items-center gap-2 font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>{content.tag}</span>
        </p>
        <h1 className="mt-3 text-[32px] font-bold leading-tight text-[#0F241D]">
          {content.title}
        </h1>
        <p className="mt-3 text-[16px] text-[#51605A]">{content.desc}</p>
        <p className="mt-2 text-[16px] font-semibold text-[#0F241D]">{content.next}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={homePath}
            onClick={(e) => {
              e.preventDefault();
              navigate(homePath);
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            Về trang phù hợp với vai trò
          </a>
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Tìm lớp học
          </a>
        </div>
      </div>
    </div>
  );
};

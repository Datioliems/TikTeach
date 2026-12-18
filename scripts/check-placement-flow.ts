import { canReviewIdentity, manualCheck, reviewVersion } from '../src/utils/manualReview';
import { getOcrComparisonLabel, normalizeOcrDate, parseIdentityText, parseStudentCardText } from '../src/utils/ocrFields';
import { estimateClassCommute, getClassGeoLocation, isClassOpenForApplications } from '../src/utils/hanoiMap';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { computePlacementFee, migrateState } from '../server/workflow';
import { createSeedStateCore } from '../src/data/seedCore';
import { DAY_MS, refundBlockReason, trialStart } from '../src/utils/trialPolicy';
import type { TikTeachState } from '../src/types/tikteach';

const root = fileURLToPath(new URL('..', import.meta.url));
const scratch = await mkdtemp(join(tmpdir(), 'tikteach-placement-'));
const reservation = createServer().listen(0, '127.0.0.1');
await once(reservation, 'listening');
const address = reservation.address();
assert(address && typeof address !== 'string');
const port = address.port;
await new Promise<void>((resolve) => reservation.close(() => resolve()));

const state = migrateState(createSeedStateCore());
const parent = state.accounts.find((account) => account.role === 'parent')!;
const admin = state.accounts.find((account) => account.role === 'admin')!;
const template = state.tutors[0];
const tutorAccount = state.accounts.find((account) => account.id === template.userId)!;
const tutors = [1, 2, 3].map((index) => {
  const account = { ...tutorAccount, id: `test-account-${index}`, email: `tutor${index}@example.test`, restriction: 'Bình thường' as const };
  const tutor = { ...template, id: `test-tutor-${index}`, userId: account.id, isBusyElsewhere: false, restriction: 'Bình thường' as const };
  state.accounts.push(account);
  state.tutors.push(tutor);
  return { account, tutor };
});

const ocrAccount = { ...tutors[0].account, id: 'test-account-ocr', email: 'ocr@example.test' };
const ocrTutor = { ...tutors[0].tutor, id: 'test-tutor-ocr', userId: ocrAccount.id,
  university: 'Học viện Mẫu', major: 'Sư phạm', subjects: ['Toán'], grades: ['Lớp 6'],
  expectedFee: 150_000, bio: 'Hồ sơ kiểm thử OCR', documents: [], ocrStatus: 'Chờ xử lý' as const };
state.accounts.push(ocrAccount);
state.tutors.push(ocrTutor);

assert.equal(normalizeOcrDate('29/02/2025'), '');
assert.deepEqual(parseIdentityText('CĂN CƯỚC\nSố định danh: 000000000001\nNgày sinh: 9/12/2001'),
  { dob: '09/12/2001', id: '000000000001' });
assert.equal(parseIdentityText('THẺ SINH VIÊN\nMSSV: SV251234'), null);
assert.equal(parseStudentCardText('CĂN CƯỚC\nNgày sinh: 09/12/2001'), null);
assert.equal(parseStudentCardText('THẺ SINH VIÊN\nMSSV: SV251234')?.studentId, 'SV251234');

const cls = {
  ...state.classes[0], id: 'test-class', code: 'TEST-1', parentId: parent.id,
  status: 'Đã ứng tuyển' as const, moderationStatus: 'Đã duyệt' as const,
  selectedTutorIds: [], assignedTutorId: undefined, unlockedAt: undefined, activeOfferId: undefined,
  parentConfirmation: { submitted: false }, tutorConfirmation: { submitted: false },
};
const expired = {
  ...cls, id: 'test-expiry', code: 'TEST-2', status: 'Chờ thanh toán' as const,
  selectedTutorIds: tutors.map(({ tutor }) => tutor.id), assignedTutorId: tutors[0].tutor.id,
  activeOfferId: 'expired-offer', paymentDeadline: '2000-01-01T00:00:00Z',
};
const mapTime = Date.parse('2026-12-17T12:00:00Z');
const openClass = { ...cls, district: 'Cầu Giấy', mode: 'Trực tiếp' as const,
  applicationOpenAt: '2026-12-17T00:00:00Z', applicationDeadline: '2026-12-18T00:00:00Z' };
assert.equal(isClassOpenForApplications(openClass, mapTime), true);
assert.equal(isClassOpenForApplications(expired, mapTime), false);
assert.equal(isClassOpenForApplications({ ...openClass, applicationDeadline: '2026-12-17T01:00:00Z' }, mapTime), false);
assert.equal(isClassOpenForApplications({ ...openClass, applicationOpenAt: '2026-12-17T13:00:00Z' }, mapTime), false);
assert.equal(estimateClassCommute('Cầu Giấy', { ...openClass, mode: 'Trực tuyến' }), null);
assert.equal(estimateClassCommute('Cầu Giấy', { ...openClass, district: 'Hải Châu, Đà Nẵng' }), null);
assert.equal(getClassGeoLocation({ ...openClass, district: 'Hải Châu, Đà Nẵng' }), null);
assert.equal(estimateClassCommute('Cầu Giấy', openClass)?.km, 1.4);
assert(getClassGeoLocation(openClass));

const sepayClass = { ...cls, id: 'test-sepay', code: 'TEST-SEPAY' };
const agedStart = new Date(Date.now() - 21 * DAY_MS).toISOString();
const agedClass = {
  ...cls, id: 'test-aged-refund', code: 'TEST-AGED', status: 'Chờ xử lý' as const,
  assignedTutorId: tutors[0].tutor.id, unlockedAt: agedStart,
};
const sepayLiveClass = { ...cls, id: 'test-sepay-live', code: 'LIVE-001' };
const otherParent = { ...parent, id: 'test-other-parent', email: 'other-parent@example.test' };
state.accounts.push(otherParent);
const outsideClass = { ...cls, id: 'test-other-class', code: 'TEST-OTHER', parentId: otherParent.id };
state.classes.push(cls, expired, sepayClass, agedClass, sepayLiveClass, outsideClass);
const firstAgedSchedule = {
  ...state.trialSchedules[0], id: 'aged-schedule', classId: agedClass.id,
  date: new Date(Date.now() - 15 * DAY_MS).toISOString().slice(0, 10), time: '19:00',
  proposedAt: new Date(Date.now() - 16 * DAY_MS).toISOString(), superseded: true,
};
const changedAgedSchedule = {
  ...firstAgedSchedule, id: 'aged-schedule-2', superseded: false,
  proposedAt: new Date(Date.now() - 10 * DAY_MS).toISOString(),
};
state.trialSchedules.push(changedAgedSchedule, firstAgedSchedule);
const agedPayment = {
  ...state.transactions[0], id: 'aged-payment', classId: agedClass.id,
  tutorId: tutors[0].tutor.id, paidAt: agedStart, escrowStatus: 'Đang ký quỹ' as const,
  status: 'Thành công' as const, gatewayTxnId: 'SBX-SEPAY-AGED', refundTimeline: [],
};
state.transactions.push(agedPayment);
const cutoff = Date.parse(firstAgedSchedule.proposedAt) + 14 * DAY_MS;
assert.equal(refundBlockReason(agedClass, state.trialSchedules, agedPayment, cutoff), undefined);
assert.match(refundBlockReason(agedClass, state.trialSchedules, agedPayment, cutoff + 1) || '', /14 ngày/);
const appTemplate = state.applications[0];
for (const item of [cls, expired, sepayClass, sepayLiveClass]) {
  for (const { tutor } of tutors) {
    state.applications.push({
      ...appTemplate, id: `${item.id}-${tutor.id}`, classId: item.id, tutorId: tutor.id,
      status: item === expired && tutor.id === tutors[0].tutor.id ? 'Đã nhận lời' : 'Đã nộp',
    });
  }
}
state.offers!.push({
  id: expired.activeOfferId, classId: expired.id, applicationId: `${expired.id}-${tutors[0].tutor.id}`,
  tutorId: tutors[0].tutor.id, roundNo: 1, status: 'Chờ thanh toán',
  sentAt: expired.paymentDeadline, respondDeadline: expired.paymentDeadline, paymentDeadline: expired.paymentDeadline,
  ...computePlacementFee(expired, appTemplate, state.config),
});
await mkdir(join(scratch, '.data'));
await writeFile(join(scratch, '.data', 'tikteach-db.json'), JSON.stringify(state));

const password = 'Test-only-placement-password';
const sepaySecret = 'Fixture-only-sepay-signing-secret';
const sepayAccount = '9000001234';
const sepayLiveSecret = 'Fixture-only-live-signing-secret';
const sepayLiveBank = '9000005678';
const loader = pathToFileURL(join(root, 'node_modules', 'tsx', 'dist', 'loader.mjs')).href;
const child = spawn(process.execPath, ['--import', loader, join(root, 'server.ts')], {
  cwd: scratch,
  env: {
    SystemRoot: process.env.SystemRoot, PATH: process.env.PATH,
    NODE_ENV: 'production', PORT: String(port), ENABLE_DEMO_TOOLS: 'false', PAYMENT_SANDBOX_ENABLED: 'true',
    DEMO_PASSWORD: password, ADMIN_PASSCODE: password, ALLOW_LOCAL_TEST_ACCOUNTS: 'true',
    SEPAY_TEST_CLASS_CODES: sepayClass.code, SEPAY_TEST_WEBHOOK_SECRET: sepaySecret, SEPAY_TEST_ACCOUNT_NUMBER: sepayAccount,
    SEPAY_LIVE_CLASS_CODE: sepayLiveClass.code, SEPAY_LIVE_WEBHOOK_SECRET: sepayLiveSecret,
    SEPAY_LIVE_BANK_BIN: '970422', SEPAY_LIVE_BANK_NAME: 'MB Test',
    SEPAY_LIVE_BANK_ACCOUNT_NUMBER: sepayLiveBank, SEPAY_LIVE_BANK_ACCOUNT_NAME: 'PILOT FIXTURE',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stopped = once(child, 'exit');
let output = '';
child.stdout.on('data', (chunk) => { output += chunk.toString(); });
child.stderr.on('data', (chunk) => { output += chunk.toString(); });
const base = `http://127.0.0.1:${port}`;
const api = async (url: string, payload?: object, token?: string, status = 200, method = payload ? 'POST' : 'GET') => {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const result = await response.json();
  assert.equal(response.status, status, `${url}: ${result.error ?? ''}`);
  return result;
};
const login = async (identifier: string): Promise<string> => (await api('/api/auth/login', { identifier, password })).token;
const placement = (snapshot: TikTeachState, classId = cls.id) => snapshot.classes.find((item) => item.id === classId)!;
const active = (snapshot: TikTeachState, classId = cls.id) =>
  snapshot.offers!.find((offer) => offer.id === placement(snapshot, classId).activeOfferId)!;
const url = `/api/classes/${cls.id}`;
const ids = tutors.map(({ tutor }) => tutor.id);

try {
  let ready = false;
  for (let attempt = 0; attempt < 240 && child.exitCode === null; attempt++) {
    if (await fetch(base + '/api/health').then((res) => res.ok).catch(() => false)) {
      ready = true;
      break;
    }
    await delay(150);
  }
  assert(ready, 'Isolated test server did not start: ' + output);
  for (const email of [parent.email, 'unknown-user@example.invalid']) {
    const reset = await api('/api/auth/forgot-password', { email }, undefined, 503);
    assert.equal(reset.previewInboxOtp, undefined);
  }
  const registration = await api('/api/auth/register', {
    role: 'parent', fullName: 'Test Account', email: 'new-user@example.invalid',
    phone: '0391234567', password: 'TestAccount123',
  }, undefined, 503);
  assert.equal(registration.verificationOtpPreview, undefined);

  const parentToken = await login(parent.email);
  const adminToken = await login(admin.email);
  const originalConfig = state.config;
  const feeClass = { ...cls, feePerSession: 200_000, sessionsPerWeek: 2 };
  for (const invalidRate of [0.29, 0.36]) {
    await api('/api/admin/config', { placementFeeRate: invalidRate }, adminToken, 400, 'PUT');
  }
  const feeConfig = ((await api('/api/admin/config', { placementFeeRate: 0.325, placementFee: 250_000 }, adminToken, 200, 'PUT')).state as TikTeachState).config;
  assert.equal(feeConfig.placementFeeRate, 0.325);
  assert.equal(computePlacementFee(feeClass, undefined, feeConfig).feeAmount, 520_000);
  assert.equal(computePlacementFee({ ...feeClass, feePerSession: 50_000 }, undefined, feeConfig).feeAmount, 250_000);
  assert.equal(computePlacementFee(feeClass, { ...appTemplate, proposedFee: 210_000 }, feeConfig).feeAmount, 546_000);
  await api('/api/admin/config', { ...originalConfig, placementFeeRate: originalConfig.placementFeeRate ?? 0.3 }, adminToken, 200, 'PUT');
  console.log('PASS: fee percentage is configurable from 30–35%, with separate minimum and monthly basis.');
  const secondParentToken = await login(otherParent.email);
  const otherPost = (await api('/api/classes', {
    subject: 'Toán', grade: 'Lớp 5', district: 'Đống Đa', scheduleText: 'Thứ Hai 19:00',
    sessionsPerWeek: 1, feePerSession: 120000, requirements: 'Hỗ trợ ôn tập kiến thức.',
  }, secondParentToken, 201)).createdClass;
  await api('/api/admin/classes/' + otherPost.id + '/moderate', { action: 'Đã duyệt' }, adminToken);
  const ownNotice = async () => {
    const state = (await api('/api/bootstrap', undefined, secondParentToken)).state as TikTeachState;
    return state.notifications.find((notice) => notice.title.includes(otherPost.code))!;
  };
  const notice = await ownNotice();
  assert(notice && !notice.read);
  await api('/api/notifications/read', { notiId: notice.id }, parentToken, 404);
  await api('/api/notifications/read-all', {}, parentToken);
  assert.equal((await ownNotice()).read, false);

  await api('/api/disputes', { classId: outsideClass.id, description: 'Không thuộc lớp này' }, parentToken, 403);
  await api('/api/disputes', { classId: outsideClass.id, description: 'Không thuộc lớp này' }, await login(tutors[0].account.email), 403);

  const pendingDraft = { subject: 'Toán', grade: 'Lớp 5', district: 'Cầu Giấy', mode: 'Trực tuyến',
    scheduleText: 'Thứ Hai 19:00', sessionsPerWeek: 1, feePerSession: 100000, requirements: 'Hỗ trợ ôn tập.' };
  const cancelled = (await api('/api/classes', pendingDraft, parentToken, 201)).createdClass;
  await api('/api/classes/' + cancelled.id + '/close', { reason: 'Đóng bài kiểm thử' }, parentToken);
  await api('/api/admin/classes/' + cancelled.id + '/moderate', { action: 'Đã duyệt' }, adminToken, 409);

  const draft = { subject: 'Toán', grade: 'Lớp 8', district: 'Cầu Giấy', mode: 'Trực tuyến', sessionsPerWeek: 2,
    feePerSession: 120000, tutorPreference: 'Sinh viên', requirements: 'Cần gia sư hỗ trợ ôn tập.',
    scheduleSlots: [{ weekday: 1, start: '19:00', end: '20:00' }, { weekday: 3, start: '19:00', end: '20:00' }] };
  await api('/api/classes', { ...draft, feePerSession: -49000 }, parentToken, 400);
  await api('/api/classes', { ...draft, tutorPreference: 'invalid' }, parentToken, 400);
  await api('/api/classes', { ...draft, scheduleSlots: [{ weekday: 1, start: '20:00', end: '19:00' }] }, parentToken, 400);
  await api('/api/classes', { ...draft, sessionsPerWeek: 1 }, parentToken, 400);
  const structured = (await api('/api/classes', draft, parentToken, 201)).createdClass;
  assert.equal(structured.scheduleText, 'Thứ Hai 19:00–20:00, Thứ Tư 19:00–20:00');
  assert.deepEqual(structured.scheduleSlots, draft.scheduleSlots);
  assert.equal(structured.tutorPreference, 'Sinh viên');
  const primaryOutside = (await api('/api/classes', { ...draft, grade: 'Lớp 1', district: ' Hải Châu, Đà Nẵng ' }, parentToken, 201)).createdClass;
  assert.equal(primaryOutside.grade, 'Lớp 1');
  assert.equal(primaryOutside.district, 'Hải Châu, Đà Nẵng');
  await api('/api/classes', { ...draft, district: 'Đà Nẵng 0391234567' }, parentToken, 400);

  await api('/api/classes', { ...draft, scheduleSlots: undefined, tutorPreference: undefined, scheduleText: 'Thứ Sáu 19:00' }, parentToken, 201);
  console.log('PASS: fee validation, structured schedule and tutor preference, legacy draft compatibility.');

  const [first, second, third] = await Promise.all(tutors.map(({ account }) => login(account.email)));
  await api('/api/ocr/status', undefined, undefined, 401);
  assert.equal((await api('/api/ocr/status', undefined, first)).available, false);
  const unavailableOcr = await api('/api/ocr/verify', {}, first, 503);
  assert.equal(unavailableOcr.code, 'GEMINI_CONFIG_MISSING');
  assert.equal(unavailableOcr.canSubmitManualReview, true);
  console.log('PASS: OCR availability is private and a missing key allows manual review.');
  const ocrToken = await login(ocrAccount.email);
  const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=';
  await api('/api/tutors/documents', { docType: 'Thẻ sinh viên', title: 'Thẻ sinh viên mẫu',
    fileName: 'the-sinh-vien-mau.png', dataUrl: samplePng }, ocrToken);
  const testId = 'data:image/png;base64,' + await readFile(join(root,'scripts/ocr-sample.png'),'base64');
  const pendingPath = '/api/admin/tutors/' + ocrTutor.id + '/ocr-review';
  await api('/api/ocr/manual-submit', {}, ocrToken, 400);
  await api('/api/ocr/manual-submit', { frontImage: testId, backImage: 'invalid image' }, ocrToken, 400);
  assert.equal((await api('/api/bootstrap', undefined, ocrToken)).state.tutors
    .find((t: TikTeachState['tutors'][number]) => t.id === ocrTutor.id)?.frontImageUrl, ocrTutor.frontImageUrl);
  await api('/api/ocr/manual-submit', { frontImage: testId, declaredCccd: '123' }, ocrToken, 400);
  for (const action of ['Cần bổ sung','Từ chối']) {
    const upload = await api('/api/ocr/manual-submit',{frontImage:testId},ocrToken);
    const profile = upload.state.tutors.find((v:any)=>v.id===ocrTutor.id);
    await api('/api/ocr/manual-submit', { frontImage: testId }, ocrToken, 409);
    const manualOnly = { version: reviewVersion(profile), name: profile.fullName, dob: '2001-05-12',
      checks: ['Khớp', 'Đã xem trên ảnh, thiếu khai báo', 'Đã xem trên ảnh, thiếu khai báo'] };
    assert.equal(manualCheck(profile, manualOnly, true), '');
    assert.equal(manualCheck({
      ...profile, ocrFields: profile.ocrFields.map((field: { field: string }) =>
        field.field === 'Ngày sinh' ? { ...field, declared: '12-5-2001' } : field),
    }, { ...manualOnly, checks: ['Khớp', 'Khớp', 'Đã xem trên ảnh, thiếu khai báo'] }, true), '');

    assert(canReviewIdentity({...profile,ocrStatus:'Chờ xử lý'}));
    assert(!canReviewIdentity({...profile,ocrStatus:'Chờ xử lý',frontImageUrl:undefined}));
    for (const ocrStatus of ['Đã xác minh','Từ chối','Cần bổ sung']) assert(!canReviewIdentity({...profile,ocrStatus}));
    const review = {version:reviewVersion(profile),checks:['Khớp','Không đọc được','Không đọc được']};
    const path = pendingPath;
    await api(path,{action,review},adminToken,400);
    const decision = await api(path,{action,review,note:'Ảnh chưa rõ'},adminToken);
    const saved = decision.state.tutors.find((v:any)=>v.id===ocrTutor.id);
    assert.equal(saved.ocrStatus,action);
    assert.equal(saved.ocrExtractedAt,undefined);
    assert(saved.verificationHistory.at(-1).note.includes('Không đọc được'));
  }
  console.log('PASS: manual-only corrections, rejection, reason and history');
  const manualState = (await api('/api/ocr/manual-submit', { frontImage: testId }, ocrToken)).state as TikTeachState;
  const submittedTutor = manualState.tutors.find((item) => item.id === ocrTutor.id)!;
  assert.equal(submittedTutor.verificationHistory?.filter(h=>h.note?.startsWith('Đối chiếu thủ công')).length,2);
  assert.equal(submittedTutor.ocrStatus, 'Chuyển kiểm duyệt thủ công');
  assert.equal(submittedTutor.documents?.[0]?.docType, 'Thẻ sinh viên');
  for (const row of submittedTutor.ocrFields.filter((item) => item.field !== 'Họ và tên')) {
    assert.equal(row.declared, 'Chưa khai báo');
    assert.equal(getOcrComparisonLabel(row), 'Chưa khai báo');
    assert.equal(row.matched, false);
  }
  assert.equal(submittedTutor.ocrExtractedAt, undefined);
  const scanPath = '/api/admin/tutors/' + ocrTutor.id + '/scan-id';
  await api(scanPath, {}, ocrToken, 403);
  for (let attempt=0;attempt<2;attempt++) {
    const response = await api(scanPath, {}, adminToken);
    const scanned = response.state.tutors.find((t:any)=>t.id===ocrTutor.id);
    assert(scanned.ocrExtractedAt);
    assert.equal(scanned.ocrStatus,'Chuyển kiểm duyệt thủ công');
    assert.equal(scanned.ocrFields[0].matched, false);
    assert(scanned.ocrFields[0].extracted.includes('VĂN MẪU'));
    assert.equal(scanned.ocrFields[1].extracted,'12/05/2001');
    assert.equal(scanned.ocrFields[2].extracted,'000•••••0000');
    assert.equal(scanned.ocrFields[2].matched,false);
  }
  console.log('PASS: admin scan and rescan via Vietnamese OCR, masking, permission and pending review');
  const reviewPath = '/api/admin/tutors/' + ocrTutor.id + '/ocr-review';
  await api(reviewPath, { action: 'Đã xác minh' }, ocrToken, 403);
  const currentTutor = (await api('/api/bootstrap', undefined, adminToken)).state.tutors.find((t:any)=>t.id===ocrTutor.id);
  const noDeclaration = 'Đã xem trên ảnh, thiếu khai báo';
  const review = {version:reviewVersion(currentTutor),name:currentTutor.fullName,dob:'2001-05-12',checks:['Khớp',noDeclaration,noDeclaration]};
  const approve = {action:'Đã xác minh',review};
  await api(reviewPath,{action:'Đã xác minh'},adminToken,400);
  for (const patch of [{version:'old'}, {checks:['Khớp']}, {checks:['Sai lệch',noDeclaration,noDeclaration]}, {dob:'2001-02-31'}, {name:'Khác'}]) {
    await api(reviewPath,{...approve,review:{...review,...patch}},adminToken,400);
  }
  await api(reviewPath,{action:'Từ chối',review,note:'000000000000'},adminToken,400);
  const reviewed = (await api(reviewPath,approve,adminToken)).state as TikTeachState;
  const log = reviewed.auditLogs.find(l=>l.target===ocrTutor.id && l.action.includes('Thẩm định'))!;
  assert(log.detail.includes('Số định danh') && log.detail.includes('Ngày sinh') && log.detail.includes('Họ và tên'));
  assert(!log.detail.includes(review.dob) && !log.detail.includes('000000000000'));
  assert.equal(reviewed.tutors.find(t=>t.id===ocrTutor.id)?.ocrFields[0].matched,false);
  await api(reviewPath,approve,adminToken,409);
  console.log('PASS: per-field manual review, stale version, audit, masking and OCR separation');
  await api(scanPath, {}, adminToken, 409);
  assert.equal(reviewed.tutors.find((item) => item.id === ocrTutor.id)?.ocrStatus, 'Đã xác minh');
  console.log('PASS: student evidence and ID review stay separate, blank declarations stay blank, and only admin verifies.');
  await api('/api/transactions/aged-payment/refund-request', { reason: 'Quá hạn' }, first, 409);
  const agedSettle = '/api/admin/classes/' + agedClass.id + '/settle';
  await api(agedSettle, { outcome: 'Hoàn tiền', note: 'Quá hạn', over14DayException: true }, adminToken, 409);
  await api(agedSettle, { outcome: 'Mở lại lớp', refundMode: 'Hoàn một phần', refundAmount: 1000, note: 'Quá hạn' }, adminToken, 409);
  await api(agedSettle, { outcome: 'Không hoàn tiền', note: 'Đóng hồ sơ quá hạn' }, adminToken);
  const beforeTutor = ((await api('/api/bootstrap', undefined, first)).state as TikTeachState).tutors.find((item) => item.id === ids[0])!;
  for (const invalidFee of [40_000, 49_999, 50_000.5]) {
    await api('/api/tutors/profile', { expectedFee: invalidFee, bio: 'Nội dung không được lưu' }, first, 400, 'PATCH');
  }
  const unchangedTutor = ((await api('/api/bootstrap', undefined, first)).state as TikTeachState).tutors.find((item) => item.id === ids[0])!;
  assert.equal(unchangedTutor.expectedFee, beforeTutor.expectedFee);
  assert.equal(unchangedTutor.bio, beforeTutor.bio);
  await api('/api/tutors/profile', { expectedFee: 50_000 }, first, 200, 'PATCH');
  const savedTutor = ((await api('/api/bootstrap', undefined, first)).state as TikTeachState).tutors.find((item) => item.id === ids[0])!;
  assert.equal(savedTutor.expectedFee, 50_000);
  const feePost = (await api('/api/classes', pendingDraft, parentToken, 201)).createdClass;
  await api('/api/admin/classes/' + feePost.id + '/moderate', { action: 'Đã duyệt' }, adminToken);
  const proposal = { classId: feePost.id, intro: 'Có kinh nghiệm hướng dẫn học sinh ôn tập.' };
  for (const proposedFee of [40_000, 49_999, 50_000.5]) {
    await api('/api/tutors/apply', { ...proposal, proposedFee }, first, 400);
  }
  const submitted = (await api('/api/tutors/apply', { ...proposal, proposedFee: 50_000 }, first)).state as TikTeachState;
  assert.equal(submitted.applications.find((item) => item.classId === feePost.id)?.proposedFee, 50_000);
  assert.equal(submitted.tutors.find((item) => item.id === ids[0])?.expectedFee, 50_000);
  console.log('PASS: tutor application fee validates minimum and persists in the application.');

  console.log('PASS: tutor fee at minimum, rejected values and atomic profile update.');

  const snapshot = (await api('/api/bootstrap', undefined, parentToken)).state as TikTeachState;
  assert.equal(active(snapshot, expired.id).tutorId, ids[1], 'Payment deadline advances to the next tutor');
  await api(url + '/select-tutors', { orderedTutorIds: [...ids, 'fourth'] }, parentToken, 400);
  await api(url + '/select-tutors', { orderedTutorIds: [ids[0], ids[0]] }, parentToken, 400);
  await api(url + '/select-tutors', { orderedTutorIds: [ids[0], 'unknown'] }, parentToken, 409);
  const selected = (await api(url + '/select-tutors', { orderedTutorIds: ids }, parentToken)).state as TikTeachState;
  assert.deepEqual(placement(selected).selectedTutorIds, ids);
  assert.equal(selected.offers!.filter((offer) => offer.classId === cls.id).length, 1);
  assert.equal(active(selected).tutorId, ids[0]);
  await api('/api/payments/create-intent', { classId: cls.id }, second, 403);
  await api('/api/payments/create-intent', { classId: cls.id }, first, 409);
  await api(url + '/select-tutors', { orderedTutorIds: [ids[2]] }, parentToken, 409);
  await api(`/api/offers/${active(selected).id}/respond`, { decision: 'decline', reason: 'Không phù hợp lịch' }, first);
  const next = (await api('/api/bootstrap', undefined, parentToken)).state as TikTeachState;
  assert.equal(active(next).tutorId, ids[1]);
  await api(`/api/offers/${active(next).id}/respond`, { decision: 'accept' }, second);
  const intents = await Promise.all([
    api('/api/payments/create-intent', { classId: cls.id }, second),
    api('/api/payments/create-intent', { classId: cls.id }, second),
  ]);
  assert.equal(intents[0].intent.id, intents[1].intent.id);
  assert.equal(intents[0].intent.sandboxAllowed, true);
  assert.equal(intents[0].intent.qrDataUrl, '');
  assert.equal(intents[0].intent.bankAccountNumber, '');
  const intentId = intents[0].intent.id;
  const paid = (await api('/api/payments/confirm', { intentId }, second)).state as TikTeachState;
  const tx = paid.transactions.find((transaction) => transaction.classId === cls.id)!;
  assert.equal(tx.escrowStatus, 'Đang ký quỹ');
  assert(placement(paid).protectedParentPhoneRef);
  await api('/api/payments/confirm', { intentId }, second);
  const standby = (await api('/api/bootstrap', undefined, third)).state as TikTeachState;
  assert.equal(placement(standby).protectedParentPhoneRef, undefined);
  assert.deepEqual(placement(standby).selectedTutorIds, []);
  assert.equal(standby.offers!.filter((offer) => offer.classId === cls.id).length, 0);
  const settle = `/api/admin/classes/${cls.id}/settle`;
  await api(`/api/transactions/${tx.id}/refund-request`, { reason: 'Không tiếp tục' }, third, 404);
  await api(`/api/transactions/${tx.id}/refund-request`, { reason: 'Không tiếp tục' }, second);
  await api(settle, { outcome: 'Tiếp tục dạy chính thức', note: 'Chưa đủ xác nhận' }, adminToken, 409);
  await api(settle, { outcome: 'Mở lại lớp', refundMode: 'Không áp dụng', note: 'Chưa xử lý ký quỹ' }, adminToken, 400);
  const reopened = (await api(settle, { outcome: 'Mở lại lớp', refundMode: 'Hoàn 100%', note: 'Đã đối soát' }, adminToken)).state as TikTeachState;
  assert.equal(reopened.transactions.filter((transaction) => transaction.classId === cls.id).length, 1);
  assert.equal(reopened.transactions.find((transaction) => transaction.id === tx.id)?.refundedAmount, tx.amount);
  assert.equal(placement(reopened).unlockedAt, undefined);
  await api(settle, { outcome: 'Hoàn tiền', note: 'Yêu cầu lặp lại' }, adminToken, 409);

  const replacement = (await api(url + '/select-tutors', { orderedTutorIds: [ids[2]] }, parentToken)).state as TikTeachState;
  await api(`/api/offers/${active(replacement).id}/respond`, { decision: 'accept' }, third);
  const newIntent = await api('/api/payments/create-intent', { classId: cls.id }, third);
  await api('/api/payments/confirm', { intentId: newIntent.intent.id }, third);
  const date = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
  const planned = { date, time: '19:00', mode: 'Trực tuyến' };
  const trialEntry = { content: 'Nội dung kiểm thử dạy thử', completed: true };
  await api(url + '/trial-logs', trialEntry, third, 409);
  await api(url + '/trial-schedule', planned, parentToken, 403);
  await api(url + '/trial-schedule', { ...planned, time: '25:00' }, third, 400);
  const view = async (token:string) => (await api('/api/bootstrap',undefined,token)).state as TikTeachState;
  await api('/api/messages',{classId:cls.id,content:'Kiểm thử thông báo riêng'},parentToken,201);
  const chatNotice = (await view(third)).notifications.find(n=>n.linkTo===`/lop/${cls.id}/tin-nhan`)!;
  assert(chatNotice?.targetAccountId);
  assert(!(await view(first)).notifications.some(n=>n.id===chatNotice.id));
  const evidence = {classId:cls.id,fileName:'qa.png',dataUrl:samplePng};
  const proof = (await api('/api/uploads/evidence',evidence,parentToken)).file.id;
  const report = {classId:cls.id,category:'Lịch học',description:'Kiểm tra đề xuất đổi lịch',proposedTrial:date+'T19:00',evidenceFileIds:[proof]};
  await api('/api/disputes',{...report,evidenceFileIds:[]},third,403);
  await api('/api/disputes',{...report,proposedTrial:undefined},third,400);
  await api('/api/disputes',report,parentToken);
  const ticket = (await view(third)).disputes.find(d=>d.proposedTrial===report.proposedTrial)!;
  assert.deepEqual(ticket.evidenceFileIds,[proof]);
  assert(!(await view(first)).disputes.some(d=>d.id===ticket.id));
  const extra = (await api('/api/uploads/evidence',evidence,third)).file.id;
  await api('/api/disputes/'+ticket.id+'/supplement',{evidenceFileIds:[extra]},third);
  assert.deepEqual((await view(adminToken)).disputes.find(d=>d.id===ticket.id)?.evidenceFileIds,[proof,extra]);
  console.log('PASS: targeted notices, parent proposal, uploaded evidence and supplement after reload');
  const scheduled = (await api(url + '/trial-schedule', planned, third)).state as TikTeachState;
  const pending = scheduled.trialSchedules.find((item) => item.classId === cls.id && !item.superseded)!;
  assert.equal(pending.parentStatus, 'Chờ phản hồi');
  assert.equal(Date.parse(pending.autoConfirmAt), trialStart(date, '19:00') - DAY_MS);
  await api(url + '/trial-logs', trialEntry, third, 409);
  await api(url + '/post-trial-confirm', { decision: 'Tiếp tục' }, third, 409);
  await api(url + '/trial-respond', { decision: 'Từ chối', rejectReason: 'Bận' }, parentToken);
  await api(url + '/trial-logs', trialEntry, third, 409);
  assert.equal(((await api('/api/bootstrap', undefined, third)).state as TikTeachState).trialLogs.filter((item) => item.classId === cls.id).length, 0);
  await api(url + '/trial-schedule', planned, third);
  await api(url + '/trial-respond', { decision: 'Đã xác nhận' }, parentToken);
  await api(url + '/trial-logs', { ...trialEntry, completed: false }, third);
  const near = new Date(Date.now() + 12 * 3_600_000 + 7 * 3_600_000).toISOString();
  const rescheduled = (await api(url + '/trial-schedule', { ...planned, date: near.slice(0, 10), time: near.slice(11, 16) }, third)).state as TikTeachState;
  const confirmed = rescheduled.trialSchedules.find((item) => item.classId === cls.id && !item.superseded)!;
  assert.equal(confirmed.parentStatus, 'Đã tự xác nhận');
  assert.equal(confirmed.tutorStatus, 'Đã xác nhận');
  assert.equal(rescheduled.trialSchedules.find((item) => item.id === pending.id)?.parentStatus, 'Từ chối');
  await api(url + '/trial-respond', { decision: 'Đã xác nhận' }, parentToken, 409);
  const logged = (await api(url + '/trial-logs', { ...trialEntry, sessionDate: '2000-01-01' }, third)).state as TikTeachState;
  const completedTrial = logged.trialLogs.find((item) => item.classId === cls.id && item.completed);
  assert.equal(completedTrial?.sessionDate, confirmed.date);
  console.log('PASS: trial log stays locked until manual or automatic schedule confirmation.');
  await api(url + '/post-trial-confirm', {}, parentToken, 400);
  const parentConfirmed = await api(url + '/post-trial-confirm', { decision: 'Tiếp tục' }, parentToken);
  assert.equal(placement(parentConfirmed.state).status, 'Chờ dạy thử');
  await api(url + '/post-trial-confirm', { decision: 'Tiếp tục' }, second, 403);
  const official = (await api(url + '/post-trial-confirm', { decision: 'Tiếp tục' }, third)).state as TikTeachState;
  assert.equal(placement(official).status, 'Dạy chính thức');
  assert.equal(placement(official).assignedTutorId, ids[2]);
  const officialTx = official.transactions.find((transaction) => transaction.classId === cls.id && transaction.tutorId === ids[2])!;
  assert.equal(officialTx.escrowStatus, 'Đã giải ngân');
  await api(`/api/transactions/${officialTx.id}/refund-request`, { reason: 'Yêu cầu sau giải ngân' }, third, 409);

  await api(url + '/complete', { note: 'Đã hoàn thành' }, third, 403);
  await api(url + '/complete', { note: '' }, parentToken, 400);
  const completed = (await api(url + '/complete', { note: 'Đã hoàn thành khóa học' }, parentToken)).state as TikTeachState;
  assert.equal(placement(completed).status, 'Đã kết thúc');
  const retried = (await api(url + '/complete', { note: 'Yêu cầu lặp lại' }, parentToken)).state as TikTeachState;
  assert.equal(placement(retried).status, 'Đã kết thúc');
  await api('/api/reviews', { classId: cls.id, rating: 5, stage: 'Sau khi hủy lớp' }, parentToken, 409);
  await api('/api/reviews', { classId: cls.id, rating: 5, stage: 'Sau khi học chính thức' }, parentToken);

  const sepaySelection = await api(`/api/classes/${sepayClass.id}/select-tutors`, { orderedTutorIds: [ids[0]] }, parentToken);
  await api(`/api/offers/${active(sepaySelection.state, sepayClass.id).id}/respond`, { decision: 'accept' }, first);
  const { intent: sepayIntent } = await api('/api/payments/create-intent', { classId: sepayClass.id }, first);
  assert.equal(sepayIntent.sepayTest, true);
  assert.equal(sepayIntent.sandboxAllowed, false);
  assert.equal(sepayIntent.qrDataUrl, '');
  assert.equal(sepayIntent.bankAccountNumber, '');
  await api('/api/payments/confirm', { intentId: sepayIntent.id }, first, 403);

  const pilotSelection = await api('/api/classes/' + sepayLiveClass.id + '/select-tutors', { orderedTutorIds: [ids[2]] }, parentToken);
  const pilotOffer = active(pilotSelection.state, sepayLiveClass.id);
  assert.equal(pilotOffer.feeAmount, 10_000);
  await api('/api/offers/' + pilotOffer.id + '/respond', { decision: 'accept' }, third);
  const { intent: pilotIntent } = await api('/api/payments/create-intent', { classId: sepayLiveClass.id }, third);
  assert.equal(pilotIntent.amount, 10_000);
  assert.equal(pilotIntent.bankAccountNumber, sepayLiveBank);
  assert(pilotIntent.qrDataUrl.startsWith('data:image/png'));
  await api('/api/payments/confirm', { intentId: pilotIntent.id }, third, 403);

  async function sendLiveEvent(id: number, overrides: { amount?: number; account?: string; code?: string; secret?: string } = {}) {
    const rawBody = JSON.stringify({ id, accountNumber: overrides.account || sepayLiveBank, transferType: 'in',
      transferAmount: overrides.amount ?? pilotIntent.amount, code: null, content: 'VietQR ' + (overrides.code || pilotIntent.transferCode) });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', overrides.secret || sepayLiveSecret).update(timestamp + '.' + rawBody).digest('hex');
    const response = await fetch(base + '/api/payments/sepay-live/webhook', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-SePay-Timestamp': timestamp, 'X-SePay-Signature': 'sha256=' + signature },
      body: rawBody });
    return { status: response.status, result: (await response.json()).result };
  }
  assert.equal((await sendLiveEvent(91, { secret: sepaySecret })).status, 401);
  assert.deepEqual(await sendLiveEvent(92, { account: sepayAccount }), { status: 201, result: 'ignored' });
  assert.deepEqual(await sendLiveEvent(93, { code: sepayIntent.transferCode }), { status: 201, result: 'ignored' });
  assert.deepEqual(await sendLiveEvent(94, { amount: 9_999 }), { status: 201, result: 'rejected' });
  const beforePilot = (await api('/api/bootstrap', undefined, third)).state as TikTeachState;
  assert.equal(placement(beforePilot, sepayLiveClass.id).protectedParentPhoneRef, undefined);
  assert.deepEqual(await sendLiveEvent(95), { status: 201, result: 'applied' });
  assert.deepEqual(await sendLiveEvent(95), { status: 201, result: 'duplicate' });
  assert.deepEqual(await sendLiveEvent(96), { status: 201, result: 'rejected' });
  const afterPilot = (await api('/api/bootstrap', undefined, third)).state as TikTeachState;
  assert(placement(afterPilot, sepayLiveClass.id).protectedParentPhoneRef);
  assert.equal(afterPilot.transactions.filter((item) => item.classId === sepayLiveClass.id).length, 1);
  const outsider = (await api('/api/bootstrap', undefined, first)).state as TikTeachState;
  assert.equal(placement(outsider, sepayLiveClass.id).protectedParentPhoneRef, undefined);
  console.log('PASS: SePay Live pilot QR, exact amount, channel isolation, duplicate and phone unlock.');

  async function sendTestEvent(id: number, amount: number, options: { account?: string; validSignature?: boolean; stale?: boolean } = {}) {
    const rawBody = JSON.stringify({ id, accountNumber: options.account || sepayAccount, transferType: 'in',
      transferAmount: amount, code: null, content: `THU NGHIEM ${sepayIntent.transferCode}` });
    const timestamp = String(Math.floor(Date.now() / 1000) - (options.stale ? 601 : 0));
    const signature = createHmac('sha256', options.validSignature === false ? 'invalid-fixture-secret' : sepaySecret)
      .update(`${timestamp}.${rawBody}`).digest('hex');
    const response = await fetch(base + '/api/payments/sepay-test/webhook', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-SePay-Timestamp': timestamp, 'X-SePay-Signature': `sha256=${signature}` },
      body: rawBody });
    return { status: response.status, result: (await response.json()).result };
  }
  assert.equal((await sendTestEvent(91, sepayIntent.amount, { validSignature: false })).status, 401);
  assert.equal((await sendTestEvent(92, sepayIntent.amount, { stale: true })).status, 401);
  assert.deepEqual(await sendTestEvent(93, sepayIntent.amount, { account: 'wrong-test-account' }), { status: 201, result: 'ignored' });
  assert.deepEqual(await sendTestEvent(94, sepayIntent.amount - 1), { status: 201, result: 'rejected' });
  const beforeSepay = (await api('/api/bootstrap', undefined, first)).state as TikTeachState;
  assert.equal(placement(beforeSepay, sepayClass.id).protectedParentPhoneRef, undefined);
  assert.deepEqual(await sendTestEvent(95, sepayIntent.amount), { status: 201, result: 'applied' });
  assert.deepEqual(await sendTestEvent(95, sepayIntent.amount), { status: 201, result: 'duplicate' });
  const afterSepay = (await api('/api/bootstrap', undefined, first)).state as TikTeachState;
  assert(placement(afterSepay, sepayClass.id).protectedParentPhoneRef);
  assert.equal(afterSepay.transactions.filter((tx) => tx.classId === sepayClass.id && tx.gatewayTxnId === 'SBX-SEPAY-95').length, 1);
  const farDate = new Date(Date.now() + 20 * DAY_MS).toISOString().slice(0, 10);
  const latePlan = { date: farDate, time: '19:00', mode: 'Trực tuyến' };
  await api('/api/classes/' + sepayClass.id + '/trial-schedule', latePlan, first, 400);
  await api('/api/classes/' + sepayClass.id + '/trial-schedule', { ...latePlan, riskAck: true }, first);
  const sepayTx = afterSepay.transactions.find((tx) => tx.classId === sepayClass.id)!;
  await api('/api/transactions/' + sepayTx.id + '/refund-request', { reason: 'Lịch ngoài 14 ngày' }, first, 409);
  console.log('PASS: official completion, trial auto-confirmation and refund protection.');
  console.log('PASS: SePay Test mode signature, timestamp, beneficiary, amount, duplicate and contact unlock.');
  console.log('PASS: shortlist, invitation order, expiry, payment, refund, reopening and single official tutor.');
} catch (error) {
  console.error(output);
  throw error;
} finally {
  if (child.exitCode === null) child.kill();
  await stopped;
  await rm(scratch, { recursive: true, force: true, maxRetries: 3 });
}

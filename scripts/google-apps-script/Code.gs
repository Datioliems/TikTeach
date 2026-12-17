const OTP_MAIL_SUBJECTS = {
  'verify-email': 'Mã xác thực email TikTeach',
  'reset-password': 'Mã đặt lại mật khẩu TikTeach',
};

// Chạy hàm này trong trình soạn thảo để cấp quyền gửi thư mà không gửi mail thử.
function authorizeMailApp() {
  return MailApp.getRemainingDailyQuota();
}

function doPost(e) {
  const secret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_MAIL_SECRET');
  if (!secret || secret.length < 32) return mailResult(false, 'NOT_CONFIGURED');

  const raw = e && e.postData && e.postData.contents;
  if (typeof raw !== 'string' || raw.length > 2048) return mailResult(false, 'INVALID_PAYLOAD');

  let request;
  try {
    const envelope = JSON.parse(raw);
    if (typeof envelope.payload !== 'string' || !sameSignature(envelope.payload, envelope.signature, secret)) {
      return mailResult(false, 'UNAUTHORIZED');
    }
    request = JSON.parse(envelope.payload);
  } catch (_) {
    return mailResult(false, 'INVALID_PAYLOAD');
  }

  if (!request || typeof request.to !== 'string' || request.to.length > 254 ||
      !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(request.to) ||
      typeof request.code !== 'string' || !/^\d{6}$/.test(request.code) ||
      !Object.prototype.hasOwnProperty.call(OTP_MAIL_SUBJECTS, request.purpose) ||
      !Number.isSafeInteger(request.ttlMinutes) || request.ttlMinutes < 1 || request.ttlMinutes > 15 ||
      typeof request.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(request.requestId)) {
    return mailResult(false, 'INVALID_PAYLOAD');
  }
  if (!Number.isSafeInteger(request.sentAt) || Math.abs(Date.now() - request.sentAt) > 120000) {
    return mailResult(false, 'EXPIRED');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return mailResult(false, 'BUSY');
  try {
    const cache = CacheService.getScriptCache();
    const nonce = 'otp:' + request.requestId;
    if (cache.get(nonce)) return mailResult(false, 'DUPLICATE');
    cache.put(nonce, '1', 300);
  } finally {
    lock.releaseLock();
  }

  try {
    if (MailApp.getRemainingDailyQuota() < 1) return mailResult(false, 'QUOTA');
    MailApp.sendEmail({
      to: request.to,
      subject: OTP_MAIL_SUBJECTS[request.purpose],
      body: 'Mã TikTeach của bạn là ' + request.code + '. Mã có hiệu lực trong ' +
        request.ttlMinutes + ' phút. Nếu bạn không yêu cầu mã, hãy bỏ qua email này.',
      name: 'TikTeach',
    });
    console.log('TikTeach OTP accepted: ' + request.purpose);
    return mailResult(true);
  } catch (_) {
    console.error('TikTeach MailApp send failed');
    return mailResult(false, 'SEND_FAILED');
  }
}

function sameSignature(payload, signature, secret) {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = Utilities.computeHmacSha256Signature(payload, secret, Utilities.Charset.UTF_8)
    .map(function (byte) { return (byte & 255).toString(16).padStart(2, '0'); }).join('');
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return mismatch === 0;
}

function mailResult(ok, code) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, code: code }))
    .setMimeType(ContentService.MimeType.JSON);
}

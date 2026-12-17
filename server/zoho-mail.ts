const ZOHO_REGIONS: Readonly<Partial<Record<string, string>>> = {
  us: 'zoho.com',
  eu: 'zoho.eu',
  in: 'zoho.in',
  au: 'zoho.com.au',
  jp: 'zoho.jp',
  ca: 'zohocloud.ca',
  cn: 'zoho.com.cn',
  sa: 'zoho.sa',
};

type ZohoMailConfig = {
  from: string;
  accountId: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  domain: string;
};

export function getZohoMailConfig(): ZohoMailConfig | null {
  const from = process.env.ZOHO_MAIL_FROM?.trim();
  const accountId = process.env.ZOHO_MAIL_ACCOUNT_ID?.trim();
  const clientId = process.env.ZOHO_MAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.ZOHO_MAIL_CLIENT_SECRET?.trim();
  const refreshToken = process.env.ZOHO_MAIL_REFRESH_TOKEN?.trim();
  const region = process.env.ZOHO_MAIL_REGION?.trim().toLowerCase() || 'us';
  const domain = Object.hasOwn(ZOHO_REGIONS, region) ? ZOHO_REGIONS[region] : undefined;

  if (!domain || !from || !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(from) ||
      !accountId || !/^\d+$/.test(accountId) || !clientId || !clientSecret || !refreshToken) {
    return null;
  }
  return { from, accountId, clientId, clientSecret, refreshToken, domain };
}

type ZohoSession = {
  config: ZohoMailConfig;
  token?: string;
  validUntil?: number;
  pending?: Promise<string>;
};

let previousSession: ZohoSession | undefined;

function sessionFor(config: ZohoMailConfig): ZohoSession {
  const previous = previousSession?.config;
  if (previousSession && previous?.domain === config.domain && previous?.clientId === config.clientId &&
      previous?.clientSecret === config.clientSecret && previous?.refreshToken === config.refreshToken) {
    return previousSession;
  }
  previousSession = { config };
  return previousSession;
}

function zohoError(code: string): Error {
  return Object.assign(new Error(code), { code });
}

async function refreshAccessToken(session: ZohoSession): Promise<string> {
  const config = session.config;
  const response = await fetch(`https://accounts.${config.domain}/oauth/v2/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw zohoError(`ZOHO_OAUTH_HTTP_${response.status}`);

  const result = await response.json().catch(() => null);
  if (typeof result?.access_token !== 'string' || !result.access_token ||
      !Number.isFinite(Number(result.expires_in)) || Number(result.expires_in) <= 0) {
    const error = result?.error;
    const knownErrors = ['invalid_client', 'invalid_grant', 'invalid_code', 'invalid_scope', 'access_denied'];
    throw zohoError(knownErrors.includes(error) ? `ZOHO_OAUTH_${error.toUpperCase()}` : 'ZOHO_OAUTH_INVALID_RESPONSE');
  }

  session.token = result.access_token;
  session.validUntil = Date.now() + Math.max(0, Number(result.expires_in) - 60) * 1000;
  return result.access_token;
}

function getAccessToken(session: ZohoSession): Promise<string> {
  if (session.token && (session.validUntil ?? 0) > Date.now()) return Promise.resolve(session.token);
  session.pending ??= refreshAccessToken(session).finally(() => {
    session.pending = undefined;
  });
  return session.pending;
}

function zohoDiagnostic(value: unknown, sensitive: string[]): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  let redacted = value.slice(0, 1000);
  for (const secret of sensitive) {
    if (secret) redacted = redacted.replaceAll(secret, '[redacted]');
  }
  return redacted
    .replace(/[^\s<>"']+@[^\s<>"']+/g, '[email]')
    .replace(/https?:\/\/[^\s<>"']+/g, '[url]')
    .replace(/[A-Za-z0-9._+/=-]{15,}/g, '[id]')
    .replace(/\d{6,}/g, '[number]')
    .replace(/[\r\n\t]/g, ' ')
    .slice(0, 240);
}

export async function sendWithZoho(
  config: ZohoMailConfig,
  message: { to: string; subject: string; text: string },
): Promise<void> {
  const session = sessionFor(config);
  const token = await getAccessToken(session);
  const response = await fetch(`https://mail.${config.domain}/api/accounts/${config.accountId}/messages`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=utf-8',
      Authorization: `Zoho-oauthtoken ${token}`,
    },
    body: JSON.stringify({
      fromAddress: config.from,
      toAddress: message.to,
      subject: message.subject,
      content: message.text,
      mailFormat: 'plaintext',
      encoding: 'UTF-8',
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(12_000),
  });
  if (response.status === 401 && session.token === token) session.token = undefined;
  const contentType = response.headers.get('content-type')?.split(';', 1)[0];
  const rawResponse = await response.text();
  let result;
  try {
    result = JSON.parse(rawResponse);
  } catch {
    result = null;
  }
  const code = Number(result?.status?.code);
  if (!response.ok) {
    const safeDetail = [result?.status?.description, result?.data?.errorCode, result?.data?.moreInfo, result?.data?.message,
      result?.data?.errorMessage, result?.message, result?.error, result?.description, typeof result?.data === 'string' ? result.data : null,
      !result && contentType === 'text/plain' ? rawResponse : null]
      .filter((value): value is string => typeof value === 'string')
      .join(' ');
    const knownReasons = [
      [/invalid (?:from|sender)|sender.*(?:invalid|not valid|not verified)|from address/i, 'SENDER'],
      [/ip address|ip restriction|access.*location/i, 'IP_RESTRICTION'],
      [/spam|rate limit|too many|quota|sending limit/i, 'RATE_OR_POLICY'],
      [/outgoing.*(?:block|disable)|mailbox.*(?:block|disable)/i, 'OUTGOING_BLOCKED'],
      [/recipient.*(?:invalid|not valid)|invalid (?:to|recipient)/i, 'RECIPIENT'],
      [/permission|scope|unauthorized|authentication/i, 'AUTHORIZATION'],
    ] as const;
    const reason = knownReasons.find(([pattern]) => pattern.test(safeDetail))?.[1];
    const detail = [
      Number.isInteger(code) && code !== response.status ? `STATUS_${code}` : null,
      reason,
    ].filter(Boolean).join('_');
    const diagnostic = zohoDiagnostic(safeDetail, [
      config.clientId, config.clientSecret, config.refreshToken, token, config.accountId,
      config.from, message.to, message.subject, message.text,
    ]);
    console.error('[mail] Zoho send response', response.status, detail || 'NO_CLASSIFIED_DETAIL', {
      contentType, diagnostic, requestId: response.headers.get('x-request-id') || undefined,
    });
    throw zohoError(`ZOHO_MAIL_HTTP_${response.status}`);
  }
  if (!Number.isInteger(code) || code < 200 || code >= 300) {
    throw zohoError(Number.isInteger(code) ? `ZOHO_MAIL_RESPONSE_${code}` : 'ZOHO_MAIL_INVALID_RESPONSE');
  }
}

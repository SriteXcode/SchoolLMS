import crypto from 'crypto';

/**
 * Constant-time string comparison for webhook tokens and signatures.
 */
export function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Meta's `X-Hub-Signature-256` header against the raw request body.
 */
export function verifyMetaWebhookSignature(
  rawBody,
  signatureHeader,
  appSecret = process.env.META_APP_SECRET
) {
  if (!appSecret) {
    return { valid: true, skipped: true };
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return { valid: false, error: 'Missing or malformed X-Hub-Signature-256 header.' };
  }

  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody, 'utf8')
    .digest('hex');
  const expectedHeader = `sha256=${expectedHex}`;

  if (!constantTimeEquals(signatureHeader.trim(), expectedHeader)) {
    return { valid: false, error: 'Invalid webhook signature.' };
  }

  return { valid: true, skipped: false };
}

function base64UrlDecode(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64');
}

/**
 * Parses and verifies a Meta `signed_request` payload (`encodedSig.encodedPayload`).
 */
export function parseMetaSignedRequest(
  signedRequest,
  appSecret = process.env.META_APP_SECRET
) {
  if (!appSecret) {
    return {
      valid: false,
      status: 503,
      error: 'META_APP_SECRET is not configured on the server.',
    };
  }
  if (!signedRequest || typeof signedRequest !== 'string' || !signedRequest.includes('.')) {
    return { valid: false, status: 400, error: 'Missing or invalid signed_request.' };
  }

  const parts = signedRequest.split('.');
  if (parts.length !== 2) {
    return { valid: false, status: 400, error: 'Malformed signed_request format.' };
  }

  const [encodedSig, encodedPayload] = parts;
  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload).toString('utf8'));
  } catch {
    return { valid: false, status: 400, error: 'Invalid signed_request payload encoding.' };
  }

  if (!payload || String(payload.algorithm || '').toUpperCase() !== 'HMAC-SHA256') {
    return {
      valid: false,
      status: 400,
      error: `Unsupported signed_request algorithm: ${payload?.algorithm || 'unknown'}`,
    };
  }

  const providedSig = base64UrlDecode(encodedSig);
  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(encodedPayload, 'utf8')
    .digest();

  if (
    providedSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(providedSig, expectedSig)
  ) {
    return { valid: false, status: 403, error: 'Invalid signed_request signature.' };
  }

  return { valid: true, payload };
}

/**
 * Resolves the canonical public base URL for absolute Meta callback/status URLs.
 */
export function resolvePublicBaseUrl(request) {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  const isLocalConfigured =
    !configured ||
    configured.includes('localhost') ||
    configured.includes('127.0.0.1');

  if (configured && !isLocalConfigured) {
    return configured;
  }

  if (request) {
    const fwdHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const fwdProto = request.headers.get('x-forwarded-proto');
    if (fwdHost) {
      const cleanHost = fwdHost.split(',')[0].trim();
      const cleanProto =
        fwdProto?.split(',')[0].trim() ||
        (cleanHost.includes('localhost') || cleanHost.includes('127.0.0.1') ? 'http' : 'https');
      return `${cleanProto}://${cleanHost}`;
    }
    if (request.nextUrl?.origin) {
      return request.nextUrl.origin;
    }
  }

  return configured || 'http://localhost:3000';
}

export function generateDeletionCode() {
  return `DEL-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

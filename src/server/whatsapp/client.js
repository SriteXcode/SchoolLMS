/**
 * Lightweight WhatsApp Business Cloud API client helper.
 * Uses WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, and WHATSAPP_API_VERSION.
 */

export function getWhatsAppConfigStatus() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || '';
  const businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '';
  const appId = process.env.META_APP_ID || '';
  const appSecret = process.env.META_APP_SECRET || '';
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v22.0';

  return {
    apiVersion,
    hasVerifyToken: Boolean(verifyToken),
    hasAppSecret: Boolean(appSecret),
    hasAppId: Boolean(appId),
    hasBusinessAccountId: Boolean(businessAccountId),
    canSendMessages: Boolean(phoneNumberId && accessToken),
  };
}

async function callWhatsAppMessagesApi(payload) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v22.0';

  if (!phoneNumberId || !accessToken) {
    throw new Error(
      'WhatsApp Cloud API is not fully configured. Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN.'
    );
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      ...payload,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.error?.message || `WhatsApp API error (${response.status})`;
    throw new Error(errMsg);
  }

  return data;
}

export async function sendWhatsAppTextMessage({ to, body, previewUrl = false }) {
  return callWhatsAppMessagesApi({
    to,
    type: 'text',
    text: {
      preview_url: Boolean(previewUrl),
      body,
    },
  });
}

export async function sendWhatsAppTemplateMessage({
  to,
  templateName,
  languageCode = 'en_US',
  components = [],
}) {
  return callWhatsAppMessagesApi({
    to,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(components.length > 0 ? { components } : {}),
    },
  });
}

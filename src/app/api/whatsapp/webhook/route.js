import { NextResponse } from 'next/server';
import {
  constantTimeEquals,
  verifyMetaWebhookSignature,
} from '@/server/whatsapp/metaSecurity';

export const dynamic = 'force-dynamic';

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET)
 * Meta sends: ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 */
export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge');

  const expectedToken = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  if (!expectedToken) {
    return NextResponse.json(
      { error: 'WHATSAPP_VERIFY_TOKEN is not configured on the server.' },
      { status: 503 }
    );
  }

  if (mode === 'subscribe' && challenge && constantTimeEquals(token || '', expectedToken)) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return NextResponse.json(
    { error: 'Webhook verification failed. Invalid mode or verify_token.' },
    { status: 403 }
  );
}

/**
 * Meta WhatsApp Cloud API Webhook Event Receiver (POST)
 * Handles incoming messages and message delivery status updates.
 */
export async function POST(request) {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get('x-hub-signature-256') || '';

  const sigCheck = verifyMetaWebhookSignature(rawBody, signatureHeader);
  if (!sigCheck.valid) {
    return NextResponse.json({ error: sigCheck.error }, { status: 403 });
  }

  let payload = {};
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON webhook payload.' }, { status: 400 });
  }

  if (payload?.object !== 'whatsapp_business_account') {
    return NextResponse.json(
      { error: 'Unsupported webhook object type.' },
      { status: 404 }
    );
  }

  let messagesProcessed = 0;
  let statusesProcessed = 0;

  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      if (change?.field !== 'messages') continue;
      const value = change?.value || {};

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        messagesProcessed += 1;
        console.info('[WhatsApp Webhook] Incoming message', {
          id: msg.id,
          from: msg.from,
          type: msg.type,
          timestamp: msg.timestamp,
          phoneNumberId: value?.metadata?.phone_number_id,
        });
      }

      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const statusUpdate of statuses) {
        statusesProcessed += 1;
        console.info('[WhatsApp Webhook] Message status', {
          id: statusUpdate.id,
          status: statusUpdate.status,
          recipientId: statusUpdate.recipient_id,
          timestamp: statusUpdate.timestamp,
        });
      }
    }
  }

  return NextResponse.json(
    {
      status: 'EVENT_RECEIVED',
      messagesProcessed,
      statusesProcessed,
    },
    { status: 200 }
  );
}

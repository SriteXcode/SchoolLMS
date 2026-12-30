import { NextResponse } from 'next/server';
import { parseMetaSignedRequest } from '@/server/whatsapp/metaSecurity';
import {
  buildDeletionStatusUrl,
  createDeletionRequestRecord,
  findDeletionRequestByCode,
} from '@/server/whatsapp/dataDeletionService';

export const dynamic = 'force-dynamic';

/**
 * Meta User Data Deletion Callback Status Lookup (GET ?code=DEL-...)
 */
export async function GET(request) {
  const code = request.nextUrl.searchParams.get('code') || '';
  if (!code) {
    return NextResponse.json(
      {
        endpoint: '/api/whatsapp/data-deletion',
        message: 'Provide ?code=CONFIRMATION_CODE to check data deletion status.',
      },
      { status: 200 }
    );
  }

  try {
    const record = await findDeletionRequestByCode(code);
    if (!record) {
      return NextResponse.json(
        { error: 'No data deletion request found for that confirmation code.' },
        { status: 404 }
      );
    }
    return NextResponse.json(record, { status: 200 });
  } catch (err) {
    console.error('Data deletion status lookup error:', err);
    return NextResponse.json(
      { error: 'Failed to look up data deletion request.' },
      { status: 500 }
    );
  }
}

/**
 * Meta User Data Deletion Callback URL (POST)
 * Expects `signed_request` via form-urlencoded or JSON body.
 * Returns `{ url, confirmation_code }` as required by Meta App Review.
 */
export async function POST(request) {
  try {
    let signedRequest = '';
    const contentType = (request.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('application/json')) {
      const body = await request.json().catch(() => ({}));
      signedRequest = body?.signed_request || '';
    } else if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData().catch(() => null);
      signedRequest = formData ? String(formData.get('signed_request') || '') : '';
    } else {
      const rawText = await request.text();
      const params = new URLSearchParams(rawText);
      signedRequest = params.get('signed_request') || '';
    }

    const parsed = parseMetaSignedRequest(signedRequest);
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status || 400 });
    }

    const metaUserId = parsed.payload?.user_id ? String(parsed.payload.user_id) : '';
    const record = await createDeletionRequestRecord({
      source: 'meta_callback',
      metaUserId,
      reason: 'Initiated via Meta / WhatsApp User Data Deletion Callback',
    });

    const statusUrl = buildDeletionStatusUrl(request, record.confirmationCode);

    return NextResponse.json(
      {
        url: statusUrl,
        confirmation_code: record.confirmationCode,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('Meta data deletion callback error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to process data deletion request.' },
      { status: 500 }
    );
  }
}

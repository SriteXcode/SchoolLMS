import { NextResponse } from 'next/server';
import {
  buildDeletionStatusUrl,
  createDeletionRequestRecord,
  findDeletionRequestByCode,
} from '@/server/whatsapp/dataDeletionService';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const code = request.nextUrl.searchParams.get('code') || '';
  if (!code) {
    return NextResponse.json(
      { error: 'Confirmation code is required.' },
      { status: 400 }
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
    console.error('Privacy deletion status error:', err);
    return NextResponse.json(
      { error: 'Unable to fetch data deletion status.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const requesterName = String(body?.requesterName || '').trim();
    const email = String(body?.email || '').trim();
    const phone = String(body?.phone || '').trim();
    const reason = String(body?.reason || '').trim();

    if (!email && !phone) {
      return NextResponse.json(
        { error: 'Please provide your registered email address or WhatsApp phone number.' },
        { status: 400 }
      );
    }

    const record = await createDeletionRequestRecord({
      source: 'manual_form',
      requesterName,
      email,
      phone,
      reason: reason || 'User requested personal and WhatsApp data deletion.',
    });

    return NextResponse.json(
      {
        confirmationCode: record.confirmationCode,
        status: record.status,
        requestedAt: record.requestedAt,
        statusUrl: buildDeletionStatusUrl(request, record.confirmationCode),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Manual data deletion request error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to submit data deletion request.' },
      { status: 500 }
    );
  }
}

import { dbConnect } from '@/server/db';
import DataDeletionRequest from '@/server/models/dataDeletionRequestSchema';
import { generateDeletionCode, resolvePublicBaseUrl } from './metaSecurity';

export async function createDeletionRequestRecord({
  source,
  metaUserId = '',
  requesterName = '',
  email = '',
  phone = '',
  reason = '',
  notes = '',
}) {
  await dbConnect();

  const confirmationCode = generateDeletionCode();
  const record = await DataDeletionRequest.create({
    confirmationCode,
    source,
    metaUserId: String(metaUserId || '').trim(),
    requesterName: String(requesterName || '').trim(),
    email: String(email || '').trim().toLowerCase(),
    phone: String(phone || '').trim(),
    reason: String(reason || '').trim(),
    status: 'pending',
    notes:
      notes ||
      (source === 'meta_callback'
        ? 'Deletion request received via Meta User Data Deletion Callback and queued for processing.'
        : 'Deletion request submitted via self-service portal and queued for verification.'),
    requestedAt: new Date(),
  });

  return record;
}

export async function findDeletionRequestByCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return null;

  await dbConnect();
  const record = await DataDeletionRequest.findOne({ confirmationCode: normalized }).lean();
  if (!record) return null;

  return {
    confirmationCode: record.confirmationCode,
    source: record.source,
    status: record.status,
    notes: record.notes,
    requestedAt: record.requestedAt,
    completedAt: record.completedAt,
    hasMetaUserId: Boolean(record.metaUserId),
  };
}

export function buildDeletionStatusUrl(request, confirmationCode) {
  const baseUrl = resolvePublicBaseUrl(request);
  return `${baseUrl}/data-deletion?code=${encodeURIComponent(confirmationCode)}`;
}

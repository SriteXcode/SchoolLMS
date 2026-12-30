import React, { Suspense } from 'react';
import DataDeletionView from '@/views/DataDeletion';
import Loader from '@/components/Loader';

export const metadata = {
  title: 'User Data Deletion — EduManage Pro',
  description:
    'Instructions and status tracking for Meta / WhatsApp and school portal user data deletion requests.',
};

export default function DataDeletionPage() {
  return (
    <Suspense fallback={<Loader fullScreen text="Loading Data Deletion Portal..." />}>
      <DataDeletionView />
    </Suspense>
  );
}

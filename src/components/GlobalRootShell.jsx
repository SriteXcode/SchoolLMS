'use client';

import React, { Suspense } from 'react';
import { Toaster } from 'react-hot-toast';
import Navbar from '@/components/Navbar';
import SyncManager from '@/components/SyncManager';
import PwaRegister from '@/components/PwaRegister';
import Loader from '@/components/Loader';
import SplashScreen from '@/components/SplashScreen';
import RouteProgressBar from '@/components/RouteProgressBar';

export default function GlobalRootShell({ children }) {
  return (
    <>
      <SplashScreen />
      <Suspense fallback={null}>
        <RouteProgressBar />
      </Suspense>
      <Toaster position="top-center" toastOptions={{ duration: 3000 }} />
      <PwaRegister />
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>
      <SyncManager />
      <Suspense fallback={<Loader fullScreen text="Loading Portal..." />}>
        {children}
      </Suspense>
    </>
  );
}

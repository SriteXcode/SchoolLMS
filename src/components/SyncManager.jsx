'use client';

import React, { useEffect, useState, useCallback } from 'react';
import axios from '@/lib/axios';
import { getSyncQueue, removeFromSyncQueue } from '@/lib/offlineStore';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { CloudLightning, RefreshCw, WifiOff } from 'lucide-react';

const SyncManager = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const checkQueue = useCallback(async () => {
    const queue = await getSyncQueue();
    setPendingCount(queue.length);
  }, []);

  const processQueue = useCallback(async () => {
    const queue = await getSyncQueue();
    if (queue.length === 0) return;

    setIsSyncing(true);
    let successCount = 0;

    toast.loading(`Syncing ${queue.length} offline actions...`, { id: 'sync-status' });

    for (const item of queue) {
      try {
        let requestData = item.data;
        if (typeof requestData === 'string') {
          try {
            requestData = JSON.parse(requestData);
          } catch {
            // keep string
          }
        }

        await axios({
          url: item.url,
          method: item.method,
          data: requestData,
        });
        await removeFromSyncQueue(item.id);
        successCount += 1;
      } catch (err) {
        if (err.response && err.response.status >= 400 && err.response.status < 500) {
          await removeFromSyncQueue(item.id);
          toast.error(`Removed invalid action (${err.response.status}) from sync queue.`, {
            id: `sync-err-${item.id}`,
          });
        }
      }
    }

    setIsSyncing(false);
    await checkQueue();

    if (successCount > 0) {
      toast.success(`Successfully synced ${successCount} actions!`, { id: 'sync-status' });
      setTimeout(() => window.location.reload(), 1500);
    } else {
      toast.dismiss('sync-status');
    }
  }, [checkQueue]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      processQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    checkQueue();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkQueue, processQueue]);

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-rose-600 text-white px-5 py-2.5 rounded-md shadow-xl flex items-center gap-2.5 border border-white/20"
          >
            <WifiOff size={16} className="animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Offline Mode Active</span>
          </motion.div>
        )}

        {pendingCount > 0 && isOnline && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-[#0A4A8F] text-white px-5 py-2.5 rounded-md shadow-xl flex items-center gap-2.5 border border-white/20 pointer-events-auto cursor-pointer"
            onClick={processQueue}
          >
            {isSyncing ? <RefreshCw size={16} className="animate-spin" /> : <CloudLightning size={16} />}
            <div className="text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider leading-none">
                {isSyncing ? 'Syncing...' : 'Pending Actions'}
              </p>
              <p className="text-[10px] opacity-80 mt-0.5">{pendingCount} updates waiting</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SyncManager;

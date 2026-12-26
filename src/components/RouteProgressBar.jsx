'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export default function RouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef(null);
  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;
  const lastRouteRef = useRef(routeKey);

  useEffect(() => {
    const handleClick = (e) => {
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (
        !href.startsWith('/') ||
        href.startsWith('//') ||
        anchor.target === '_blank' ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      if (href === window.location.pathname + window.location.search) return;

      setVisible(true);
      setProgress(25);
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setProgress((prev) => (prev < 88 ? prev + Math.max(2, (90 - prev) * 0.18) : prev));
      }, 150);
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (lastRouteRef.current === routeKey) return;
    lastRouteRef.current = routeKey;

    clearInterval(timerRef.current);
    setVisible(true);
    setProgress(100);
    const done = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);

    return () => clearTimeout(done);
  }, [routeKey]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] z-[9999] pointer-events-none"
    >
      <div
        className="h-full bg-gradient-to-r from-[#F2A900] via-[#26BFA3] to-[#1A6EC4] transition-all duration-200 ease-out shadow-xs"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

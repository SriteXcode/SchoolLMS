'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Loader from './Loader';

export default function PortalGuard({ role, children }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    try {
      const token = localStorage.getItem('token');
      const userString = localStorage.getItem('user');
      const user = userString ? JSON.parse(userString) : null;
      if (!token || !user) {
        router.replace('/login');
        return;
      }

      if (role) {
        const roles = Array.isArray(role) ? role : [role];
        const ok =
          roles.includes(user.role) || (user.schoolCell && roles.includes(user.schoolCell));
        if (!ok) {
          router.replace('/login');
          return;
        }
      }

      setAuthorized(true);
    } catch {
      router.replace('/login');
    }
  }, [role, router]);

  if (!authorized) {
    return <Loader fullScreen text="Verifying Portal Session..." />;
  }

  return children;
}

'use client';

import React, { createContext, useContext, useMemo, useCallback } from 'react';
import NextLink from 'next/link';
import {
  useRouter,
  usePathname,
  useSearchParams as useNextSearchParams,
  useParams as useNextParams,
} from 'next/navigation';

export const StudentOutletContext = createContext({
  student: null,
  setStudent: () => {},
});

export function useOutletContext() {
  return useContext(StudentOutletContext);
}

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (to, options) => {
      if (typeof to === 'number') {
        if (to < 0) router.back();
        return;
      }
      if (!to) return;
      if (options?.replace) router.replace(to);
      else router.push(to);
    },
    [router]
  );
}

export function useLocation() {
  const pathname = usePathname() || '/';
  const searchParams = useNextSearchParams();
  return useMemo(() => {
    const qs = searchParams ? searchParams.toString() : '';
    return {
      pathname,
      search: qs ? `?${qs}` : '',
    };
  }, [pathname, searchParams]);
}

export function useParams() {
  return useNextParams() || {};
}

export function useSearchParams() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const searchParams = useNextSearchParams();

  const setSearchParams = useCallback(
    (nextInit) => {
      const next =
        typeof nextInit === 'function'
          ? nextInit(new URLSearchParams(searchParams?.toString() || ''))
          : new URLSearchParams(nextInit);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [router, pathname, searchParams]
  );

  return [searchParams, setSearchParams];
}

export function Link({ to, href, children, ...props }) {
  return (
    <NextLink href={href || to || '/'} {...props}>
      {children}
    </NextLink>
  );
}

export const safeStorage = {
  getItem(key) {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key);
  },
  setItem(key, val) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, val);
  },
  removeItem(key) {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(key);
  },
  clear() {
    if (typeof window === 'undefined') return;
    window.localStorage.clear();
  },
};

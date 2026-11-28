'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './Providers';

/** Redirects to /login (and back again) if nobody is signed in. Returns true once a user is present. */
export function useRequireLogin(roles) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const allowed = !!user && (!roles || roles.includes(user.role));
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    else if (roles && !roles.includes(user.role)) router.replace('/');
  }, [loading, user, roles, router]);
  return allowed;
}

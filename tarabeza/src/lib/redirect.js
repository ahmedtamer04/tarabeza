// Only allow redirects to paths inside this site.
export function safeNext(next, user) {
  if (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) return next;
  if (user?.role === 'admin') return '/admin';
  if (user?.role === 'owner') return '/owner';
  return '/';
}

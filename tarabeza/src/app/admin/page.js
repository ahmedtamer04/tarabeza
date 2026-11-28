'use client';
import AdminPanel from '@/components/admin/AdminPanel';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['admin'];
export default function AdminPage() {
  const ok = useRequireLogin(ROLES);
  return ok ? <AdminPanel /> : null;
}

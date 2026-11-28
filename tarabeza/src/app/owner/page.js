'use client';
import OwnerDashboard from '@/components/owner/OwnerDashboard';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['owner'];
export default function OwnerPage() {
  const ok = useRequireLogin(ROLES);
  return ok ? <OwnerDashboard /> : null;
}

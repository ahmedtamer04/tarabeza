'use client';
import VenueForm from '@/components/owner/VenueForm';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['admin'];
export default function AdminNewVenue() {
  const ok = useRequireLogin(ROLES);
  return ok ? <VenueForm mode="admin" /> : null;
}

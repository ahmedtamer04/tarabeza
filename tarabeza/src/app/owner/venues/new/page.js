'use client';
import VenueForm from '@/components/owner/VenueForm';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['owner'];
export default function NewVenue() {
  const ok = useRequireLogin(ROLES);
  return ok ? <VenueForm mode="owner" /> : null;
}

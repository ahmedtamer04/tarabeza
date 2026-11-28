'use client';
import { useParams } from 'next/navigation';
import VenueForm from '@/components/owner/VenueForm';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['admin'];
export default function AdminEditVenue() {
  const { id } = useParams();
  const ok = useRequireLogin(ROLES);
  return ok ? <VenueForm mode="admin" venueId={id} /> : null;
}

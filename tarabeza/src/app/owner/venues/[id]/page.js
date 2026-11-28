'use client';
import { useParams } from 'next/navigation';
import VenueForm from '@/components/owner/VenueForm';
import { useRequireLogin } from '@/components/useRequireLogin';

const ROLES = ['owner'];
export default function EditVenue() {
  const { id } = useParams();
  const ok = useRequireLogin(ROLES);
  return ok ? <VenueForm mode="owner" venueId={id} /> : null;
}

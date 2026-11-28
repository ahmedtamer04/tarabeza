'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import VenueCard, { VenueCardSkeleton } from '@/components/VenueCard';
import { Empty } from '@/components/ui';
import { useAuth } from '@/components/Providers';
import { useRequireLogin } from '@/components/useRequireLogin';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';

export default function FavoritesPage() {
  const { t } = useI18n();
  const { favorites } = useAuth();
  const ok = useRequireLogin();
  const [venues, setVenues] = useState(null);

  useEffect(() => {
    if (!ok) return;
    api('/api/favorites').then((d) => setVenues(d.venues)).catch(() => setVenues([]));
  }, [ok]);

  // un-favouriting from this page removes the card straight away
  const shown = venues?.filter((v) => favorites.has(v.id));
  if (!ok) return null;
  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div className="page-head"><h1>{t('fav.title')}</h1></div>
      {shown === undefined ? (
        <div className="grid cards">{[0, 1, 2].map((i) => <VenueCardSkeleton key={i} />)}</div>
      ) : shown.length === 0 ? (
        <Empty icon="💔" title={t('fav.empty')}><Link href="/" className="btn btn-primary mt-16">{t('nav.discover')}</Link></Empty>
      ) : (
        <div className="grid cards">{shown.map((v) => <VenueCard key={v.id} venue={v} />)}</div>
      )}
    </div>
  );
}

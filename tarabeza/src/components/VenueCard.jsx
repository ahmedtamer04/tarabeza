'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import { PriceLevel } from './ui';
import { OpenStatus, DistanceLabel } from './VenueBits';
import { useAuth, useMeta, useToast } from './Providers';
import { useI18n } from '@/i18n/I18nProvider';

export default function VenueCard({ venue, origin, onHover, highlight }) {
  const { t, tr, other, money } = useI18n();
  const { user, favorites, toggleFavorite } = useAuth();
  const { catById, cuisineById } = useMeta();
  const router = useRouter();
  const toast = useToast();
  const isFav = favorites.has(venue.id);
  const cat = tr(catById.get(venue.category_ids[0]));
  const cuisine = venue.cuisine_ids.slice(0, 2).map((id) => tr(cuisineById.get(id))).filter(Boolean).join(' · ');
  const href = `/venues/${venue.slug || venue.id}`;

  const fav = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await toggleFavorite(venue.id);
    if (!ok) {
      toast(t('fav.signin'));
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
  };

  return (
    <Link
      href={href}
      className="vcard"
      onMouseEnter={() => onHover?.(venue.id)}
      onMouseLeave={() => onHover?.(null)}
      style={highlight ? { outline: '3px solid var(--brand)' } : undefined}
    >
      <div className="photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={venue.cover || '/api/placeholder/cafe?v=1'} alt="" loading="lazy" />
        <div className="tl">
          {venue.featured && <span className="badge gold">★ {t('badge.featured')}</span>}
          {venue.verified && <span className="badge brand"><Icon name="verified" size={13} /> {t('badge.verified')}</span>}
        </div>
        <div className="bl">
          <OpenStatus venue={venue} pill short />
          {venue.serves_alcohol && <span className="badge dark">🍸 18+</span>}
        </div>
        <button className={`fav-btn ${isFav ? 'on' : ''}`} onClick={fav} aria-label={isFav ? t('fav.remove') : t('fav.add')} aria-pressed={isFav}>
          <Icon name="heart" />
        </button>
      </div>
      <div className="body">
        <h3 className="name">{tr(venue)}</h3>
        {other(venue) && <div className="alt-name" dir={/[؀-ۿ]/.test(other(venue)) ? 'rtl' : 'ltr'}>{other(venue)}</div>}
        <div className="meta">{[cat, cuisine].filter(Boolean).join(' · ')}</div>
        <div className="meta row gap-6">
          <Icon name="pin" size={14} /> <span className="ellipsis">{tr(venue.area) || tr({ name_en: venue.address_en, name_ar: venue.address_ar })}</span>
        </div>
        <div className="stats">
          {venue.rating !== null ? (
            <span className="rating"><Icon name="star" size={15} /> {venue.rating.toFixed(1)} <span className="muted xs" style={{ fontWeight: 600 }}>({venue.review_count})</span></span>
          ) : (
            <span className="muted xs">{t('review.none_short')}</span>
          )}
          <PriceLevel level={venue.price_level} />
          {venue.avg_price ? <span className="muted xs">~{money(venue.avg_price)}</span> : null}
          <span className="muted xs" style={{ marginInlineStart: 'auto' }}>
            <DistanceLabel venue={venue} origin={origin} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function VenueCardSkeleton() {
  return (
    <div className="vcard" aria-hidden="true">
      <div className="photo skeleton" style={{ borderRadius: 0 }} />
      <div className="body">
        <div className="skeleton" style={{ height: 20, width: '70%' }} />
        <div className="skeleton" style={{ height: 14, width: '50%' }} />
        <div className="skeleton" style={{ height: 14, width: '85%', marginTop: 10 }} />
      </div>
    </div>
  );
}

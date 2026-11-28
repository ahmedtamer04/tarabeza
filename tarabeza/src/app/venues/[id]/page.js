'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import Gallery from '@/components/venue/Gallery';
import HoursTable from '@/components/venue/HoursTable';
import ReservationForm from '@/components/venue/ReservationForm';
import ReviewsSection from '@/components/venue/ReviewsSection';
import { VenueMap } from '@/components/map';
import { Empty, Lightbox, PageLoader, PriceLevel, StatusBadge } from '@/components/ui';
import { OpenStatus } from '@/components/VenueBits';
import { useAuth, useMeta, useToast } from '@/components/Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api, directionsUrl, igLink, telLink, waLink } from '@/lib/client';

export default function VenuePage() {
  const { id } = useParams();
  const router = useRouter();
  const { t, tr, other, tn, lang, money } = useI18n();
  const { user, favorites, toggleFavorite, loading: authLoading } = useAuth();
  const { catById, cuisineById, featureById } = useMeta();
  const toast = useToast();
  const [state, setState] = useState({ loading: true });
  const [menuOpen, setMenuOpen] = useState(null);

  const load = useCallback(
    (first) =>
      api(`/api/venues/${id}${first ? '?view=1' : ''}`)
        .then((d) => setState({ loading: false, ...d }))
        .catch((e) => setState({ loading: false, error: e.status === 404 ? 'notfound' : 'error' })),
    [id],
  );
  useEffect(() => {
    load(true);
  }, [load, user?.id]);

  if (state.loading || authLoading) return <PageLoader />;
  if (state.error === 'notfound')
    return (
      <div className="container" style={{ padding: '48px 0' }}>
        <Empty icon="🍽️" title={t('venue.not_found')}><Link className="btn btn-primary mt-16" href="/">{t('nav.discover')}</Link></Empty>
      </div>
    );
  if (state.error) return <div className="container" style={{ padding: '48px 0' }}><Empty icon="⚠️" title={t('err.generic')}><button className="btn btn-primary mt-16" onClick={() => load(false)}>{t('common.retry')}</button></Empty></div>;

  const v = state.venue;
  const nextPath = `/venues/${v.slug || v.id}`;
  const isFav = favorites.has(v.id);
  const cats = v.category_ids.map((i) => catById.get(i)).filter(Boolean);
  const cuisines = v.cuisine_ids.map((i) => cuisineById.get(i)).filter(Boolean);
  const feats = v.feature_ids.map((i) => featureById.get(i)).filter(Boolean);
  const amenities = feats.filter((f) => f.kind !== 'ambiance');
  const ambiance = feats.filter((f) => f.kind === 'ambiance' || f.kind === 'both');
  const address = lang === 'ar' ? v.address_ar || v.address_en : v.address_en || v.address_ar;
  const waMsg = lang === 'ar' ? `مرحباً ${tr(v)}، وجدتكم على طربيزة وأرغب في الاستفسار عن حجز.` : `Hi ${tr(v)}, I found you on Tarabeza and I'd like to ask about a reservation.`;
  const desc = lang === 'ar' ? v.description_ar || v.description_en : v.description_en || v.description_ar;
  const menuImages = v.menu_images || [];
  const menuIsPdf = v.menu_url && (/\.pdf($|\?)/i.test(v.menu_url) || v.menu_url.startsWith('/api/uploads/'));

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: tr(v), url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t('venue.link_copied'), 'ok');
      }
    } catch {}
  };
  const fav = async () => {
    const ok = await toggleFavorite(v.id);
    if (!ok) {
      toast(t('fav.signin'));
      router.push(`/login?next=${encodeURIComponent(nextPath)}`);
    }
  };

  return (
    <div className="container" style={{ paddingTop: 18 }}>
      {v.status !== 'approved' && (
        <div className="notice mb-16"><StatusBadge status={v.status} /> <span>{v.status === 'pending' ? t('venue.pending_note') : `${t('venue.rejected_note')} ${v.reject_reason || ''}`}</span></div>
      )}
      <Gallery photos={v.photos} />

      <div className="venue-layout">
        <div>
          {/* header */}
          <div className="section">
            <div className="row between start wrap">
              <div className="grow">
                <div className="row wrap gap-6 mb-8">
                  {v.featured && <span className="badge gold">★ {t('badge.featured')}</span>}
                  {v.verified && <span className="badge brand"><Icon name="verified" size={13} /> {t('badge.verified')}</span>}
                  {v.serves_alcohol && <span className="badge dark">🍸 18+</span>}
                </div>
                <h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)', marginBottom: 2 }}>{tr(v)}</h1>
                {other(v) && <div className="muted" dir={/[؀-ۿ]/.test(other(v)) ? 'rtl' : 'ltr'}>{other(v)}</div>}
              </div>
              <div className="row">
                <button className={`fav-btn ${isFav ? 'on' : ''}`} style={{ position: 'static', border: '1px solid var(--line)' }} onClick={fav} aria-pressed={isFav} aria-label={isFav ? t('fav.remove') : t('fav.add')}><Icon name="heart" /></button>
                <button className="btn btn-ghost btn-icon" onClick={share} aria-label={t('venue.share')}><Icon name="external" /></button>
                {state.can_manage && (
                  <Link className="btn btn-ghost" href={user?.role === 'admin' ? `/admin/venues/${v.id}` : `/owner/venues/${v.id}`}><Icon name="edit" /> {t('common.edit')}</Link>
                )}
              </div>
            </div>

            <div className="row wrap gap-16 mt-16">
              {v.rating !== null ? (
                <a href="#reviews" className="rating" style={{ color: 'inherit' }}><Icon name="star" /> {v.rating.toFixed(1)} <span className="muted small" style={{ fontWeight: 600 }}>({tn('reviews', v.review_count)})</span></a>
              ) : <span className="muted small">{t('review.none_short')}</span>}
              <PriceLevel level={v.price_level} />
              {v.avg_price ? <span className="muted">~{money(v.avg_price)} {t('filters.per_person')}</span> : null}
              <OpenStatus venue={v} />
            </div>
            <div className="chip-row mt-16">
              {cats.map((c) => <span key={c.id} className="chip static">{c.icon} {tr(c)}</span>)}
              {cuisines.map((c) => <span key={c.id} className="chip static" style={{ background: 'var(--bg-2)' }}>{c.icon} {tr(c)}</span>)}
            </div>
            <div className="row gap-6 mt-16 muted"><Icon name="pin" /> <span>{[address, tr(v.area)].filter(Boolean).join(' · ')}</span></div>

            {/* contact */}
            <div className="contact-grid mt-16">
              {v.phone && <a className="btn btn-ghost" href={telLink(v.phone)}><Icon name="phone" /> {t('contact.call')}</a>}
              {(v.whatsapp || v.phone) && <a className="btn btn-wa" href={waLink(v.whatsapp || v.phone, waMsg)} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /> {t('contact.whatsapp')}</a>}
              {v.instagram && <a className="btn btn-ig" href={igLink(v.instagram)} target="_blank" rel="noopener noreferrer"><Icon name="instagram" /> {t('contact.instagram')}</a>}
              <a className="btn btn-primary" href={directionsUrl(v.lat, v.lng)} target="_blank" rel="noopener noreferrer"><Icon name="nav" /> {t('contact.directions')}</a>
              {v.website && <a className="btn btn-ghost" href={v.website} target="_blank" rel="noopener noreferrer"><Icon name="globe" /> {t('contact.website')}</a>}
            </div>
          </div>

          {v.serves_alcohol && <div className="notice mb-16">🍸 {t('alcohol.venue_notice')}</div>}

          {desc && (
            <div className="section">
              <h2>{t('venue.about')}</h2>
              <p style={{ whiteSpace: 'pre-line', marginBottom: 0 }}>{desc}</p>
            </div>
          )}

          {(ambiance.length > 0 || amenities.length > 0) && (
            <div className="section">
              {ambiance.length > 0 && (
                <>
                  <h2>{t('venue.ambiance')}</h2>
                  <div className="chip-row mb-16">{ambiance.map((f) => <span key={f.id} className="chip static">{f.icon} {tr(f)}</span>)}</div>
                </>
              )}
              {amenities.length > 0 && (
                <>
                  <h2>{t('venue.features')}</h2>
                  <div className="chip-row">{amenities.map((f) => <span key={f.id} className="chip static">{f.icon} {tr(f)}</span>)}</div>
                </>
              )}
            </div>
          )}

          <div className="section">
            <h2>{t('venue.menu')}</h2>
            {menuImages.length === 0 && !v.menu_url ? (
              <p className="muted" style={{ marginBottom: 0 }}>{t('venue.menu_none')}</p>
            ) : (
              <>
                {menuImages.length > 0 && (
                  <div className="menu-grid mb-16">
                    {menuImages.map((src, i) => (
                      <button key={src} onClick={() => setMenuOpen(i)} aria-label={`${t('venue.menu')} ${i + 1}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
                {v.menu_url && <a className="btn btn-ghost" href={v.menu_url} target="_blank" rel="noopener noreferrer"><Icon name="file" /> {menuIsPdf ? t('venue.menu_pdf') : t('venue.menu_link')}</a>}
              </>
            )}
            {menuOpen !== null && <Lightbox images={menuImages} index={menuOpen} onClose={() => setMenuOpen(null)} onIndex={setMenuOpen} />}
          </div>

          <div className="section">
            <h2>{t('venue.hours')}</h2>
            <HoursTable hours={v.hours} />
          </div>

          <div className="section">
            <div className="row between wrap mb-8">
              <h2 style={{ margin: 0 }}>{t('venue.location')}</h2>
              <a className="btn btn-primary btn-sm" href={directionsUrl(v.lat, v.lng)} target="_blank" rel="noopener noreferrer"><Icon name="nav" /> {t('contact.directions')}</a>
            </div>
            <div className="map-wrap" style={{ height: 300 }}>
              <VenueMap
                venues={[{ id: v.id, lat: v.lat, lng: v.lng, name: tr(v), rating: v.rating, price_level: v.price_level, featured: v.featured }]}
                selectedId={v.id}
                fitKey={String(v.id)}
                focus={{ lat: v.lat, lng: v.lng, zoom: 15, key: String(v.id) }}
              />
            </div>
          </div>

          <ReviewsSection venue={v} myReview={state.my_review} canManage={state.can_manage} nextPath={nextPath} onChanged={() => load(false)} />
        </div>

        <aside className="book-col">
          {v.status === 'approved' ? <ReservationForm venue={v} nextPath={nextPath} /> : <div className="book-card muted">{t('venue.booking_disabled')}</div>}
        </aside>
      </div>

      {v.status === 'approved' && v.takes_reservations && (
        <div className="mobile-cta">
          <a className="btn btn-primary btn-block" href="#reserve" onClick={() => document.getElementById('reserve')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{t('res.title')}</a>
        </div>
      )}
    </div>
  );
}

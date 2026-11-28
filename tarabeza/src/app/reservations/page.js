'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { ConfirmModal, Empty, Spinner, StatusBadge } from '@/components/ui';
import { useToast } from '@/components/Providers';
import { useRequireLogin } from '@/components/useRequireLogin';
import { useI18n } from '@/i18n/I18nProvider';
import { api, directionsUrl, telLink, waLink } from '@/lib/client';
import { cairoNow } from '@/lib/hours';

export default function MyReservations() {
  const { t, tn, tr, err, fmtDate, fmtTime } = useI18n();
  const ok = useRequireLogin();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState('upcoming');
  const [cancel, setCancel] = useState(null);

  const load = useCallback(() => api('/api/reservations').then((d) => setRows(d.reservations)).catch(() => setRows([])), []);
  useEffect(() => {
    if (ok) load();
  }, [ok, load]);

  const today = useMemo(() => cairoNow().date, []);
  const list = useMemo(() => {
    if (!rows) return null;
    const upcoming = (r) => r.date >= today && ['pending', 'confirmed', 'suggested'].includes(r.status);
    if (tab === 'upcoming') return rows.filter(upcoming).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    if (tab === 'past') return rows.filter((r) => !upcoming(r));
    return rows;
  }, [rows, tab, today]);

  const act = async (id, action, message) => {
    try {
      await api(`/api/reservations/${id}`, { method: 'PATCH', body: { action, message } });
      toast(t(action === 'accept' ? 'res.accepted' : 'res.cancelled_ok'), 'ok');
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };

  if (!ok) return null;
  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div className="page-head"><h1>{t('myres.title')}</h1></div>
      <div className="tabs">
        {['upcoming', 'past', 'all'].map((k) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{t(`myres.${k}`)}</button>)}
      </div>
      {list === null ? <Spinner /> : list.length === 0 ? (
        <Empty icon="📅" title={t('myres.empty')}><Link href="/" className="btn btn-primary mt-16">{t('nav.discover')}</Link></Empty>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          {list.map((r) => {
            const isPast = r.date < today;
            return (
              <div className="res-card" key={r.id}>
                <div className="row between wrap">
                  <Link href={`/venues/${r.slug || r.venue_id}`} className="bold" style={{ fontSize: '1.15rem', color: 'var(--ink)' }}>{tr(r)}</Link>
                  <StatusBadge status={r.status} />
                </div>
                <div className="row wrap gap-16">
                  <span className="when"><Icon name="calendar" /> {fmtDate(r.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {fmtTime(r.time)}</span>
                  <span><Icon name="users" /> {tn('guests', r.guests)}</span>
                  <span className="muted small">{r.ref}</span>
                </div>
                {r.note && <div className="muted small">“{r.note}”</div>}
                {r.status === 'suggested' && (
                  <div className="notice info" style={{ flexDirection: 'column' }}>
                    <div className="bold">{t('myres.suggested', { date: fmtDate(r.suggested_date, { weekday: 'short', day: 'numeric', month: 'short' }), time: fmtTime(r.suggested_time) })}</div>
                    {r.owner_message && <div>“{r.owner_message}”</div>}
                    <div className="row"><button className="btn btn-ok btn-sm" onClick={() => act(r.id, 'accept')}>{t('myres.accept')}</button><button className="btn btn-ghost btn-sm" onClick={() => setCancel(r)}>{t('myres.decline_suggestion')}</button></div>
                  </div>
                )}
                {r.owner_message && r.status !== 'suggested' && <div className="notice info">💬 {r.owner_message}</div>}
                <div className="row wrap">
                  {r.venue_phone && <a className="btn btn-ghost btn-sm" href={telLink(r.venue_phone)}><Icon name="phone" /> {t('contact.call')}</a>}
                  {r.venue_whatsapp && <a className="btn btn-wa btn-sm" href={waLink(r.venue_whatsapp)} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /> {t('contact.whatsapp')}</a>}
                  <a className="btn btn-ghost btn-sm" href={directionsUrl(r.lat, r.lng)} target="_blank" rel="noopener noreferrer"><Icon name="nav" /> {t('contact.directions')}</a>
                  {isPast && r.status === 'confirmed' && <Link className="btn btn-accent btn-sm" href={`/venues/${r.slug || r.venue_id}#reviews`}><Icon name="star" /> {t('myres.review')}</Link>}
                  {['pending', 'confirmed'].includes(r.status) && !isPast && <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => setCancel(r)}>{t('myres.cancel')}</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {cancel && (
        <ConfirmModal
          danger
          title={t('myres.cancel')}
          message={t('myres.cancel_confirm', { name: tr(cancel), date: fmtDate(cancel.date) })}
          confirmLabel={t('myres.cancel')}
          onClose={() => setCancel(null)}
          onConfirm={async () => {
            await act(cancel.id, 'cancel');
            setCancel(null);
          }}
        />
      )}
    </div>
  );
}

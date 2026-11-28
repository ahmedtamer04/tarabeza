'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { Empty, Modal, Spinner, StatusBadge, Stars } from '../ui';
import { useToast } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api, telLink, waLink } from '@/lib/client';
import { cairoNow } from '@/lib/hours';

/* ---------------- overview ---------------- */
function Overview({ go }) {
  const { t, tr, fmtDate, fmtNum } = useI18n();
  const [s, setS] = useState(null);
  useEffect(() => {
    api('/api/owner/stats').then(setS).catch(() => setS(false));
  }, []);
  if (s === null) return <Spinner />;
  if (s === false) return <Empty icon="⚠️" title={t('err.generic')} />;
  const max = Math.max(1, ...s.days.map((d) => d.reservations));
  const today = cairoNow().date;
  if (s.venues.length === 0)
    return (
      <Empty icon="🏪" title={t('owner.no_venues')}>
        <p>{t('owner.no_venues_hint')}</p>
        <Link className="btn btn-primary" href="/owner/venues/new"><Icon name="plus" /> {t('owner.add_venue')}</Link>
      </Empty>
    );
  return (
    <>
      <div className="stats-grid">
        <div className="stat hl"><div className="num">{fmtNum(s.reservations_week)}</div><div className="lbl">{t('owner.stat_week')}</div></div>
        <div className="stat"><div className="num">{fmtNum(s.pending)}</div><div className="lbl">{t('owner.stat_pending')}</div>{s.pending > 0 && <button className="link-btn small" onClick={() => go('reservations')}>{t('owner.review_now')}</button>}</div>
        <div className="stat"><div className="num">{fmtNum(s.views_7d)}</div><div className="lbl">{t('owner.stat_views')}</div></div>
        <div className="stat"><div className="num">{s.avg_rating ? Number(s.avg_rating).toFixed(1) : '–'}</div><div className="lbl">{t('owner.stat_rating')} · {s.review_count}</div></div>
      </div>
      <div className="section">
        <h2>{t('owner.next7')}</h2>
        <div className="mini-bars">
          {s.days.map((d) => (
            <div className={`b ${d.date === today ? 'today' : ''}`} key={d.date} title={`${d.reservations} · ${d.guests}`}>
              <span className="bold" style={{ color: 'var(--ink)' }}>{d.reservations}</span>
              <i style={{ height: `${(d.reservations / max) * 100}px` }} />
              <span>{fmtDate(d.date, { weekday: 'short' })}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>{t('owner.venue')}</th><th>{t('common.status')}</th><th>{t('owner.stat_week')}</th><th>{t('owner.stat_views')}</th><th>{t('owner.stat_rating')}</th></tr></thead>
          <tbody>
            {s.venues.map((v) => (
              <tr key={v.id}>
                <td><Link href={`/owner/venues/${v.id}`} className="bold">{tr(v)}</Link></td>
                <td><StatusBadge status={v.status} /></td>
                <td>{v.reservations_week ?? 0}</td>
                <td>{v.views_7d ?? 0}</td>
                <td>{v.rating ? <span className="rating"><Icon name="star" size={14} /> {Number(v.rating).toFixed(1)} <span className="muted xs">({v.review_count})</span></span> : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- reservations ---------------- */
function SuggestModal({ r, onClose, onDone }) {
  const { t, tr, err, fmtTime } = useI18n();
  const toast = useToast();
  const [date, setDate] = useState(r.date);
  const [time, setTime] = useState('');
  const [msg, setMsg] = useState('');
  const [av, setAv] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAv(null);
    api(`/api/venues/${r.venue_id}/availability?date=${date}&guests=${r.guests}`).then(setAv).catch(() => setAv({ slots: [] }));
  }, [date, r.venue_id, r.guests]);
  const send = async () => {
    setBusy(true);
    try {
      await api(`/api/reservations/${r.id}`, { method: 'PATCH', body: { action: 'suggest', date, time, message: msg } });
      toast(t('owner.suggested_ok'), 'ok');
      onDone();
    } catch (e) {
      toast(err(e), 'bad');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={t('owner.suggest_title')} onClose={onClose}>
      <p className="muted small">{tr(r)} · {r.name} · {r.guests}</p>
      <div className="col">
        <input className="input" type="date" min={cairoNow().date} value={date} onChange={(e) => { setDate(e.target.value); setTime(''); }} />
        {av === null ? <Spinner /> : av.slots.length === 0 ? <div className="notice">{t('res.no_slots')}</div> : (
          <div className="slot-grid">{av.slots.map((s) => <button type="button" key={s.time} className={`slot ${time === s.time ? 'on' : ''}`} disabled={!s.available} onClick={() => setTime(s.time)}>{fmtTime(s.time)}</button>)}</div>
        )}
        <textarea className="textarea" style={{ minHeight: 70 }} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={t('owner.message_ph')} maxLength={400} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn btn-primary" disabled={!time || busy} onClick={send}>{t('owner.send_suggestion')}</button>
        </div>
      </div>
    </Modal>
  );
}

function MessageModal({ title, confirmLabel, danger, onClose, onSubmit }) {
  const { t } = useI18n();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <textarea className="textarea" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={t('owner.message_ph')} maxLength={400} />
      <div className="row mt-16" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={async () => { setBusy(true); await onSubmit(msg); setBusy(false); }}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

function Reservations({ venues }) {
  const { t, tn, tr, err, fmtDate, fmtTime } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState('');
  const [venueId, setVenueId] = useState('');
  const [period, setPeriod] = useState('upcoming');
  const [modal, setModal] = useState(null);
  const today = useMemo(() => cairoNow().date, []);

  const load = useCallback(() => {
    const qs = new URLSearchParams({ scope: 'owner' });
    if (status) qs.set('status', status);
    if (venueId) qs.set('venue_id', venueId);
    return api(`/api/reservations?${qs}`).then((d) => setRows(d.reservations)).catch(() => setRows([]));
  }, [status, venueId]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  const act = async (id, action, message) => {
    try {
      await api(`/api/reservations/${id}`, { method: 'PATCH', body: { action, message } });
      toast(t('common.saved'), 'ok');
      setModal(null);
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };

  const list = rows && rows.filter((r) => (period === 'upcoming' ? r.date >= today : period === 'past' ? r.date < today : true))
    .sort((a, b) => (period === 'past' ? (b.date + b.time).localeCompare(a.date + a.time) : (a.date + a.time).localeCompare(b.date + b.time)));

  return (
    <>
      <div className="row wrap mb-16">
        <div className="seg">{['upcoming', 'past', 'all'].map((p) => <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>{t(`myres.${p}`)}</button>)}</div>
        <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('common.status')}>
          <option value="">{t('common.all_statuses')}</option>
          {['pending', 'confirmed', 'suggested', 'declined', 'cancelled'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </select>
        {venues.length > 1 && (
          <select className="select" style={{ width: 'auto' }} value={venueId} onChange={(e) => setVenueId(e.target.value)} aria-label={t('owner.venue')}>
            <option value="">{t('owner.all_venues')}</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{tr(v)}</option>)}
          </select>
        )}
      </div>
      {list === null ? <Spinner /> : list.length === 0 ? <Empty icon="📅" title={t('owner.no_reservations')} /> : (
        <div className="col" style={{ gap: 12 }}>
          {list.map((r) => (
            <div className="res-card" key={r.id}>
              <div className="row between wrap">
                <div className="row wrap"><span className="when">{fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(r.time)}</span><span className="badge">{tn('guests', r.guests)}</span></div>
                <div className="row"><span className="muted xs">{r.ref}</span><StatusBadge status={r.status} /></div>
              </div>
              <div className="row wrap gap-16">
                <span className="bold">{r.name}</span>
                {venues.length > 1 && <span className="muted">{tr(r)}</span>}
                <a href={telLink(r.phone)} dir="ltr" className="small"><Icon name="phone" size={14} /> {r.phone}</a>
              </div>
              {r.note && <div className="notice info" style={{ padding: '8px 12px' }}>💬 {r.note}</div>}
              {r.status === 'suggested' && <div className="muted small">{t('owner.waiting_guest', { date: fmtDate(r.suggested_date), time: fmtTime(r.suggested_time) })}</div>}
              <div className="row wrap">
                {r.status === 'pending' && <button className="btn btn-ok btn-sm" onClick={() => act(r.id, 'confirm')}><Icon name="check" /> {t('owner.confirm')}</button>}
                {['pending', 'confirmed'].includes(r.status) && <button className="btn btn-ghost btn-sm" onClick={() => setModal({ type: 'suggest', r })}><Icon name="clock" /> {t('owner.suggest')}</button>}
                {['pending', 'confirmed', 'suggested'].includes(r.status) && <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => setModal({ type: 'decline', r })}>{r.status === 'pending' ? t('owner.decline') : t('myres.cancel')}</button>}
                <a className="btn btn-wa btn-sm" href={waLink(r.phone)} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /> {t('contact.whatsapp')}</a>
              </div>
            </div>
          ))}
        </div>
      )}
      {modal?.type === 'suggest' && <SuggestModal r={modal.r} onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />}
      {modal?.type === 'decline' && (
        <MessageModal title={modal.r.status === 'pending' ? t('owner.decline') : t('myres.cancel')} confirmLabel={modal.r.status === 'pending' ? t('owner.decline') : t('myres.cancel')} danger onClose={() => setModal(null)} onSubmit={(m) => act(modal.r.id, 'decline', m)} />
      )}
    </>
  );
}

/* ---------------- reviews ---------------- */
function Reviews() {
  const { t, tr, err, fmtDate } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [drafts, setDrafts] = useState({});
  const load = useCallback(() => api('/api/owner/reviews').then((d) => setRows(d.reviews)).catch(() => setRows([])), []);
  useEffect(() => {
    load();
  }, [load]);
  const reply = async (id) => {
    try {
      await api(`/api/reviews/${id}`, { method: 'PATCH', body: { action: 'reply', reply: drafts[id] ?? '' } });
      toast(t('common.saved'), 'ok');
      setDrafts((d) => ({ ...d, [id]: undefined }));
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };
  const report = async (id) => {
    try {
      await api(`/api/reviews/${id}`, { method: 'PATCH', body: { action: 'report', reason: 'Reported by venue owner' } });
      toast(t('review.reported'), 'ok');
    } catch (e) {
      toast(err(e), 'bad');
    }
  };
  if (rows === null) return <Spinner />;
  if (!rows.length) return <Empty icon="⭐" title={t('review.none')} />;
  return (
    <div className="col" style={{ gap: 12 }}>
      {rows.map((r) => (
        <div className="res-card" key={r.id}>
          <div className="row between wrap"><span className="bold">{r.user_name} <span className="muted small">· {tr(r)}</span></span><span className="muted xs">{fmtDate(r.created_at?.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
          <Stars value={r.rating} />
          {r.comment && <p style={{ margin: 0 }}>{r.comment}</p>}
          <div className="col gap-6">
            <textarea className="textarea" style={{ minHeight: 60 }} placeholder={t('owner.reply_ph')} maxLength={1000} value={drafts[r.id] ?? r.owner_reply ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))} aria-label={t('owner.reply_ph')} />
            <div className="row">
              <button className="btn btn-primary btn-sm" disabled={drafts[r.id] === undefined || drafts[r.id] === (r.owner_reply ?? '')} onClick={() => reply(r.id)}>{r.owner_reply ? t('owner.update_reply') : t('owner.reply')}</button>
              <button className="link-btn small muted" onClick={() => report(r.id)}><Icon name="flag" size={13} /> {t('review.report')}</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- venues ---------------- */
function Venues({ venues }) {
  const { t, tr } = useI18n();
  return (
    <>
      <div className="row between mb-16"><span className="muted">{venues.length}</span><Link className="btn btn-primary" href="/owner/venues/new"><Icon name="plus" /> {t('owner.add_venue')}</Link></div>
      {venues.length === 0 ? <Empty icon="🏪" title={t('owner.no_venues')}><p>{t('owner.no_venues_hint')}</p></Empty> : (
        <div className="grid cards">
          {venues.map((v) => (
            <div className="vcard" key={v.id} style={{ cursor: 'default' }}>
              <div className="photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.cover || '/api/placeholder/cafe?v=1'} alt="" />
                <div className="tl"><StatusBadge status={v.status} /></div>
              </div>
              <div className="body">
                <h3 className="name">{tr(v)}</h3>
                <div className="meta">{tr(v.area)}</div>
                {v.status === 'rejected' && v.reject_reason && <div className="notice bad xs">{v.reject_reason}</div>}
                {v.status === 'pending' && <div className="muted xs">{t('owner.awaiting_approval')}</div>}
                {v.pending_reservations > 0 && <span className="badge warn">{t('owner.pending_n', { n: v.pending_reservations })}</span>}
                <div className="row mt-8">
                  <Link href={`/owner/venues/${v.id}`} className="btn btn-primary btn-sm"><Icon name="edit" /> {t('common.edit')}</Link>
                  {v.status === 'approved' && <Link href={`/venues/${v.slug || v.id}`} className="btn btn-ghost btn-sm">{t('common.view')}</Link>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function OwnerDashboard() {
  const { t } = useI18n();
  const [tab, setTab] = useState('overview');
  const [venues, setVenues] = useState(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('tab');
    if (['overview', 'reservations', 'reviews', 'venues'].includes(p)) setTab(p);
    api('/api/owner/venues').then((d) => setVenues(d.venues)).catch(() => setVenues([]));
  }, []);

  const go = (k) => {
    setTab(k);
    window.history.replaceState(null, '', `?tab=${k}`);
  };
  const tabs = [['overview', 'chart'], ['reservations', 'calendar'], ['reviews', 'star'], ['venues', 'grid']];
  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div className="page-head"><h1>{t('owner.title')}</h1></div>
      <div className="tabs" role="tablist">
        {tabs.map(([k, ic]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => go(k)}><Icon name={ic} /> {t(`owner.tab_${k}`)}</button>
        ))}
      </div>
      {venues === null ? <Spinner /> : (
        <>
          {tab === 'overview' && <Overview go={go} />}
          {tab === 'reservations' && <Reservations venues={venues} />}
          {tab === 'reviews' && <Reviews />}
          {tab === 'venues' && <Venues venues={venues} />}
        </>
      )}
    </div>
  );
}

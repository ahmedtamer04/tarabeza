'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { Field, Spinner } from '../ui';
import { useAuth } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api, waLink } from '@/lib/client';
import { addDays, cairoNow } from '@/lib/hours';

const NOTE_CHIPS = [
  ['birthday', '🎂'], ['anniversary', '💞'], ['outdoor', '🌿'], ['quiet', '🤫'], ['highchair', '👶'], ['view', '🌊'], ['business', '💼'],
];

export default function ReservationForm({ venue, nextPath }) {
  const { t, tn, tr, err, fmtDate, fmtTime, lang } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const today = useMemo(() => cairoNow().date, []);
  const [date, setDate] = useState(today);
  const [guests, setGuests] = useState(2);
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [av, setAv] = useState(null);
  const [avLoading, setAvLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (user) {
      setName((n) => n || user.name);
      setPhone((p) => p || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!venue.takes_reservations) return undefined;
    let off = false;
    setAvLoading(true);
    api(`/api/venues/${venue.id}/availability?date=${date}&guests=${guests}`)
      .then((d) => {
        if (off) return;
        setAv(d);
        setTime((cur) => (d.slots.some((s) => s.time === cur && s.available) ? cur : ''));
      })
      .catch(() => !off && setAv(null))
      .finally(() => !off && setAvLoading(false));
    return () => {
      off = true;
    };
  }, [venue.id, venue.takes_reservations, date, guests]);

  const addNote = (key) => {
    const text = t(`note.${key}`);
    setNote((n) => (n.includes(text) ? n : n ? `${n}, ${text}` : text));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!time) return setError(t('res.pick_time'));
    setBusy(true);
    try {
      const r = await api('/api/reservations', { method: 'POST', body: { venue_id: venue.id, name, phone, date, time, guests, note } });
      setDone({ ...r, date, time, guests });
    } catch (e2) {
      setError(e2.code === 'slot_full' ? t('err.slot_full') : err(e2));
      api(`/api/venues/${venue.id}/availability?date=${date}&guests=${guests}`).then(setAv).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  if (!venue.takes_reservations) {
    return (
      <div className="book-card">
        <h3>{t('res.walk_in_title')}</h3>
        <p className="muted">{t('res.walk_in')}</p>
      </div>
    );
  }

  if (authLoading) return <div className="book-card"><Spinner /></div>;

  if (!user) {
    return (
      <div className="book-card">
        <h3>{t('res.title')}</h3>
        <p className="muted">{t('res.signin_prompt')}</p>
        <div className="col">
          <Link className="btn btn-primary btn-block" href={`/login?next=${encodeURIComponent(nextPath)}`}>{t('auth.login')}</Link>
          <Link className="btn btn-ghost btn-block" href={`/signup?next=${encodeURIComponent(nextPath)}`}>{t('auth.signup')}</Link>
        </div>
      </div>
    );
  }

  if (done) {
    const msg =
      lang === 'ar'
        ? `مرحباً ${tr(venue)}، أنا ${name}. بخصوص حجزي رقم ${done.ref} يوم ${done.date} الساعة ${done.time} لعدد ${done.guests}.`
        : `Hi ${tr(venue)}, this is ${name}. About my reservation ${done.ref} on ${done.date} at ${done.time} for ${done.guests}.`;
    return (
      <div className="book-card center">
        <div style={{ fontSize: '2.6rem' }}>{done.status === 'confirmed' ? '✅' : '📨'}</div>
        <h3>{done.status === 'confirmed' ? t('res.confirmed_title') : t('res.sent_title')}</h3>
        <p className="muted">{done.status === 'confirmed' ? t('res.confirmed_text') : t('res.sent_text')}</p>
        <div className="section" style={{ margin: '12px 0', textAlign: 'start' }}>
          <div className="bold">{done.ref}</div>
          <div>{fmtDate(done.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {fmtTime(done.time)}</div>
          <div className="muted">{tn('guests', done.guests)}</div>
        </div>
        <div className="col">
          <Link className="btn btn-primary" href="/reservations">{t('nav.reservations')}</Link>
          {venue.whatsapp && <a className="btn btn-wa" href={waLink(venue.whatsapp, msg)} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /> {t('contact.whatsapp')}</a>}
          <button className="btn btn-ghost" onClick={() => { setDone(null); setTime(''); }}>{t('res.book_another')}</button>
        </div>
      </div>
    );
  }

  const days = [0, 1, 2].map((n) => addDays(today, n));
  return (
    <form className="book-card col" onSubmit={submit} id="reserve" style={{ gap: 14 }}>
      <div>
        <h3 style={{ marginBottom: 2 }}>{t('res.title')}</h3>
        <div className="muted small">{venue.instant_confirm ? `⚡ ${t('res.instant_note')}` : t('res.request_note')}</div>
      </div>

      <Field label={t('res.date')} htmlFor="rdate">
        <div className="row wrap gap-6">
          {days.map((d, i) => (
            <button type="button" key={d} className={`chip sm ${date === d ? 'active' : ''}`} onClick={() => setDate(d)}>
              {i === 0 ? t('res.today') : i === 1 ? t('res.tomorrow') : fmtDate(d)}
            </button>
          ))}
        </div>
        <input id="rdate" className="input" type="date" min={today} max={addDays(today, 90)} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} required />
      </Field>

      <Field label={t('res.guests')}>
        <div className="row">
          <div className="stepper">
            <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="-">−</button>
            <span aria-live="polite">{guests}</span>
            <button type="button" onClick={() => setGuests((g) => Math.min(venue.max_party || 12, g + 1))} disabled={guests >= (venue.max_party || 12)} aria-label="+">+</button>
          </div>
          <span className="muted small">{t('res.max_party', { n: venue.max_party || 12 })}</span>
        </div>
      </Field>

      <Field label={t('res.time')}>
        {avLoading && !av ? (
          <Spinner />
        ) : av?.blocked ? (
          <div className="notice bad">{t('res.blocked')}</div>
        ) : av?.closed ? (
          <div className="notice bad">{t('res.closed_day')}</div>
        ) : av && av.slots.length === 0 ? (
          <div className="notice">{t('res.no_slots')}</div>
        ) : (
          <div className="slot-grid" style={avLoading ? { opacity: 0.5 } : undefined} role="radiogroup" aria-label={t('res.time')}>
            {av?.slots.map((s) => (
              <button type="button" key={s.time} className={`slot ${time === s.time ? 'on' : ''}`} disabled={!s.available} onClick={() => setTime(s.time)} role="radio" aria-checked={time === s.time} title={s.available ? '' : t('res.full')}>
                {fmtTime(s.time)}
              </button>
            ))}
          </div>
        )}
      </Field>

      <div className="form-grid">
        <Field label={t('res.name')} htmlFor="rname"><input id="rname" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" /></Field>
        <Field label={t('res.phone')} htmlFor="rphone"><input id="rphone" className="input" type="tel" inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="01x xxxx xxxx" autoComplete="tel" /></Field>
      </div>

      <Field label={t('res.note')} htmlFor="rnote">
        <div className="chip-row">
          {NOTE_CHIPS.map(([k, e]) => <button type="button" key={k} className="chip sm" onClick={() => addNote(k)}>{e} {t(`note.${k}`)}</button>)}
        </div>
        <textarea id="rnote" className="textarea" style={{ minHeight: 70 }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t('res.note_ph')} />
      </Field>

      {error && <div className="notice bad" role="alert">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy || !time}>
        {busy ? t('common.loading') : venue.instant_confirm ? t('res.book_now') : t('res.send_request')}
      </button>
    </form>
  );
}

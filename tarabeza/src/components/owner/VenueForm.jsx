'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../Icon';
import ImageUploader from './ImageUploader';
import HoursEditor from './HoursEditor';
import { LocationPicker } from '../map';
import { Field, PageLoader, Spinner } from '../ui';
import { useMeta, useToast } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api, uploadFile } from '@/lib/client';
import { hoursEveryDay } from '@/lib/hours';
import { toggleIn } from '@/lib/filters';

const blank = () => ({
  name_en: '', name_ar: '', description_en: '', description_ar: '', price_level: 2, avg_price: '', area_id: '', address_en: '', address_ar: '',
  lat: null, lng: null, phone: '', whatsapp: '', instagram: '', website: '', menu_url: '',
  hours: hoursEveryDay('12:00', '00:00'),
  takes_reservations: true, instant_confirm: false, serves_alcohol: false, capacity_per_slot: 30, slot_minutes: 30, max_party: 12,
  overrides: [], category_ids: [], cuisine_ids: [], feature_ids: [], photos: [], menu_images: [],
  owner_id: '', status: 'approved', featured: false, verified: false,
});

function fromVenue(v) {
  return {
    ...blank(),
    name_en: v.name_en || '', name_ar: v.name_ar || '', description_en: v.description_en || '', description_ar: v.description_ar || '',
    price_level: v.price_level, avg_price: v.avg_price ?? '', area_id: v.area?.id || '', address_en: v.address_en || '', address_ar: v.address_ar || '',
    lat: v.lat, lng: v.lng, phone: v.phone || '', whatsapp: v.whatsapp || '', instagram: v.instagram || '', website: v.website || '', menu_url: v.menu_url || '',
    hours: { ...hoursEveryDay('12:00', '00:00'), ...v.hours },
    takes_reservations: v.takes_reservations, instant_confirm: v.instant_confirm, serves_alcohol: v.serves_alcohol,
    capacity_per_slot: v.capacity_per_slot ?? 30, slot_minutes: v.slot_minutes ?? 30, max_party: v.max_party ?? 12,
    overrides: Object.entries(v.slot_overrides || {}).map(([time, cap]) => ({ time, cap })),
    category_ids: v.category_ids, cuisine_ids: v.cuisine_ids, feature_ids: v.feature_ids,
    photos: v.photos || [], menu_images: v.menu_images || [],
    owner_id: v.owner_id || '', status: v.status, featured: v.featured, verified: v.verified,
  };
}

function Section({ title, hint, children }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {hint && <p className="muted small" style={{ marginTop: -6 }}>{hint}</p>}
      <div className="col" style={{ gap: 16 }}>{children}</div>
    </section>
  );
}

function BlockedDates({ venueId }) {
  const { t, err, fmtDate } = useI18n();
  const toast = useToast();
  const [dates, setDates] = useState(null);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const load = useCallback(() => api(`/api/venues/${venueId}/blocked`).then((d) => setDates(d.dates)).catch(() => setDates([])), [venueId]);
  useEffect(() => {
    load();
  }, [load]);
  const add = async () => {
    try {
      await api(`/api/venues/${venueId}/blocked`, { method: 'POST', body: { date, reason } });
      setDate('');
      setReason('');
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };
  return (
    <div className="col">
      <div className="label">{t('vf.blocked_dates')}</div>
      <p className="hint" style={{ marginTop: -4 }}>{t('vf.blocked_hint')}</p>
      <div className="row wrap">
        <input type="date" className="input" style={{ width: 170 }} value={date} onChange={(e) => setDate(e.target.value)} min={new Date().toISOString().slice(0, 10)} />
        <input className="input" style={{ flex: 1, minWidth: 160 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('vf.blocked_reason')} maxLength={120} />
        <button type="button" className="btn btn-primary btn-sm" disabled={!date} onClick={add}>{t('common.add')}</button>
      </div>
      {dates === null ? <Spinner /> : dates.length === 0 ? <span className="muted small">{t('vf.blocked_none')}</span> : (
        <div className="chip-row">
          {dates.map((d) => (
            <span key={d.date} className="chip static" style={{ background: 'var(--bad-soft)', borderColor: 'transparent' }}>
              {fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}{d.reason ? ` · ${d.reason}` : ''}
              <button type="button" className="link-btn" style={{ color: 'var(--bad)' }} onClick={async () => { await api(`/api/venues/${venueId}/blocked?date=${d.date}`, { method: 'DELETE' }); load(); }} aria-label={t('common.remove')}><Icon name="x" size={14} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VenueForm({ mode, venueId }) {
  const { t, tr, err } = useI18n();
  const meta = useMeta();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState(blank());
  const [loading, setLoading] = useState(!!venueId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [owners, setOwners] = useState([]);
  const [pdfBusy, setPdfBusy] = useState(false);
  const top = useRef(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const base = mode === 'admin' ? '/admin' : '/owner';
  const back = mode === 'admin' ? '/admin?tab=venues' : '/owner?tab=venues';

  useEffect(() => {
    if (!venueId) return;
    api(`/api/venues/${venueId}`)
      .then((d) => {
        setF(fromVenue(d.venue));
        setLoading(false);
      })
      .catch(() => router.replace(back));
  }, [venueId, router, back]);

  useEffect(() => {
    if (mode === 'admin') api('/api/admin/users?role=owner').then((d) => setOwners(d.users)).catch(() => {});
  }, [mode]);

  const area = meta.areas.find((a) => a.id === Number(f.area_id));
  const center = area ? { lat: area.lat, lng: area.lng, zoom: area.zoom } : { lat: 30.0444, lng: 31.2357, zoom: 11 };

  const locate = () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setF((x) => ({ ...x, lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) })),
      () => toast(t('loc.denied'), 'bad'),
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!f.name_en.trim() && !f.name_ar.trim()) return fail(t('err.name_required'));
    if (!f.category_ids.length) return fail(t('err.category_required'));
    if (f.lat === null || f.lng === null || f.lat === '' || f.lng === '') return fail(t('err.location_required'));
    setBusy(true);
    const payload = {
      ...f,
      lat: Number(f.lat),
      lng: Number(f.lng),
      slot_overrides: Object.fromEntries(f.overrides.filter((o) => o.time && o.cap !== '').map((o) => [o.time, Number(o.cap)])),
    };
    if (mode !== 'admin') {
      delete payload.owner_id;
      delete payload.status;
      delete payload.featured;
      delete payload.verified;
    } else payload.owner_id = f.owner_id ? Number(f.owner_id) : null;
    try {
      if (venueId) await api(`/api/venues/${venueId}`, { method: 'PUT', body: payload });
      else await api('/api/venues', { method: 'POST', body: payload });
      toast(venueId ? t('common.saved') : mode === 'admin' ? t('vf.created_admin') : t('vf.created_owner'), 'ok');
      router.push(back);
    } catch (e2) {
      fail(err(e2));
    } finally {
      setBusy(false);
    }
  };
  const fail = (msg) => {
    setError(msg);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const uploadPdf = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPdfBusy(true);
    try {
      const r = await uploadFile(file);
      setF((x) => ({ ...x, menu_url: r.url }));
    } catch (e2) {
      toast(err(e2), 'bad');
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading || meta.loading) return <PageLoader />;

  const chipGroup = (items, key) => (
    <div className="chip-row">
      {items.map((it) => (
        <button type="button" key={it.id} className={`chip sm ${f[key].includes(it.id) ? 'active' : ''}`} onClick={() => setF((x) => ({ ...x, [key]: toggleIn(x[key], it.id) }))} aria-pressed={f[key].includes(it.id)}>
          {it.icon} {tr(it)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="container" style={{ maxWidth: 900, paddingBottom: 24 }}>
      <div ref={top} className="page-head row between wrap">
        <div>
          <Link href={back} className="small"><Icon name="chevron" className="mirror-ltr" size={14} /> {t('common.back')}</Link>
          <h1 style={{ fontSize: '2rem' }}>{venueId ? t('vf.edit_title') : t('vf.new_title')}</h1>
        </div>
        {venueId && <Link className="btn btn-ghost" href={`/venues/${venueId}`}><Icon name="eye" /> {t('common.view')}</Link>}
      </div>
      {mode === 'owner' && !venueId && <div className="notice info mb-16">{t('vf.approval_note')}</div>}
      {error && <div className="notice bad mb-16" role="alert">{error}</div>}

      <form onSubmit={submit}>
        {mode === 'admin' && (
          <Section title={t('vf.admin_section')}>
            <div className="form-grid three">
              <Field label={t('vf.status')}>
                <select className="select" value={f.status} onChange={set('status')}>
                  {['approved', 'pending', 'rejected'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
                </select>
              </Field>
              <Field label={t('vf.owner')}>
                <select className="select" value={f.owner_id} onChange={set('owner_id')}>
                  <option value="">{t('vf.no_owner')}</option>
                  {owners.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.email})</option>)}
                </select>
              </Field>
              <div className="col" style={{ justifyContent: 'center' }}>
                <label className="check"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> ★ {t('badge.featured')}</label>
                <label className="check"><input type="checkbox" checked={f.verified} onChange={set('verified')} /> ✓ {t('badge.verified')}</label>
              </div>
            </div>
          </Section>
        )}

        <Section title={t('vf.basics')}>
          <div className="form-grid two">
            <Field label={`${t('vf.name_en')} *`} htmlFor="ne"><input id="ne" className="input" dir="ltr" value={f.name_en} onChange={set('name_en')} maxLength={120} /></Field>
            <Field label={`${t('vf.name_ar')} *`} htmlFor="na"><input id="na" className="input" dir="rtl" value={f.name_ar} onChange={set('name_ar')} maxLength={120} /></Field>
          </div>
          <Field label={`${t('vf.category')} *`}>{chipGroup(meta.categories, 'category_ids')}</Field>
          <Field label={t('vf.cuisine')}>{chipGroup(meta.cuisines, 'cuisine_ids')}</Field>
          <div className="form-grid two">
            <Field label={t('vf.desc_en')} htmlFor="de"><textarea id="de" className="textarea" dir="ltr" value={f.description_en} onChange={set('description_en')} maxLength={2000} /></Field>
            <Field label={t('vf.desc_ar')} htmlFor="da"><textarea id="da" className="textarea" dir="rtl" value={f.description_ar} onChange={set('description_ar')} maxLength={2000} /></Field>
          </div>
          <div className="form-grid two">
            <Field label={t('vf.price_level')}>
              <div className="row">
                {[1, 2, 3, 4].map((l) => (
                  <button type="button" key={l} className={`chip ${f.price_level === l ? 'active' : ''}`} onClick={() => setF((x) => ({ ...x, price_level: l }))}>{'$'.repeat(l)}</button>
                ))}
              </div>
            </Field>
            <Field label={t('vf.avg_price')} hint={t('vf.avg_price_hint')} htmlFor="ap"><input id="ap" className="input" type="number" min="0" step="10" value={f.avg_price} onChange={set('avg_price')} /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={f.serves_alcohol} onChange={set('serves_alcohol')} /> 🍸 {t('vf.alcohol')} <span className="badge dark">18+</span></label>
          {f.serves_alcohol && <div className="notice">{t('vf.alcohol_note')}</div>}
        </Section>

        <Section title={t('vf.location')} hint={t('vf.location_hint')}>
          <div className="form-grid two">
            <Field label={t('vf.area')}>
              <select className="select" value={f.area_id} onChange={set('area_id')}>
                <option value="">{t('vf.choose')}</option>
                {meta.areas.filter((a) => a.kind === 'district').map((a) => <option key={a.id} value={a.id}>{tr(a)}</option>)}
              </select>
            </Field>
            <div />
            <Field label={t('vf.address_en')} htmlFor="ae"><input id="ae" className="input" dir="ltr" value={f.address_en} onChange={set('address_en')} maxLength={250} /></Field>
            <Field label={t('vf.address_ar')} htmlFor="aa"><input id="aa" className="input" dir="rtl" value={f.address_ar} onChange={set('address_ar')} maxLength={250} /></Field>
          </div>
          <LocationPicker lat={f.lat} lng={f.lng} center={center} onChange={(lat, lng) => setF((x) => ({ ...x, lat, lng }))} />
          <div className="row wrap">
            <Field label={t('vf.lat')}><input className="input" dir="ltr" style={{ width: 150 }} inputMode="decimal" value={f.lat ?? ''} onChange={(e) => setF((x) => ({ ...x, lat: e.target.value === '' ? null : e.target.value }))} placeholder="30.0444" /></Field>
            <Field label={t('vf.lng')}><input className="input" dir="ltr" style={{ width: 150 }} inputMode="decimal" value={f.lng ?? ''} onChange={(e) => setF((x) => ({ ...x, lng: e.target.value === '' ? null : e.target.value }))} placeholder="31.2357" /></Field>
            <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-end' }} onClick={locate}><Icon name="locate" /> {t('loc.use')}</button>
          </div>
        </Section>

        <Section title={t('vf.contact')}>
          <div className="form-grid two">
            <Field label={t('vf.phone')} htmlFor="ph"><input id="ph" className="input" dir="ltr" type="tel" value={f.phone} onChange={set('phone')} placeholder="+20 10 0000 0000" /></Field>
            <Field label={t('vf.whatsapp')} hint={t('vf.whatsapp_hint')} htmlFor="wa"><input id="wa" className="input" dir="ltr" type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder="+20 10 0000 0000" /></Field>
            <Field label={t('vf.instagram')} hint={t('vf.instagram_hint')} htmlFor="ig"><input id="ig" className="input" dir="ltr" value={f.instagram} onChange={set('instagram')} placeholder="@yourvenue" /></Field>
            <Field label={t('vf.website')} htmlFor="wb"><input id="wb" className="input" dir="ltr" type="url" value={f.website} onChange={set('website')} placeholder="https://" /></Field>
          </div>
        </Section>

        <Section title={t('vf.photos')} hint={t('vf.photos_hint')}>
          <ImageUploader urls={f.photos} onChange={(photos) => setF((x) => ({ ...x, photos }))} max={12} />
        </Section>

        <Section title={t('vf.menu')} hint={t('vf.menu_hint')}>
          <ImageUploader urls={f.menu_images} onChange={(menu_images) => setF((x) => ({ ...x, menu_images }))} max={12} label={t('vf.menu_images')} />
          <Field label={t('vf.menu_url')} htmlFor="mu">
            <div className="row">
              <input id="mu" className="input" dir="ltr" value={f.menu_url} onChange={set('menu_url')} placeholder="https://… .pdf" />
              <label className="btn btn-ghost btn-sm nowrap" style={{ cursor: 'pointer' }}>
                {pdfBusy ? <span className="spinner" /> : <Icon name="upload" />} PDF
                <input type="file" accept="application/pdf" hidden onChange={uploadPdf} />
              </label>
              {f.menu_url && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setF((x) => ({ ...x, menu_url: '' }))} aria-label={t('common.remove')}><Icon name="x" /></button>}
            </div>
          </Field>
        </Section>

        <Section title={t('vf.hours')}>
          <HoursEditor value={f.hours} onChange={(hours) => setF((x) => ({ ...x, hours }))} />
        </Section>

        <Section title={t('vf.features')}>
          <Field label={t('venue.features')}>{chipGroup(meta.amenities, 'feature_ids')}</Field>
          <Field label={t('venue.ambiance')}>{chipGroup(meta.ambiance, 'feature_ids')}</Field>
        </Section>

        <Section title={t('vf.booking')}>
          <label className="check"><input type="checkbox" checked={f.takes_reservations} onChange={set('takes_reservations')} /> {t('vf.takes_res')}</label>
          {f.takes_reservations && (
            <>
              <label className="check"><input type="checkbox" checked={f.instant_confirm} onChange={set('instant_confirm')} /> ⚡ {t('vf.instant')}</label>
              <div className="form-grid three">
                <Field label={t('vf.capacity')} hint={t('vf.capacity_hint')}><input className="input" type="number" min="1" max="1000" value={f.capacity_per_slot} onChange={set('capacity_per_slot')} /></Field>
                <Field label={t('vf.slot_minutes')}>
                  <select className="select" value={f.slot_minutes} onChange={(e) => setF((x) => ({ ...x, slot_minutes: Number(e.target.value) }))}>
                    {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} {t('vf.min')}</option>)}
                  </select>
                </Field>
                <Field label={t('vf.max_party')}><input className="input" type="number" min="1" max="100" value={f.max_party} onChange={set('max_party')} /></Field>
              </div>
              <div className="col">
                <div className="label">{t('vf.overrides')}</div>
                <p className="hint" style={{ marginTop: -4 }}>{t('vf.overrides_hint')}</p>
                {f.overrides.map((o, i) => (
                  <div className="row" key={i}>
                    <input type="time" className="input" style={{ width: 140 }} value={o.time} onChange={(e) => setF((x) => ({ ...x, overrides: x.overrides.map((y, k) => (k === i ? { ...y, time: e.target.value } : y)) }))} />
                    <input type="number" min="0" className="input" style={{ width: 120 }} placeholder={t('vf.capacity_short')} value={o.cap} onChange={(e) => setF((x) => ({ ...x, overrides: x.overrides.map((y, k) => (k === i ? { ...y, cap: e.target.value } : y)) }))} />
                    <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setF((x) => ({ ...x, overrides: x.overrides.filter((_, k) => k !== i) }))} aria-label={t('common.remove')}><Icon name="x" /></button>
                  </div>
                ))}
                <div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setF((x) => ({ ...x, overrides: [...x.overrides, { time: '20:00', cap: '' }] }))}><Icon name="plus" /> {t('vf.add_override')}</button></div>
              </div>
              {venueId ? <BlockedDates venueId={venueId} /> : <p className="hint">{t('vf.blocked_after_save')}</p>}
            </>
          )}
        </Section>

        <div className="sticky-save">
          <div className="container row" style={{ justifyContent: 'flex-end', maxWidth: 900 }}>
            <Link href={back} className="btn btn-ghost">{t('common.cancel')}</Link>
            <button className="btn btn-primary" disabled={busy}>{busy ? t('common.loading') : venueId ? t('common.save') : mode === 'admin' ? t('vf.create') : t('vf.submit_approval')}</button>
          </div>
        </div>
      </form>
    </div>
  );
}

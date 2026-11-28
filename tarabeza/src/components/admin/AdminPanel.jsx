'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { ConfirmModal, Empty, Field, Modal, Spinner, StatusBadge, Stars } from '../ui';
import { useAuth, useMeta, useToast } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';
import { cairoNow } from '@/lib/hours';

/* ---------------- overview ---------------- */
function Overview({ go }) {
  const { t, tr, fmtNum, fmtDate, fmtTime } = useI18n();
  const [d, setD] = useState(null);
  useEffect(() => {
    api('/api/admin/overview').then(setD).catch(() => setD(false));
  }, []);
  if (d === null) return <Spinner />;
  if (d === false) return <Empty icon="⚠️" title={t('err.generic')} />;
  const T = d.totals;
  const max = Math.max(1, ...d.days.map((x) => x.count));
  const maxA = Math.max(1, ...d.topAreas.map((a) => a.venues));
  const today = cairoNow().date;
  const cards = [
    ['venues', T.venues, 'hl'], ['pending', T.pending, T.pending ? 'warn' : ''], ['users', T.users, ''], ['owners', T.owners, ''],
    ['reservations', T.reservations, ''], ['today', T.reservationsToday, ''], ['reviews', T.reviews, ''], ['reported', T.reported, T.reported ? 'warn' : ''],
  ];
  return (
    <>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        {cards.map(([k, n, cls]) => (
          <div className={`stat ${cls === 'hl' ? 'hl' : ''}`} key={k} style={cls === 'warn' ? { borderColor: 'var(--warn)' } : undefined}>
            <div className="num">{fmtNum(n)}</div>
            <div className="lbl">{t(`admin.stat_${k}`)}</div>
            {k === 'pending' && n > 0 && <button className="link-btn small" onClick={() => go('venues', 'pending')}>{t('owner.review_now')}</button>}
            {k === 'reported' && n > 0 && <button className="link-btn small" onClick={() => go('reviews')}>{t('owner.review_now')}</button>}
          </div>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        <div className="section">
          <h2>{t('admin.reservations_14')}</h2>
          <div className="mini-bars">
            {d.days.map((x) => (
              <div className={`b ${x.date === today ? 'today' : ''}`} key={x.date}>
                <span className="bold" style={{ color: 'var(--ink)' }}>{x.count || ''}</span>
                <i style={{ height: `${(x.count / max) * 100}px` }} />
                <span>{fmtDate(x.date, { day: 'numeric' })}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="section">
          <h2>{t('admin.top_areas')}</h2>
          <div className="col gap-6">
            {d.topAreas.map((a) => (
              <div className="bar-row" key={a.id} style={{ gridTemplateColumns: '140px 1fr 70px' }}>
                <span className="ellipsis">{tr(a)}</span>
                <div className="bar"><i style={{ width: `${(a.venues / maxA) * 100}%`, background: 'var(--brand)' }} /></div>
                <span className="muted" dir="ltr">{a.venues} · {a.reservations}</span>
              </div>
            ))}
          </div>
          <p className="hint mt-8">{t('admin.top_areas_hint')}</p>
        </div>
      </div>
      <div className="section">
        <h2>{t('admin.recent')}</h2>
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="table"><tbody>
            {d.recent.map((r) => (
              <tr key={r.id}><td className="bold">{r.name}</td><td>{tr(r)}</td><td>{fmtDate(r.date)} · {fmtTime(r.time)}</td><td>{r.guests}</td><td><StatusBadge status={r.status} /></td></tr>
            ))}
          </tbody></table>
        </div>
      </div>
    </>
  );
}

/* ---------------- venues ---------------- */
function Venues({ initialStatus }) {
  const { t, tr, other, err } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState(initialStatus || '');
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    return api(`/api/admin/venues?${qs}`).then((d) => setRows(d.venues)).catch(() => setRows([]));
  }, [status]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  const patch = async (id, body) => {
    try {
      await api(`/api/admin/venues/${id}`, { method: 'PATCH', body });
      toast(t('common.saved'), 'ok');
      setModal(null);
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };

  const list = rows && rows.filter((v) => !q.trim() || `${v.name_en} ${v.name_ar} ${v.owner?.email || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="row wrap mb-16">
        <div className="search-input grow" style={{ minWidth: 200 }}><Icon name="search" /><input className="input" style={{ borderRadius: 12, minHeight: 42, borderColor: 'var(--line)', boxShadow: 'none' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} /></div>
        <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('common.status')}>
          <option value="">{t('common.all_statuses')}</option>
          {['pending', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </select>
        <Link href="/admin/venues/new" className="btn btn-primary"><Icon name="plus" /> {t('owner.add_venue')}</Link>
      </div>
      {list === null ? <Spinner /> : list.length === 0 ? <Empty icon="🏪" title={t('admin.no_venues')} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('owner.venue')}</th><th>{t('vf.owner')}</th><th>{t('vf.area')}</th><th>{t('common.status')}</th><th>{t('admin.flags')}</th><th /></tr></thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id}>
                  <td>
                    <div className="row">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={v.cover || '/api/placeholder/cafe?v=1'} alt="" style={{ width: 56, height: 42, borderRadius: 8, objectFit: 'cover' }} />
                      <div><div className="bold">{tr(v)}</div><div className="muted xs">{other(v)}</div></div>
                    </div>
                  </td>
                  <td className="small">{v.owner ? <>{v.owner.name}<div className="muted xs">{v.owner.email}</div></> : <span className="muted">—</span>}</td>
                  <td className="small">{tr(v.area) || '—'}</td>
                  <td><StatusBadge status={v.status} />{v.reject_reason && <div className="muted xs" style={{ maxWidth: 160 }}>{v.reject_reason}</div>}</td>
                  <td>
                    <div className="col gap-4">
                      <button className={`chip sm ${v.featured ? 'active' : ''}`} onClick={() => patch(v.id, { featured: !v.featured })}>★ {t('badge.featured')}</button>
                      <button className={`chip sm ${v.verified ? 'active' : ''}`} onClick={() => patch(v.id, { verified: !v.verified })}>✓ {t('badge.verified')}</button>
                    </div>
                  </td>
                  <td>
                    <div className="row wrap gap-4" style={{ justifyContent: 'flex-end' }}>
                      {v.status !== 'approved' && <button className="btn btn-ok btn-sm" onClick={() => patch(v.id, { status: 'approved' })}><Icon name="check" /> {t('admin.approve')}</button>}
                      {v.status !== 'rejected' && <button className="btn btn-ghost btn-sm" onClick={() => { setReason(''); setModal({ type: 'reject', v }); }}>{t('admin.reject')}</button>}
                      <Link href={`/admin/venues/${v.id}`} className="btn btn-ghost btn-sm btn-icon" aria-label={t('common.edit')}><Icon name="edit" /></Link>
                      <Link href={`/venues/${v.slug || v.id}`} className="btn btn-ghost btn-sm btn-icon" aria-label={t('common.view')}><Icon name="eye" /></Link>
                      <button className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--bad)' }} onClick={() => setModal({ type: 'delete', v })} aria-label={t('common.delete')}><Icon name="trash" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal?.type === 'reject' && (
        <Modal title={t('admin.reject')} onClose={() => setModal(null)}>
          <p className="muted small">{tr(modal.v)}</p>
          <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('admin.reject_reason')} maxLength={300} />
          <div className="row mt-16" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>{t('common.cancel')}</button>
            <button className="btn btn-danger" onClick={() => patch(modal.v.id, { status: 'rejected', reject_reason: reason })}>{t('admin.reject')}</button>
          </div>
        </Modal>
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal danger title={t('common.delete')} message={t('admin.delete_venue_confirm', { name: tr(modal.v) })} confirmLabel={t('common.delete')} onClose={() => setModal(null)}
          onConfirm={async () => {
            try { await api(`/api/venues/${modal.v.id}`, { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); setModal(null); load(); } catch (e) { toast(err(e), 'bad'); }
          }} />
      )}
    </>
  );
}

/* ---------------- users ---------------- */
function Users() {
  const { t, err, fmtDate } = useI18n();
  const { user: me } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const [del, setDel] = useState(null);
  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (role) qs.set('role', role);
    if (q.trim()) qs.set('q', q.trim());
    return api(`/api/admin/users?${qs}`).then((d) => setRows(d.users)).catch(() => setRows([]));
  }, [role, q]);
  useEffect(() => {
    const id = setTimeout(load, 250);
    return () => clearTimeout(id);
  }, [load]);
  const patch = async (id, body) => {
    try { await api(`/api/admin/users/${id}`, { method: 'PATCH', body }); load(); } catch (e) { toast(err(e), 'bad'); }
  };
  return (
    <>
      <div className="row wrap mb-16">
        <div className="search-input grow" style={{ minWidth: 200 }}><Icon name="search" /><input className="input" style={{ borderRadius: 12, minHeight: 42, borderColor: 'var(--line)', boxShadow: 'none' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} /></div>
        <select className="select" style={{ width: 'auto' }} value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('admin.role')}>
          <option value="">{t('admin.all_roles')}</option>
          {['user', 'owner', 'admin'].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
        </select>
      </div>
      {rows === null ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('auth.name')}</th><th>{t('admin.role')}</th><th>{t('admin.activity')}</th><th>{t('admin.joined')}</th><th /></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td><div className="bold">{u.name} {u.banned ? <span className="badge bad">{t('admin.banned')}</span> : null}</div><div className="muted xs" dir="ltr" style={{ textAlign: 'start' }}>{u.email}</div></td>
                  <td>
                    <select className="select" style={{ minHeight: 36, padding: '4px 8px', width: 'auto' }} value={u.role} disabled={u.id === me?.id} onChange={(e) => patch(u.id, { role: e.target.value })} aria-label={t('admin.role')}>
                      {['user', 'owner', 'admin'].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                    </select>
                  </td>
                  <td className="small muted">{u.reservations} {t('nav.reservations')} · {u.venues} {t('owner.tab_venues')} · {u.reviews} {t('owner.tab_reviews')}</td>
                  <td className="small muted">{fmtDate(u.created_at?.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td>
                    {u.id !== me?.id && (
                      <div className="row gap-4" style={{ justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => patch(u.id, { banned: !u.banned })}>{u.banned ? t('admin.unban') : t('admin.ban')}</button>
                        <button className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--bad)' }} onClick={() => setDel(u)} aria-label={t('common.delete')}><Icon name="trash" /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {del && (
        <ConfirmModal danger title={t('common.delete')} message={t('admin.delete_user_confirm', { name: del.name })} confirmLabel={t('common.delete')} onClose={() => setDel(null)}
          onConfirm={async () => { try { await api(`/api/admin/users/${del.id}`, { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); setDel(null); load(); } catch (e) { toast(err(e), 'bad'); } }} />
      )}
    </>
  );
}

/* ---------------- reviews ---------------- */
function Reviews() {
  const { t, tr, err, fmtDate } = useI18n();
  const toast = useToast();
  const [filter, setFilter] = useState('reported');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api(`/api/admin/reviews?filter=${filter}`).then((d) => setRows(d.reviews)).catch(() => setRows([])), [filter]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  const act = async (id, action) => {
    try {
      if (action === 'delete') await api(`/api/reviews/${id}`, { method: 'DELETE' });
      else await api(`/api/reviews/${id}`, { method: 'PATCH', body: { action } });
      load();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };
  return (
    <>
      <div className="seg mb-16">{['reported', 'hidden', 'all'].map((k) => <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{t(`admin.rv_${k}`)}</button>)}</div>
      {rows === null ? <Spinner /> : rows.length === 0 ? <Empty icon="✅" title={t('admin.rv_none')} /> : (
        <div className="col" style={{ gap: 12 }}>
          {rows.map((r) => (
            <div className="res-card" key={r.id}>
              <div className="row between wrap">
                <span className="bold">{r.user_name} <span className="muted small">({r.user_email}) → {tr(r)}</span></span>
                <div className="row">{r.reported ? <span className="badge warn">{t('admin.reported')}</span> : null}{r.hidden ? <span className="status hidden">{t('admin.hidden')}</span> : null}<span className="muted xs">{fmtDate(r.created_at?.slice(0, 10))}</span></div>
              </div>
              <Stars value={r.rating} />
              {r.comment && <p style={{ margin: 0 }}>{r.comment}</p>}
              {r.report_reason && <div className="notice">⚑ {r.report_reason}</div>}
              <div className="row wrap">
                {r.hidden ? <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'unhide')}>{t('admin.unhide')}</button> : <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'hide')}>{t('admin.hide')}</button>}
                {r.reported ? <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'dismiss')}>{t('admin.dismiss')}</button> : null}
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => act(r.id, 'delete')}><Icon name="trash" /> {t('common.delete')}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- lookups ---------------- */
const EMPTY = {
  categories: { name_en: '', name_ar: '', slug: '', icon: '', sort: 0 },
  cuisines: { name_en: '', name_ar: '', slug: '', icon: '', sort: 0 },
  features: { name_en: '', name_ar: '', slug: '', icon: '', sort: 0, kind: 'feature' },
  areas: { name_en: '', name_ar: '', slug: '', icon: '', sort: 0, kind: 'district', lat: '', lng: '', zoom: 13, radius_km: '', feature_slug: '', shortcut: 0 },
};

function Lookups() {
  const { t, tr, err } = useI18n();
  const meta = useMeta();
  const toast = useToast();
  const [table, setTable] = useState('categories');
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [usage, setUsage] = useState(0);
  const load = useCallback(() => api(`/api/admin/lookups/${table}`).then((d) => setRows(d.rows)).catch(() => setRows([])), [table]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  const save = async () => {
    const body = { ...edit };
    try {
      if (edit.id) await api(`/api/admin/lookups/${table}/${edit.id}`, { method: 'PUT', body });
      else await api(`/api/admin/lookups/${table}`, { method: 'POST', body });
      setEdit(null);
      toast(t('common.saved'), 'ok');
      load();
      meta.reload();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };
  const tryDelete = async (row, force) => {
    try {
      await api(`/api/admin/lookups/${table}/${row.id}${force ? '?force=1' : ''}`, { method: 'DELETE' });
      setDel(null);
      toast(t('common.deleted'), 'ok');
      load();
      meta.reload();
    } catch (e) {
      if (e.code === 'in_use') {
        setUsage(e.details?.count || 0);
        setDel({ row, force: true });
      } else toast(err(e), 'bad');
    }
  };
  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e.target.value }));

  return (
    <>
      <div className="row between wrap mb-16">
        <div className="seg">{Object.keys(EMPTY).map((k) => <button key={k} className={table === k ? 'active' : ''} onClick={() => setTable(k)}>{t(`admin.lk_${k}`)}</button>)}</div>
        <button className="btn btn-primary" onClick={() => setEdit({ ...EMPTY[table] })}><Icon name="plus" /> {t('common.add')}</button>
      </div>
      {rows === null ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th /><th>EN</th><th>AR</th><th>Slug</th>{table === 'areas' && <th>{t('admin.kind')} / {t('admin.shortcut')}</th>}{table === 'features' && <th>{t('admin.kind')}</th>}<th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.sort}</td><td>{r.icon}</td><td className="bold">{r.name_en}</td><td dir="rtl">{r.name_ar}</td><td className="muted small" dir="ltr">{r.slug}</td>
                  {table === 'areas' && <td className="small">{r.kind}{r.shortcut ? ` · ★${r.shortcut}` : ''}</td>}
                  {table === 'features' && <td className="small">{r.kind}</td>}
                  <td><div className="row gap-4" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setEdit({ ...EMPTY[table], ...r, radius_km: r.radius_km ?? '', feature_slug: r.feature_slug ?? '', icon: r.icon ?? '' })} aria-label={t('common.edit')}><Icon name="edit" /></button>
                    <button className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--bad)' }} onClick={() => tryDelete(r, false)} aria-label={t('common.delete')}><Icon name="trash" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal title={edit.id ? t('common.edit') : t('common.add')} onClose={() => setEdit(null)}>
          <div className="form-grid two">
            <Field label="English *"><input className="input" dir="ltr" value={edit.name_en} onChange={set('name_en')} /></Field>
            <Field label="العربية *"><input className="input" dir="rtl" value={edit.name_ar} onChange={set('name_ar')} /></Field>
            <Field label="Slug" hint={t('admin.slug_hint')}><input className="input" dir="ltr" value={edit.slug} onChange={set('slug')} /></Field>
            <Field label={t('admin.icon')}><input className="input" value={edit.icon} onChange={set('icon')} maxLength={8} /></Field>
            <Field label={t('admin.sort')}><input className="input" type="number" value={edit.sort} onChange={set('sort')} /></Field>
            {table === 'features' && (
              <Field label={t('admin.kind')}>
                <select className="select" value={edit.kind} onChange={set('kind')}>
                  <option value="feature">{t('admin.kind_feature')}</option><option value="ambiance">{t('admin.kind_ambiance')}</option><option value="both">{t('admin.kind_both')}</option>
                </select>
              </Field>
            )}
            {table === 'areas' && (
              <>
                <Field label={t('admin.kind')}>
                  <select className="select" value={edit.kind} onChange={set('kind')}><option value="district">{t('filters.districts')}</option><option value="landmark">{t('filters.landmarks')}</option></select>
                </Field>
                <Field label={t('vf.lat')}><input className="input" dir="ltr" inputMode="decimal" value={edit.lat} onChange={set('lat')} /></Field>
                <Field label={t('vf.lng')}><input className="input" dir="ltr" inputMode="decimal" value={edit.lng} onChange={set('lng')} /></Field>
                <Field label={t('admin.zoom')}><input className="input" type="number" min="3" max="18" value={edit.zoom} onChange={set('zoom')} /></Field>
                {edit.kind === 'landmark' && (
                  <>
                    <Field label={t('admin.radius')} hint={t('admin.radius_hint')}><input className="input" type="number" step="0.1" value={edit.radius_km} onChange={set('radius_km')} /></Field>
                    <Field label={t('admin.feature_slug')} hint={t('admin.feature_slug_hint')}>
                      <select className="select" value={edit.feature_slug} onChange={set('feature_slug')}>
                        <option value="">—</option>
                        {meta.features.map((f) => <option key={f.id} value={f.slug}>{tr(f)} ({f.slug})</option>)}
                      </select>
                    </Field>
                  </>
                )}
                <Field label={t('admin.shortcut')} hint={t('admin.shortcut_hint')}><input className="input" type="number" min="0" value={edit.shortcut} onChange={set('shortcut')} /></Field>
              </>
            )}
          </div>
          <div className="row mt-16" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</button>
            <button className="btn btn-primary" onClick={save}>{t('common.save')}</button>
          </div>
        </Modal>
      )}
      {del && (
        <ConfirmModal danger title={t('common.delete')} message={t('admin.in_use', { name: del.row.name_en, n: usage })} confirmLabel={t('admin.delete_anyway')} onClose={() => setDel(null)} onConfirm={() => tryDelete(del.row, true)} />
      )}
    </>
  );
}

export default function AdminPanel() {
  const { t } = useI18n();
  const [tab, setTab] = useState('overview');
  const [venueStatus, setVenueStatus] = useState('');
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get('tab');
    if (['overview', 'venues', 'users', 'reviews', 'lookups'].includes(p)) setTab(p);
    if (sp.get('status')) setVenueStatus(sp.get('status'));
  }, []);
  const go = (k, status = '') => {
    setTab(k);
    setVenueStatus(status);
    window.history.replaceState(null, '', `?tab=${k}${status ? `&status=${status}` : ''}`);
  };
  const tabs = [['overview', 'chart'], ['venues', 'grid'], ['users', 'users'], ['reviews', 'star'], ['lookups', 'settings']];
  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div className="page-head"><h1>{t('admin.title')}</h1></div>
      <div className="tabs" role="tablist">
        {tabs.map(([k, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => go(k)}><Icon name={ic} /> {t(`admin.tab_${k}`)}</button>)}
      </div>
      {tab === 'overview' && <Overview go={go} />}
      {tab === 'venues' && <Venues key={venueStatus} initialStatus={venueStatus} />}
      {tab === 'users' && <Users />}
      {tab === 'reviews' && <Reviews />}
      {tab === 'lookups' && <Lookups />}
    </div>
  );
}

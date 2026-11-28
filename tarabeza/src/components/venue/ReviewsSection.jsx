'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Icon from '../Icon';
import { Modal, Spinner, Stars, StarInput } from '../ui';
import { useAuth, useToast } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';

export default function ReviewsSection({ venue, myReview, canManage, nextPath, onChanged }) {
  const { t, tn, err, fmtDate } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [rating, setRating] = useState(myReview?.rating || 0);
  const [comment, setComment] = useState(myReview?.comment || '');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => api(`/api/venues/${venue.id}/reviews`).then((d) => setList(d.reviews)).catch(() => setList([])), [venue.id]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setRating(myReview?.rating || 0);
    setComment(myReview?.comment || '');
  }, [myReview?.rating, myReview?.comment]);

  const total = venue.review_count || 0;
  const bd = venue.rating_breakdown || {};
  const mine = list?.find((r) => r.mine);
  const showForm = user && !canManage && (!mine || editing);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast(t('review.pick_rating'), 'bad');
    setBusy(true);
    try {
      await api(`/api/venues/${venue.id}/reviews`, { method: 'POST', body: { rating, comment } });
      toast(t('review.thanks'), 'ok');
      setEditing(false);
      await load();
      onChanged?.();
    } catch (e2) {
      toast(err(e2), 'bad');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    try {
      await api(`/api/reviews/${id}`, { method: 'DELETE' });
      setRating(0);
      setComment('');
      await load();
      onChanged?.();
    } catch (e) {
      toast(err(e), 'bad');
    }
  };

  const report = async () => {
    try {
      await api(`/api/reviews/${reporting}`, { method: 'PATCH', body: { action: 'report', reason } });
      toast(t('review.reported'), 'ok');
      setReporting(null);
      setReason('');
    } catch (e) {
      toast(err(e), 'bad');
    }
  };

  return (
    <div className="section" id="reviews">
      <div className="row between wrap">
        <h2 style={{ margin: 0 }}>{t('review.title')}</h2>
        {venue.rating !== null && (
          <div className="row"><span className="rating" style={{ fontSize: '1.4rem' }}>{venue.rating.toFixed(1)}</span><Stars value={venue.rating} /><span className="muted small">({tn('reviews', total)})</span></div>
        )}
      </div>

      {total > 0 && (
        <div className="col gap-4 mt-16" style={{ maxWidth: 420 }}>
          {[5, 4, 3, 2, 1].map((n) => (
            <div className="bar-row" key={n}>
              <span>{n}★</span>
              <div className="bar"><i style={{ width: `${total ? ((bd[n] || 0) / total) * 100 : 0}%` }} /></div>
              <span className="muted">{bd[n] || 0}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-16">
        {!user ? (
          <div className="notice info">
            <Icon name="star" /> <span>{t('review.signin_prompt')} <Link href={`/login?next=${encodeURIComponent(nextPath)}`} style={{ fontWeight: 800 }}>{t('auth.login')}</Link></span>
          </div>
        ) : canManage ? null : showForm ? (
          <form onSubmit={submit} className="col" style={{ background: 'var(--bg)', padding: 14, borderRadius: 14 }}>
            <div className="bold">{mine ? t('review.edit_yours') : t('review.write')}</div>
            <StarInput value={rating} onChange={setRating} />
            <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('review.placeholder')} maxLength={1200} aria-label={t('review.placeholder')} />
            <div className="row">
              <button className="btn btn-primary" disabled={busy}>{mine ? t('common.save') : t('review.submit')}</button>
              {editing && <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>{t('common.cancel')}</button>}
            </div>
            <span className="hint">{t('review.one_per_user')}</span>
          </form>
        ) : null}
      </div>

      <div className="mt-16">
        {list === null ? <Spinner /> : list.length === 0 ? (
          <p className="muted center" style={{ padding: 20 }}>{t('review.none')}</p>
        ) : (
          list.map((r) => (
            <div className="review" key={r.id}>
              <div className="row between wrap">
                <div className="row">
                  <span className="bold">{r.user_name}</span>
                  {r.verified_visit && <span className="badge ok"><Icon name="check" size={12} /> {t('review.verified_visit')}</span>}
                  {r.mine && <span className="badge brand">{t('review.you')}</span>}
                </div>
                <span className="muted xs">{fmtDate(r.created_at?.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <Stars value={r.rating} />
              {r.comment && <p style={{ margin: '6px 0 0' }}>{r.comment}</p>}
              {r.owner_reply && <div className="reply"><div className="bold xs muted">{t('review.owner_reply')}</div>{r.owner_reply}</div>}
              <div className="row gap-6 mt-8">
                {r.mine ? (
                  <>
                    <button className="link-btn small" onClick={() => setEditing(true)}>{t('common.edit')}</button>
                    <button className="link-btn small" style={{ color: 'var(--bad)' }} onClick={() => remove(r.id)}>{t('common.delete')}</button>
                  </>
                ) : user ? (
                  <button className="link-btn small muted" onClick={() => setReporting(r.id)}><Icon name="flag" size={13} /> {t('review.report')}</button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      {reporting && (
        <Modal title={t('review.report')} onClose={() => setReporting(null)}>
          <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('review.report_reason')} maxLength={300} />
          <div className="row mt-16" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setReporting(null)}>{t('common.cancel')}</button>
            <button className="btn btn-danger" onClick={report}>{t('review.report')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { useI18n } from '@/i18n/I18nProvider';

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function Spinner({ label }) {
  return (
    <span className="row" style={{ justifyContent: 'center', padding: 24 }}>
      <span className="spinner" aria-hidden="true" />
      {label ? <span className="muted">{label}</span> : null}
    </span>
  );
}

export function PageLoader() {
  return (
    <div className="container" style={{ padding: '60px 0' }}>
      <Spinner />
    </div>
  );
}

export function Empty({ icon = '🍽️', title, children }) {
  return (
    <div className="empty">
      <div className="big">{icon}</div>
      <h3 style={{ color: 'var(--ink)' }}>{title}</h3>
      {children}
    </div>
  );
}

export function Stars({ value = 0, size }) {
  const full = Math.round(value);
  return (
    <span className="stars" style={size ? { fontSize: size } : undefined} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={i <= full ? '' : 'off'}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  const { t } = useI18n();
  return (
    <span className="star-input" role="radiogroup" aria-label={t('review.rating')}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button type="button" key={i} className={i <= value ? 'on' : ''} onClick={() => onChange(i)} aria-label={`${i}`} role="radio" aria-checked={i === value}>
          ★
        </button>
      ))}
    </span>
  );
}

export function PriceLevel({ level }) {
  return (
    <span className="price" aria-label={'$'.repeat(level)}>
      {'$'.repeat(level)}
      <span className="dim">{'$'.repeat(4 - level)}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useI18n();
  return <span className={`status ${status}`}>{t(`status.${status}`)}</span>;
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input,textarea,select,button')?.focus?.();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="row between mb-16">
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel, danger, onConfirm, onClose }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <p>{message}</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
        <button
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmLabel || t('common.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export function Lightbox({ images, index, onClose, onIndex }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, images.length, onClose, onIndex]);
  return (
    <div className="lightbox" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true">
      <button className="btn btn-icon close" onClick={onClose} aria-label={t('common.close')}><Icon name="x" /></button>
      {images.length > 1 && (
        <>
          <button className="btn btn-icon nav-btn prev" onClick={() => onIndex((index - 1 + images.length) % images.length)} aria-label="prev"><Icon name="chevron" className="mirror-ltr" /></button>
          <button className="btn btn-icon nav-btn next" onClick={() => onIndex((index + 1) % images.length)} aria-label="next"><Icon name="chevron" className="flip" /></button>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={images[index]} alt="" />
    </div>
  );
}

/** Small helper to read a ?query param without useSearchParams (avoids Suspense requirements). */
export function useQueryParam(name) {
  const [v, setV] = useState(null);
  useEffect(() => {
    setV(new URLSearchParams(window.location.search).get(name));
  }, [name]);
  return v;
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div className="field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="error-text">{error}</span>}
    </div>
  );
}

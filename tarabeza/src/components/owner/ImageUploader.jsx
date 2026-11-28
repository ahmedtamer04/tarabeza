'use client';
import { useRef, useState } from 'react';
import Icon from '../Icon';
import { useToast } from '../Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { shrinkImage, uploadFile } from '@/lib/client';

/** Upload (or paste a link to) several images. Photos are shrunk in the browser first. */
export default function ImageUploader({ urls, onChange, max = 10, label }) {
  const { t, err } = useI18n();
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');

  const pick = async (e) => {
    const files = [...(e.target.files || [])].slice(0, max - urls.length);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    const added = [];
    for (const f of files) {
      try {
        const small = await shrinkImage(f);
        const r = await uploadFile(small);
        added.push(r.url);
      } catch (e2) {
        toast(`${f.name}: ${err(e2)}`, 'bad');
      }
    }
    setBusy(false);
    if (added.length) onChange([...urls, ...added]);
  };

  const move = (i, d) => {
    const a = [...urls];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    onChange(a);
  };

  return (
    <div className="col">
      {label && <div className="label">{label}</div>}
      <div className="photo-grid">
        {urls.map((u, i) => (
          <div className="photo-tile" key={u + i}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" />
            <div className="tools">
              <span className="row gap-4">
                <button type="button" className="btn btn-sm btn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="←"><Icon name="chevron" className="mirror-ltr" /></button>
                <button type="button" className="btn btn-sm btn-icon" onClick={() => move(i, 1)} disabled={i === urls.length - 1} aria-label="→"><Icon name="chevron" className="flip" /></button>
              </span>
              <button type="button" className="btn btn-sm btn-icon" style={{ color: 'var(--bad)' }} onClick={() => onChange(urls.filter((_, k) => k !== i))} aria-label={t('common.delete')}><Icon name="trash" /></button>
            </div>
            {i === 0 && max > 5 && <span className="badge dark" style={{ position: 'absolute', top: 6, insetInlineStart: 6 }}>{t('vf.cover')}</span>}
          </div>
        ))}
        {urls.length < max && (
          <button type="button" className="photo-add" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <span className="spinner" /> : <span><Icon name="upload" /><br />{t('vf.add_photos')}</span>}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
      <div className="row">
        <input className="input" dir="ltr" placeholder={t('vf.paste_url')} value={link} onChange={(e) => setLink(e.target.value)} style={{ minHeight: 38 }} />
        <button type="button" className="btn btn-ghost btn-sm" disabled={!/^https?:\/\//i.test(link) || urls.length >= max} onClick={() => { onChange([...urls, link.trim()]); setLink(''); }}>{t('common.add')}</button>
      </div>
    </div>
  );
}

'use client';
import { useState } from 'react';
import { Lightbox } from '../ui';
import { useI18n } from '@/i18n/I18nProvider';

export default function Gallery({ photos }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(null);
  const list = photos.length ? photos : ['/api/placeholder/cafe?v=1'];
  const shown = list.slice(0, 3);
  const single = shown.length === 1;
  return (
    <>
      <div className="gallery" style={single ? { gridTemplateColumns: '1fr', height: 'auto', gridTemplateRows: 'none' } : shown.length === 2 ? { gridTemplateRows: '1fr' } : undefined}>
        {shown.map((src, i) => (
          <button key={src + i} className={`g ${i === 0 ? 'g-main' : ''}`} onClick={() => setOpen(i)} style={single ? { aspectRatio: '16/7', minHeight: 240 } : i === 0 && shown.length === 2 ? { gridRow: 'auto' } : undefined} aria-label={t('venue.view_photos')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading={i === 0 ? 'eager' : 'lazy'} />
            {i === 2 && list.length > 3 && <span className="more">+{list.length - 3}</span>}
          </button>
        ))}
      </div>
      {open !== null && <Lightbox images={list} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
    </>
  );
}

'use client';
import Link from 'next/link';
import { useI18n } from '@/i18n/I18nProvider';

export default function Footer() {
  const { t, lang } = useI18n();
  return (
    <footer className="site-footer">
      <div className="container row between wrap start" style={{ gap: 24 }}>
        <div style={{ maxWidth: 380 }}>
          <div className="logo"><span className="logo-mark">ط</span> {lang === 'ar' ? 'طربيزة' : 'Tarabeza'}</div>
          <p className="small mt-8" style={{ opacity: 0.8 }}>{t('footer.about')}</p>
        </div>
        <div className="col gap-6 small">
          <Link href="/">{t('nav.discover')}</Link>
          <Link href="/signup?role=owner">{t('nav.for_owners')}</Link>
          <Link href="/login">{t('auth.login')}</Link>
        </div>
        <div className="small" style={{ maxWidth: 320, opacity: 0.8 }}>
          <p>🍸 {t('alcohol.notice_short')}</p>
          <p>© {new Date().getFullYear()} Tarabeza</p>
        </div>
      </div>
    </footer>
  );
}

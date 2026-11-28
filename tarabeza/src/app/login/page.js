'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Field } from '@/components/ui';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { safeNext } from '@/lib/redirect';

const DEMO = [
  { label: 'Guest', email: 'user@tarabeza.app', password: 'User@12345' },
  { label: 'Owner', email: 'owner@tarabeza.app', password: 'Owner@12345' },
  { label: 'Admin', email: 'admin@tarabeza.app', password: 'Admin@12345' },
];

export default function LoginPage() {
  const { t, err } = useI18n();
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS !== 'false';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(email, password);
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(safeNext(next, user));
    } catch (e2) {
      setError(err(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap">
        <form className="auth-card col" onSubmit={submit} style={{ gap: 14 }}>
          <h1 style={{ fontSize: '1.8rem' }}>{t('auth.login_title')}</h1>
          <Field label={t('auth.email')} htmlFor="email"><input id="email" className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></Field>
          <Field label={t('auth.password')} htmlFor="pw"><input id="pw" className="input" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></Field>
          {error && <div className="notice bad" role="alert">{error}</div>}
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? t('common.loading') : t('auth.login')}</button>
          <p className="center muted small" style={{ margin: 0 }}>{t('auth.no_account')} <Link href="/signup">{t('auth.signup')}</Link></p>
          {showDemo && (
            <div style={{ borderTop: '1px dashed var(--line)', paddingTop: 12 }}>
              <div className="xs muted mb-8">{t('auth.demo')}</div>
              <div className="row wrap gap-6">
                {DEMO.map((d) => <button type="button" key={d.email} className="chip sm" onClick={() => { setEmail(d.email); setPassword(d.password); }}>{d.label}</button>)}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

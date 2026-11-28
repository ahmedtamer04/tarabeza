'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Field } from '@/components/ui';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { safeNext } from '@/lib/redirect';

export default function SignupPage() {
  const { t, err, lang } = useI18n();
  const { signup } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState('user');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('role') === 'owner') setRole('owner');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await signup({ ...form, role, lang });
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(role === 'owner' && !next ? '/owner/venues/new' : safeNext(next, user));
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
          <h1 style={{ fontSize: '1.8rem' }}>{t('auth.signup_title')}</h1>
          <div className="role-pick" role="radiogroup" aria-label={t('auth.i_am')}>
            <button type="button" className={role === 'user' ? 'on' : ''} onClick={() => setRole('user')} role="radio" aria-checked={role === 'user'}>🍽️ {t('auth.role_user')}</button>
            <button type="button" className={role === 'owner' ? 'on' : ''} onClick={() => setRole('owner')} role="radio" aria-checked={role === 'owner'}>🏪 {t('auth.role_owner')}</button>
          </div>
          {role === 'owner' && <div className="notice info">{t('auth.owner_note')}</div>}
          <Field label={t('auth.name')} htmlFor="name"><input id="name" className="input" value={form.name} onChange={set('name')} required minLength={2} autoComplete="name" /></Field>
          <Field label={t('auth.email')} htmlFor="email"><input id="email" className="input" type="email" dir="ltr" value={form.email} onChange={set('email')} required autoComplete="email" /></Field>
          <Field label={t('auth.phone')} htmlFor="phone"><input id="phone" className="input" type="tel" dir="ltr" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="01x xxxx xxxx" /></Field>
          <Field label={t('auth.password')} htmlFor="pw" hint={t('auth.password_hint')}><input id="pw" className="input" type="password" dir="ltr" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></Field>
          {error && <div className="notice bad" role="alert">{error}</div>}
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? t('common.loading') : t('auth.signup')}</button>
          <p className="center muted small" style={{ margin: 0 }}>{t('auth.have_account')} <Link href="/login">{t('auth.login')}</Link></p>
        </form>
      </div>
    </div>
  );
}

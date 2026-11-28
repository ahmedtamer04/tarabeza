'use client';
import { useEffect, useState } from 'react';
import { Field } from '@/components/ui';
import { useAuth, useToast } from '@/components/Providers';
import { useRequireLogin } from '@/components/useRequireLogin';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';

export default function AccountPage() {
  const { t, err, lang } = useI18n();
  const ok = useRequireLogin();
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setForm({ name: user.name, phone: user.phone || '' });
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/auth/me', { method: 'PATCH', body: { ...form, lang } });
      await refresh();
      toast(t('common.saved'), 'ok');
    } catch (e2) {
      toast(err(e2), 'bad');
    } finally {
      setBusy(false);
    }
  };
  const changePw = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/auth/me', { method: 'PATCH', body: { ...pw, name: user.name } });
      setPw({ current_password: '', new_password: '' });
      toast(t('account.pw_changed'), 'ok');
    } catch (e2) {
      toast(err(e2), 'bad');
    } finally {
      setBusy(false);
    }
  };

  if (!ok) return null;
  return (
    <div className="container" style={{ maxWidth: 640, paddingBottom: 48 }}>
      <div className="page-head"><h1>{t('account.title')}</h1></div>
      <form className="section col" onSubmit={save} style={{ gap: 14 }}>
        <Field label={t('auth.email')}><input className="input" value={user?.email || ''} disabled dir="ltr" /></Field>
        <Field label={t('auth.name')} htmlFor="n"><input id="n" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} /></Field>
        <Field label={t('auth.phone')} htmlFor="p"><input id="p" className="input" type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <div><button className="btn btn-primary" disabled={busy}>{t('common.save')}</button></div>
      </form>
      <form className="section col" onSubmit={changePw} style={{ gap: 14 }}>
        <h2>{t('account.change_pw')}</h2>
        <Field label={t('account.current_pw')}><input className="input" type="password" dir="ltr" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required autoComplete="current-password" /></Field>
        <Field label={t('account.new_pw')} hint={t('auth.password_hint')}><input className="input" type="password" dir="ltr" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required minLength={8} autoComplete="new-password" /></Field>
        <div><button className="btn btn-primary" disabled={busy}>{t('account.change_pw')}</button></div>
      </form>
    </div>
  );
}

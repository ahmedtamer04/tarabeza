'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { useAuth } from './Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';

function useOutside(ref, onOut) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onOut();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOut]);
}

function Notifications() {
  const { t, lang } = useI18n();
  const { user, unread, setUnread, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);
  const router = useRouter();
  const close = useCallback(() => setOpen(false), []);
  useOutside(ref, close);

  // light polling so new reservation updates show up without a reload
  useEffect(() => {
    if (!user) return undefined;
    const id = setInterval(() => document.visibilityState === 'visible' && refresh(), 60000);
    return () => clearInterval(id);
  }, [user, refresh]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        const d = await api('/api/notifications');
        setItems(d.items);
        if (d.unread) {
          await api('/api/notifications', { method: 'POST', body: { all: true } });
          setUnread(0);
        }
      } catch {}
    }
  };

  return (
    <div className="dropdown" ref={ref}>
      <button className="btn btn-ghost btn-icon" onClick={toggle} aria-label={t('nav.notifications')} aria-expanded={open} style={{ position: 'relative' }}>
        <Icon name="bell" />
        {unread > 0 && <span className="notif-dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown-menu" style={{ width: 340, maxWidth: '86vw' }}>
          <div className="bold" style={{ padding: '8px 12px' }}>{t('nav.notifications')}</div>
          {items === null ? (
            <div className="center muted" style={{ padding: 16 }}><span className="spinner" /></div>
          ) : items.length === 0 ? (
            <div className="muted center" style={{ padding: 20 }}>{t('notif.empty')}</div>
          ) : (
            items.map((n) => (
              <a
                key={n.id}
                href={n.link || '#'}
                className={`notif-item ${n.read ? '' : 'unread'}`}
                onClick={(e) => {
                  e.preventDefault();
                  setOpen(false);
                  if (n.link) router.push(n.link);
                }}
              >
                <div className="bold small">{lang === 'ar' ? n.title_ar : n.title_en}</div>
                <div className="muted xs">{lang === 'ar' ? n.body_ar : n.body_en}</div>
              </a>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const router = useRouter();
  const close = useCallback(() => setOpen(false), []);
  useOutside(ref, close);
  if (!user) return null;
  const go = (href) => () => {
    setOpen(false);
    router.push(href);
  };
  return (
    <div className="dropdown" ref={ref}>
      <button className="btn btn-ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name="user" />
        <span className="hide-mobile ellipsis" style={{ maxWidth: 110 }}>{user.name.split(' ')[0]}</span>
      </button>
      {open && (
        <div className="dropdown-menu">
          <div style={{ padding: '8px 12px' }}>
            <div className="bold">{user.name}</div>
            <div className="muted xs">{user.email}</div>
            <span className="badge brand mt-8">{t(`role.${user.role}`)}</span>
          </div>
          <hr />
          {user.role === 'admin' && <button className="item" onClick={go('/admin')}><Icon name="settings" /> {t('nav.admin')}</button>}
          {user.role === 'owner' && <button className="item" onClick={go('/owner')}><Icon name="chart" /> {t('nav.owner')}</button>}
          {user.role === 'owner' && <button className="item" onClick={go('/owner/venues/new')}><Icon name="plus" /> {t('owner.add_venue')}</button>}
          <button className="item" onClick={go('/reservations')}><Icon name="calendar" /> {t('nav.reservations')}</button>
          <button className="item" onClick={go('/favorites')}><Icon name="heart" /> {t('nav.favorites')}</button>
          <button className="item" onClick={go('/account')}><Icon name="user" /> {t('nav.account')}</button>
          <hr />
          <button
            className="item"
            onClick={async () => {
              setOpen(false);
              await logout();
              router.push('/');
            }}
          >
            <Icon name="logout" /> {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { t, lang, setLang } = useI18n();
  const { user, loading } = useAuth();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);

  const links = [{ href: '/', label: t('nav.discover'), match: (p) => p === '/' || p.startsWith('/venues') }];
  if (user) links.push({ href: '/favorites', label: t('nav.favorites'), match: (p) => p.startsWith('/favorites') });
  if (user) links.push({ href: '/reservations', label: t('nav.reservations'), match: (p) => p.startsWith('/reservations') });
  if (user?.role === 'owner') links.push({ href: '/owner', label: t('nav.owner'), match: (p) => p.startsWith('/owner') });
  if (user?.role === 'admin') links.push({ href: '/admin', label: t('nav.admin'), match: (p) => p.startsWith('/admin') });
  if (!user && !loading) links.push({ href: '/signup?role=owner', label: t('nav.for_owners'), match: () => false });

  return (
    <header className="site-header">
      <div className="container bar">
        <Link href="/" className="logo" aria-label="Tarabeza">
          <span className="logo-mark">ط</span>
          <span>
            {lang === 'ar' ? 'طربيزة' : 'Tarabeza'}
            <small>{t('brand.tagline')}</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={l.match(path) ? 'active' : ''}>{l.label}</Link>
          ))}
        </nav>
        <div className="header-actions">
          <button className="btn btn-ghost lang-toggle" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="Language">
            <Icon name="globe" /> {lang === 'ar' ? 'EN' : 'عربي'}
          </button>
          {user ? (
            <>
              <Notifications />
              <UserMenu />
            </>
          ) : (
            !loading && (
              <>
                <Link href="/login" className="btn btn-ghost hide-mobile">{t('auth.login')}</Link>
                <Link href="/signup" className="btn btn-primary">{t('auth.signup')}</Link>
              </>
            )
          )}
          <button className="btn btn-ghost btn-icon burger" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}>
            <Icon name={menu ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
      {menu && (
        <nav className="mobile-nav" aria-label="Mobile">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
          {!user && !loading && <Link href="/login">{t('auth.login')}</Link>}
        </nav>
      )}
    </header>
  );
}

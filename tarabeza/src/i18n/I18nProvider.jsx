'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en';
import ar from './ar';
import { ApiError } from '@/lib/client';

const Ctx = createContext(null);
const DICT = { en, ar };

export function I18nProvider({ initialLang = 'en', children }) {
  const [lang, setLangState] = useState(initialLang === 'ar' ? 'ar' : 'en');
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((l) => {
    const next = l === 'ar' ? 'ar' : 'en';
    setLangState(next);
    document.cookie = `tz_lang=${next}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const value = useMemo(() => {
    const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
    const t = (key, vars) => {
      let s = DICT[lang][key] ?? en[key] ?? key;
      if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
      return s;
    };
    const plural = new Intl.PluralRules(lang === 'ar' ? 'ar' : 'en');
    // tn('guests', 3) looks up guests.one / guests.two / guests.few / guests.many / guests.other
    const tn = (key, n) => {
      const cat = plural.select(n);
      const s = DICT[lang][`${key}.${cat}`] ?? DICT[lang][`${key}.other`] ?? en[`${key}.${cat}`] ?? en[`${key}.other`] ?? key;
      return s.replace('{n}', n);
    };
    // pick the right language field: tr(venue, 'name') -> name_ar or name_en
    const tr = (obj, field = 'name') => {
      if (!obj) return '';
      const a = obj[`${field}_ar`];
      const e = obj[`${field}_en`];
      return (lang === 'ar' ? a || e : e || a) || '';
    };
    const other = (obj, field = 'name') => {
      if (!obj) return '';
      const a = obj[`${field}_ar`];
      const e = obj[`${field}_en`];
      const o = lang === 'ar' ? e : a;
      return o && o !== tr(obj, field) ? o : '';
    };
    const fmtDate = (dateStr, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => {
      if (!dateStr) return '';
      return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(new Date(`${dateStr}T00:00:00Z`));
    };
    const fmtTime = (hhmm) => {
      if (!hhmm) return '';
      const [h, m] = hhmm.split(':').map(Number);
      return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
    };
    const fmtNum = (n) => new Intl.NumberFormat(locale).format(n);
    const money = (n) => (lang === 'ar' ? `${fmtNum(n)} ج.م` : `EGP ${fmtNum(n)}`);
    const err = (e) => {
      if (e instanceof ApiError || e?.code) return DICT[lang][`err.${e.code}`] ?? en[`err.${e.code}`] ?? t('err.generic');
      return t('err.generic');
    };
    return { lang, dir, setLang, t, tn, tr, other, fmtDate, fmtTime, fmtNum, money, err, locale };
  }, [lang, dir, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);

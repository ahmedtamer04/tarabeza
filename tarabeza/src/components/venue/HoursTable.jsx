'use client';
import { useEffect, useState } from 'react';
import { cairoNow } from '@/lib/hours';
import { DAY_KEYS } from '../VenueBits';
import { useI18n } from '@/i18n/I18nProvider';

export default function HoursTable({ hours }) {
  const { t, fmtTime } = useI18n();
  const [today, setToday] = useState(-1);
  useEffect(() => setToday(cairoNow().dow), []);
  // week starts on Saturday in Egypt
  const order = [6, 0, 1, 2, 3, 4, 5];
  return (
    <table className="hours-table">
      <tbody>
        {order.map((d) => {
          const ranges = hours?.[d] || [];
          return (
            <tr key={d} className={d === today ? 'today' : ''}>
              <td>{t(`day.${DAY_KEYS[d]}`)}</td>
              <td>
                {ranges.length === 0 ? <span className="muted">{t('hours.closed')}</span> : ranges.map(([o, c]) => `${fmtTime(o)} – ${fmtTime(c)}`).join(' · ')}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

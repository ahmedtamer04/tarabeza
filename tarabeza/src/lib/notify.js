import { one, run } from './db.js';

async function sendEmail(to, subject, html) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Tarabeza <onboarding@resend.dev>',
        to: [to],
        subject,
        html,
      }),
      signal: ctl.signal,
    });
    clearTimeout(t);
  } catch (e) {
    console.warn('[notify] email failed:', e?.message || e);
  }
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Creates an in-app notification and (if RESEND_API_KEY is set) emails the user too. */
export async function notify(userId, { type, title_en, title_ar, body_en = '', body_ar = '', link = null }) {
  if (!userId) return;
  try {
    await run(
      'INSERT INTO notifications (user_id,type,title_en,title_ar,body_en,body_ar,link) VALUES (?,?,?,?,?,?,?)',
      [userId, type, title_en, title_ar, body_en, body_ar, link],
    );
    if (process.env.RESEND_API_KEY) {
      const u = await one('SELECT email,lang FROM users WHERE id=?', [userId]);
      if (u) {
        const site = process.env.NEXT_PUBLIC_SITE_URL || '';
        const html = `<div style="font-family:Arial,sans-serif;max-width:520px">
          <h2 style="color:#0f5c63">${esc(title_en)}</h2><p>${esc(body_en)}</p>
          <hr><div dir="rtl"><h3>${esc(title_ar)}</h3><p>${esc(body_ar)}</p></div>
          ${link && site ? `<p><a href="${site}${link}">${site}${link}</a></p>` : ''}</div>`;
        await sendEmail(u.email, u.lang === 'ar' ? title_ar : title_en, html);
      }
    }
  } catch (e) {
    console.warn('[notify] failed:', e?.message || e);
  }
}

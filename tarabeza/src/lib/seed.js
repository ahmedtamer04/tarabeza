import bcrypt from 'bcryptjs';
import { one, tx, S } from './db.js';
import { cairoNow, addDays } from './hours.js';
import {
  CATEGORIES, CUISINES, AREAS, FEATURES, VENUES, DEMO_USERS,
  OWNER1, OWNER2, REVIEW_TEXT, OWNER_REPLY,
} from './seed-data.js';

const hash = (pw) => bcrypt.hashSync(pw, 10);

async function seedLookups() {
  const st = [];
  CATEGORIES.forEach(([slug, en, ar, icon], i) =>
    st.push(S('INSERT OR IGNORE INTO categories (slug,name_en,name_ar,icon,sort) VALUES (?,?,?,?,?)', [slug, en, ar, icon, i])));
  CUISINES.forEach(([slug, en, ar, icon], i) =>
    st.push(S('INSERT OR IGNORE INTO cuisines (slug,name_en,name_ar,icon,sort) VALUES (?,?,?,?,?)', [slug, en, ar, icon, i])));
  AREAS.forEach(([slug, kind, en, ar, lat, lng, zoom, radius, fslug, icon, shortcut], i) =>
    st.push(S(
      'INSERT OR IGNORE INTO areas (slug,kind,name_en,name_ar,lat,lng,zoom,radius_km,feature_slug,icon,shortcut,sort) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [slug, kind, en, ar, lat, lng, zoom, radius, fslug, icon, shortcut, i],
    )));
  FEATURES.forEach(([slug, kind, en, ar, icon], i) =>
    st.push(S('INSERT OR IGNORE INTO features (slug,kind,name_en,name_ar,icon,sort) VALUES (?,?,?,?,?,?)', [slug, kind, en, ar, icon, i])));
  st.push(S("INSERT OR REPLACE INTO meta (key,value) VALUES ('lookups','1')"));
  await tx(st);
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@tarabeza.app').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const exists = await one("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (exists) return;
  await tx([
    S("INSERT OR IGNORE INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'admin')",
      ['Tarabeza Admin', email, null, hash(password)]),
    S("UPDATE users SET role='admin' WHERE email=?", [email]),
  ]);
}

function pick(arr, i) {
  return arr[i % arr.length];
}

async function seedDemo() {
  const st = [];
  const ownerPw = hash('Owner@12345');
  const userPw = hash('User@12345');
  const demoPw = hash('Demo@12345');

  st.push(S("INSERT OR IGNORE INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'owner')", ['Demo Owner One', OWNER1, '+201000000010', ownerPw]));
  st.push(S("INSERT OR IGNORE INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'owner')", ['Demo Owner Two', OWNER2, '+201000000020', ownerPw]));
  st.push(S("INSERT OR IGNORE INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'user')", ['Demo Guest', 'user@tarabeza.app', '+201000000030', userPw]));
  DEMO_USERS.forEach((u, i) =>
    st.push(S("INSERT OR IGNORE INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'user')", [u.name, u.email, `+2010000001${i}0`, demoPw])));

  VENUES.forEach((v, idx) => {
    const status = v.status || 'approved';
    const n = String(idx + 1).padStart(2, '0');
    const phone = `+2010000000${n}`;
    st.push(S(
      `INSERT OR IGNORE INTO venues
        (slug, owner_id, name_en, name_ar, description_en, description_ar, price_level, avg_price, area_id,
         address_en, address_ar, lat, lng, phone, whatsapp, instagram, hours, takes_reservations, instant_confirm,
         serves_alcohol, capacity_per_slot, slot_minutes, max_party, status, featured, verified)
       VALUES (?, (SELECT id FROM users WHERE email=?), ?,?,?,?,?,?, (SELECT id FROM areas WHERE slug=?),
               ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [v.s, v.owner || '', v.en, v.ar, v.d[0], v.d[1], v.pl, v.avg, v.area,
        v.adr[0], v.adr[1], v.ll[0], v.ll[1], phone, phone, `tarabeza.demo.${v.s.replace(/-/g, '')}`,
        JSON.stringify(v.hrs), v.res, v.inst, v.alc, v.pl >= 3 ? 24 : 40, 30, 12, status, v.featured, v.ver],
    ));
    v.cats.forEach((c) => st.push(S('INSERT OR IGNORE INTO venue_categories SELECT v.id, c.id FROM venues v, categories c WHERE v.slug=? AND c.slug=?', [v.s, c])));
    v.cui.forEach((c) => st.push(S('INSERT OR IGNORE INTO venue_cuisines SELECT v.id, c.id FROM venues v, cuisines c WHERE v.slug=? AND c.slug=?', [v.s, c])));
    v.feat.forEach((c) => st.push(S('INSERT OR IGNORE INTO venue_features SELECT v.id, c.id FROM venues v, features c WHERE v.slug=? AND c.slug=?', [v.s, c])));
    // Photos only if the venue has none yet (keeps seeding idempotent)
    for (let k = 1; k <= 3; k++) {
      st.push(S(
        `INSERT INTO venue_photos (venue_id,url,kind,sort)
         SELECT v.id, ?, 'photo', ? FROM venues v WHERE v.slug=? AND NOT EXISTS (SELECT 1 FROM venue_photos p WHERE p.venue_id=v.id AND p.url=?)`,
        [`/api/placeholder/${v.theme}?v=${k}`, k, v.s, `/api/placeholder/${v.theme}?v=${k}`],
      ));
    }
    if (idx % 2 === 0) {
      for (let k = 1; k <= 2; k++) {
        st.push(S(
          `INSERT INTO venue_photos (venue_id,url,kind,sort)
           SELECT v.id, ?, 'menu', ? FROM venues v WHERE v.slug=? AND NOT EXISTS (SELECT 1 FROM venue_photos p WHERE p.venue_id=v.id AND p.url=?)`,
          [`/api/placeholder/menu?v=${k}&n=${encodeURIComponent(v.en)}`, k, v.s, `/api/placeholder/menu?v=${k}&n=${encodeURIComponent(v.en)}`],
        ));
      }
    }
    // Last 7 days of views
    for (let d = 0; d < 7; d++) {
      const day = addDays(cairoNow().date, -d);
      st.push(S(
        'INSERT OR IGNORE INTO venue_views (venue_id, day, count) SELECT id, ?, ? FROM venues WHERE slug=?',
        [day, 12 + ((idx * 13 + d * 7) % 45) + (v.featured ? 30 : 0), v.s],
      ));
    }
    // Reviews
    if (status === 'approved') {
      const count = 3 + (idx % 4);
      for (let k = 0; k < count; k++) {
        const u = DEMO_USERS[(idx + k) % DEMO_USERS.length];
        const rating = Math.max(3, Math.min(5, Math.round(v.rt + (((idx * 7 + k * 3) % 5) - 2) * 0.4)));
        const [en, ar] = pick(REVIEW_TEXT[rating], idx + k);
        const reply = k === 0 && v.owner && rating >= 4;
        st.push(S(
          `INSERT OR IGNORE INTO reviews (venue_id,user_id,rating,comment,owner_reply,replied_at,created_at)
           SELECT v.id, u.id, ?, ?, ?, ?, datetime('now', ?) FROM venues v, users u WHERE v.slug=? AND u.email=?`,
          [rating, (idx + k) % 2 ? ar : en, reply ? OWNER_REPLY[idx % 2] : null, reply ? new Date().toISOString() : null,
            `-${3 + k * 5 + (idx % 6)} days`, v.s, u.email],
        ));
      }
    }
  });

  // Demo reservations (so the owner dashboard has something to show)
  const today = cairoNow().date;
  const R = [
    ['nile-terrace', 1, '20:00', 4, 'confirmed', 'Birthday - window table please'],
    ['nile-terrace', 2, '21:00', 2, 'pending', 'Anniversary dinner'],
    ['nile-terrace', -5, '20:00', 2, 'confirmed', ''],
    ['pyramids-sunset-rooftop', 1, '18:30', 6, 'pending', 'Sunset table if possible'],
    ['maadi-garden-brunch', 3, '10:30', 3, 'confirmed', 'High chair for a toddler'],
    ['cedar-and-olive', 2, '19:30', 5, 'pending', 'Outdoor seating'],
    ['tagamoa-steakhouse-90', 4, '20:30', 8, 'confirmed', 'Business dinner, private room'],
  ];
  R.forEach(([slug, off, time, guests, status, note]) =>
    st.push(S(
      `INSERT INTO reservations (venue_id,user_id,name,phone,date,time,guests,note,status)
       SELECT v.id, u.id, ?, ?, ?, ?, ?, ?, ? FROM venues v, users u
       WHERE v.slug=? AND u.email='user@tarabeza.app'
         AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.venue_id=v.id AND r.user_id=u.id AND r.date=? AND r.time=?)`,
      ['Demo Guest', '+201000000030', addDays(today, off), time, guests, note, status, slug, addDays(today, off), time],
    )));

  st.push(S("INSERT OR REPLACE INTO meta (key,value) VALUES ('demo','1')"));
  await tx(st);
}

export async function seedIfEmpty() {
  if (!(await one("SELECT value FROM meta WHERE key='lookups'"))) await seedLookups();
  await seedAdmin();
  if (process.env.SEED_DEMO !== 'false' && !(await one("SELECT value FROM meta WHERE key='demo'"))) await seedDemo();
}

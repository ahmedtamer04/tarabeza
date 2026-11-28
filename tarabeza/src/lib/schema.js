// SQLite schema (works on local SQLite files and on Turso/libSQL).
// Every statement is idempotent so it is safe to run more than once.

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','owner','admin')),
  banned INTEGER NOT NULL DEFAULT 0,
  lang TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  icon TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cuisines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  icon TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

-- kind = 'district' (venue.area_id must match) or 'landmark' (matched by radius or by a feature slug)
CREATE TABLE IF NOT EXISTS areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'district' CHECK (kind IN ('district','landmark')),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  zoom INTEGER NOT NULL DEFAULT 13,
  radius_km REAL,
  feature_slug TEXT,
  icon TEXT,
  shortcut INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);

-- kind = 'feature' | 'ambiance' | 'both'
CREATE TABLE IF NOT EXISTS features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'feature' CHECK (kind IN ('feature','ambiance','both')),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  icon TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE,
  owner_id INTEGER REFERENCES users(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  description_en TEXT,
  description_ar TEXT,
  price_level INTEGER NOT NULL DEFAULT 2 CHECK (price_level BETWEEN 1 AND 4),
  avg_price INTEGER,
  area_id INTEGER REFERENCES areas(id),
  address_en TEXT,
  address_ar TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  phone TEXT,
  whatsapp TEXT,
  instagram TEXT,
  website TEXT,
  menu_url TEXT,
  hours TEXT NOT NULL DEFAULT '{}',
  takes_reservations INTEGER NOT NULL DEFAULT 1,
  instant_confirm INTEGER NOT NULL DEFAULT 0,
  serves_alcohol INTEGER NOT NULL DEFAULT 0,
  capacity_per_slot INTEGER NOT NULL DEFAULT 30,
  slot_minutes INTEGER NOT NULL DEFAULT 30,
  max_party INTEGER NOT NULL DEFAULT 12,
  slot_overrides TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reject_reason TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_venues_status ON venues(status);
CREATE INDEX IF NOT EXISTS idx_venues_owner ON venues(owner_id);
CREATE INDEX IF NOT EXISTS idx_venues_area ON venues(area_id);

CREATE TABLE IF NOT EXISTS venue_categories (
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (venue_id, category_id)
);
CREATE TABLE IF NOT EXISTS venue_cuisines (
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  cuisine_id INTEGER NOT NULL REFERENCES cuisines(id) ON DELETE CASCADE,
  PRIMARY KEY (venue_id, cuisine_id)
);
CREATE TABLE IF NOT EXISTS venue_features (
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  PRIMARY KEY (venue_id, feature_id)
);

-- kind = 'photo' | 'menu'
CREATE TABLE IF NOT EXISTS venue_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'photo',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_photos_venue ON venue_photos(venue_id);

-- Uploaded images / PDFs are stored as base64 so deployment needs no extra file storage.
CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  guests INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','declined','suggested','cancelled')),
  suggested_date TEXT,
  suggested_time TEXT,
  owner_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_res_venue_date ON reservations(venue_id, date);
CREATE INDEX IF NOT EXISTS idx_res_user ON reservations(user_id);

CREATE TABLE IF NOT EXISTS blocked_dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  reason TEXT,
  UNIQUE (venue_id, date)
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  owner_reply TEXT,
  replied_at TEXT,
  reported INTEGER NOT NULL DEFAULT 0,
  report_reason TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (venue_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_venue ON reviews(venue_id);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, venue_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  body_en TEXT,
  body_ar TEXT,
  link TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS venue_views (
  venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (venue_id, day)
);
`;

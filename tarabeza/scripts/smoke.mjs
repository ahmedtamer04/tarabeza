// End-to-end API check against a running server:  node scripts/smoke.mjs http://localhost:3000
const BASE = process.argv[2] || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '  ok  ' : ' FAIL '} ${name}${cond ? '' : '  -> ' + extra}`); };

class Client {
  constructor() { this.cookie = ''; }
  async req(method, path, body, raw) {
    const headers = {};
    if (this.cookie) headers.cookie = this.cookie;
    let payload;
    if (raw) payload = body; else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(BASE + path, { method, headers, body: payload });
    const sc = res.headers.getSetCookie?.() || [];
    for (const c of sc) { const [kv] = c.split(';'); if (kv.endsWith('=')) this.cookie = ''; else this.cookie = kv; }
    let data = null;
    try { data = await res.json(); } catch {}
    return { status: res.status, data };
  }
  get(p) { return this.req('GET', p); }
  post(p, b) { return this.req('POST', p, b ?? {}); }
  patch(p, b) { return this.req('PATCH', p, b); }
  put(p, b) { return this.req('PUT', p, b); }
  del(p) { return this.req('DELETE', p); }
}
const login = async (email, password) => { const c = new Client(); const r = await c.post('/api/auth/login', { email, password }); if (r.status !== 200) throw new Error(`login ${email} failed ${r.status}`); return c; };

const anon = new Client();
const futureDate = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

console.log('Search & filters');
let r = await anon.get('/api/venues');
ok(r.status === 200 && r.data.total === 20, 'lists 20 approved venues (pending one hidden)', JSON.stringify(r.data).slice(0, 120));
const names = (x) => x.data.venues.map((v) => v.slug);
r = await anon.get('/api/venues?area=nile');
ok(names(r).includes('nile-terrace') && names(r).includes('felucca-dinner-cruise') && r.data.total === 2, 'landmark "On the Nile" matches by Nile-view feature', names(r));
r = await anon.get('/api/venues?area=pyramids');
ok(names(r).includes('pyramids-sunset-rooftop') && !names(r).includes('nile-terrace'), 'landmark "Near the Pyramids" matches by radius', names(r));
r = await anon.get('/api/venues?area=zamalek');
ok(names(r).every((s) => ['nile-terrace', 'zamalek-roastery'].includes(s)) && r.data.total === 2, 'district Zamalek', names(r));
r = await anon.get('/api/venues?cat=bar');
ok(r.data.total >= 2 && names(r).includes('beverly-sky-lounge'), 'category bar', names(r));
r = await anon.get('/api/venues?price=1');
ok(r.data.venues.every((v) => v.price_level === 1) && r.data.total >= 3, 'price $ only');
r = await anon.get('/api/venues?q=pyramids');
ok(names(r).includes('pyramids-sunset-rooftop'), 'search "pyramids"', names(r));
r = await anon.get('/api/venues?q=' + encodeURIComponent('الأهرامات'));
ok(names(r).includes('pyramids-sunset-rooftop'), 'Arabic search "الأهرامات"', names(r));
r = await anon.get('/api/venues?q=' + encodeURIComponent('كافيه'));
ok(r.data.total >= 4, 'Arabic category search "كافيه"', r.data.total);
r = await anon.get('/api/venues?q=sushi');
ok(names(r).includes('dokki-sushi-bar'), 'search by cuisine word', names(r));
r = await anon.get('/api/venues?feat=parking,wifi');
ok(r.data.total >= 1 && r.data.venues.every((v) => v.feature_ids.length >= 2), 'features must ALL match');
r = await anon.get('/api/venues?rating=4.5');
ok(r.data.venues.every((v) => v.rating >= 4.5), 'min rating 4.5', r.data.venues.map((v) => v.rating));
r = await anon.get('/api/venues?alcohol=1');
ok(r.data.venues.every((v) => v.serves_alcohol) && r.data.total >= 4, 'alcohol filter');
r = await anon.get('/api/venues?instant=1');
ok(r.data.venues.every((v) => v.instant_confirm), 'instant confirmation filter');
r = await anon.get('/api/venues?lat=30.0626&lng=31.2197&sort=nearest');
ok(['zamalek-roastery', 'nile-terrace'].includes(r.data.venues[0].slug) && r.data.venues[0].distance_km < 1, 'nearest first from Zamalek', r.data.venues.slice(0, 2).map((v) => v.slug + v.distance_km));
r = await anon.get('/api/venues?lat=30.0626&lng=31.2197&dist=3');
ok(r.data.total >= 2 && r.data.venues.every((v) => v.distance_km <= 3), 'distance filter 3km', r.data.total);
r = await anon.get('/api/venues?sort=price_asc');
ok(r.data.venues[0].avg_price <= r.data.venues[5].avg_price, 'sort price low to high');
r = await anon.get('/api/venues?bbox=29.9,31.1,30.1,31.3');
ok(r.data.total >= 5 && r.data.venues.every((v) => v.lat >= 29.9 && v.lat <= 30.1 && v.lng >= 31.1 && v.lng <= 31.3), 'map bbox filter', r.data.total);
r = await anon.get('/api/venues?open=1');
ok(r.status === 200 && r.data.venues.every((v) => v.open_now), 'open-now filter (' + r.data.total + ' open)');

console.log('Venue page');
r = await anon.get('/api/venues/nile-terrace?view=1');
ok(r.status === 200 && r.data.venue.photos.length === 3 && r.data.venue.rating > 0, 'venue detail with photos + rating');
r = await anon.get('/api/venues/garden-city-bistro');
ok(r.status === 404, 'pending venue is hidden from the public');
r = await anon.get('/api/venues/nile-terrace/reviews');
ok(r.data.reviews.length >= 3, 'reviews list');

console.log('Auth');
r = await anon.post('/api/auth/login', { email: 'user@tarabeza.app', password: 'wrong' });
ok(r.status === 401, 'wrong password rejected');
const stamp = Date.now();
const fresh = new Client();
r = await fresh.post('/api/auth/signup', { name: 'Smoke Tester', email: `smoke${stamp}@example.com`, password: 'Password1!', role: 'user' });
ok(r.status === 200 && r.data.user.role === 'user', 'signup');
r = await fresh.post('/api/auth/signup', { name: 'Smoke Tester', email: `smoke${stamp}@example.com`, password: 'Password1!' });
ok(r.status === 409, 'duplicate email rejected');
r = await fresh.get('/api/auth/me');
ok(r.data.user?.email === `smoke${stamp}@example.com`, 'session cookie works');
r = await anon.get('/api/admin/overview');
ok(r.status === 401, 'admin API requires login');
r = await fresh.get('/api/admin/overview');
ok(r.status === 403, 'admin API forbidden for normal user');

console.log('Reservations');
const user = await login('user@tarabeza.app', 'User@12345');
const date = futureDate(10);
let nile = (await anon.get('/api/venues/nile-terrace')).data.venue;
r = await user.get(`/api/venues/${nile.id}/availability?date=${date}&guests=2`);
ok(r.status === 200 && r.data.slots.length > 5, 'availability returns slots', JSON.stringify(r.data).slice(0, 150));
const slot = r.data.slots[4].time;
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date, time: slot, guests: 2, note: 'Birthday' });
ok(r.status === 200 && r.data.status === 'pending' && r.data.ref.startsWith('TRZ-'), 'create reservation (pending)', JSON.stringify(r.data));
const resId = r.data.id;
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date, time: slot, guests: 2 });
ok(r.status === 409, 'duplicate reservation blocked', JSON.stringify(r.data));
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date, time: '03:17', guests: 2 });
ok(r.status === 409, 'time outside slots rejected', JSON.stringify(r.data));
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date, time: r.data?.x || slot, guests: 99 });
ok(r.status === 400, 'party size above max rejected', JSON.stringify(r.data));
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date: futureDate(-1), time: slot, guests: 2 });
ok(r.status === 400, 'past date rejected', JSON.stringify(r.data));
r = await user.post('/api/reservations', { venue_id: nile.id, name: 'Smoke', phone: '01012345678', date, time: availSlot(slot), guests: 12 });
function availSlot() { return slot; }
r = await anon.get('/api/venues/zamalek-roastery');
const roast = r.data.venue;
r = await user.post('/api/reservations', { venue_id: roast.id, name: 'Smoke', phone: '01012345678', date, time: '10:00', guests: 2 });
ok(r.status === 400 && r.data.error === 'no_reservations', 'venue without reservations refuses', JSON.stringify(r.data));

const maadi = (await anon.get('/api/venues/maadi-garden-brunch')).data.venue;
r = await user.post('/api/reservations', { venue_id: maadi.id, name: 'Smoke', phone: '01012345678', date, time: '10:00', guests: 4 });
ok(r.status === 200 && r.data.status === 'confirmed', 'instant-confirm venue confirms immediately', JSON.stringify(r.data));
const instantId = r.data.id;

console.log('Owner dashboard');
const owner = await login('owner@tarabeza.app', 'Owner@12345');
r = await owner.get('/api/reservations?scope=owner&status=pending');
ok(r.data.reservations.some((x) => x.id === resId), 'owner sees the new request');
r = await owner.get('/api/owner/stats');
ok(r.status === 200 && r.data.reservations_week >= 1 && r.data.days.length === 7, 'owner stats', JSON.stringify(r.data).slice(0, 160));
r = await owner.get('/api/owner/venues');
ok(r.data.venues.length === 7 && r.data.venues.some((v) => v.status === 'pending'), 'owner lists own venues incl. pending');
const owner2 = await login('owner2@tarabeza.app', 'Owner@12345');
r = await owner2.patch(`/api/reservations/${resId}`, { action: 'confirm' });
ok(r.status === 403, "another owner can't touch it");
r = await owner.patch(`/api/reservations/${resId}`, { action: 'suggest', date, time: availSlotNext(), message: 'Table by the window is free later' });
function availSlotNext() { return null; }
const av = (await user.get(`/api/venues/${nile.id}/availability?date=${date}&guests=2`)).data.slots;
const alt = av[8].time;
r = await owner.patch(`/api/reservations/${resId}`, { action: 'suggest', date, time: alt, message: 'Window table free later' });
ok(r.status === 200 && r.data.status === 'suggested', 'owner suggests another time', JSON.stringify(r.data));
let mine = (await user.get('/api/reservations')).data.reservations.find((x) => x.id === resId);
ok(mine.status === 'suggested' && mine.suggested_time === alt, 'guest sees suggestion');
r = await user.patch(`/api/reservations/${resId}`, { action: 'accept' });
ok(r.status === 200 && r.data.status === 'confirmed', 'guest accepts suggestion', JSON.stringify(r.data));
mine = (await user.get('/api/reservations')).data.reservations.find((x) => x.id === resId);
ok(mine.time === alt, 'reservation moved to the new time');
let nts = (await user.get('/api/notifications')).data;
ok(nts.items.some((n) => n.type === 'reservation_suggested'), 'guest was notified about the suggestion');
nts = (await owner.get('/api/notifications')).data;
ok(nts.items.some((n) => n.type === 'reservation_new'), 'owner was notified about the new request');
r = await user.patch(`/api/reservations/${instantId}`, { action: 'cancel' });
ok(r.status === 200, 'guest cancels');
r = await owner.patch(`/api/reservations/${resId}`, { action: 'decline', message: 'Fully booked' });
ok(r.status === 200 && r.data.status === 'declined', 'owner declines');

console.log('Capacity + blocked dates');
const date2 = futureDate(12);
const steak = (await anon.get('/api/venues/tagamoa-steakhouse-90')).data.venue;
let slots = (await user.get(`/api/venues/${steak.id}/availability?date=${date2}&guests=1`)).data.slots;
const t2 = slots[2].time;
const big = await login('sara@demo.tarabeza.app', 'Demo@12345');
r = await big.post('/api/reservations', { venue_id: steak.id, name: 'Big', phone: '01012345678', date: date2, time: t2, guests: 12 });
ok(r.status === 200, 'group of 12 fits');
r = await user.post('/api/reservations', { venue_id: steak.id, name: 'Big', phone: '01012345678', date: date2, time: t2, guests: 12 });
ok(r.status === 200, 'second group of 12 fits (capacity 24)');
r = await fresh.post('/api/reservations', { venue_id: steak.id, name: 'Late', phone: '01012345678', date: date2, time: t2, guests: 2 });
ok(r.status === 409 && r.data.error === 'slot_full', 'slot full -> rejected', JSON.stringify(r.data));
const owner2b = owner2;
r = await owner2b.post(`/api/venues/${steak.id}/blocked`, { date: date2, reason: 'Private event' });
ok(r.status === 200, 'owner blocks a date');
r = await fresh.post('/api/reservations', { venue_id: steak.id, name: 'Late', phone: '01012345678', date: date2, time: slots[5].time, guests: 2 });
ok(r.status === 409 && r.data.error === 'date_blocked', 'blocked date rejected', JSON.stringify(r.data));
await owner2b.del(`/api/venues/${steak.id}/blocked?date=${date2}`);

console.log('Reviews');
r = await fresh.post(`/api/venues/${nile.id}/reviews`, { rating: 5, comment: 'Wonderful!' });
ok(r.status === 200 && !r.data.edited, 'post review');
r = await fresh.post(`/api/venues/${nile.id}/reviews`, { rating: 4, comment: 'Edited' });
ok(r.status === 200 && r.data.edited, 'second review edits the first (one per user)');
r = await anon.get(`/api/venues/${nile.id}/reviews`);
const rv = r.data.reviews.filter((x) => x.comment === 'Edited');
ok(rv.length === 1, 'only one review from that user');
r = await owner.patch(`/api/reviews/${rv[0].id}`, { action: 'reply', reply: 'Thank you!' });
ok(r.status === 200, 'owner replies to review');
r = await owner2.patch(`/api/reviews/${rv[0].id}`, { action: 'reply', reply: 'hack' });
ok(r.status === 403, "other owner can't reply");
r = await owner.patch(`/api/reviews/${rv[0].id}`, { action: 'report', reason: 'spam' });
ok(r.status === 200, 'report review');
const admin = await login('admin@tarabeza.app', 'Admin@12345');
r = await admin.get('/api/admin/reviews?filter=reported');
ok(r.data.reviews.some((x) => x.id === rv[0].id), 'admin sees reported review');
r = await admin.patch(`/api/reviews/${rv[0].id}`, { action: 'hide' });
ok(r.status === 200, 'admin hides review');
r = await anon.get(`/api/venues/${nile.id}/reviews`);
ok(!r.data.reviews.some((x) => x.id === rv[0].id), 'hidden review is gone from public list');

console.log('Favorites');
r = await fresh.post('/api/favorites', { venue_id: nile.id });
ok(r.status === 200, 'add favorite');
r = await fresh.get('/api/favorites');
ok(r.data.ids.includes(nile.id) && r.data.venues.length === 1, 'list favorites');
r = await fresh.del(`/api/favorites?venue_id=${nile.id}`);
ok(r.status === 200, 'remove favorite');

console.log('Venue lifecycle: owner creates -> pending -> admin approves');
const body = {
  name_en: `Smoke Cafe ${stamp}`, name_ar: 'كافيه تجريبي', description_en: 'test', description_ar: 'تجربة',
  price_level: 2, avg_price: 200, area_id: 1, lat: 30.06, lng: 31.22, phone: '01000000000', category_ids: [2], cuisine_ids: [13], feature_ids: [10],
  hours: { 0: [['09:00', '23:00']], 1: [['09:00', '23:00']], 2: [['09:00', '23:00']], 3: [['09:00', '23:00']], 4: [['09:00', '23:00']], 5: [['09:00', '23:00']], 6: [['09:00', '23:00']] },
  photos: ['/api/placeholder/cafe?v=2'], menu_images: [],
};
r = await owner.post('/api/venues', body);
ok(r.status === 200 && r.data.id, 'owner creates venue');
const newId = r.data.id;
r = await anon.get(`/api/venues/${newId}`);
ok(r.status === 404, 'new venue is not public yet');
r = await owner.get(`/api/venues/${newId}`);
ok(r.status === 200 && r.data.venue.status === 'pending' && r.data.can_manage, 'owner can see their pending venue');
r = await owner2.put(`/api/venues/${newId}`, body);
ok(r.status === 403, "other owner can't edit it");
r = await owner.put(`/api/venues/${newId}`, { ...body, name_en: 'Smoke Cafe Renamed', featured: 1, status: 'approved' });
ok(r.status === 200, 'owner edits venue');
r = await owner.get(`/api/venues/${newId}`);
ok(r.data.venue.name_en === 'Smoke Cafe Renamed' && r.data.venue.status === 'pending' && !r.data.venue.featured, 'owner cannot self-approve or self-feature');
r = await owner.post('/api/venues', { ...body, lat: 'abc' });
ok(r.status === 400, 'invalid location rejected');
r = await admin.patch(`/api/admin/venues/${newId}`, { status: 'approved', featured: true, verified: true });
ok(r.status === 200, 'admin approves + features + verifies');
r = await anon.get(`/api/venues/${newId}`);
ok(r.status === 200 && r.data.venue.featured && r.data.venue.verified, 'venue is live');
r = await owner.del(`/api/venues/${newId}`);
ok(r.status === 403, 'owner cannot delete a live venue');
r = await admin.del(`/api/venues/${newId}`);
ok(r.status === 200, 'admin deletes venue');
r = await admin.post('/api/venues', { ...body, name_en: 'Admin Direct', owner_id: null });
ok(r.status === 200, 'admin adds venue directly (auto-approved)');
r = await anon.get(`/api/venues/${r.data.id}`);
ok(r.status === 200 && r.data.venue.status === 'approved', 'admin-created venue is live immediately');
await admin.del(`/api/venues/${r.data.venue.id}`);

console.log('Admin panel');
r = await admin.get('/api/admin/overview');
ok(r.data.totals.venues >= 20 && r.data.topAreas.length > 0, 'overview totals + top areas');
r = await admin.get('/api/admin/venues?status=pending');
ok(r.data.venues.some((v) => v.slug === 'garden-city-bistro'), 'pending queue lists the demo venue');
r = await admin.get('/api/admin/users');
ok(r.data.users.length >= 10, 'user list');
const smokeUser = r.data.users.find((u) => u.email === `smoke${stamp}@example.com`);
r = await admin.patch(`/api/admin/users/${smokeUser.id}`, { banned: true });
ok(r.status === 200, 'ban user');
r = await fresh.get('/api/auth/me');
ok(r.data.user === null, 'banned user is logged out');
r = await admin.del(`/api/admin/users/${smokeUser.id}`);
ok(r.status === 200, 'delete user');
r = await admin.post('/api/admin/lookups/cuisines', { name_en: 'Smoke Cuisine', name_ar: 'تجربة', icon: '🧪' });
ok(r.status === 200, 'add cuisine');
const cid = r.data.id;
r = await admin.put(`/api/admin/lookups/cuisines/${cid}`, { name_en: 'Smoke Cuisine 2', name_ar: 'تجربة ٢', slug: 'smoke-cuisine' });
ok(r.status === 200, 'edit cuisine');
r = await anon.get('/api/meta');
ok(r.data.cuisines.some((c) => c.name_en === 'Smoke Cuisine 2'), 'new cuisine appears in /api/meta');
r = await admin.del(`/api/admin/lookups/cuisines/${cid}`);
ok(r.status === 200, 'delete unused cuisine');
r = await admin.del('/api/admin/lookups/categories/1');
ok(r.status === 409 && r.data.error === 'in_use', 'cannot delete category in use without force', JSON.stringify(r.data));
r = await admin.post('/api/admin/lookups/areas', { name_en: 'Smoke Area', name_ar: 'منطقة', lat: 30, lng: 31, kind: 'district' });
ok(r.status === 200, 'add area');
await admin.del(`/api/admin/lookups/areas/${r.data.id}`);

console.log('Uploads');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
let fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'x.png');
r = await owner.req('POST', '/api/upload', fd, true);
ok(r.status === 200 && r.data.url.startsWith('/api/uploads/'), 'upload PNG', JSON.stringify(r.data));
const img = await fetch(BASE + r.data.url);
ok(img.status === 200 && img.headers.get('content-type') === 'image/png', 'uploaded image is served');
fd = new FormData(); fd.append('file', new Blob(['<svg onload=alert(1)>'], { type: 'image/svg+xml' }), 'x.svg');
r = await owner.req('POST', '/api/upload', fd, true);
ok(r.status === 400, 'SVG/other types rejected', JSON.stringify(r.data));
r = await user.req('POST', '/api/upload', fd, true);
ok(r.status === 403, 'normal users cannot upload');
const ph = await fetch(BASE + '/api/placeholder/nile?v=2');
ok(ph.status === 200 && ph.headers.get('content-type') === 'image/svg+xml', 'placeholder image');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

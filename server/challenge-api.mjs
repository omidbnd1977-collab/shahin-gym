import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = '/api/challenges';
const SESSION = 'shahin_challenge_session';
const DAY = 86_400_000;
const COVER_MAX_BYTES = 300 * 1024;
const COVER_REQUEST_MAX = 450 * 1024;
const JPEG_PREFIX = 'data:image/jpeg;base64,';
const now = () => new Date().toISOString();
const hash = (value) => createHash('sha256').update(value).digest('hex');
const isStaff = (user) => user && ['admin', 'coach'].includes(user.role);
const deny = (status, message) => { throw Object.assign(new Error(message), { status }); };
const digits = (s) => String(s ?? '').replace(/[۰-۹]/g, (n) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(n)).replace(/[٠-٩]/g, (n) => '٠١٢٣٤٥٦٧٨٩'.indexOf(n));
function str(value, max, label, required = false) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) deny(400, `${label} معتبر نیست.`);
  return value.trim();
}
function optionalNumber(value, min, max, label, integer = false) {
  if (value === '' || value == null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) deny(400, `${label} معتبر نیست.`);
  return value;
}
function date(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) deny(400, `${label} معتبر نیست.`);
  return value;
}
function birthDate(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value || value > now().slice(0, 10) || value < '1900-01-01') deny(400, 'تاریخ تولد معتبر نیست.');
  return value;
}
function username(value) {
  const name = digits(str(value, 40, 'نام کاربری', true)).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(name)) deny(400, 'نام کاربری باید ۳ تا ۴۰ کاراکتر انگلیسی، عدد، نقطه یا خط تیره باشد.');
  return name;
}
function password(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 200) deny(400, 'رمز عبور باید بین ۱۲ تا ۲۰۰ کاراکتر باشد.');
  return value;
}
function credential(value) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}
function verify(value, encoded) {
  const [salt, key] = encoded.split(':');
  return timingSafeEqual(Buffer.from(key, 'hex'), scryptSync(value, salt, 64));
}
function safeUser(u) {
  return u ? { id: u.id, username: u.username, name: u.name, role: u.role, birthDate: u.birth_date, weight: u.weight } : null;
}
function ageAt(dob, start) {
  if (!dob) return null;
  const day = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(start));
  return Number(day.slice(0, 4)) - Number(dob.slice(0, 4)) - (day.slice(5) < dob.slice(5) ? 1 : 0);
}
function eligibility(c, u) {
  const age = ageAt(u.birth_date, c.starts_at);
  if (c.min_age != null || c.max_age != null) {
    if (age == null) return 'تاریخ تولد شما ثبت نشده است؛ با مربی تماس بگیرید.';
    if ((c.min_age != null && age < c.min_age) || (c.max_age != null && age > c.max_age)) return 'شرط سنی این چالش را ندارید.';
  }
  if (c.min_weight != null || c.max_weight != null) {
    if (u.weight == null) return 'رده وزنی شما ثبت نشده است؛ با مربی تماس بگیرید.';
    if ((c.min_weight != null && u.weight < c.min_weight) || (c.max_weight != null && u.weight > c.max_weight)) return 'رده وزنی شما با شرایط این چالش مطابقت ندارد.';
  }
  return null;
}

// Accept only a bounded JPEG raster, never SVG, HTML, external URLs or arbitrary file names.
function coverBytes(value) {
  if (value === null) return null;
  const invalid = () => deny(400, 'تصویر معتبر نیست؛ عکس JPG، PNG یا WebP را دوباره از فرم انتخاب کنید.');
  if (typeof value !== 'string' || !value.startsWith(JPEG_PREFIX)) return invalid();
  const encoded = value.slice(JPEG_PREFIX.length);
  if (encoded.length > Math.ceil(COVER_MAX_BYTES / 3) * 4) deny(413, 'حجم تصویر بیش از حد مجاز است.');
  if (!encoded.length || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return invalid();
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > COVER_MAX_BYTES) deny(413, 'حجم تصویر بیش از حد مجاز است.');
  if (bytes.toString('base64') !== encoded || bytes.length < 20 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return invalid();
  // Locate the JPEG frame and reject unbounded dimensions before the browser decodes it.
  let frame = false, scan = false, i = 2;
  while (i + 3 < bytes.length) {
    if (bytes[i++] !== 0xff) return invalid();
    while (bytes[i] === 0xff) i++;
    const marker = bytes[i++];
    if (marker === 0xd9 || marker === 0x00 || i + 2 > bytes.length) return invalid();
    const length = bytes.readUInt16BE(i);
    if (length < 2 || i + length > bytes.length) return invalid();
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8 || bytes[i+2] !== 8) return invalid();
      const h = bytes.readUInt16BE(i+3), w = bytes.readUInt16BE(i+5), components = bytes[i+7];
      if (!w || !h || w > 1280 || h > 1280 || ![1,3].includes(components)) return invalid();
      frame = true;
    }
    if (marker === 0xda) { scan = true; break; }
    i += length;
  }
  if (!frame || !scan) return invalid();
  return bytes;
}
function readBody(req, max = 32768) {
  return new Promise((resolve, reject) => {
    let count = 0;
    const chunks = [];
    req.on('data', (chunk) => { count += chunk.length; if (count <= max) chunks.push(chunk); });
    req.on('end', () => {
      try {
        if (count > max) deny(413, 'درخواست بیش از حد بزرگ است.');
        if (!count) return resolve({});
        if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) deny(415, 'نوع درخواست معتبر نیست.');
        const parsed = JSON.parse(Buffer.concat(chunks).toString());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) deny(400, 'داده درخواست معتبر نیست.');
        resolve(parsed);
      } catch (e) { reject(e.status ? e : Object.assign(new Error('داده درخواست معتبر نیست.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function respond(res, status, value, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(value));
}

export function createChallengeApi({ path, adminUsername, adminPassword, secure = true, origin } = {}) {
  if (!path) throw new Error('CHALLENGE_DB_PATH is required');
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const oldMask = process.umask(0o077);
  let db;
  try { db = new DatabaseSync(path); } finally { process.umask(oldMask); }
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','coach','member')), birth_date TEXT, weight REAL,
      disabled INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, deadline TEXT NOT NULL, winner_id TEXT, cancelled_at TEXT,
      created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, level TEXT NOT NULL,
      rules TEXT NOT NULL, location TEXT NOT NULL, prize TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
      registration_until TEXT NOT NULL, capacity INTEGER, min_age INTEGER, max_age INTEGER, min_weight REAL, max_weight REAL,
      round_id TEXT REFERENCES rounds(id), status TEXT NOT NULL CHECK(status IN ('proposed','registration','active','completed','cancelled','not_selected')),
      result TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS event_covers (
      event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
      jpeg BLOB NOT NULL, version TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS votes (
      round_id TEXT NOT NULL REFERENCES rounds(id), user_id TEXT NOT NULL REFERENCES users(id), event_id TEXT NOT NULL REFERENCES events(id),
      PRIMARY KEY(round_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS registrations (
      event_id TEXT NOT NULL REFERENCES events(id), user_id TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
      PRIMARY KEY(event_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id), user_id TEXT NOT NULL REFERENCES users(id),
      body TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_round ON events(round_id);
    CREATE INDEX IF NOT EXISTS votes_event ON votes(event_id);
    CREATE INDEX IF NOT EXISTS comments_event ON comments(event_id,created_at);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  `);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const transaction = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  if (!get("SELECT id FROM users WHERE role='admin'")) {
    if (!adminUsername || !adminPassword) { db.close(); throw new Error('Initial admin credentials are required'); }
    run('INSERT INTO users (id,username,name,password,role) VALUES (?,?,?,?,?)', randomUUID(), username(adminUsername), 'مدیر باشگاه', credential(password(adminPassword)), 'admin');
  }
  const dummyCredential = credential(randomBytes(32).toString('hex'));
  const loginAttempts = new Map();
  function limitLogin(name) {
    const time = Date.now();
    for (const [k,v] of loginAttempts) if (v.until <= time) loginAttempts.delete(k);
    for (const [key, limit] of [['user:'+name, 8], ['global', 120]]) {
      const current = loginAttempts.get(key) ?? { count: 0, until: time + 10 * 60_000 };
      if (current.count >= limit) deny(429, 'تعداد تلاش‌های ورود زیاد است. چند دقیقه دیگر دوباره تلاش کنید.');
      current.count++;
      loginAttempts.set(key, current);
    }
  }
  function session(req) {
    const token = String(req.headers.cookie ?? '').split(';').map((p) => p.trim()).find((p) => p.startsWith(SESSION+'='))?.slice(SESSION.length+1);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return { user: null, token: null };
    return { token, user: get('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>? AND u.disabled=0', hash(token), Date.now()) ?? null };
  }
  const cookie = (token, maxAge) => `${SESSION}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  function requireUser(u) { if (!u) deny(401, 'برای انجام این کار وارد حساب چالش‌ها شوید.'); }
  function requireStaff(u) { requireUser(u); if (!isStaff(u)) deny(403, 'فقط مربی یا مدیر اجازه انجام این کار را دارد.'); }
  function requireMember(u) { requireUser(u); if (u.role !== 'member') deny(403, 'این عملیات مخصوص اعضای باشگاه است.'); }
  function getEvent(id) { return get('SELECT * FROM events WHERE id=?', id) ?? deny(404, 'چالش پیدا نشد.'); }
  function getRound(id) { return get('SELECT * FROM rounds WHERE id=?', id) ?? deny(404, 'رأی‌گیری پیدا نشد.'); }
  function openRound(round) { return !round.winner_id && !round.cancelled_at && round.deadline > now(); }
  function eventFields(b, roundId) {
    const starts = date(b.startsAt, 'شروع'), ends = date(b.endsAt, 'پایان'), reg = date(b.registrationUntil, 'مهلت ثبت‌نام');
    if (starts <= now() || ends <= starts || reg > starts || reg <= now()) deny(400, 'زمان ثبت‌نام باید در آینده و قبل از شروع باشد؛ پایان نیز بعد از شروع باشد.');
    if (roundId) {
      const r = getRound(roundId);
      if (!openRound(r) || r.deadline >= reg) deny(400, 'رأی‌گیری باید باز باشد و پیش از پایان ثبت‌نام به اتمام برسد.');
    }
    const minAge = optionalNumber(b.minAge, 0, 120, 'حداقل سن', true), maxAge = optionalNumber(b.maxAge, 0, 120, 'حداکثر سن', true);
    const minWeight = optionalNumber(b.minWeight, 1, 500, 'حداقل وزن'), maxWeight = optionalNumber(b.maxWeight, 1, 500, 'حداکثر وزن');
    if ((minAge != null && maxAge != null && minAge > maxAge) || (minWeight != null && maxWeight != null && minWeight > maxWeight)) deny(400, 'حداقل نمی‌تواند از حداکثر بیشتر باشد.');
    const category = str(b.category, 40, 'دسته‌بندی', true), level = str(b.level, 30, 'سطح', true);
    if (!['قدرتی','استقامت','مهارتی','گروهی','آمادگی جسمانی','سایر'].includes(category) || !['همه سطوح','مبتدی','متوسط','پیشرفته'].includes(level)) deny(400, 'دسته‌بندی یا سطح معتبر نیست.');
    return [str(b.title, 100, 'عنوان', true), str(b.description, 2000, 'توضیحات', true), category, level,
      str(b.rules ?? '', 3000, 'قوانین'), str(b.location ?? '', 150, 'محل'), str(b.prize ?? '', 200, 'جایزه'),
      starts, ends, reg, optionalNumber(b.capacity, 1, 10000, 'ظرفیت', true), minAge, maxAge, minWeight, maxWeight];
  }
  function setCover(eventId, value) {
    if (value === undefined) return;
    const bytes = coverBytes(value);
    if (bytes === null) run('DELETE FROM event_covers WHERE event_id=?',eventId);
    else run('INSERT INTO event_covers(event_id,jpeg,version) VALUES (?,?,?) ON CONFLICT(event_id) DO UPDATE SET jpeg=excluded.jpeg,version=excluded.version',eventId,bytes,randomUUID());
  }
  function view(user) {
    const rounds = all('SELECT id,title,deadline,winner_id AS winnerId,cancelled_at AS cancelledAt FROM rounds ORDER BY created_at DESC').map((r) => ({ ...r, open: openRound({ winner_id: r.winnerId, cancelled_at:r.cancelledAt, deadline: r.deadline }) }));
    const events = all(`SELECT e.*, u.name AS organizer, cover.version AS cover_version,
      (SELECT COUNT(*) FROM votes v WHERE v.event_id=e.id) AS votes,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id) AS registrations,
      (SELECT COUNT(*) FROM comments c WHERE c.event_id=e.id) AS commentCount
      FROM events e JOIN users u ON u.id=e.created_by LEFT JOIN event_covers cover ON cover.event_id=e.id ORDER BY e.created_at DESC`);
    const challenges = events.map((c) => {
      const voted = user ? Boolean(get('SELECT 1 FROM votes WHERE event_id=? AND user_id=?', c.id, user.id)) : false;
      const joined = user ? Boolean(get('SELECT 1 FROM registrations WHERE event_id=? AND user_id=?', c.id, user.id)) : false;
      return { id:c.id, title:c.title, description:c.description, category:c.category, level:c.level, rules:c.rules, location:c.location, prize:c.prize,
        startsAt:c.starts_at, endsAt:c.ends_at, registrationUntil:c.registration_until, capacity:c.capacity, minAge:c.min_age, maxAge:c.max_age, minWeight:c.min_weight, maxWeight:c.max_weight,
        roundId:c.round_id, status:c.status, result:c.result, organizer:c.organizer, coverUrl:c.cover_version?BASE+'/events/'+c.id+'/cover?v='+c.cover_version:null, votes:c.votes, registrations:c.registrations, commentCount:c.commentCount, voted, joined,
        eligibility: user?.role==='member' ? eligibility(c, user) : null,
        canEdit: ['proposed','registration'].includes(c.status) && c.votes===0 && c.registrations===0 && c.starts_at>now() && (!c.round_id || (c.status==='proposed' && openRound(getRound(c.round_id))))
      };
    });
    return { me: safeUser(user), rounds, challenges };
  }

  async function middleware(req, res, next) {
    const pathname = String(req.url ?? '').split('?')[0];
    if (pathname !== BASE && !pathname.startsWith(BASE+'/')) return next();
    try {
      const method = req.method;
      if (!['GET','POST','PATCH','DELETE'].includes(method)) deny(405, 'روش درخواست پشتیبانی نمی‌شود.');
      if (method !== 'GET') {
        const expected = origin || `${secure ? 'https' : 'http'}://${req.headers.host}`;
        if (req.headers.origin !== expected) deny(403, 'مبدأ درخواست معتبر نیست.');
      }
      const parts = pathname.slice(BASE.length).split('/').filter(Boolean);
      const {user, token} = session(req);
      const coverRequest = parts[0]==='events' && ((method==='POST' && parts.length===1) || (method==='PATCH' && (parts.length===2 || (parts.length===3 && parts[2]==='cover'))));
      if (coverRequest) requireStaff(user);
      const b = method === 'GET' ? {} : await readBody(req,coverRequest?COVER_REQUEST_MAX:32768);
      const ok = (payload = { ok:true }, headers) => respond(res, 200, payload, headers);
      if (method==='GET' && parts.length===0) return ok(view(user));
      if (method==='POST' && parts.join('/')==='login') {
        const name = username(b.username);
        if (typeof b.password!=='string' || b.password.length>200 || !b.password.length) deny(400, 'نام کاربری و رمز عبور را وارد کنید.');
        limitLogin(name);
        const account = get('SELECT * FROM users WHERE username=?', name);
        const valid = verify(b.password, account?.password ?? dummyCredential);
        if (!account || !valid || account.disabled) deny(401, 'نام کاربری یا رمز عبور درست نیست.');
        loginAttempts.delete('user:'+name);
        const newToken = randomBytes(32).toString('hex');
        transaction(() => {
          run('DELETE FROM sessions WHERE expires<=?', Date.now());
          if (token) run('DELETE FROM sessions WHERE token_hash=?', hash(token));
          run('INSERT INTO sessions VALUES (?,?,?)', hash(newToken), account.id, Date.now()+DAY);
        });
        return ok(view(account), { 'Set-Cookie':cookie(newToken, 86400) });
      }
      if (method==='POST' && parts.join('/')==='logout') {
        if (token) run('DELETE FROM sessions WHERE token_hash=?', hash(token));
        return ok({ ok:true }, { 'Set-Cookie':cookie('', 0) });
      }
      if (method==='POST' && parts.join('/')==='password') {
        requireUser(user);
        if (typeof b.current!=='string' || b.current.length>200 || !verify(b.current,user.password)) deny(400,'رمز فعلی درست نیست.');
        const encoded=credential(password(b.password));
        transaction(() => {
          run('UPDATE users SET password=? WHERE id=?',encoded,user.id);
          run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?',user.id,hash(token));
        });
        return ok();
      }
      if (parts[0]==='accounts') {
        requireStaff(user);
        if (method==='GET' && parts.length===1) return ok({accounts:all("SELECT id,username,name,role,birth_date AS birthDate,weight,disabled FROM users WHERE role='member' OR ?='admin' ORDER BY name",user.role)});
        if (method==='POST' && parts.length===1) {
          const role=b.role;
          if (!['member','coach'].includes(role) || (role==='coach' && user.role!=='admin')) deny(403,'اجازه ساخت این نقش را ندارید.');
          const name=username(b.username);
          if (get('SELECT id FROM users WHERE username=?',name)) deny(409,'این نام کاربری قبلاً ثبت شده است.');
          run('INSERT INTO users (id,username,name,password,role,birth_date,weight) VALUES (?,?,?,?,?,?,?)', randomUUID(),name,str(b.name,80,'نام',true),credential(password(b.password)),role,role==='member'?birthDate(b.birthDate):null,role==='member'?optionalNumber(b.weight,1,500,'وزن'):null);
          return ok();
        }
        if (method==='PATCH' && parts.length===2) {
          const account=get('SELECT * FROM users WHERE id=?',parts[1]);
          if (!account || account.role==='admin' || (user.role!=='admin' && account.role!=='member')) deny(403,'اجازه ویرایش این حساب را ندارید.');
          if (typeof b.disabled!=='boolean') deny(400,'وضعیت حساب معتبر نیست.');
          const encoded=b.password ? credential(password(b.password)) : account.password;
          transaction(() => {
            run('UPDATE users SET name=?,birth_date=?,weight=?,password=?,disabled=? WHERE id=?',str(b.name,80,'نام',true),account.role==='member'?birthDate(b.birthDate):null,account.role==='member'?optionalNumber(b.weight,1,500,'وزن'):null,encoded,Number(b.disabled),account.id);
            if (b.disabled || b.password) run('DELETE FROM sessions WHERE user_id=?',account.id);
          });
          return ok();
        }
      }
      if (parts[0]==='rounds') {
        requireStaff(user);
        if (method==='POST' && parts.length===1) {
          const deadline=date(b.deadline,'مهلت رأی‌گیری');
          if (deadline<=now()) deny(400,'مهلت رأی‌گیری باید در آینده باشد.');
          run('INSERT INTO rounds (id,title,deadline,created_by,created_at) VALUES (?,?,?,?,?)',randomUUID(),str(b.title,100,'نام رأی‌گیری',true),deadline,user.id,now());
          return ok(view(user));
        }
        if (method==='POST' && parts.length===3 && parts[2]==='select') {
          return ok(transaction(() => {
            const r=getRound(parts[1]);
            if (r.winner_id || r.cancelled_at || r.deadline>now()) deny(409,'رأی‌گیری هنوز پایان نیافته یا برنده انتخاب شده است.');
            const c=getEvent(str(b.eventId,100,'چالش',true));
            if (c.round_id!==r.id || c.status!=='proposed') deny(400,'چالش متعلق به این رأی‌گیری نیست.');
            if (c.registration_until<=now()) deny(409,'مهلت ثبت‌نام این چالش گذشته است.');
            const tally=all("SELECT e.id,COUNT(v.user_id) AS count FROM events e LEFT JOIN votes v ON v.event_id=e.id WHERE e.round_id=? AND e.status='proposed' GROUP BY e.id ORDER BY count DESC",r.id);
            if (tally.find((x)=>x.id===c.id)?.count!==tally[0]?.count) deny(409,'چالش منتخب باید بیشترین تعداد رأی را داشته باشد.');
            run("UPDATE events SET status=CASE WHEN id=? THEN 'registration' ELSE 'not_selected' END WHERE round_id=? AND status='proposed'",c.id,r.id);
            run('UPDATE rounds SET winner_id=? WHERE id=?',c.id,r.id);
            return view(user);
          }));
        }
        if (method==='POST' && parts.length===3 && parts[2]==='cancel') {
          return ok(transaction(() => {
            const r=getRound(parts[1]);
            if (r.winner_id || r.cancelled_at) deny(409,'دوره قبلاً نهایی شده است.');
            const reason=str(b.reason,3000,'دلیل لغو',true);
            run("UPDATE events SET status='cancelled',result=? WHERE round_id=? AND status='proposed'",reason,r.id);
            run('UPDATE rounds SET cancelled_at=? WHERE id=?',now(),r.id);
            return view(user);
          }));
        }
      }
      if (parts[0]==='events') {
        if (method==='POST' && parts.length===1) {
          requireStaff(user);
          const roundId=b.roundId ? str(b.roundId,100,'دوره رأی‌گیری',true) : null;
          const fields=eventFields(b,roundId);
          return ok(transaction(() => {
            const id=randomUUID();
            run(`INSERT INTO events (id,title,description,category,level,rules,location,prize,starts_at,ends_at,registration_until,capacity,min_age,max_age,min_weight,max_weight,round_id,status,created_by,created_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,...fields,roundId,roundId?'proposed':'registration',user.id,now());
            setCover(id,b.coverImage);
            return view(user);
          }));
        }
        if (parts.length>=2) {
          const c=getEvent(parts[1]);
          if (parts[2]==='cover' && parts.length===3) {
            if (method==='GET') {
              const cover=get('SELECT jpeg FROM event_covers WHERE event_id=?',c.id);
              if (!cover) deny(404,'تصویر پیدا نشد.');
              const jpeg=Buffer.from(cover.jpeg);
              res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':jpeg.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"});
              res.end(jpeg);
              return;
            }
            if (method==='PATCH') {
              requireStaff(user);
              if (!Object.hasOwn(b,'coverImage')) deny(400,'تصویر را انتخاب کنید یا حذف آن را مشخص کنید.');
              setCover(c.id,b.coverImage);
              return ok(view(user));
            }
          }
          if (method==='PATCH' && parts.length===2) {
            requireStaff(user);
            return ok(transaction(() => {
              if (!['proposed','registration'].includes(c.status) || c.starts_at<=now() || (c.round_id && (c.status!=='proposed' || !openRound(getRound(c.round_id)))) || get('SELECT 1 FROM votes WHERE event_id=?',c.id) || get('SELECT 1 FROM registrations WHERE event_id=?',c.id)) deny(409,'چالش پس از ثبت رأی یا شرکت‌کننده یا پایان رأی‌گیری قابل ویرایش نیست.');
              run(`UPDATE events SET title=?,description=?,category=?,level=?,rules=?,location=?,prize=?,starts_at=?,ends_at=?,registration_until=?,capacity=?,min_age=?,max_age=?,min_weight=?,max_weight=? WHERE id=?`,...eventFields(b,c.round_id),c.id);
              setCover(c.id,b.coverImage);
              return view(user);
            }));
          }
          if (method==='POST' && parts[2]==='status' && parts.length===3) {
            requireStaff(user);
            const nextStatus=b.status;
            if (nextStatus==='active' && c.status==='registration' && c.starts_at<=now()) run("UPDATE events SET status='active' WHERE id=?",c.id);
            else if (nextStatus==='completed' && c.status==='active') run("UPDATE events SET status='completed',result=? WHERE id=?",str(b.result??'',3000,'نتیجه'),c.id);
            else if (nextStatus==='cancelled' && ['proposed','registration','active'].includes(c.status)) transaction(()=>{
              run("UPDATE events SET status='cancelled',result=? WHERE id=?",str(b.result??'',3000,'دلیل لغو',true),c.id);
              if (c.status==='proposed') {
                if (!openRound(getRound(c.round_id))) deny(409,'برای حفظ نتیجه، حذف گزینه پس از پایان رأی‌گیری مجاز نیست.');
                run('DELETE FROM votes WHERE event_id=?',c.id);
              }
            });
            else if (nextStatus==='completed' && c.status==='completed') run('UPDATE events SET result=? WHERE id=?',str(b.result??'',3000,'نتیجه'),c.id);
            else deny(409,'تغییر وضعیت در این زمان مجاز نیست.');
            return ok(view(user));
          }
          if (parts[2]==='vote' && parts.length===3 && ['POST','DELETE'].includes(method)) {
            requireMember(user);
            if (c.status!=='proposed' || !c.round_id || !openRound(getRound(c.round_id))) deny(409,'رأی‌گیری این چالش بسته است.');
            if (method==='POST') run('INSERT INTO votes VALUES (?,?,?) ON CONFLICT(round_id,user_id) DO UPDATE SET event_id=excluded.event_id',c.round_id,user.id,c.id);
            else run('DELETE FROM votes WHERE round_id=? AND user_id=? AND event_id=?',c.round_id,user.id,c.id);
            return ok(view(user));
          }
          if (parts[2]==='register' && parts.length===3 && ['POST','DELETE'].includes(method)) {
            requireMember(user);
            return ok(transaction(()=>{
              if (c.status!=='registration' || c.registration_until<=now()) deny(409,'مهلت ثبت‌نام پایان یافته است.');
              if (method==='DELETE') run('DELETE FROM registrations WHERE event_id=? AND user_id=?',c.id,user.id);
              else if (!get('SELECT 1 FROM registrations WHERE event_id=? AND user_id=?',c.id,user.id)) {
                const why=eligibility(c,user);
                if (why) deny(403,why);
                if (c.capacity!=null && get('SELECT COUNT(*) AS count FROM registrations WHERE event_id=?',c.id).count>=c.capacity) deny(409,'ظرفیت چالش تکمیل شده است.');
                run('INSERT INTO registrations VALUES (?,?,?)',c.id,user.id,now());
              }
              return view(user);
            }));
          }
          if (method==='GET' && parts[2]==='participants' && parts.length===3) {
            requireStaff(user);
            return ok({participants:all('SELECT u.id,u.name,u.username,r.created_at AS joinedAt,u.disabled FROM registrations r JOIN users u ON r.user_id=u.id WHERE r.event_id=? ORDER BY r.created_at',c.id)});
          }
          if (parts[2]==='comments') {
            requireUser(user);
            if (method==='GET' && parts.length===3) return ok({comments:all('SELECT c.id,c.body,c.created_at AS createdAt,u.name AS author,u.role,u.id AS authorId FROM comments c JOIN users u ON u.id=c.user_id WHERE c.event_id=? ORDER BY c.created_at ASC LIMIT 500',c.id)});
            if (method==='POST' && parts.length===3) {
              if (['cancelled','not_selected'].includes(c.status)) deny(409,'ارسال نظر برای این چالش بسته است.');
              if (get('SELECT COUNT(*) AS count FROM comments WHERE event_id=?',c.id).count>=500) deny(409,'ظرفیت گفت‌وگو تکمیل شده است.');
              if (get('SELECT 1 FROM comments WHERE user_id=? AND created_at>?',user.id,new Date(Date.now()-5000).toISOString())) deny(429,'چند ثانیه صبر کنید و دوباره نظر بفرستید.');
              run('INSERT INTO comments VALUES (?,?,?,?,?)',randomUUID(),c.id,user.id,str(b.body,1000,'نظر',true),now());
              return ok();
            }
            if (method==='DELETE' && parts.length===4) {
              const comment=get('SELECT * FROM comments WHERE id=? AND event_id=?',parts[3],c.id);
              if (!comment) deny(404,'نظر پیدا نشد.');
              if (!isStaff(user) && comment.user_id!==user.id) deny(403,'اجازه حذف این نظر را ندارید.');
              run('DELETE FROM comments WHERE id=?',comment.id);
              return ok();
            }
          }
        }
      }
      deny(404,'درخواست پیدا نشد.');
    } catch (error) {
      if (!error.status) console.error('Challenge API error:', error.message);
      respond(res,error.status ?? 500,{error:error.status ? error.message : 'خطایی رخ داد. دوباره تلاش کنید.'});
    }
  }
  return { middleware, close:()=>db.close() };
}

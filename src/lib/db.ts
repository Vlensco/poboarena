import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { MatchdayEvent } from '@/types';
import { hashPassword } from './session';
import { suggestMemberCode } from './memberCode';

const g = globalThis as typeof globalThis & { __poboPool?: Pool; __poboSchema?: Promise<void> };

function pool(): Pool {
  if (!g.__poboPool) {
    const rawUri = process.env.DATABASE_URL || '';
    let useLocalSocketConfig = false;
    let host = 'localhost';
    let port = 3306;
    let user = '';
    let password = '';
    let database = '';

    try {
      const u = new URL(rawUri);
      const isLocal = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
      if (isLocal && !u.searchParams.has('ssl')) {
        useLocalSocketConfig = true;
        host = u.hostname;
        port = Number(u.port) || 3306;
        user = decodeURIComponent(u.username);
        password = decodeURIComponent(u.password);
        database = u.pathname.replace(/^\//, '');
      }
    } catch {
      // fallback to raw uri
    }

    g.__poboPool = useLocalSocketConfig
      ? mysql.createPool({
          host,
          port,
          user,
          password,
          database,
          allowPublicKeyRetrieval: true,
          connectionLimit: 10,
          dateStrings: true,
          timezone: '+07:00',
        })
      : mysql.createPool({
          uri: rawUri,
          connectionLimit: 10,
          dateStrings: true,
          timezone: '+07:00',
        });
    // Store/display timestamps in WIB regardless of the MySQL server's zone.
    g.__poboPool.pool.on('connection', conn => conn.query("SET time_zone = '+07:00'"));
  }
  return g.__poboPool;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (
    k VARCHAR(40) PRIMARY KEY,
    v JSON NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    country VARCHAR(4) NOT NULL DEFAULT 'id',
    currency VARCHAR(4) NOT NULL DEFAULT 'IDR',
    category VARCHAR(20) NOT NULL DEFAULT 'football',
    event_date VARCHAR(40) NOT NULL DEFAULT '',
    event_time VARCHAR(40) NOT NULL DEFAULT '',
    venue VARCHAR(200) NOT NULL DEFAULT '',
    price INT NOT NULL DEFAULT 0,
    max_outfield INT NOT NULL DEFAULT 36,
    max_gk INT NOT NULL DEFAULT 4,
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    data JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    wa VARCHAR(30) NOT NULL DEFAULT '',
    birth_year INT NOT NULL DEFAULT 1996,
    position VARCHAR(12) NOT NULL DEFAULT 'FORWARD',
    address VARCHAR(255) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NULL,
    auth_provider VARCHAR(10) NOT NULL DEFAULT 'manual',
    avatar_url VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    order_id VARCHAR(64) PRIMARY KEY,
    event_id VARCHAR(64) NOT NULL,
    member_id INT NOT NULL,
    position VARCHAR(12) NOT NULL,
    amount INT NOT NULL,
    currency VARCHAR(4) NOT NULL DEFAULT 'IDR',
    status ENUM('PENDING','PAID','FAILED') NOT NULL DEFAULT 'PENDING',
    method VARCHAR(60) NULL,
    midtrans_status VARCHAR(30) NULL,
    raw_response JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME NULL,
    INDEX idx_pay_event (event_id),
    INDEX idx_pay_member (member_id),
    FOREIGN KEY (member_id) REFERENCES members(id)
  )`,
  `CREATE TABLE IF NOT EXISTS registrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    event_id VARCHAR(64) NOT NULL,
    member_id INT NOT NULL,
    order_id VARCHAR(64) NULL UNIQUE,
    position VARCHAR(12) NOT NULL,
    status ENUM('confirmed','waiting','cancelled') NOT NULL DEFAULT 'confirmed',
    ticket_code VARCHAR(32) NOT NULL UNIQUE,
    player_data JSON NULL,
    checked_in_at DATETIME NULL,
    checked_in_by VARCHAR(60) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_event_member (event_id, member_id),
    INDEX idx_reg_event (event_id),
    FOREIGN KEY (member_id) REFERENCES members(id)
  )`,
  `CREATE TABLE IF NOT EXISTS event_teams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    event_id VARCHAR(64) NOT NULL,
    team_key VARCHAR(16) NOT NULL,
    name VARCHAR(120) NOT NULL,
    captain_member_id INT NOT NULL,
    invite_code VARCHAR(32) NOT NULL UNIQUE,
    order_id VARCHAR(64) NULL UNIQUE,
    status ENUM('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_et_event_key (event_id, team_key),
    INDEX idx_et_event (event_id),
    FOREIGN KEY (captain_member_id) REFERENCES members(id)
  )`,
  `CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('superadmin','admin') NOT NULL DEFAULT 'admin',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_by INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS activity_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    category VARCHAR(20) NOT NULL,
    level VARCHAR(8) NOT NULL,
    message VARCHAR(500) NOT NULL,
    actor VARCHAR(190) NULL,
    ip VARCHAR(64) NULL,
    path VARCHAR(190) NULL,
    status SMALLINT NULL,
    detail JSON NULL,
    KEY idx_log_time (created_at),
    KEY idx_log_cat_time (category, created_at)
  )`,
];

async function hasColumn(table: string, column: string): Promise<boolean> {
  const [cols] = await pool().query<RowDataPacket[]>(
    'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    [table, column]
  );
  return cols.length > 0;
}

async function ensureSchema(): Promise<void> {
  for (const sql of SCHEMA) await pool().query(sql);
  // Added after the first release: profile photos, birth date, shirt size & team tournament columns.
  if (!(await hasColumn('members', 'avatar_url'))) {
    await pool().query('ALTER TABLE members ADD COLUMN avatar_url VARCHAR(255) NULL AFTER auth_provider');
  }
  if (!(await hasColumn('members', 'birth_date'))) {
    await pool().query('ALTER TABLE members ADD COLUMN birth_date VARCHAR(16) NULL AFTER birth_year');
  }
  if (!(await hasColumn('members', 'shirt_size'))) {
    await pool().query("ALTER TABLE members ADD COLUMN shirt_size VARCHAR(12) NOT NULL DEFAULT '' AFTER position");
  }
  if (!(await hasColumn('registrations', 'team_id'))) {
    await pool().query('ALTER TABLE registrations ADD COLUMN team_id INT NULL AFTER member_id');
  }
  if (!(await hasColumn('payments', 'team_name'))) {
    await pool().query('ALTER TABLE payments ADD COLUMN team_name VARCHAR(120) NULL AFTER position');
  }
  if (!(await hasColumn('members', 'member_code'))) {
    await pool().query(
      'ALTER TABLE members ADD COLUMN member_code VARCHAR(16) NULL UNIQUE AFTER id, ADD COLUMN verified_at DATETIME NULL, ADD COLUMN verified_by VARCHAR(80) NULL'
    );
  }
  // Every member gets a POBO-XX123 ID; covers members from before the column existed.
  const [noCode] = await pool().query<RowDataPacket[]>('SELECT id, name FROM members WHERE member_code IS NULL');
  for (const m of noCode) await assignMemberCode(Number(m.id), String(m.name));
  // First run only: seed the demo events so the site isn't empty. The flag keeps an admin-emptied list empty.
  const [seeded] = await pool().query<RowDataPacket[]>("SELECT 1 FROM settings WHERE k='events_seeded'");
  if (!seeded.length) {
    const [rows] = await pool().query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM events');
    if (Number(rows[0].n) === 0) {
      const { INITIAL_EVENTS_LIST } = await import('@/data/initialData');
      for (const evt of INITIAL_EVENTS_LIST) await upsertEvent({ ...evt, confirmed: [], waiting: [] });
    }
    await pool().query("INSERT IGNORE INTO settings (k, v) VALUES ('events_seeded', 'true')");
  }
  const [adminRows] = await pool().query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM admins');
  if (Number(adminRows[0].n) === 0) {
    const defaultUser = (process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';
    const defaultEmail = (process.env.ADMIN_EMAIL || process.env.GMAIL_USER || 'admin@poboarena.local').trim().toLowerCase();
    const defaultPass = (process.env.ADMIN_PASSWORD || 'admin123').trim() || 'admin123';
    await pool().query(
      "INSERT INTO admins (username, email, password_hash, role, is_active) VALUES (?,?,?,'superadmin',1)",
      [defaultUser, defaultEmail, hashPassword(defaultPass)]
    );
  }
}

/** Every DB call goes through here so the schema exists before the first query. */
export async function db(): Promise<Pool> {
  if (!g.__poboSchema) g.__poboSchema = ensureSchema().catch(e => { g.__poboSchema = undefined; throw e; });
  await g.__poboSchema;
  return pool();
}

/** Gives a member without an ID a POBO-<initials><digits> one; retries on a taken code. Returns the code. */
export async function assignMemberCode(memberId: number, name: string): Promise<string | null> {
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const code = suggestMemberCode(name, attempt);
      const [res] = await pool().query<ResultSetHeader>('UPDATE members SET member_code=? WHERE id=? AND member_code IS NULL', [code, memberId]);
      if (res.affectedRows === 1) return code;
      const [cur] = await pool().query<RowDataPacket[]>('SELECT member_code FROM members WHERE id=?', [memberId]);
      return cur[0]?.member_code ?? null; // someone else already assigned it (or no such member)
    } catch (e) {
      if ((e as { code?: string }).code !== 'ER_DUP_ENTRY') throw e;
    }
  }
  return null;
}

export async function saveEvent(evt: MatchdayEvent): Promise<void> {
  await db();
  await upsertEvent(evt);
}

async function upsertEvent(evt: MatchdayEvent): Promise<void> {
  // Players live in `registrations`; never store them in the event blob.
  const { confirmed: _c, waiting: _w, ...data } = evt;
  await pool().query(
    `INSERT INTO events (id, title, country, currency, category, event_date, event_time, venue, price, max_outfield, max_gk, status, data)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE title=VALUES(title), country=VALUES(country), currency=VALUES(currency), category=VALUES(category),
       event_date=VALUES(event_date), event_time=VALUES(event_time), venue=VALUES(venue), price=VALUES(price),
       max_outfield=VALUES(max_outfield), max_gk=VALUES(max_gk), status=VALUES(status), data=VALUES(data)`,
    [
      evt.id, evt.title, evt.country || 'id', evt.currency || 'IDR', evt.category || 'football',
      evt.date || '', evt.time || '', evt.venue || '', Math.round(evt.price || 0),
      evt.maxOutfield ?? 36, evt.maxGk ?? 4, evt.status || 'open', JSON.stringify(data),
    ]
  );
}

export async function getEventRow(eventId: string): Promise<MatchdayEvent | null> {
  const [rows] = await (await db()).query<RowDataPacket[]>('SELECT data FROM events WHERE id=?', [eventId]);
  if (!rows[0]) return null;
  const d = rows[0].data;
  return (typeof d === 'string' ? JSON.parse(d) : d) as MatchdayEvent;
}

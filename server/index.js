const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const heroes = require('./heroes');
const { openDatabase } = require('./sqliteCompat');
const { RANK_NAMES, CATEGORIES, REGIONS_DATA, REGIONS } = require('./meta');
const { ENGLISH_SHOWCASE_THREADS } = require('./showcaseSeed');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'runeterra-secret-key-change-in-production';
const ADMIN_USERNAME = 'Banana Skywalker';

const bcryptHash = promisify(bcrypt.hash);
const bcryptCompare = promisify(bcrypt.compare);

const dataDir = process.env.FLY_VOLUME_PATH || './data';
const uploadsBasePath = process.env.FLY_VOLUME_PATH
  ? `${process.env.FLY_VOLUME_PATH}/uploads`
  : path.join(__dirname, 'uploads');

for (const dir of [dataDir, uploadsBasePath, path.join(uploadsBasePath, 'avatars'), path.join(uploadsBasePath, 'posts')]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function cleanEnv(val) {
  if (!val) return '';
  let s = String(val).trim();
  if (s.endsWith('\\')) s = s.slice(0, -1).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

const allowedFrontendOrigins = [
  cleanEnv(process.env.FRONTEND_URL),
  cleanEnv(process.env.GITHUB_PAGES_URL),
  'https://BnnChamploo.github.io',
  'https://bnnchamploo.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true;
  try {
    const originHost = origin.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
    return allowedFrontendOrigins.some((allowed) => {
      const allowedHost = allowed.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
      return originHost === allowedHost || originHost.endsWith('.' + allowedHost);
    });
  } catch {
    return false;
  }
}

function isRedirectUrlAllowed(urlStr) {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return isOriginAllowed(parsed.origin);
  } catch {
    return false;
  }
}

if (process.env.NODE_ENV === 'production') {
  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin)) return callback(null, true);
        console.log('CORS blocked:', origin);
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
} else {
  app.use(cors());
}

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Static uploads with CORS headers so images do not taint PNG export canvas
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(uploadsBasePath)
);

// File upload config
const imageFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  if (extname && mimetype) return cb(null, true);
  return cb(new Error('Unsupported image format (jpeg, jpg, png, gif, webp only)'));
};

const uploadAvatar = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(uploadsBasePath, 'avatars')),
    filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFilter,
});

const uploadPostImages = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(uploadsBasePath, 'posts')),
    filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: imageFilter,
});

// Hero lookup map for bilingual enrichment
const heroByCn = new Map(heroes.map((h) => [h.cnName, h]));

// Database init (supports both native sqlite3 and Node built-in node:sqlite)
const dbPath = process.env.FLY_VOLUME_PATH
  ? `${process.env.FLY_VOLUME_PATH}/runeterra.db`
  : path.join(__dirname, 'runeterra.db');

console.log(`Database path: ${dbPath}`);
const db = openDatabase(dbPath);

// Promise helpers
const dbRun = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this?.lastID || 0, changes: this?.changes || 0 });
    });
  });

const dbGet = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row || null);
    });
  });

const dbAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });

async function getTableColumns(tableName) {
  const rows = await dbAll(`PRAGMA table_info("${tableName}")`);
  return new Set(rows.map((r) => r.name));
}

async function ensureColumn(tableName, colName, definition) {
  const cols = await getTableColumns(tableName);
  if (!cols.has(colName)) {
    await dbRun(`ALTER TABLE "${tableName}" ADD COLUMN ${colName} ${definition}`);
  }
}

async function initAndMigrateDatabase() {
  // 1. Legacy tables kept intact for full foreign-key compatibility
  await dbRun(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    avatar TEXT DEFAULT 'avatars/default-avatar.png',
    rank TEXT DEFAULT '坚韧黑铁',
    title TEXT DEFAULT '',
    identity TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    images TEXT DEFAULT '[]',
    is_anonymous INTEGER DEFAULT 0,
    custom_time TEXT,
    region TEXT DEFAULT '',
    user_title TEXT DEFAULT '',
    user_identity TEXT DEFAULT '',
    user_rank TEXT DEFAULT '',
    views INTEGER DEFAULT 0,
    likes INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    is_pinned INTEGER DEFAULT 0,
    custom_replies_count INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER,
    content TEXT NOT NULL,
    images TEXT DEFAULT '[]',
    is_anonymous INTEGER DEFAULT 0,
    custom_time TEXT,
    region TEXT DEFAULT '',
    user_title TEXT DEFAULT '',
    user_identity TEXT DEFAULT '',
    user_rank TEXT DEFAULT '',
    floor_number INTEGER DEFAULT NULL,
    parent_reply_id INTEGER DEFAULT NULL,
    likes INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(post_id, user_id)
  )`);

  // 2. New creator & OAuth tables (human authors, zero emails/passwords for OAuth)
  await dbRun(`CREATE TABLE IF NOT EXISTS creators (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT,
    avatar TEXT DEFAULT '',
    is_admin INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS creator_oauth_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_id INTEGER NOT NULL,
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    provider_username TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_user_id),
    FOREIGN KEY (creator_id) REFERENCES creators(id)
  )`);

  // 3. New characters table (decoupled speakers, NO global UNIQUE(name) so creators stay isolated)
  await dbRun(`CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_id INTEGER DEFAULT NULL,
    is_builtin INTEGER DEFAULT 0,
    name TEXT NOT NULL,
    en_name TEXT DEFAULT '',
    avatar TEXT DEFAULT '',
    rank TEXT DEFAULT '坚韧黑铁',
    title TEXT DEFAULT '',
    identity TEXT DEFAULT '',
    region TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 4. Idempotent column additions on existing tables
  await ensureColumn('users', 'rank', "TEXT DEFAULT '坚韧黑铁'");
  await ensureColumn('users', 'title', "TEXT DEFAULT ''");
  await ensureColumn('users', 'identity', "TEXT DEFAULT ''");
  await ensureColumn('users', 'creator_id', 'INTEGER DEFAULT NULL');
  await ensureColumn('users', 'is_builtin', 'INTEGER DEFAULT 0');

  await ensureColumn('posts', 'images', "TEXT DEFAULT '[]'");
  await ensureColumn('posts', 'is_anonymous', 'INTEGER DEFAULT 0');
  await ensureColumn('posts', 'custom_time', 'TEXT');
  await ensureColumn('posts', 'region', "TEXT DEFAULT ''");
  await ensureColumn('posts', 'user_title', "TEXT DEFAULT ''");
  await ensureColumn('posts', 'user_identity', "TEXT DEFAULT ''");
  await ensureColumn('posts', 'user_rank', "TEXT DEFAULT ''");
  await ensureColumn('posts', 'is_pinned', 'INTEGER DEFAULT 0');
  await ensureColumn('posts', 'sort_order', 'INTEGER DEFAULT 0');
  await ensureColumn('posts', 'custom_replies_count', 'INTEGER');
  await ensureColumn('posts', 'creator_id', 'INTEGER DEFAULT NULL');
  await ensureColumn('posts', 'is_showcase', 'INTEGER DEFAULT 0');
  await ensureColumn('posts', 'lang', "TEXT DEFAULT 'zh'");

  await ensureColumn('replies', 'images', "TEXT DEFAULT '[]'");
  await ensureColumn('replies', 'is_anonymous', 'INTEGER DEFAULT 0');
  await ensureColumn('replies', 'custom_time', 'TEXT');
  await ensureColumn('replies', 'region', "TEXT DEFAULT ''");
  await ensureColumn('replies', 'user_title', "TEXT DEFAULT ''");
  await ensureColumn('replies', 'user_identity', "TEXT DEFAULT ''");
  await ensureColumn('replies', 'user_rank', "TEXT DEFAULT ''");
  await ensureColumn('replies', 'floor_number', 'INTEGER DEFAULT NULL');
  await ensureColumn('replies', 'parent_reply_id', 'INTEGER DEFAULT NULL');
  await ensureColumn('replies', 'likes', 'INTEGER DEFAULT 0');
  await ensureColumn('replies', 'sort_order', 'INTEGER DEFAULT 0');

  // 5. Ensure primary admin creator Banana Skywalker exists & schema_migrations table exists
  await dbRun(`CREATE TABLE IF NOT EXISTS schema_migrations (
    key TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  let banana = await dbGet('SELECT * FROM creators WHERE username = ?', [ADMIN_USERNAME]);
  if (!banana) {
    const cleanedInit = cleanEnv(process.env.ADMIN_INIT_PASSWORD);
    const initPwd = cleanedInit || crypto.randomBytes(18).toString('base64url');
    if (!cleanedInit) {
      console.log('[migration] ADMIN_INIT_PASSWORD not set; generated one-time local admin password:', initPwd);
    }
    const hash = await bcryptHash(initPwd, 12);
    const res = await dbRun(
      'INSERT INTO creators (username, display_name, password_hash, avatar, is_admin) VALUES (?, ?, ?, ?, 1)',
      [ADMIN_USERNAME, ADMIN_USERNAME, hash, '']
    );
    banana = await dbGet('SELECT * FROM creators WHERE id = ?', [res.lastID]);
    console.log(`[migration] Created primary creator account: ${ADMIN_USERNAME} (id=${banana.id})`);
  }

  // 6. Migrate legacy users -> characters preserving exact IDs (wrapped in transaction for speed & atomicity)
  await dbRun('BEGIN TRANSACTION');
  try {
    const legacyUsers = await dbAll('SELECT * FROM users');
    if (legacyUsers.length > 0) {
      for (const u of legacyUsers) {
        const hero = heroByCn.get(u.username);
        const isBuiltin = hero || u.identity === '英雄' ? 1 : 0;
        const enName = hero ? hero.name : '';
        const creatorId = isBuiltin ? null : u.creator_id || banana.id;
        const avatarVal = u.avatar && u.avatar !== 'avatars/default-avatar.png' ? u.avatar : '';
        const titleVal = isBuiltin ? '' : u.title || '';

        await dbRun(
          `INSERT OR IGNORE INTO characters (id, creator_id, is_builtin, name, en_name, avatar, rank, title, identity, region)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '')`,
          [u.id, creatorId, isBuiltin, u.username, enName, avatarVal, u.rank || '坚韧黑铁', titleVal, isBuiltin ? '英雄' : u.identity || '']
        );
        if (isBuiltin) {
          await dbRun('UPDATE users SET is_builtin = 1, creator_id = NULL WHERE id = ? AND is_builtin = 0', [u.id]);
        } else if (!u.creator_id) {
          await dbRun('UPDATE users SET creator_id = ? WHERE id = ? AND creator_id IS NULL', [banana.id, u.id]);
        }
      }
    }

    // 7. Ensure all 173 built-in heroes exist in characters (fresh DB & upgrade support)
    // Rename legacy builtin '布蕾尔' -> '贝蕾亚' if needed
    const legacyBriar = await dbGet("SELECT id FROM characters WHERE is_builtin = 1 AND name = '布蕾尔'");
    const officialBriar = await dbGet("SELECT id FROM characters WHERE is_builtin = 1 AND name = '贝蕾亚'");
    if (legacyBriar && !officialBriar) {
      await dbRun("UPDATE characters SET name = '贝蕾亚', en_name = 'Briar', rank = '狂厄蔷薇' WHERE id = ?", [legacyBriar.id]);
    }

    for (const hero of heroes) {
      const existing = await dbGet('SELECT id, en_name, rank FROM characters WHERE is_builtin = 1 AND name = ?', [hero.cnName]);
      if (!existing) {
        await dbRun(
          `INSERT INTO characters (creator_id, is_builtin, name, en_name, avatar, rank, title, identity, region)
           VALUES (NULL, 1, ?, ?, '', ?, '', '英雄', '')`,
          [hero.cnName, hero.name, hero.nickname]
        );
      } else if (!existing.en_name || !existing.rank || existing.rank === '坚韧黑铁') {
        await dbRun('UPDATE characters SET en_name = ?, rank = ? WHERE id = ?', [hero.name, hero.nickname, existing.id]);
      }
    }
    await dbRun('COMMIT');
  } catch (txErr) {
    await dbRun('ROLLBACK');
    throw txErr;
  }

  // 8. Ensure sequence in sqlite_sequence doesn't lag behind migrated character IDs
  const maxCharRow = await dbGet('SELECT COALESCE(MAX(id), 0) as m FROM characters');
  if (maxCharRow?.m > 0) {
    const seqRow = await dbGet("SELECT seq FROM sqlite_sequence WHERE name = 'characters'");
    if (seqRow && seqRow.seq < maxCharRow.m) {
      await dbRun("UPDATE sqlite_sequence SET seq = ? WHERE name = 'characters'", [maxCharRow.m]);
    }
  }

  // 9. Assign legacy posts (creator_id IS NULL) to Banana Skywalker as private workspace posts
  const migratedPosts = await dbRun(
    "UPDATE posts SET creator_id = ?, is_showcase = 0, lang = COALESCE(NULLIF(lang, ''), 'zh') WHERE creator_id IS NULL",
    [banana.id]
  );
  if (migratedPosts.changes > 0) {
    console.log(`[migration] Assigned ${migratedPosts.changes} legacy posts to ${ADMIN_USERNAME}`);
  }

  // One-time migration: move Banana Skywalker's personal non-English posts out of public Showcase
  const privDone = await dbGet("SELECT key FROM schema_migrations WHERE key = 'v2_privatize_personal_zh_posts'");
  if (!privDone) {
    const moved = await dbRun(
      "UPDATE posts SET is_showcase = 0 WHERE creator_id = ? AND (lang != 'en' OR lang IS NULL)",
      [banana.id]
    );
    await dbRun("INSERT INTO schema_migrations (key) VALUES ('v2_privatize_personal_zh_posts')");
    console.log(`[migration] Moved ${moved.changes} personal Chinese posts into private workspace`);
  }

  // One-time migration: repair admin password hash if ADMIN_INIT_PASSWORD was previously stored with quotes/backslash
  const pwdDone = await dbGet("SELECT key FROM schema_migrations WHERE key = 'v2_repair_admin_init_password'");
  const cleanedAdminPwd = cleanEnv(process.env.ADMIN_INIT_PASSWORD);
  if (!pwdDone && cleanedAdminPwd) {
    const repairedHash = await bcryptHash(cleanedAdminPwd, 12);
    await dbRun('UPDATE creators SET password_hash = ? WHERE id = ?', [repairedHash, banana.id]);
    await dbRun("INSERT INTO schema_migrations (key) VALUES ('v2_repair_admin_init_password')");
    console.log('[migration] Repaired primary admin password hash from cleaned ADMIN_INIT_PASSWORD');
  }

  // 10. Pre-seed 2 authentic English Runeterra Showcase threads if none exist
  const enCountRow = await dbGet("SELECT COUNT(*) as c FROM posts WHERE lang = 'en'");
  if (!enCountRow || enCountRow.c === 0) {
    for (const thread of ENGLISH_SHOWCASE_THREADS) {
      let opUserId = 0;
      if (!thread.is_anonymous && thread.speaker_cn) {
        const ch = await dbGet('SELECT id FROM characters WHERE is_builtin = 1 AND name = ?', [thread.speaker_cn]);
        if (ch) opUserId = ch.id;
      }

      const postRes = await dbRun(
        `INSERT INTO posts (
          creator_id, user_id, title, content, category, images, is_anonymous,
          custom_time, region, user_title, user_identity, user_rank,
          views, likes, sort_order, is_pinned, custom_replies_count, is_showcase, lang
        ) VALUES (?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'en')`,
        [
          banana.id,
          opUserId,
          thread.title,
          thread.content,
          thread.category,
          thread.is_anonymous ? 1 : 0,
          thread.custom_time,
          thread.region,
          thread.user_title || '',
          thread.user_identity || '',
          thread.user_rank || '',
          thread.views || 0,
          thread.likes || 0,
          thread.sort_order || 0,
          thread.is_pinned ? 1 : 0,
          thread.custom_replies_count ?? null,
        ]
      );

      const floorToReplyId = new Map();
      for (const r of thread.replies) {
        let speakerId = 0;
        if (!r.is_anonymous && r.speaker_cn) {
          const ch = await dbGet('SELECT id FROM characters WHERE is_builtin = 1 AND name = ?', [r.speaker_cn]);
          if (ch) speakerId = ch.id;
        }
        const parentId = r.parent_floor_ref ? floorToReplyId.get(r.parent_floor_ref) || null : null;
        const replyRes = await dbRun(
          `INSERT INTO replies (
            post_id, user_id, content, images, is_anonymous, custom_time, region,
            user_title, user_identity, user_rank, floor_number, parent_reply_id, likes, sort_order
          ) VALUES (?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            postRes.lastID,
            speakerId,
            r.content,
            r.is_anonymous ? 1 : 0,
            r.custom_time,
            r.region,
            r.user_title || '',
            r.user_identity || '',
            r.user_rank || '',
            r.floor_number,
            parentId,
            r.likes || 0,
            r.floor_number - 1,
          ]
        );
        floorToReplyId.set(r.floor_number, replyRes.lastID);
      }
    }
    console.log('[seed] Seeded 2 English Runeterra showcase threads');
  }

  console.log('[db] Database initialization and migration complete');
}

// ==========================================
// Rate Limiting (in-memory sliding window)
// ==========================================
const authRateMap = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 15;

function authRateLimiter(req, res, next) {
  const ip = req.headers['fly-client-ip'] || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
  const now = Date.now();
  const timestamps = (authRateMap.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes.' });
  }
  timestamps.push(now);
  authRateMap.set(ip, timestamps);
  return next();
}

// ==========================================
// JWT Creator Auth Middleware
// ==========================================
function signCreatorToken(creator) {
  return jwt.sign(
    {
      type: 'creator',
      creatorId: creator.id,
      username: creator.username,
      isAdmin: Boolean(creator.is_admin),
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

const canManageShowcase = (creator) =>
  Boolean(creator && creator.is_admin && creator.username === ADMIN_USERNAME);

function sanitizeCreator(row, oauthProviders = []) {
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name || row.username,
    avatar: row.avatar || '',
    is_admin: Boolean(row.is_admin),
    has_password: Boolean(row.password_hash),
    oauth_providers: oauthProviders,
    created_at: row.created_at,
  };
}

async function getOAuthProvidersForCreator(creatorId) {
  const rows = await dbAll('SELECT provider, provider_username, created_at FROM creator_oauth_accounts WHERE creator_id = ?', [creatorId]);
  return rows;
}

const authenticateCreator = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.type !== 'creator' || !payload.creatorId) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    const creator = await dbGet('SELECT * FROM creators WHERE id = ?', [payload.creatorId]);
    if (!creator) return res.status(401).json({ error: 'Creator account not found' });
    req.creator = creator;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const optionalCreator = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.type === 'creator' && payload.creatorId) {
      const creator = await dbGet('SELECT * FROM creators WHERE id = ?', [payload.creatorId]);
      if (creator) req.creator = creator;
    }
  } catch {
    // Ignore invalid optional token
  }
  return next();
};

// Helper: build normalized character object
function formatCharacter(row) {
  const hero = row.is_builtin ? heroByCn.get(row.name) : null;
  return {
    id: row.id,
    creator_id: row.creator_id,
    is_builtin: Boolean(row.is_builtin),
    name: row.name,
    username: row.name, // backwards-compatible alias
    en_name: row.en_name || hero?.name || '',
    avatar: row.avatar || '',
    rank: row.rank || '坚韧黑铁',
    title: row.is_builtin ? '' : row.title || '',
    identity: row.identity || '',
    region: row.region || '',
  };
}

// Helper: safely parse JSON array
function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Helper: consistent post SELECT & formatting
const POST_SELECT_SQL = `
  SELECT
    p.*,
    CASE WHEN p.is_anonymous = 1 THEN '匿名用户' ELSE COALESCE(c.name, '匿名用户') END AS display_username,
    CASE WHEN p.is_anonymous = 1 THEN '' ELSE COALESCE(c.en_name, '') END AS display_en_name,
    CASE WHEN p.is_anonymous = 1 THEN '' ELSE COALESCE(c.avatar, '') END AS display_avatar,
    CASE WHEN p.is_anonymous = 1 THEN '坚韧黑铁' ELSE COALESCE(NULLIF(p.user_rank, ''), NULLIF(c.rank, ''), '坚韧黑铁') END AS display_rank,
    CASE WHEN p.is_anonymous = 1 THEN '' ELSE COALESCE(NULLIF(p.user_title, ''), CASE WHEN c.is_builtin = 1 THEN '' ELSE COALESCE(c.title, '') END, '') END AS display_title,
    CASE WHEN p.is_anonymous = 1 THEN '' ELSE COALESCE(NULLIF(p.user_identity, ''), CASE WHEN c.is_builtin = 1 THEN '' ELSE COALESCE(c.identity, '') END, '') END AS display_identity,
    COALESCE(p.custom_replies_count, (SELECT COUNT(*) FROM replies WHERE post_id = p.id)) AS replies_count,
    (SELECT COUNT(*) FROM replies WHERE post_id = p.id) AS actual_replies_count
  FROM posts p
  LEFT JOIN characters c ON p.user_id = c.id
`;

function formatPost(row) {
  return {
    id: row.id,
    creator_id: row.creator_id,
    user_id: row.is_anonymous ? null : row.user_id || null,
    title: row.title,
    content: row.content,
    category: row.category,
    images: parseJsonArray(row.images),
    is_anonymous: Boolean(row.is_anonymous),
    custom_time: row.custom_time || '',
    region: row.region || '',
    user_title: row.user_title || '',
    user_identity: row.user_identity || '',
    user_rank: row.user_rank || '',
    views: Number(row.views || 0),
    likes: Number(row.likes || 0),
    sort_order: Number(row.sort_order || 0),
    is_pinned: Boolean(row.is_pinned),
    is_showcase: Boolean(row.is_showcase),
    lang: row.lang || 'zh',
    custom_replies_count: row.custom_replies_count === undefined ? null : row.custom_replies_count,
    replies_count: Number(row.replies_count || 0),
    actual_replies_count: Number(row.actual_replies_count || 0),
    display_username: row.display_username || '匿名用户',
    display_en_name: row.display_en_name || '',
    display_avatar: row.display_avatar || '',
    display_rank: row.display_rank || '坚韧黑铁',
    display_title: row.display_title || '',
    display_identity: row.display_identity || '',
    // Aliases
    username: row.display_username || '匿名用户',
    avatar: row.display_avatar || '',
    rank: row.display_rank || '坚韧黑铁',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const REPLY_SELECT_SQL = `
  SELECT
    r.*,
    CASE WHEN r.is_anonymous = 1 THEN '匿名用户' ELSE COALESCE(c.name, '匿名用户') END AS display_username,
    CASE WHEN r.is_anonymous = 1 THEN '' ELSE COALESCE(c.en_name, '') END AS display_en_name,
    CASE WHEN r.is_anonymous = 1 THEN '' ELSE COALESCE(c.avatar, '') END AS display_avatar,
    CASE WHEN r.is_anonymous = 1 THEN '坚韧黑铁' ELSE COALESCE(NULLIF(r.user_rank, ''), NULLIF(c.rank, ''), '坚韧黑铁') END AS display_rank,
    CASE WHEN r.is_anonymous = 1 THEN '' ELSE COALESCE(NULLIF(r.user_title, ''), CASE WHEN c.is_builtin = 1 THEN '' ELSE COALESCE(c.title, '') END, '') END AS display_title,
    CASE WHEN r.is_anonymous = 1 THEN '' ELSE COALESCE(NULLIF(r.user_identity, ''), CASE WHEN c.is_builtin = 1 THEN '' ELSE COALESCE(c.identity, '') END, '') END AS display_identity,
    parent.floor_number AS parent_floor_number,
    CASE WHEN parent.is_anonymous = 1 THEN '匿名用户' ELSE COALESCE(pc.name, '匿名用户') END AS parent_username,
    parent.content AS parent_content
  FROM replies r
  LEFT JOIN characters c ON r.user_id = c.id
  LEFT JOIN replies parent ON r.parent_reply_id = parent.id
  LEFT JOIN characters pc ON parent.user_id = pc.id
`;

function formatReply(row, fallbackFloor = null) {
  return {
    id: row.id,
    post_id: row.post_id,
    user_id: row.is_anonymous ? null : row.user_id || null,
    content: row.content,
    images: parseJsonArray(row.images),
    is_anonymous: Boolean(row.is_anonymous),
    custom_time: row.custom_time || '',
    region: row.region || '',
    user_title: row.user_title || '',
    user_identity: row.user_identity || '',
    user_rank: row.user_rank || '',
    floor_number: row.floor_number ?? fallbackFloor,
    parent_reply_id: row.parent_reply_id || null,
    parent_floor_number: row.parent_floor_number ?? null,
    parent_username: row.parent_username || '',
    parent_content: row.parent_content || '',
    likes: Number(row.likes || 0),
    sort_order: Number(row.sort_order || 0),
    display_username: row.display_username || '匿名用户',
    display_en_name: row.display_en_name || '',
    display_avatar: row.display_avatar || '',
    display_rank: row.display_rank || '坚韧黑铁',
    display_title: row.display_title || '',
    display_identity: row.display_identity || '',
    username: row.display_username || '匿名用户',
    avatar: row.display_avatar || '',
    rank: row.display_rank || '坚韧黑铁',
    created_at: row.created_at,
  };
}

async function fetchPostReplies(postId) {
  const rows = await dbAll(
    `${REPLY_SELECT_SQL}
     WHERE r.post_id = ?
     ORDER BY CAST(COALESCE(r.floor_number, 999999) AS INTEGER) ASC, r.sort_order ASC, r.created_at ASC, r.id ASC`,
    [postId]
  );
  let floorCounter = 1;
  return rows.map((row) => {
    const floor = row.floor_number ?? floorCounter;
    floorCounter = Math.max(floorCounter, Number(floor)) + 1;
    return formatReply(row, floor);
  });
}

async function resolveOrCreateSpeakerId(creatorId, speakerId, customName, isAnonymous) {
  if (isAnonymous) return 0;
  const numericId = Number(speakerId);
  if (Number.isInteger(numericId) && numericId > 0) {
    const valid = await dbGet(
      'SELECT id FROM characters WHERE id = ? AND (is_builtin = 1 OR creator_id = ?)',
      [numericId, creatorId]
    );
    if (valid) return valid.id;
  }

  const trimmed = (customName || '').trim();
  if (trimmed) {
    const existing = await dbGet(
      'SELECT id FROM characters WHERE (LOWER(name) = LOWER(?) OR LOWER(en_name) = LOWER(?)) AND (creator_id = ? OR is_builtin = 1) ORDER BY is_builtin ASC LIMIT 1',
      [trimmed, trimmed, creatorId]
    );
    if (existing) return existing.id;

    const inserted = await dbRun(
      `INSERT INTO characters (creator_id, is_builtin, name, en_name, avatar, rank, title, identity, region)
       VALUES (?, 0, ?, '', '', '坚韧黑铁', '', '', '')`,
      [creatorId, trimmed]
    );
    return inserted.lastID;
  }

  return 0;
}

// ==========================================
// Auth Endpoints (Dual-Track: OAuth + Password)
// ==========================================
app.get('/api/auth/providers', (req, res) => {
  res.json({
    password: true,
    google: Boolean(cleanEnv(process.env.GOOGLE_CLIENT_ID) && cleanEnv(process.env.GOOGLE_CLIENT_SECRET)),
    github: Boolean(cleanEnv(process.env.GITHUB_CLIENT_ID) && cleanEnv(process.env.GITHUB_CLIENT_SECRET)),
  });
});

app.post('/api/auth/register', authRateLimiter, async (req, res) => {
  const username = (req.body.username || '').trim();
  const displayName = (req.body.display_name || username).trim();
  const password = req.body.password || '';

  if (username.length < 2 || username.length > 32) {
    return res.status(400).json({ error: 'Username must be 2-32 characters' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  try {
    const hash = await bcryptHash(password, 12);
    const result = await dbRun(
      'INSERT INTO creators (username, display_name, password_hash, is_admin) VALUES (?, ?, ?, 0)',
      [username, displayName, hash]
    );
    const creator = await dbGet('SELECT * FROM creators WHERE id = ?', [result.lastID]);
    const token = signCreatorToken(creator);
    return res.status(201).json({ token, creator: sanitizeCreator(creator, []) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', authRateLimiter, async (req, res) => {
  const username = (req.body.username || '').trim();
  const password = req.body.password || '';

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const creator = await dbGet('SELECT * FROM creators WHERE username = ?', [username]);
    if (!creator || !creator.password_hash) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const valid = await bcryptCompare(password, creator.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const oauthProviders = await getOAuthProvidersForCreator(creator.id);
    const token = signCreatorToken(creator);
    return res.json({ token, creator: sanitizeCreator(creator, oauthProviders) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/auth/me', authenticateCreator, async (req, res) => {
  try {
    const oauthProviders = await getOAuthProvidersForCreator(req.creator.id);
    return res.json(sanitizeCreator(req.creator, oauthProviders));
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

app.put('/api/auth/me', authenticateCreator, async (req, res) => {
  const displayName = (req.body.display_name || '').trim();
  if (!displayName || displayName.length > 40) {
    return res.status(400).json({ error: 'Display name must be 1-40 characters' });
  }
  try {
    await dbRun('UPDATE creators SET display_name = ? WHERE id = ?', [displayName, req.creator.id]);
    const updated = await dbGet('SELECT * FROM creators WHERE id = ?', [req.creator.id]);
    const oauthProviders = await getOAuthProvidersForCreator(updated.id);
    return res.json(sanitizeCreator(updated, oauthProviders));
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile' });
  }
});

app.put('/api/auth/password', authenticateCreator, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters' });
  }
  try {
    if (req.creator.password_hash) {
      const ok = await bcryptCompare(currentPassword || '', req.creator.password_hash);
      if (!ok) return res.status(401).json({ error: 'Current password is incorrect' });
    }
    const newHash = await bcryptHash(newPassword, 12);
    await dbRun('UPDATE creators SET password_hash = ? WHERE id = ?', [newHash, req.creator.id]);
    const updated = await dbGet('SELECT * FROM creators WHERE id = ?', [req.creator.id]);
    const oauthProviders = await getOAuthProvidersForCreator(updated.id);
    return res.json({ success: true, creator: sanitizeCreator(updated, oauthProviders) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update password' });
  }
});

app.delete('/api/auth/oauth/:provider', authenticateCreator, async (req, res) => {
  const provider = req.params.provider;
  if (!['google', 'github'].includes(provider)) {
    return res.status(400).json({ error: 'Unsupported provider' });
  }
  try {
    const accounts = await getOAuthProvidersForCreator(req.creator.id);
    const hasPassword = Boolean(req.creator.password_hash);
    if (!hasPassword && accounts.length <= 1) {
      return res.status(400).json({ error: 'Set a password before unlinking your only sign-in method' });
    }
    await dbRun('DELETE FROM creator_oauth_accounts WHERE creator_id = ? AND provider = ?', [req.creator.id, provider]);
    const updatedAccounts = await getOAuthProvidersForCreator(req.creator.id);
    return res.json({ success: true, creator: sanitizeCreator(req.creator, updatedAccounts) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to unlink account' });
  }
});

// Helper: find/link/create creator from verified OAuth profile (ZERO email stored)
async function resolveOAuthCreator({ provider, providerUserId, providerUsername, displayName, avatarUrl, linkCreatorId }) {
  const existingLink = await dbGet(
    'SELECT * FROM creator_oauth_accounts WHERE provider = ? AND provider_user_id = ?',
    [provider, providerUserId]
  );

  if (linkCreatorId) {
    if (existingLink && existingLink.creator_id !== linkCreatorId) {
      throw new Error('This external account is already linked to another creator');
    }
    if (!existingLink) {
      await dbRun(
        'INSERT INTO creator_oauth_accounts (creator_id, provider, provider_user_id, provider_username) VALUES (?, ?, ?, ?)',
        [linkCreatorId, provider, providerUserId, providerUsername || '']
      );
    }
    return dbGet('SELECT * FROM creators WHERE id = ?', [linkCreatorId]);
  }

  if (existingLink) {
    return dbGet('SELECT * FROM creators WHERE id = ?', [existingLink.creator_id]);
  }

  // Create new creator with unique username
  const baseName = (providerUsername || displayName || `${provider}_user`).replace(/[^\w\- \u4e00-\u9fa5]/g, '').trim().slice(0, 24) || `${provider}_user`;
  let candidate = baseName;
  let attempt = 0;
  while (await dbGet('SELECT id FROM creators WHERE username = ?', [candidate])) {
    attempt += 1;
    candidate = `${baseName}_${crypto.randomBytes(2).toString('hex')}`;
    if (attempt > 10) candidate = `${provider}_${crypto.randomBytes(4).toString('hex')}`;
  }

  const created = await dbRun(
    'INSERT INTO creators (username, display_name, password_hash, avatar, is_admin) VALUES (?, ?, NULL, ?, 0)',
    [candidate, (displayName || baseName).slice(0, 40), avatarUrl || '']
  );

  await dbRun(
    'INSERT INTO creator_oauth_accounts (creator_id, provider, provider_user_id, provider_username) VALUES (?, ?, ?, ?)',
    [created.lastID, provider, providerUserId, providerUsername || '']
  );

  return dbGet('SELECT * FROM creators WHERE id = ?', [created.lastID]);
}

function getCallbackBaseUrl(req) {
  const pub = cleanEnv(process.env.BACKEND_PUBLIC_URL);
  if (pub) return pub.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  return `${proto}://${req.get('host')}`;
}

function defaultFrontendCallback() {
  const fe = cleanEnv(process.env.FRONTEND_URL);
  return fe
    ? `${fe.replace(/\/$/, '')}/runeterra/auth/callback`
    : 'https://bnnchamploo.github.io/runeterra/auth/callback';
}

// GitHub OAuth (scope: read:user)
app.get('/api/auth/github/start', (req, res) => {
  const clientId = cleanEnv(process.env.GITHUB_CLIENT_ID);
  const clientSecret = cleanEnv(process.env.GITHUB_CLIENT_SECRET);
  if (!clientId || !clientSecret) {
    return res.status(503).json({ error: 'GitHub OAuth is not configured on this server' });
  }
  const requestedRedirect = req.query.redirect;
  const redirectTarget = isRedirectUrlAllowed(requestedRedirect) ? requestedRedirect : defaultFrontendCallback();

  let linkCreatorId = null;
  if (req.query.link_token) {
    try {
      const payload = jwt.verify(String(req.query.link_token), JWT_SECRET);
      if (payload.type === 'creator') linkCreatorId = payload.creatorId;
    } catch {
      // Ignore invalid link token
    }
  }

  const state = jwt.sign(
    { nonce: crypto.randomBytes(12).toString('hex'), redirect: redirectTarget, linkCreatorId },
    JWT_SECRET,
    { expiresIn: '5m' }
  );
  const callbackUrl = `${getCallbackBaseUrl(req)}/api/auth/github/callback`;
  const authUrl = new URL('https://github.com/login/oauth/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', callbackUrl);
  authUrl.searchParams.set('scope', 'read:user');
  authUrl.searchParams.set('state', state);
  return res.redirect(authUrl.toString());
});

app.get('/api/auth/github/callback', async (req, res) => {
  const { code, state } = req.query;
  let stateData;
  try {
    stateData = jwt.verify(String(state || ''), JWT_SECRET);
  } catch {
    return res.status(400).send('Invalid or expired OAuth state');
  }
  const redirectTarget = isRedirectUrlAllowed(stateData.redirect) ? stateData.redirect : defaultFrontendCallback();

  try {
    const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: cleanEnv(process.env.GITHUB_CLIENT_ID),
        client_secret: cleanEnv(process.env.GITHUB_CLIENT_SECRET),
        code: String(code || ''),
        redirect_uri: `${getCallbackBaseUrl(req)}/api/auth/github/callback`,
      }),
    });
    const tokenJson = await tokenResp.json();
    if (!tokenJson.access_token) {
      return res.redirect(`${redirectTarget}#error=${encodeURIComponent('GitHub token exchange failed')}`);
    }

    const profileResp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'User-Agent': 'BandleForest-Studio',
        Accept: 'application/vnd.github+json',
      },
    });
    const profile = await profileResp.json();
    if (!profile.id) {
      return res.redirect(`${redirectTarget}#error=${encodeURIComponent('GitHub profile fetch failed')}`);
    }

    // Intentionally ignore profile.email
    const creator = await resolveOAuthCreator({
      provider: 'github',
      providerUserId: String(profile.id),
      providerUsername: profile.login || '',
      displayName: profile.name || profile.login || 'Creator',
      avatarUrl: profile.avatar_url || '',
      linkCreatorId: stateData.linkCreatorId || null,
    });

    const jwtToken = signCreatorToken(creator);
    return res.redirect(`${redirectTarget}#token=${encodeURIComponent(jwtToken)}`);
  } catch (err) {
    console.error('GitHub OAuth error:', err);
    return res.redirect(`${redirectTarget}#error=${encodeURIComponent(err.message || 'GitHub OAuth failed')}`);
  }
});

// Google OAuth (scope: openid profile)
app.get('/api/auth/google/start', (req, res) => {
  const clientId = cleanEnv(process.env.GOOGLE_CLIENT_ID);
  const clientSecret = cleanEnv(process.env.GOOGLE_CLIENT_SECRET);
  if (!clientId || !clientSecret) {
    return res.status(503).json({ error: 'Google OAuth is not configured on this server' });
  }
  const requestedRedirect = req.query.redirect;
  const redirectTarget = isRedirectUrlAllowed(requestedRedirect) ? requestedRedirect : defaultFrontendCallback();

  let linkCreatorId = null;
  if (req.query.link_token) {
    try {
      const payload = jwt.verify(String(req.query.link_token), JWT_SECRET);
      if (payload.type === 'creator') linkCreatorId = payload.creatorId;
    } catch {
      // Ignore invalid link token
    }
  }

  const state = jwt.sign(
    { nonce: crypto.randomBytes(12).toString('hex'), redirect: redirectTarget, linkCreatorId },
    JWT_SECRET,
    { expiresIn: '5m' }
  );
  const callbackUrl = `${getCallbackBaseUrl(req)}/api/auth/google/callback`;
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', callbackUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid profile');
  authUrl.searchParams.set('state', state);
  return res.redirect(authUrl.toString());
});

app.get('/api/auth/google/callback', async (req, res) => {
  const { code, state } = req.query;
  let stateData;
  try {
    stateData = jwt.verify(String(state || ''), JWT_SECRET);
  } catch {
    return res.status(400).send('Invalid or expired OAuth state');
  }
  const redirectTarget = isRedirectUrlAllowed(stateData.redirect) ? stateData.redirect : defaultFrontendCallback();

  try {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code || ''),
        client_id: cleanEnv(process.env.GOOGLE_CLIENT_ID),
        client_secret: cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
        redirect_uri: `${getCallbackBaseUrl(req)}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = await tokenResp.json();
    if (!tokenJson.access_token) {
      return res.redirect(`${redirectTarget}#error=${encodeURIComponent('Google token exchange failed')}`);
    }

    const profileResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = await profileResp.json();
    if (!profile.sub) {
      return res.redirect(`${redirectTarget}#error=${encodeURIComponent('Google profile fetch failed')}`);
    }

    // Intentionally ignore profile.email
    const creator = await resolveOAuthCreator({
      provider: 'google',
      providerUserId: String(profile.sub),
      providerUsername: profile.name || 'google_user',
      displayName: profile.name || 'Creator',
      avatarUrl: profile.picture || '',
      linkCreatorId: stateData.linkCreatorId || null,
    });

    const jwtToken = signCreatorToken(creator);
    return res.redirect(`${redirectTarget}#token=${encodeURIComponent(jwtToken)}`);
  } catch (err) {
    console.error('Google OAuth error:', err);
    return res.redirect(`${redirectTarget}#error=${encodeURIComponent(err.message || 'Google OAuth failed')}`);
  }
});

// ==========================================
// Characters (Speakers) API — Scoped per Creator
// ==========================================
app.get('/api/characters', optionalCreator, async (req, res) => {
  try {
    let rows;
    if (req.creator) {
      rows = await dbAll(
        'SELECT * FROM characters WHERE is_builtin = 1 OR creator_id = ? ORDER BY is_builtin ASC, name ASC',
        [req.creator.id]
      );
    } else {
      rows = await dbAll('SELECT * FROM characters WHERE is_builtin = 1 ORDER BY name ASC');
    }
    return res.json(rows.map(formatCharacter));
  } catch (err) {
    console.error('List characters error:', err);
    return res.status(500).json({ error: 'Failed to load characters' });
  }
});

app.post('/api/characters', authenticateCreator, uploadAvatar.single('avatar'), async (req, res) => {
  const name = (req.body.name || req.body.username || '').trim();
  if (!name) return res.status(400).json({ error: 'Character name is required' });

  const enName = (req.body.en_name || '').trim();
  const rank = (req.body.rank || '坚韧黑铁').trim();
  const title = (req.body.title || '').trim();
  const identity = (req.body.identity || '').trim();
  const region = (req.body.region || '').trim();
  const avatar = req.file ? `avatars/${req.file.filename}` : (req.body.avatar || '');

  try {
    const result = await dbRun(
      `INSERT INTO characters (creator_id, is_builtin, name, en_name, avatar, rank, title, identity, region)
       VALUES (?, 0, ?, ?, ?, ?, ?, ?, ?)`,
      [req.creator.id, name, enName, avatar, rank, title, identity, region]
    );
    const row = await dbGet('SELECT * FROM characters WHERE id = ?', [result.lastID]);
    return res.status(201).json(formatCharacter(row));
  } catch (err) {
    console.error('Create character error:', err);
    return res.status(500).json({ error: 'Failed to create character' });
  }
});

app.put('/api/characters/:id', authenticateCreator, uploadAvatar.single('avatar'), async (req, res) => {
  const charId = Number(req.params.id);
  try {
    const existing = await dbGet('SELECT * FROM characters WHERE id = ?', [charId]);
    if (!existing) return res.status(404).json({ error: 'Character not found' });
    if (existing.is_builtin || existing.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You can only edit your own custom characters' });
    }

    const updates = [];
    const values = [];
    for (const field of ['name', 'en_name', 'rank', 'title', 'identity', 'region']) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(String(req.body[field]).trim());
      }
    }
    if (req.file) {
      updates.push('avatar = ?');
      values.push(`avatars/${req.file.filename}`);
    } else if (req.body.clear_avatar === 'true') {
      updates.push('avatar = ?');
      values.push('');
    }

    if (updates.length > 0) {
      values.push(charId);
      await dbRun(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, values);
    }
    const updated = await dbGet('SELECT * FROM characters WHERE id = ?', [charId]);
    return res.json(formatCharacter(updated));
  } catch (err) {
    console.error('Update character error:', err);
    return res.status(500).json({ error: 'Failed to update character' });
  }
});

app.delete('/api/characters/:id', authenticateCreator, async (req, res) => {
  const charId = Number(req.params.id);
  try {
    const existing = await dbGet('SELECT * FROM characters WHERE id = ?', [charId]);
    if (!existing) return res.status(404).json({ error: 'Character not found' });
    if (existing.is_builtin || existing.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You can only delete your own custom characters' });
    }
    await dbRun('DELETE FROM characters WHERE id = ?', [charId]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete character error:', err);
    return res.status(500).json({ error: 'Failed to delete character' });
  }
});

// ==========================================
// Image Upload
// ==========================================
app.post('/api/upload-image', authenticateCreator, uploadPostImages.array('images', 10), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }
  return res.json({ images: req.files.map((f) => `posts/${f.filename}`) });
});

// ==========================================
// Posts & Studio Save API — Scoped per Creator
// ==========================================
app.get('/api/posts', optionalCreator, async (req, res) => {
  const { category, scope, lang, limit = 100, page = 1 } = req.query;
  const resolvedScope = scope || (req.creator ? 'workspace' : 'showcase');

  if (resolvedScope === 'workspace' && !req.creator) {
    return res.status(401).json({ error: 'Sign in to view your workspace' });
  }

  const conditions = [];
  const params = [];

  if (resolvedScope === 'workspace') {
    conditions.push('p.creator_id = ?');
    params.push(req.creator.id);
  } else {
    conditions.push('p.is_showcase = 1');
  }

  if (lang === 'en' || lang === 'zh') {
    conditions.push('p.lang = ?');
    params.push(lang);
  }

  if (category && category !== '') {
    const mainCat = CATEGORIES[category];
    if (mainCat && mainCat.subcategories && mainCat.subcategories.length > 0) {
      const allKeys = [category, ...mainCat.subcategories];
      if (category === 'gossip' && !allKeys.includes('gossip_bomb')) {
        allKeys.push('gossip_bomb');
      }
      conditions.push(`p.category IN (${allKeys.map(() => '?').join(',')})`);
      params.push(...allKeys);
    } else if (category === 'gossip_melon') {
      conditions.push("p.category IN ('gossip_melon', 'gossip_bomb')");
    } else {
      conditions.push('p.category = ?');
      params.push(category);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;

  try {
    const rows = await dbAll(
      `${POST_SELECT_SQL} ${whereClause}
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );
    return res.json(rows.map(formatPost));
  } catch (err) {
    console.error('List posts error:', err);
    return res.status(500).json({ error: 'Failed to load posts' });
  }
});

app.get('/api/posts/:id', optionalCreator, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId)) return res.status(400).json({ error: 'Invalid post ID' });

  try {
    const row = await dbGet(`${POST_SELECT_SQL} WHERE p.id = ?`, [postId]);
    if (!row) return res.status(404).json({ error: 'Post not found' });

    const isOwner = req.creator && row.creator_id === req.creator.id;
    if (!row.is_showcase && !isOwner) {
      return res.status(403).json({ error: 'You do not have access to this story' });
    }

    if (req.query.increment_view === '1') {
      await dbRun('UPDATE posts SET views = views + 1 WHERE id = ?', [postId]);
      row.views = Number(row.views || 0) + 1;
    }

    const post = formatPost(row);
    post.can_edit = Boolean(isOwner);
    return res.json(post);
  } catch (err) {
    console.error('Get post error:', err);
    return res.status(500).json({ error: 'Failed to load post' });
  }
});

app.post('/api/posts', authenticateCreator, async (req, res) => {
  const {
    title,
    content,
    category,
    user_id,
    custom_username,
    is_anonymous,
    custom_time,
    region,
    user_title,
    user_identity,
    user_rank,
    images,
    views,
    likes,
    custom_replies_count,
    is_pinned,
    sort_order,
    is_showcase,
    lang,
    replies,
  } = req.body;

  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  try {
    const isAnon = Boolean(is_anonymous);
    const speakerId = await resolveOrCreateSpeakerId(req.creator.id, user_id, custom_username, isAnon);
    const showcaseFlag = canManageShowcase(req.creator) && is_showcase ? 1 : 0;
    const threadLang = lang === 'en' ? 'en' : 'zh';

    const result = await dbRun(
      `INSERT INTO posts (
        creator_id, user_id, title, content, category, images, is_anonymous,
        custom_time, region, user_title, user_identity, user_rank,
        views, likes, sort_order, is_pinned, custom_replies_count, is_showcase, lang
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.creator.id,
        speakerId,
        String(title).trim(),
        content || '<p></p>',
        category || 'plaza_chat_daily',
        JSON.stringify(Array.isArray(images) ? images : []),
        isAnon ? 1 : 0,
        custom_time || null,
        region || '',
        user_title || '',
        user_identity || '',
        user_rank || '',
        Number(views || 0),
        Number(likes || 0),
        Number(sort_order || 0),
        is_pinned ? 1 : 0,
        custom_replies_count === '' || custom_replies_count === undefined ? null : Number(custom_replies_count),
        showcaseFlag,
        threadLang,
      ]
    );

    const newPostId = result.lastID;

    // Optionally insert initial replies (useful for importing sandbox/JSON drafts to cloud)
    if (Array.isArray(replies) && replies.length > 0) {
      const tempIdToRealId = new Map();
      for (let idx = 0; idx < replies.length; idx++) {
        const r = replies[idx];
        const rAnon = Boolean(r.is_anonymous);
        const rSpeakerId = await resolveOrCreateSpeakerId(req.creator.id, r.user_id, r.custom_username, rAnon);
        const parentId = r.parent_reply_id ? tempIdToRealId.get(String(r.parent_reply_id)) || null : null;
        const rRes = await dbRun(
          `INSERT INTO replies (
            post_id, user_id, content, images, is_anonymous, custom_time, region,
            user_title, user_identity, user_rank, floor_number, parent_reply_id, likes, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newPostId,
            rSpeakerId,
            r.content || '',
            JSON.stringify(Array.isArray(r.images) ? r.images : []),
            rAnon ? 1 : 0,
            r.custom_time || null,
            r.region || '',
            r.user_title || '',
            r.user_identity || '',
            r.user_rank || '',
            r.floor_number ?? idx + 1,
            parentId,
            Number(r.likes || 0),
            idx,
          ]
        );
        if (r.id !== undefined && r.id !== null) tempIdToRealId.set(String(r.id), rRes.lastID);
      }
    }

    const row = await dbGet(`${POST_SELECT_SQL} WHERE p.id = ?`, [newPostId]);
    const post = formatPost(row);
    post.can_edit = true;
    const savedReplies = await fetchPostReplies(newPostId);
    return res.status(201).json({ ...post, replies: savedReplies });
  } catch (err) {
    console.error('Create post error:', err);
    return res.status(500).json({ error: 'Failed to create post' });
  }
});

// Atomic Studio Save (updates OP, creates/updates/deletes/reorders replies, auto-creates custom speakers)
app.put('/api/posts/:id/studio-save', authenticateCreator, async (req, res) => {
  const postId = Number(req.params.id);
  const { post: postPayload, replies: repliesPayload } = req.body;

  try {
    const existing = await dbGet('SELECT * FROM posts WHERE id = ?', [postId]);
    if (!existing) return res.status(404).json({ error: 'Post not found' });
    if (existing.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }

    if (postPayload) {
      const isAnon = Boolean(postPayload.is_anonymous);
      const speakerId = await resolveOrCreateSpeakerId(
        req.creator.id,
        postPayload.user_id,
        postPayload.custom_username,
        isAnon
      );
      const showcaseFlag = canManageShowcase(req.creator) && postPayload.is_showcase !== undefined
        ? (postPayload.is_showcase ? 1 : 0)
        : existing.is_showcase;
      const threadLang = postPayload.lang === 'en' || postPayload.lang === 'zh' ? postPayload.lang : existing.lang;

      await dbRun(
        `UPDATE posts SET
          user_id = ?, title = ?, content = ?, category = ?, images = ?, is_anonymous = ?,
          custom_time = ?, region = ?, user_title = ?, user_identity = ?, user_rank = ?,
          views = ?, likes = ?, is_pinned = ?, custom_replies_count = ?, is_showcase = ?, lang = ?,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          speakerId,
          String(postPayload.title ?? existing.title).trim(),
          postPayload.content ?? existing.content,
          postPayload.category ?? existing.category,
          JSON.stringify(Array.isArray(postPayload.images) ? postPayload.images : parseJsonArray(existing.images)),
          isAnon ? 1 : 0,
          postPayload.custom_time || null,
          postPayload.region || '',
          postPayload.user_title || '',
          postPayload.user_identity || '',
          postPayload.user_rank || '',
          Number(postPayload.views ?? existing.views ?? 0),
          Number(postPayload.likes ?? existing.likes ?? 0),
          postPayload.is_pinned ? 1 : 0,
          postPayload.custom_replies_count === '' || postPayload.custom_replies_count === null || postPayload.custom_replies_count === undefined
            ? null
            : Number(postPayload.custom_replies_count),
          showcaseFlag,
          threadLang,
          postId,
        ]
      );
    }

    if (Array.isArray(repliesPayload)) {
      const existingRows = await dbAll('SELECT id FROM replies WHERE post_id = ?', [postId]);
      const existingIds = new Set(existingRows.map((r) => r.id));
      const keptIds = new Set();
      const idMap = new Map();

      // First pass: update existing or insert new replies
      for (let idx = 0; idx < repliesPayload.length; idx++) {
        const r = repliesPayload[idx];
        const numericId = Number(r.id);
        const rAnon = Boolean(r.is_anonymous);
        const rSpeakerId = await resolveOrCreateSpeakerId(req.creator.id, r.user_id, r.custom_username, rAnon);
        const floorNumber = r.floor_number ?? idx + 1;
        const imagesJson = JSON.stringify(Array.isArray(r.images) ? r.images : []);

        if (Number.isInteger(numericId) && existingIds.has(numericId)) {
          await dbRun(
            `UPDATE replies SET
              user_id = ?, content = ?, images = ?, is_anonymous = ?,
              custom_time = ?, region = ?, user_title = ?, user_identity = ?, user_rank = ?,
              floor_number = ?, likes = ?, sort_order = ?
             WHERE id = ? AND post_id = ?`,
            [
              rSpeakerId,
              r.content || '',
              imagesJson,
              rAnon ? 1 : 0,
              r.custom_time || null,
              r.region || '',
              r.user_title || '',
              r.user_identity || '',
              r.user_rank || '',
              floorNumber,
              Number(r.likes || 0),
              idx,
              numericId,
              postId,
            ]
          );
          keptIds.add(numericId);
          idMap.set(String(r.id), numericId);
        } else {
          const inserted = await dbRun(
            `INSERT INTO replies (
              post_id, user_id, content, images, is_anonymous, custom_time, region,
              user_title, user_identity, user_rank, floor_number, parent_reply_id, likes, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
            [
              postId,
              rSpeakerId,
              r.content || '',
              imagesJson,
              rAnon ? 1 : 0,
              r.custom_time || null,
              r.region || '',
              r.user_title || '',
              r.user_identity || '',
              r.user_rank || '',
              floorNumber,
              Number(r.likes || 0),
              idx,
            ]
          );
          keptIds.add(inserted.lastID);
          if (r.id !== undefined && r.id !== null) idMap.set(String(r.id), inserted.lastID);
        }
      }

      // Second pass: resolve parent_reply_id references across existing and newly inserted replies
      for (const r of repliesPayload) {
        const realId = idMap.get(String(r.id));
        if (!realId) continue;
        let resolvedParent = null;
        if (r.parent_reply_id !== undefined && r.parent_reply_id !== null && r.parent_reply_id !== '') {
          resolvedParent = idMap.get(String(r.parent_reply_id)) || null;
        }
        await dbRun('UPDATE replies SET parent_reply_id = ? WHERE id = ? AND post_id = ?', [
          resolvedParent,
          realId,
          postId,
        ]);
      }

      // Third pass: delete removed replies
      for (const oldId of existingIds) {
        if (!keptIds.has(oldId)) {
          await dbRun('DELETE FROM replies WHERE id = ? AND post_id = ?', [oldId, postId]);
        }
      }
    }

    const updatedPostRow = await dbGet(`${POST_SELECT_SQL} WHERE p.id = ?`, [postId]);
    const updatedPost = formatPost(updatedPostRow);
    updatedPost.can_edit = true;
    const updatedReplies = await fetchPostReplies(postId);
    const charRows = await dbAll(
      'SELECT * FROM characters WHERE is_builtin = 1 OR creator_id = ? ORDER BY is_builtin ASC, name ASC',
      [req.creator.id]
    );
    return res.json({
      post: updatedPost,
      replies: updatedReplies,
      characters: charRows.map(formatCharacter),
    });
  } catch (err) {
    console.error('Studio save error:', err);
    return res.status(500).json({ error: 'Failed to save changes' });
  }
});

app.put('/api/posts/:id', authenticateCreator, async (req, res) => {
  const postId = Number(req.params.id);
  try {
    const existing = await dbGet('SELECT * FROM posts WHERE id = ?', [postId]);
    if (!existing) return res.status(404).json({ error: 'Post not found' });
    if (existing.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }

    const updates = [];
    const values = [];
    const b = req.body;

    if (b.title !== undefined) { updates.push('title = ?'); values.push(String(b.title).trim()); }
    if (b.content !== undefined) { updates.push('content = ?'); values.push(b.content); }
    if (b.category !== undefined) { updates.push('category = ?'); values.push(b.category); }
    if (b.user_id !== undefined || b.custom_username !== undefined || b.is_anonymous !== undefined) {
      const isAnon = b.is_anonymous !== undefined ? Boolean(b.is_anonymous) : Boolean(existing.is_anonymous);
      const speakerId = await resolveOrCreateSpeakerId(req.creator.id, b.user_id ?? existing.user_id, b.custom_username, isAnon);
      updates.push('user_id = ?'); values.push(speakerId);
      updates.push('is_anonymous = ?'); values.push(isAnon ? 1 : 0);
    }
    if (b.custom_time !== undefined) { updates.push('custom_time = ?'); values.push(b.custom_time || null); }
    if (b.region !== undefined) { updates.push('region = ?'); values.push(b.region || ''); }
    if (b.user_title !== undefined) { updates.push('user_title = ?'); values.push(b.user_title || ''); }
    if (b.user_identity !== undefined) { updates.push('user_identity = ?'); values.push(b.user_identity || ''); }
    if (b.user_rank !== undefined) { updates.push('user_rank = ?'); values.push(b.user_rank || ''); }
    if (b.images !== undefined) { updates.push('images = ?'); values.push(JSON.stringify(Array.isArray(b.images) ? b.images : [])); }
    if (b.views !== undefined) { updates.push('views = ?'); values.push(Number(b.views || 0)); }
    if (b.likes !== undefined) { updates.push('likes = ?'); values.push(Number(b.likes || 0)); }
    if (b.is_pinned !== undefined) { updates.push('is_pinned = ?'); values.push(b.is_pinned ? 1 : 0); }
    if (b.sort_order !== undefined) { updates.push('sort_order = ?'); values.push(Number(b.sort_order || 0)); }
    if (b.lang === 'en' || b.lang === 'zh') { updates.push('lang = ?'); values.push(b.lang); }
    if (canManageShowcase(req.creator) && b.is_showcase !== undefined) { updates.push('is_showcase = ?'); values.push(b.is_showcase ? 1 : 0); }
    if (b.custom_replies_count !== undefined) {
      if (b.custom_replies_count === null || b.custom_replies_count === '') {
        updates.push('custom_replies_count = NULL');
      } else {
        updates.push('custom_replies_count = ?');
        values.push(Number(b.custom_replies_count) || 0);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(postId);

    await dbRun(`UPDATE posts SET ${updates.join(', ')} WHERE id = ?`, values);
    const updatedRow = await dbGet(`${POST_SELECT_SQL} WHERE p.id = ?`, [postId]);
    const post = formatPost(updatedRow);
    post.can_edit = true;
    return res.json(post);
  } catch (err) {
    console.error('Update post error:', err);
    return res.status(500).json({ error: 'Failed to update post' });
  }
});

// Safe workspace wipe (replaces broken DELETE /api/posts/all)
app.delete('/api/workspace/posts', authenticateCreator, async (req, res) => {
  try {
    const owned = await dbAll('SELECT id FROM posts WHERE creator_id = ? AND is_showcase = 0', [req.creator.id]);
    for (const p of owned) {
      await dbRun('DELETE FROM replies WHERE post_id = ?', [p.id]);
      await dbRun('DELETE FROM likes WHERE post_id = ?', [p.id]);
      await dbRun('DELETE FROM posts WHERE id = ?', [p.id]);
    }
    return res.json({ success: true, deleted: owned.length });
  } catch (err) {
    console.error('Clear workspace error:', err);
    return res.status(500).json({ error: 'Failed to clear workspace' });
  }
});

app.delete('/api/posts/:id', authenticateCreator, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId)) return res.status(400).json({ error: 'Invalid post ID' });

  try {
    const existing = await dbGet('SELECT * FROM posts WHERE id = ?', [postId]);
    if (!existing) return res.status(404).json({ error: 'Post not found' });
    if (existing.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }
    await dbRun('DELETE FROM replies WHERE post_id = ?', [postId]);
    await dbRun('DELETE FROM likes WHERE post_id = ?', [postId]);
    await dbRun('DELETE FROM posts WHERE id = ?', [postId]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete post error:', err);
    return res.status(500).json({ error: 'Failed to delete post' });
  }
});

// ==========================================
// Replies API
// ==========================================
app.get('/api/posts/:id/replies', optionalCreator, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId)) return res.status(400).json({ error: 'Invalid post ID' });

  try {
    const post = await dbGet('SELECT id, creator_id, is_showcase FROM posts WHERE id = ?', [postId]);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    const isOwner = req.creator && post.creator_id === req.creator.id;
    if (!post.is_showcase && !isOwner) {
      return res.status(403).json({ error: 'You do not have access to this story' });
    }
    const replies = await fetchPostReplies(postId);
    return res.json(replies);
  } catch (err) {
    console.error('List replies error:', err);
    return res.status(500).json({ error: 'Failed to load replies' });
  }
});

app.post('/api/posts/:id/replies', authenticateCreator, async (req, res) => {
  const postId = Number(req.params.id);
  try {
    const post = await dbGet('SELECT id, creator_id FROM posts WHERE id = ?', [postId]);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }

    const b = req.body;
    const isAnon = Boolean(b.is_anonymous);
    const speakerId = await resolveOrCreateSpeakerId(req.creator.id, b.user_id, b.custom_username, isAnon);

    let floorNumber = b.floor_number ? Number(b.floor_number) : null;
    if (!floorNumber) {
      const maxRow = await dbGet('SELECT COALESCE(MAX(floor_number), 0) AS max_floor FROM replies WHERE post_id = ?', [postId]);
      floorNumber = Number(maxRow?.max_floor || 0) + 1;
    }

    const result = await dbRun(
      `INSERT INTO replies (
        post_id, user_id, content, images, is_anonymous, custom_time, region,
        user_title, user_identity, user_rank, floor_number, parent_reply_id, likes, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        postId,
        speakerId,
        b.content || '',
        JSON.stringify(Array.isArray(b.images) ? b.images : []),
        isAnon ? 1 : 0,
        b.custom_time || null,
        b.region || '',
        b.user_title || '',
        b.user_identity || '',
        b.user_rank || '',
        floorNumber,
        b.parent_reply_id || null,
        Number(b.likes || 0),
        b.sort_order ?? floorNumber - 1,
      ]
    );
    const row = await dbGet(`${REPLY_SELECT_SQL} WHERE r.id = ?`, [result.lastID]);
    return res.status(201).json(formatReply(row, floorNumber));
  } catch (err) {
    console.error('Create reply error:', err);
    return res.status(500).json({ error: 'Failed to create reply' });
  }
});

app.put('/api/replies/:id', authenticateCreator, async (req, res) => {
  const replyId = Number(req.params.id);
  try {
    const existing = await dbGet(
      `SELECT r.*, p.creator_id AS post_creator_id FROM replies r JOIN posts p ON r.post_id = p.id WHERE r.id = ?`,
      [replyId]
    );
    if (!existing) return res.status(404).json({ error: 'Reply not found' });
    if (existing.post_creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }

    const b = req.body;
    const updates = [];
    const values = [];

    if (b.content !== undefined) { updates.push('content = ?'); values.push(b.content); }
    if (b.user_id !== undefined || b.custom_username !== undefined || b.is_anonymous !== undefined) {
      const isAnon = b.is_anonymous !== undefined ? Boolean(b.is_anonymous) : Boolean(existing.is_anonymous);
      const speakerId = await resolveOrCreateSpeakerId(req.creator.id, b.user_id ?? existing.user_id, b.custom_username, isAnon);
      updates.push('user_id = ?'); values.push(speakerId);
      updates.push('is_anonymous = ?'); values.push(isAnon ? 1 : 0);
    }
    if (b.custom_time !== undefined) { updates.push('custom_time = ?'); values.push(b.custom_time || null); }
    if (b.region !== undefined) { updates.push('region = ?'); values.push(b.region || ''); }
    if (b.user_title !== undefined) { updates.push('user_title = ?'); values.push(b.user_title || ''); }
    if (b.user_identity !== undefined) { updates.push('user_identity = ?'); values.push(b.user_identity || ''); }
    if (b.user_rank !== undefined) { updates.push('user_rank = ?'); values.push(b.user_rank || ''); }
    if (b.floor_number !== undefined) { updates.push('floor_number = ?'); values.push(b.floor_number || null); }
    if (b.parent_reply_id !== undefined) { updates.push('parent_reply_id = ?'); values.push(b.parent_reply_id || null); }
    if (b.images !== undefined) { updates.push('images = ?'); values.push(JSON.stringify(Array.isArray(b.images) ? b.images : [])); }
    if (b.likes !== undefined) { updates.push('likes = ?'); values.push(Number(b.likes || 0)); }
    if (b.sort_order !== undefined) { updates.push('sort_order = ?'); values.push(Number(b.sort_order || 0)); }

    if (updates.length > 0) {
      values.push(replyId);
      await dbRun(`UPDATE replies SET ${updates.join(', ')} WHERE id = ?`, values);
    }
    const row = await dbGet(`${REPLY_SELECT_SQL} WHERE r.id = ?`, [replyId]);
    return res.json(formatReply(row));
  } catch (err) {
    console.error('Update reply error:', err);
    return res.status(500).json({ error: 'Failed to update reply' });
  }
});

app.delete('/api/replies/:id', authenticateCreator, async (req, res) => {
  const replyId = Number(req.params.id);
  try {
    const existing = await dbGet(
      `SELECT r.id, p.creator_id AS post_creator_id FROM replies r JOIN posts p ON r.post_id = p.id WHERE r.id = ?`,
      [replyId]
    );
    if (!existing) return res.status(404).json({ error: 'Reply not found' });
    if (existing.post_creator_id !== req.creator.id) {
      return res.status(403).json({ error: 'You do not own this story' });
    }
    await dbRun('DELETE FROM replies WHERE id = ?', [replyId]);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete reply' });
  }
});

// ==========================================
// Metadata Endpoints (Bilingual, zero emojis)
// ==========================================
app.get('/api/meta', (req, res) => {
  res.json({
    categories: CATEGORIES,
    regions: REGIONS_DATA,
    ranks: RANK_NAMES,
  });
});

app.get('/api/categories', (req, res) => {
  const mainCategories = {};
  Object.keys(CATEGORIES).forEach((key) => {
    const cat = CATEGORIES[key];
    if (!cat.parent) {
      mainCategories[key] = {
        ...cat,
        subcategories: (cat.subcategories || []).map((subKey) => ({
          key: subKey,
          ...CATEGORIES[subKey],
        })),
      };
    }
  });
  res.json(mainCategories);
});

app.get('/api/categories/all', (req, res) => {
  res.json(CATEGORIES);
});

app.get('/api/regions', (req, res) => {
  res.json(REGIONS);
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'bandle-forest-api' });
});

// Boot sequence
initAndMigrateDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Bandle Forest API listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Fatal DB initialization error:', err);
    process.exit(1);
  });

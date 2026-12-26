/**
 * Cross-platform SQLite wrapper.
 * Uses `sqlite3` when available (Fly.io Linux container / native builds),
 * and falls back to Node 22.5+/24 built-in `node:sqlite` (`DatabaseSync`)
 * so local development works seamlessly without recompiling native addons.
 */

function normalizeArgs(params, callback) {
  if (typeof params === 'function') {
    return { params: [], callback: params };
  }
  return {
    params: Array.isArray(params) ? params : params === undefined ? [] : [params],
    callback: typeof callback === 'function' ? callback : () => {},
  };
}

function createNodeSqliteDatabase(dbPath) {
  const { DatabaseSync } = require('node:sqlite');
  const rawDb = new DatabaseSync(dbPath);
  rawDb.exec('PRAGMA foreign_keys = OFF;');

  const wrapper = {
    serialize(fn) {
      if (typeof fn === 'function') {
        fn();
      }
    },

    run(sql, params, callback) {
      const args = normalizeArgs(params, callback);
      try {
        const stmt = rawDb.prepare(sql);
        const result = stmt.run(...args.params);
        const ctx = {
          lastID: Number(result.lastInsertRowid ?? 0),
          changes: Number(result.changes ?? 0),
        };
        args.callback.call(ctx, null);
      } catch (err) {
        args.callback.call({ lastID: 0, changes: 0 }, err);
      }
      return wrapper;
    },

    get(sql, params, callback) {
      const args = normalizeArgs(params, callback);
      try {
        const stmt = rawDb.prepare(sql);
        const row = stmt.get(...args.params);
        args.callback(null, row);
      } catch (err) {
        args.callback(err);
      }
      return wrapper;
    },

    all(sql, params, callback) {
      const args = normalizeArgs(params, callback);
      try {
        const stmt = rawDb.prepare(sql);
        const rows = stmt.all(...args.params);
        args.callback(null, rows);
      } catch (err) {
        args.callback(err);
      }
      return wrapper;
    },

    exec(sql, callback) {
      try {
        rawDb.exec(sql);
        if (typeof callback === 'function') callback(null);
      } catch (err) {
        if (typeof callback === 'function') callback(err);
      }
      return wrapper;
    },

    close(callback) {
      try {
        rawDb.close();
        if (typeof callback === 'function') callback(null);
      } catch (err) {
        if (typeof callback === 'function') callback(err);
      }
    },
  };

  return wrapper;
}

function openDatabase(dbPath) {
  try {
    const sqlite3 = require('sqlite3').verbose();
    const nativeDb = new sqlite3.Database(dbPath);
    console.log('[sqliteCompat] Using native sqlite3 driver');
    return nativeDb;
  } catch (nativeErr) {
    try {
      const compatDb = createNodeSqliteDatabase(dbPath);
      console.log('[sqliteCompat] Native sqlite3 unavailable; using built-in node:sqlite');
      return compatDb;
    } catch (fallbackErr) {
      console.error('[sqliteCompat] Failed to load native sqlite3:', nativeErr.message);
      console.error('[sqliteCompat] Failed to load node:sqlite:', fallbackErr.message);
      throw nativeErr;
    }
  }
}

module.exports = { openDatabase };

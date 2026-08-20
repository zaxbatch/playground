// dualCore/config/database.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { promisify } = require('util');

// sqlite3 opens the file natively (bypasses Node's fs), so on Netlify the
// read-only bundle can't hold it — use the writable APP_DATA_ROOT when set.
const dbPath = process.env.APP_DATA_ROOT
  ? path.join(process.env.APP_DATA_ROOT, 'dualCore', 'dualcore.db')
  : path.join(__dirname, '../dualcore.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Database connection error:', err.message);
  } else {
    console.log('✅ Connected to SQLite database');
  }
});

// Promisify the core methods. runAsync resolves the sqlite3 Statement (so
// callers can read result.lastID) — plain promisify would resolve undefined.
db.runAsync = (sql, ...params) => new Promise((resolve, reject) => {
  db.run(sql, ...params, function (err) {
    if (err) reject(err);
    else resolve(this);
  });
});
db.getAsync = promisify(db.get.bind(db));
db.allAsync = promisify(db.all.bind(db));
db.execAsync = promisify(db.exec.bind(db));

// Create all tables (async)
(async () => {
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        email TEXT UNIQUE,
        password TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        email TEXT,
        phone TEXT,
        property_interest TEXT,
        budget REAL,
        status TEXT DEFAULT 'new',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS music_tracks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        title TEXT,
        artist TEXT,
        filename TEXT,
        file_path TEXT,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ebooks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        title TEXT,
        author TEXT,
        filename TEXT,
        file_path TEXT,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS web_apps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        description TEXT,
        filename TEXT,
        file_path TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);
    console.log('✅ Database tables initialized');
  } catch (err) {
    console.error('❌ Table creation error:', err.message);
  }
})();

module.exports = db;
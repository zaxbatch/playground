'use strict';

/**
 * Shared storage overlay for the playground.
 *
 * Makes the apps' data/uploads/media/db paths writable and persistent no
 * matter where the server runs:
 *   - redirect-fs maps those paths into a writable data dir,
 *   - that dir is hydrated from Netlify Blobs at startup and flushed back
 *     after every request (media itself lives in Cloudinary).
 *
 * Used by both the Netlify Function (netlify/functions/app.js) and the
 * long-lived Render server (render-server.js). On Render, WebSockets work
 * natively too — the only thing Netlify Functions couldn't provide.
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.PLAYGROUND_DATA_ROOT || '/tmp/playground-data';
const SOURCE_ROOT = process.env.PLAYGROUND_SOURCE_ROOT || path.join(__dirname, '..');

process.env.PLAYGROUND_DATA_ROOT = DATA_DIR;
process.env.PLAYGROUND_SOURCE_ROOT = SOURCE_ROOT;
process.env.APP_DATA_ROOT = DATA_DIR;

// Install the fs redirect BEFORE any app module loads.
require('./redirect-fs');
const originalFs = fs.__original;

let store = null;
try {
  const { getStore } = require('@netlify/blobs');
  if (process.env.NETLIFY_SITE_ID && process.env.NETLIFY_AUTH_TOKEN) {
    store = getStore({ name: 'playground-data', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_AUTH_TOKEN });
  }
} catch { /* blobs unavailable — data dir only */ }

const MANIFEST_KEY = 'manifest';
const lastKnown = new Map();

function fileStat(p) {
  try {
    const s = originalFs.statSync(p);
    return { mtimeMs: s.mtimeMs, size: s.size };
  } catch { return null; }
}

function walk(root, cb) {
  const top = root;
  const visit = (dir) => {
    if (!originalFs.existsSync(dir)) return;
    for (const entry of originalFs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = originalFs.statSync(full);
      if (st.isDirectory()) visit(full);
      else cb(path.relative(top, full), full);
    }
  };
  visit(root);
}

async function hydrate(force = false) {
  originalFs.mkdirSync(DATA_DIR, { recursive: true });
  originalFs.mkdirSync(path.join(DATA_DIR, 'dualCore'), { recursive: true });
  if (!store) return;
  try {
    const manifestRaw = await store.get(MANIFEST_KEY, { type: 'text' });
    let manifest = [];
    try { manifest = JSON.parse(manifestRaw || '[]'); } catch { manifest = []; }
    const seen = new Set();
    let n = 0;
    for (const rel of manifest) {
      seen.add(rel);
      const buf = await store.get(rel, { type: 'arrayBuffer' });
      if (buf === null) continue;
      const dest = path.join(DATA_DIR, rel);
      originalFs.mkdirSync(path.dirname(dest), { recursive: true });
      originalFs.writeFileSync(dest, Buffer.from(buf));
      lastKnown.set(rel, fileStat(dest));
      n += 1;
    }
    if (force) {
      walk(DATA_DIR, (rel) => {
        if (!seen.has(rel)) {
          try { originalFs.unlinkSync(path.join(DATA_DIR, rel)); } catch {}
          lastKnown.delete(rel);
        }
      });
    }
    console.log('[playground] hydrated', n, 'files from blobs');
  } catch (err) {
    console.error('[playground] hydrate failed (continuing):', err.message);
  }
}

async function flush() {
  if (!store) return;
  try {
    const changed = [];
    const seen = new Set();
    walk(DATA_DIR, (rel, full) => {
      seen.add(rel);
      const cur = fileStat(full);
      const prev = lastKnown.get(rel);
      if (!prev || prev.mtimeMs !== cur.mtimeMs || prev.size !== cur.size) {
        changed.push(rel);
        lastKnown.set(rel, cur);
      }
    });
    for (const rel of changed) {
      try {
        const buf = originalFs.readFileSync(path.join(DATA_DIR, rel));
        await store.set(rel, buf);
      } catch (err) {
        console.error('[playground] flush skip', rel, err.message);
      }
    }
    const manifest = [...seen].filter((r) => r !== MANIFEST_KEY);
    await store.set(MANIFEST_KEY, JSON.stringify(manifest));
    if (changed.length) console.log('[playground] flushed', changed.length, 'files');
  } catch (err) {
    console.error('[playground] flush failed:', err.message);
  }
}

/** Attach a per-response flush hook to a raw http server. */
function attachFlush(server) {
  server.on('request', (req, res) => {
    res.on('finish', () => { flush().catch(() => {}); });
  });
}

module.exports = { DATA_DIR, SOURCE_ROOT, originalFs, hydrate, flush, attachFlush, store };

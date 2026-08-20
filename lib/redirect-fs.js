'use strict';

/**
 * Scoped filesystem redirect for Netlify Functions.
 *
 * The playground apps were written for a long-lived server with a writable
 * disk, but Netlify Functions have a read-only bundle and a per-instance
 * writable /tmp. This module patches fs so that any path under the app's
 * data / uploads / media dirs (or *.db files) transparently reads and writes
 * through /tmp/playground-data instead:
 *
 *   <zip>/<app>/data/...        →  /tmp/playground-data/<app>/data/...
 *   <zip>/<app>/uploads/...     →  /tmp/playground-data/<app>/uploads/...
 *   <zip>/<app>/media/...       →  /tmp/playground-data/<app>/media/...
 *   <zip>/<app>/public/uploads  →  /tmp/playground-data/<app>/public/uploads
 *   <zip>/<app>/*.db            →  /tmp/playground-data/<app>/*.db
 *   <cwd>/dropapp.db            →  /tmp/playground-data/dropapp.db
 *
 * Reads for files that exist only in the bundle (static public/, views/)
 * pass through untouched. The function wrapper hydrates /tmp from Netlify
 * Blobs before loading the apps and flushes changes back after each request.
 *
 * Locally (no PLAYGROUND_DATA_ROOT) this module is a no-op.
 */

const fs = require('fs');
const path = require('path');

const TMP_ROOT = process.env.PLAYGROUND_DATA_ROOT; // e.g. /tmp/playground-data
const SOURCE_ROOT = process.env.PLAYGROUND_SOURCE_ROOT; // zip root (read-only)

const WRITABLE_DIRS = ['data', 'uploads', 'media', 'public/uploads'];

function isUnder(dir, p) {
  const rel = path.relative(dir, p);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function toTmp(p) {
  if (typeof p !== 'string') return p;
  const abs = path.resolve(p);
  // Not under the source root (or under the tmp root already) → leave alone.
  if (!isUnder(SOURCE_ROOT, abs) || abs.startsWith(TMP_ROOT)) return p;
  const rel = path.relative(SOURCE_ROOT, abs);
  const parts = rel.split(path.sep);

  // <app>/<writable-dir>/... → tmp/<app>/<writable-dir>/...
  // Handles data, uploads, media and the nested public/uploads (drop-your-app).
  if (parts.length >= 2) {
    const dirSeg = parts[1] === 'public' && parts[2] === 'uploads' ? 'public/uploads' : parts[1];
    if (WRITABLE_DIRS.includes(dirSeg)) {
      return path.join(TMP_ROOT, parts[0], ...parts.slice(1));
    }
  }
  // <app>/*.db → tmp/<app>/*.db
  if (parts.length >= 2 && parts[1].endsWith('.db')) {
    return path.join(TMP_ROOT, parts[0], ...parts.slice(1));
  }
  // cwd-relative db like './dropapp.db' → tmp/dropapp.db
  if (parts.length === 1 && parts[0].endsWith('.db')) {
    return path.join(TMP_ROOT, parts[0]);
  }
  return p;
}

if (TMP_ROOT && SOURCE_ROOT) {
  const O = {};
  const SYNC = ['readFileSync', 'writeFileSync', 'existsSync', 'mkdirSync', 'readdirSync',
    'statSync', 'unlinkSync', 'renameSync', 'openSync', 'readSync', 'writeSync', 'closeSync', 'ftruncateSync'];
  const STREAMS = ['createReadStream', 'createWriteStream'];
  for (const fn of SYNC) O[fn] = fs[fn].bind(fs);
  for (const fn of STREAMS) O[fn] = fs[fn].bind(fs);

  fs.readFileSync = (p, ...a) => O.readFileSync(toTmp(p), ...a);
  fs.writeFileSync = (p, ...a) => O.writeFileSync(toTmp(p), ...a);
  fs.existsSync = (p) => O.existsSync(toTmp(p));
  fs.mkdirSync = (p, ...a) => O.mkdirSync(toTmp(p), ...a);
  fs.readdirSync = (p, ...a) => O.readdirSync(toTmp(p), ...a);
  fs.statSync = (p, ...a) => O.statSync(toTmp(p), ...a);
  fs.unlinkSync = (p) => O.unlinkSync(toTmp(p));
  fs.renameSync = (p, q) => O.renameSync(toTmp(p), toTmp(q));
  fs.openSync = (p, ...a) => O.openSync(toTmp(p), ...a);
  fs.readSync = (fd, ...a) => O.readSync(fd, ...a);
  fs.writeSync = (fd, ...a) => O.writeSync(fd, ...a);
  fs.closeSync = (fd) => O.closeSync(fd);
  fs.ftruncateSync = (fd, ...a) => O.ftruncateSync(fd, ...a);
  fs.createReadStream = (p, ...a) => O.createReadStream(toTmp(p), ...a);
  fs.createWriteStream = (p, ...a) => O.createWriteStream(toTmp(p), ...a);

  // Keep a reference for the wrapper (hydrate/flush must use the originals).
  fs.__original = O;
  console.log('[playground] fs redirect active →', TMP_ROOT);
}

module.exports = { toTmp, TMP_ROOT, SOURCE_ROOT };

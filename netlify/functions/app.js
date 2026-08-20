'use strict';

/**
 * Netlify Function hosting the whole Node Apps Playground.
 *
 * netlify.toml rewrites /retroWave/*, /8trax/*, … → /.netlify/functions/app/:splat
 * so every app runs from one Express app (playground/server.js) with the
 * subfolder routing + HTML/JS/JSON rewriting it already provides.
 *
 * Storage + persistence come from lib/storage-overlay.js (fs redirect to a
 * writable tree, hydrated from Netlify Blobs and flushed after every request).
 * Media uploads go to Cloudinary (lib/cloudinary-upload.js).
 *
 * Websockets are NOT supported by Netlify Functions — run the same server on
 * Render (render-server.js) for full real-time support.
 */

const path = require('path');
const serverless = require('serverless-http');

const TMP_ROOT = '/tmp/playground-data';
const SOURCE_ROOT = path.join(__dirname, '..', '..'); // zip root

process.env.PLAYGROUND_DATA_ROOT = TMP_ROOT;
process.env.PLAYGROUND_SOURCE_ROOT = SOURCE_ROOT;
process.env.APP_DATA_ROOT = TMP_ROOT; // for sqlite3 (native I/O, needs a real path)

const overlay = require('../../lib/storage-overlay');
const { originalFs } = overlay;

// ---- Express app (built once per warm instance, after hydrate) ----

let expressHandler = null;
let buildPromise = null;
let initError = null;
let queue = Promise.resolve();

async function ensureReady() {
  if (expressHandler) return;
  if (!buildPromise) {
    buildPromise = (async () => {
      await overlay.hydrate();
      const playground = require('../../server');
      expressHandler = serverless(playground.app);
    })();
  }
  try {
    await buildPromise;
  } catch (err) {
    initError = err;
    buildPromise = null;
    console.error('[playground] init failed (will retry):', err.message);
    throw err;
  }
}

exports.handler = async (event, context) => {
  try {
    await ensureReady();
  } catch {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Playground failed to initialize', message: initError ? initError.message : 'unknown' })
    };
  }

  const run = queue.then(async () => {
    // Refresh from blobs before every request so warm instances never serve a
    // stale snapshot (Netlify keeps multiple warm instances alive).
    await overlay.hydrate(true);
    // Netlify rewrites /<sub>/* → /.netlify/functions/app/*; give Express the
    // original subfolder path.
    const path = event.path.replace(/^\/\.netlify\/functions\/app/, '') || '/';
    const result = await expressHandler({ ...event, path }, context);
    await overlay.flush();
    return result;
  });
  queue = run.catch(() => {});
  return run;
};

// Keep a reference so bundlers don't drop the originalFs usage.
void originalFs;

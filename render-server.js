'use strict';

/**
 * Render entry point — a long-lived, single-port playground server.
 *
 * Unlike Netlify Functions, Render runs a real process, so this gives the
 * apps EVERYTHING: subfolder routing, WebSockets (8trax/trackStars real-time
 * collaboration), Cloudinary uploads, and persistent data (the storage
 * overlay syncs the data dir to Netlify Blobs; set RENDER_DATA_DIR to a
 * mounted Render disk to use local persistent storage instead).
 *
 * Start: `node render-server.js`  (Render: start command = npm start)
 * Env:   PORT (Render sets it), NETLIFY_SITE_ID + NETLIFY_AUTH_TOKEN for
 *        blob persistence, optional RENDER_DATA_DIR for a disk.
 */

const path = require('path');

const DATA_DIR = process.env.RENDER_DATA_DIR || '/tmp/playground-data';
const SOURCE_ROOT = path.join(__dirname);

process.env.PLAYGROUND_DATA_ROOT = DATA_DIR;
process.env.PLAYGROUND_SOURCE_ROOT = SOURCE_ROOT;

const overlay = require('./lib/storage-overlay');

async function main() {
  // Seed the data dir from blobs BEFORE the apps load (their init reads it).
  await overlay.hydrate();

  const { server, mounts } = require('./server');
  overlay.attachFlush(server);

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`\n🚀 Zerric's Node Apps Playground (Render, single port)`);
    console.log(`   http://localhost:${PORT}\n`);
    mounts.forEach((m) => console.log(`   ${m.sub}${m.ioPath ? '  (socket.io ' + m.ioPath + ')' : ''}`));
    console.log('');
  });
}

main().catch((err) => {
  console.error('Render startup failed:', err);
  process.exit(1);
});

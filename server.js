/**
 * Zerric's Node Apps Playground — UNIFIED SINGLE-PORT SERVER.
 *
 * One process, one port. Each app is mounted directly under its subfolder:
 *
 *   /                → hub index (this server)
 *   /retroWave       → retroWave
 *   /8trax           → 8trax            (socket.io at /8trax/socket.io)
 *   /drop-your-app   → drop-your-app
 *   /trackStars      → trackStars       (socket.io at /trackStars/socket.io)
 *   /dualCore        → dualCore
 *
 * The apps were written for the origin root (absolute /api, /uploads, /js …
 * paths), so responses are rewritten on the fly:
 *   - HTML: <base href="/<sub>/"> + src/href/action/url() path prefixes
 *   - JS:   "/api/…"-style literals get the subfolder prefix
 *   - JSON: URL fields like "/uploads/…" get the subfolder prefix
 *   - socket.io client paths are subfolder-scoped per app
 */

const express = require('express');
const http = require('http');

const PORT = process.env.PORT || 5000;

// ---- App mounts ------------------------------------------------------------

const mounts = [
  { sub: '/retroWave', load: () => require('./retroWave/server') },
  { sub: '/8trax', load: () => require('./8trax/server'), io: (m) => m.io, ioPath: '/8trax/socket.io' },
  { sub: '/drop-your-app', load: () => require('./drop-your-app/server') },
  { sub: '/trackStars', load: () => require('./trackStars/server'), io: (m) => m.io, ioPath: '/trackStars/socket.io' },
  { sub: '/dualCore', load: () => require('./dualCore/server') }
];

const app = express();
const server = http.createServer(app);

// ---- Response rewriting ----------------------------------------------------

// Absolute path segments that belong to an app and must be subfolder-prefixed.
const PATH_SEGMENTS = 'api|auth|apps|uploads|data|songs|play|beats|vocals|mixes|forks|tracks';
const BACKTICK = String.fromCharCode(96); // `
const JS_PATH_RE = new RegExp('([\'"' + BACKTICK + '])\\/(?:(' + PATH_SEGMENTS + '))\\/(?!/)', 'g');
const JSON_PATH_RE = new RegExp('"\\/(?:(' + PATH_SEGMENTS + '))\\/', 'g');
const ATTR_RE = /(src|href|action|url\()=["'](\/[^"']*?)["']/g;
const CSS_URL_RE = /url\(\s*['"]?\/([^'"()]+)['"]?\s*\)/g;

function rewriteHtml(body, sub) {
  // 1. Inject a <base> tag so relative references resolve under the subfolder.
  if (body.includes('<head>') && !body.includes('<base')) {
    body = body.replace('<head>', `<head><base href="${sub}/">`);
  }
  // 2. Prefix absolute src/href/action/url(...) paths (skip externals/anchors).
  body = body.replace(ATTR_RE, (match, attr, path) => {
    if (path.startsWith(sub)) return match;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//')) return match;
    if (path.startsWith('mailto:') || path.startsWith('tel:') || path.startsWith('#')) return match;
    return `${attr}="${sub}${path}"`;
  });
  // 3. Prefix CSS url('/...') references.
  body = body.replace(CSS_URL_RE, (match, path) => {
    if (path.startsWith(sub)) return match;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//')) return match;
    return `url("${sub}/${path}")`;
  });
  // 4. Prefix API-style literals inside inline scripts.
  body = body.replace(JS_PATH_RE, (m, q, seg) => `${q}${sub}/${seg}/`);
  return body;
}

function rewriteJs(body, sub) {
  return body.replace(JS_PATH_RE, (m, q, seg) => `${q}${sub}/${seg}/`);
}

function rewriteJson(body, sub) {
  return body.replace(JSON_PATH_RE, (_m, seg) => `"/${sub}/${seg}/`);
}

/** Middleware that buffers and rewrites HTML / JS / JSON responses. */
function responseRewrite(sub) {
  return (req, res, next) => {
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);
    const chunks = [];
    let buffering = false;
    let ended = false;

    const contentType = () => res.get('content-type') || '';
    const shouldBuffer = () => {
      if (res.get('content-encoding')) return false; // leave compressed responses alone
      const ct = contentType();
      return ct.includes('text/html') || ct.includes('javascript') || ct.includes('application/json');
    };

    res.write = (chunk, ...rest) => {
      if (ended) return originalWrite(chunk, ...rest); // after end → pass through
      if (shouldBuffer()) {
        buffering = true;
        chunks.push(Buffer.from(chunk));
        return true;
      }
      return originalWrite(chunk, ...rest);
    };

    res.end = (chunk, ...rest) => {
      // Express-session and other middleware can call res.end() again after the
      // response was already sent; ignore re-entrant calls.
      if (ended) return;
      ended = true;
      if (chunk !== undefined && chunk !== null) chunks.push(Buffer.from(chunk));
      if (buffering || (chunk && shouldBuffer())) {
        const body = Buffer.concat(chunks).toString('utf8');
        const ct = contentType();
        let out = body;
        if (ct.includes('text/html')) out = rewriteHtml(body, sub);
        else if (ct.includes('javascript')) out = rewriteJs(body, sub);
        else if (ct.includes('application/json')) out = rewriteJson(body, sub);
        if (!res.headersSent) {
          try { res.setHeader('Content-Length', Buffer.byteLength(out)); } catch { /* ignore */ }
        }
        return originalEnd(out);
      }
      return originalEnd(chunk, ...rest);
    };

    next();
  };
}

// ---- Mount the apps --------------------------------------------------------

mounts.forEach((m) => {
  const mod = m.load();
  app.use(m.sub, responseRewrite(m.sub), mod.app || mod);
  if (m.io && m.ioPath) {
    // Attach the app's socket.io to the SHARED server on a subfolder path.
    m.io(mod).attach(server, { path: m.ioPath });
  }
});

// ---- Hub index -------------------------------------------------------------

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><title>Zerric's Node Apps Playground</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b0f17; color: #e6ecf7; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
      h1 { font-size: 34px; } h1 .neon { color: #22d3ee; }
      .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; width: min(720px, 92vw); margin-top: 18px; }
      a.app { display: block; background: #121826; border: 1px solid #232c40; border-radius: 12px; padding: 18px; text-decoration: none; color: inherit; }
      a.app:hover { border-color: #22d3ee; }
      a.app b { display: block; font-size: 16px; }
      a.app span { font-size: 13px; color: #8b97ad; }
      .mono { font-family: ui-monospace, Menlo, monospace; font-size: 12px; color: #8b97ad; margin-top: 24px; }
    </style></head>
    <body>
      <h1>🧪 Zerric's <span class="neon">Node Apps</span> Playground</h1>
      <p style="color:#8b97ad">One port. Five apps.</p>
      <div class="links">
        ${mounts.map((m) => {
          const label = m.sub.replace('/', '');
          const desc = {
            retroWave: '🎧 Local music server with sharing, messaging & playlists',
            '8trax': '🎛️ Mobile-friendly DAW collaboration studio',
            'drop-your-app': '📦 App-sharing social community',
            trackStars: '⭐ Collaborative DAW social platform',
            dualCore: '💼 Work Hard · Play Harder — realtor + creative hub'
          }[label] || '';
          return `<a class="app" href="${m.sub}/"><b>${label}</b><span>${desc}</span></a>`;
        }).join('')}
      </div>
      <div class="mono">node server.js → http://localhost:${PORT}</div>
    </body></html>
  `);
});

// ---- Start -----------------------------------------------------------------

// Runs standalone via `npm start`; when required (Netlify function), exports
// the app/server so the wrapper can mount it without listening.
if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`\n🚀 Zerric's Node Apps Playground (single port)`);
    console.log(`   http://localhost:${PORT}\n`);
    mounts.forEach((m) => console.log(`   ${m.sub}${m.ioPath ? '  (socket.io ' + m.ioPath + ')' : ''}`));
    console.log('');
  });
}

module.exports = { app, server, mounts, responseRewrite };

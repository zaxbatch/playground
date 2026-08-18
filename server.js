const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const app = express();
const PORT = process.env.PORT || 5000;

const routes = {
  '/retroWave': 5001,
  '/8trax': 5002,
  '/drop-your-app': 5003,
  '/trackstars': 5004,
  '/dualCore': 5005,
};

app.get('/', (req, res) => {
  res.send(`
    <h1>🧪 Zerric's Node Apps Playground</h1>
    <ul>
      ${Object.keys(routes).map(path => 
        `<li><a href="${path}">${path.replace('/', '')}</a></li>`
      ).join('')}
    </ul>
  `);
});

Object.entries(routes).forEach(([routePath, port]) => {
  app.use(routePath, createProxyMiddleware({
    target: `http://127.0.0.1:${port}`,
    changeOrigin: true,
    ws: true,
    pathRewrite: { [`^${routePath}`]: '' },
    selfHandleResponse: true,
    onProxyReq: (proxyReq, req, res) => {
      proxyReq.setHeader('X-Original-Path', routePath);
    },
    onProxyRes: (proxyRes, req, res) => {
      const contentType = proxyRes.headers['content-type'] || '';
      const isHtml = contentType.includes('text/html');
      const isJson = contentType.includes('application/json');

      // Pass through non‑HTML responses
      if (!isHtml || isJson) {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
        return;
      }

      // Buffer the response
      const chunks = [];
      proxyRes.on('data', chunk => chunks.push(chunk));
      proxyRes.on('end', () => {
        let body = Buffer.concat(chunks).toString('utf8');

        // 1. Inject <base> tag (for relative paths)
        const baseTag = `<base href="${routePath}/">`;
        if (body.includes('<head>') && !body.includes('<base')) {
          body = body.replace('<head>', `<head>${baseTag}`);
        }

        // 2. Rewrite absolute paths: src="/..." → src="/retroWave/..."
        //    Also handle href="/..." and url('/...')
        const prefix = routePath; // e.g., '/retroWave'
        // Avoid rewriting external URLs (starting with http://, https://, //)
        // Only rewrite paths that start with a single slash and are not already prefixed
        const regex = /(src|href|action|url\()=["'](\/[^"']*?)["']/g;
        body = body.replace(regex, (match, attr, path) => {
          // Skip if it's already prefixed with our routePath
          if (path.startsWith(prefix)) return match;
          // Skip external URLs
          if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//')) return match;
          // Skip mailto:, tel:, etc.
          if (path.startsWith('mailto:') || path.startsWith('tel:')) return match;
          // Rewrite
          return `${attr}="${prefix}${path}"`;
        });

        // Also rewrite CSS url('/...') inside style tags or inline styles
        // This is more complex – we'll do a simple replacement for url('/')
        body = body.replace(/url\(\s*['"]?\/([^'"()]+)['"]?\s*\)/g, (match, path) => {
          if (path.startsWith(prefix)) return match;
          if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//')) return match;
          return `url("${prefix}/${path}")`;
        });

        // Send the modified response
        res.writeHead(proxyRes.statusCode, {
          ...proxyRes.headers,
          'content-length': Buffer.byteLength(body),
        });
        res.end(body);
      });

      proxyRes.on('error', err => {
        console.error('Proxy response error:', err);
        res.status(500).send('Proxy error');
      });
    },
  }));
});

app.listen(PORT, () => {
  console.log(`🚀 Router on port ${PORT}`);
  Object.entries(routes).forEach(([path, port]) => {
    console.log(`  🌐 ${path} → http://127.0.0.1:${port}`);
  });
});
'use strict';

/**
 * Cloudinary-backed multer storage for the playground apps.
 *
 * Uploads (audio/beats/mixes) go straight to Cloudinary on the server, so
 * Netlify's read-only/ephemeral filesystem never matters for media. Each
 * multer file's `filename`/`path` become the Cloudinary secure URL, and the
 * apps store/serve that URL — the same shape as a local filename, so the
 * app logic keeps working.
 *
 * Credentials default to the Z Dot LLC Cloudinary account (override via
 * CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET env).
 */

const crypto = require('crypto');

const CLOUDINARY = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME || 'r6natkse',
  apiKey: process.env.CLOUDINARY_API_KEY || '662123844412483',
  apiSecret: process.env.CLOUDINARY_API_SECRET || 'UJh4kBlNk8OD3M34kAi9U216I6Y'
};

const isUrl = (v) => typeof v === 'string' && /^https?:\/\//.test(v);

async function uploadBuffer(buffer, { folder, resourceType = 'video', filename }) {
  const timestamp = Math.round(Date.now() / 1000);
  const params = { timestamp, folder };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + CLOUDINARY.apiSecret;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([buffer]), filename || 'upload.bin');
  form.append('api_key', CLOUDINARY.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  form.append('folder', folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/${resourceType}/upload`, {
    method: 'POST',
    body: form
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.secure_url) {
    throw new Error((data && data.error && data.error.message) || `Cloudinary upload failed (${res.status})`);
  }
  return data.secure_url;
}

/** multer storage engine — mimics diskStorage's filename/path with the URL. */
function cloudinaryStorage({ folder, resourceType = 'video' }) {
  return {
    _handleFile(req, file, cb) {
      const chunks = [];
      file.stream.on('data', (c) => chunks.push(c));
      file.stream.on('end', async () => {
        try {
          const url = await uploadBuffer(Buffer.concat(chunks), {
            folder,
            resourceType,
            filename: file.originalname || 'upload.bin'
          });
          cb(null, { filename: url, path: url, url });
        } catch (err) {
          cb(err);
        }
      });
      file.stream.on('error', (e) => cb(e));
    },
    _removeFile(req, file, cb) {
      cb(null);
    }
  };
}

module.exports = { cloudinaryStorage, uploadBuffer, isUrl, CLOUDINARY };

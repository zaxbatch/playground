const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// File upload configurations
const musicStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../media/music'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const ebookStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../media/ebooks'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const appStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../media/webapps'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const uploadMusic = multer({ storage: musicStorage });
const uploadEbook = multer({ storage: ebookStorage });
const uploadApp = multer({ storage: appStorage });

// Helper function to check if file exists and get info
function getFileInfo(filename, type) {
  let filePath;
  if (type === 'music') {
    filePath = path.join(__dirname, '../media/music', filename);
  } else if (type === 'ebook') {
    filePath = path.join(__dirname, '../media/ebooks', filename);
  } else if (type === 'app') {
    filePath = path.join(__dirname, '../media/webapps', filename);
  } else {
    return { exists: false, size: 0 };
  }
  
  try {
    const stats = fs.statSync(filePath);
    return {
      exists: true,
      size: stats.size,
      modified: stats.mtime
    };
  } catch (err) {
    return { exists: false, size: 0 };
  }
}

// ============ MUSIC ROUTES ============
router.post('/music/upload', authenticateToken, uploadMusic.single('track'), async (req, res) => {
  const { title, artist } = req.body;
  try {
    const result = await db.runAsync(
      'INSERT INTO music_tracks (user_id, title, artist, filename, file_path) VALUES (?, ?, ?, ?, ?)',
      req.user.id, title, artist, req.file.filename, '/music/' + req.file.filename
    );
    res.json({ id: result.lastID, message: 'Track uploaded!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/music', authenticateToken, async (req, res) => {
  try {
    const tracks = await db.allAsync(
      'SELECT * FROM music_tracks WHERE user_id = ? ORDER BY uploaded_at DESC',
      req.user.id
    );
    const enrichedTracks = tracks.map(track => {
      const fileInfo = getFileInfo(track.filename, 'music');
      return {
        id: track.id,
        title: track.title,
        artist: track.artist,
        filename: track.filename,
        file_path: track.file_path,
        uploaded_at: track.uploaded_at,
        exists: fileInfo.exists,
        size: fileInfo.size
      };
    });
    res.json(enrichedTracks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/music/:id', authenticateToken, async (req, res) => {
  try {
    const track = await db.getAsync(
      'SELECT * FROM music_tracks WHERE id = ? AND user_id = ?',
      req.params.id, req.user.id
    );
    if (!track) return res.status(404).json({ error: 'Track not found' });
    const filePath = path.join(__dirname, '../media/music', track.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await db.runAsync('DELETE FROM music_tracks WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ message: 'Track deleted!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ EBOOK ROUTES ============
router.post('/ebooks/upload', authenticateToken, uploadEbook.single('ebook'), async (req, res) => {
  const { title, author } = req.body;
  try {
    const result = await db.runAsync(
      'INSERT INTO ebooks (user_id, title, author, filename, file_path) VALUES (?, ?, ?, ?, ?)',
      req.user.id, title, author, req.file.filename, '/ebooks/' + req.file.filename
    );
    res.json({ id: result.lastID, message: 'Ebook added!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/ebooks', authenticateToken, async (req, res) => {
  try {
    const ebooks = await db.allAsync(
      'SELECT * FROM ebooks WHERE user_id = ? ORDER BY uploaded_at DESC',
      req.user.id
    );
    const enrichedEbooks = ebooks.map(ebook => {
      const fileInfo = getFileInfo(ebook.filename, 'ebook');
      return {
        id: ebook.id,
        title: ebook.title,
        author: ebook.author,
        filename: ebook.filename,
        file_path: ebook.file_path,
        uploaded_at: ebook.uploaded_at,
        exists: fileInfo.exists,
        size: fileInfo.size
      };
    });
    res.json(enrichedEbooks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/ebooks/:id', authenticateToken, async (req, res) => {
  try {
    const ebook = await db.getAsync(
      'SELECT * FROM ebooks WHERE id = ? AND user_id = ?',
      req.params.id, req.user.id
    );
    if (!ebook) return res.status(404).json({ error: 'Ebook not found' });
    const filePath = path.join(__dirname, '../media/ebooks', ebook.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await db.runAsync('DELETE FROM ebooks WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ message: 'Ebook deleted!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ WEB APPS ROUTES ============
router.post('/apps/upload', authenticateToken, uploadApp.single('app'), async (req, res) => {
  const { name, description } = req.body;
  try {
    const result = await db.runAsync(
      'INSERT INTO web_apps (user_id, name, description, filename, file_path) VALUES (?, ?, ?, ?, ?)',
      req.user.id, name, description || '', req.file.filename, '/webapps/' + req.file.filename
    );
    res.json({ id: result.lastID, message: 'App uploaded!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/apps', authenticateToken, async (req, res) => {
  try {
    const apps = await db.allAsync(
      'SELECT * FROM web_apps WHERE user_id = ? ORDER BY created_at DESC',
      req.user.id
    );
    const enrichedApps = apps.map(app => {
      const fileInfo = getFileInfo(app.filename, 'app');
      return {
        id: app.id,
        name: app.name,
        description: app.description,
        filename: app.filename,
        file_path: app.file_path,
        created_at: app.created_at,
        exists: fileInfo.exists,
        size: fileInfo.size
      };
    });
    res.json(enrichedApps);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/apps/:id', authenticateToken, async (req, res) => {
  try {
    const app = await db.getAsync(
      'SELECT * FROM web_apps WHERE id = ? AND user_id = ?',
      req.params.id, req.user.id
    );
    if (!app) return res.status(404).json({ error: 'App not found' });
    const filePath = path.join(__dirname, '../media/webapps', app.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await db.runAsync('DELETE FROM web_apps WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
    res.json({ message: 'App deleted!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/apps/:id', authenticateToken, async (req, res) => {
  const { name, description } = req.body;
  try {
    await db.runAsync(
      'UPDATE web_apps SET name = ?, description = ? WHERE id = ? AND user_id = ?',
      name, description, req.params.id, req.user.id
    );
    res.json({ message: 'App updated!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/apps/view/:id', authenticateToken, async (req, res) => {
  try {
    const app = await db.getAsync(
      'SELECT * FROM web_apps WHERE id = ? AND user_id = ?',
      req.params.id, req.user.id
    );
    if (!app) return res.status(404).json({ error: 'App not found' });
    const appUrl = `/webapps/${app.filename}`;
    res.redirect(`/app-viewer.html?url=${encodeURIComponent(appUrl)}`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sync endpoint - force resync library with filesystem
router.post('/sync', authenticateToken, async (req, res) => {
  const musicDir = path.join(__dirname, '../media/music');
  const ebookDir = path.join(__dirname, '../media/ebooks');
  const appDir = path.join(__dirname, '../media/webapps');
  
  try {
    if (fs.existsSync(musicDir)) {
      const musicFiles = fs.readdirSync(musicDir);
      const dbMusic = await db.allAsync('SELECT filename FROM music_tracks WHERE user_id = ?', req.user.id);
      for (const dbFile of dbMusic) {
        if (!musicFiles.includes(dbFile.filename)) {
          await db.runAsync('DELETE FROM music_tracks WHERE filename = ? AND user_id = ?', dbFile.filename, req.user.id);
        }
      }
    }
    if (fs.existsSync(ebookDir)) {
      const ebookFiles = fs.readdirSync(ebookDir);
      const dbEbooks = await db.allAsync('SELECT filename FROM ebooks WHERE user_id = ?', req.user.id);
      for (const dbFile of dbEbooks) {
        if (!ebookFiles.includes(dbFile.filename)) {
          await db.runAsync('DELETE FROM ebooks WHERE filename = ? AND user_id = ?', dbFile.filename, req.user.id);
        }
      }
    }
    if (fs.existsSync(appDir)) {
      const appFiles = fs.readdirSync(appDir);
      const dbApps = await db.allAsync('SELECT filename FROM web_apps WHERE user_id = ?', req.user.id);
      for (const dbFile of dbApps) {
        if (!appFiles.includes(dbFile.filename)) {
          await db.runAsync('DELETE FROM web_apps WHERE filename = ? AND user_id = ?', dbFile.filename, req.user.id);
        }
      }
    }
    res.json({ message: 'Library synced successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
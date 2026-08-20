const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5001;

// ---------- Directories ----------
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const SINGLES_DIR = path.join(UPLOAD_DIR, 'singles');
const ALBUMS_DIR = path.join(UPLOAD_DIR, 'albums');

[ DATA_DIR, UPLOAD_DIR, SINGLES_DIR, ALBUMS_DIR ].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ---------- JSON helpers ----------
const readJSON = (file) => {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')); } 
  catch { return []; }
};
const writeJSON = (file, data) => {
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
};

const getUsers = () => readJSON('users.json');
const setUsers = (u) => writeJSON('users.json', u);
const getSongs = () => readJSON('songs.json');
const setSongs = (s) => writeJSON('songs.json', s);
const getPlaylists = () => readJSON('playlists.json');
const setPlaylists = (p) => writeJSON('playlists.json', p);
const getMessages = () => readJSON('messages.json');
const setMessages = (m) => writeJSON('messages.json', m);
const getResetTokens = () => readJSON('resetTokens.json');
const setResetTokens = (t) => writeJSON('resetTokens.json', t);

const findUser = (id) => getUsers().find(u => u.id === id);
const findUserByUsername = (username) => getUsers().find(u => u.username.toLowerCase() === username.toLowerCase());
const findSong = (id) => getSongs().find(s => s.id === id);
const findPlaylist = (id) => getPlaylists().find(p => p.id === id);
const getPlaylistsForUser = (userId) => {
  const all = getPlaylists();
  return all.filter(p => p.createdBy === userId || (p.sharedWith && p.sharedWith.includes(userId)));
};

// ---------- Middleware ----------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(session({
  secret: 'retrowave-secret-key-change-this',
  name: 'retrowave.sid',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
  next();
};

// ---------- File upload (Cloudinary-backed) ----------
const { cloudinaryStorage } = require('../lib/cloudinary-upload');
const storage = cloudinaryStorage({ folder: 'retrowave' });
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/wav', 'audio/flac', 'audio/ogg', 'audio/aac', 'audio/m4a'];
    cb(null, allowed.includes(file.mimetype));
  }
});

// ---------- Auth ----------
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const users = getUsers();
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    if (email && users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = {
      id: uuidv4(),
      username,
      password: hashed,
      email: email || '',
      createdAt: new Date().toISOString()
    };
    users.push(user);
    setUsers(users);
    req.session.userId = user.id;
    res.json({ success: true, user: { id: user.id, username: user.username, email: user.email } });
  } catch (e) {
    console.error('Register error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = findUserByUsername(username);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    req.session.userId = user.id;
    res.json({ success: true, user: { id: user.id, username: user.username, email: user.email } });
  } catch (e) {
    console.error('Login error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.post('/api/auth/reset-request', async (req, res) => {
  try {
    const { email } = req.body;
    const users = getUsers();
    const user = users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());
    if (!user) return res.status(404).json({ error: 'Email not found' });
    const token = uuidv4();
    const tokens = getResetTokens();
    tokens.push({ token, userId: user.id, expires: Date.now() + 3600000 });
    setResetTokens(tokens);
    res.json({ success: true, token });
  } catch (e) {
    console.error('Reset request error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const tokens = getResetTokens();
    const entry = tokens.find(t => t.token === token && t.expires > Date.now());
    if (!entry) return res.status(400).json({ error: 'Invalid or expired token' });
    const users = getUsers();
    const user = users.find(u => u.id === entry.userId);
    if (!user) return res.status(400).json({ error: 'User not found' });
    user.password = await bcrypt.hash(newPassword, 10);
    setUsers(users);
    setResetTokens(tokens.filter(t => t.token !== token));
    res.json({ success: true });
  } catch (e) {
    console.error('Reset password error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- Me (get current user) ----------
app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
  const user = findUser(req.session.userId);
  if (!user) return res.status(401).json({ error: 'User not found' });
  res.json({ id: user.id, username: user.username, email: user.email, createdAt: user.createdAt });
});

// ---------- Users ----------
app.get('/api/users', requireAuth, (req, res) => {
  const users = getUsers().map(u => ({ id: u.id, username: u.username, email: u.email, createdAt: u.createdAt }));
  res.json(users);
});

app.get('/api/users/:id', requireAuth, (req, res) => {
  const user = findUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, username: user.username, email: user.email, createdAt: user.createdAt });
});

// ---------- Songs ----------
app.post('/api/songs', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const { title, artist, album, genre, year } = req.body;
    const song = {
      id: uuidv4(),
      title: title || path.basename(req.file.originalname, path.extname(req.file.originalname)),
      artist: artist || 'Unknown Artist',
      album: album || 'Unknown Album',
      genre: genre || 'Unknown',
      year: year || '',
      filename: req.file.filename,
      path: req.file.path,
      type: req.body.type || 'single',
      uploadedBy: req.session.userId,
      uploadedAt: new Date().toISOString()
    };
    const songs = getSongs();
    songs.push(song);
    setSongs(songs);
    res.json({ success: true, song });
  } catch (e) {
    console.error('Upload single error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/songs/album', requireAuth, upload.array('files', 20), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No files uploaded' });
    const { album: albumName, artist } = req.body;
    const songs = getSongs();
    const newSongs = req.files.map(file => {
      const song = {
        id: uuidv4(),
        title: path.basename(file.originalname, path.extname(file.originalname)),
        artist: artist || 'Unknown Artist',
        album: albumName || 'Unknown Album',
        genre: req.body.genre || 'Unknown',
        year: req.body.year || '',
        filename: file.filename,
        path: file.path,
        type: 'album',
        uploadedBy: req.session.userId,
        uploadedAt: new Date().toISOString()
      };
      songs.push(song);
      return song;
    });
    setSongs(songs);

    // Auto-create playlist for album
    if (newSongs.length > 0) {
      const playlistName = albumName || 'Album ' + new Date().toISOString().slice(0, 10);
      const pl = {
        id: uuidv4(),
        name: `📀 ${playlistName}`,
        songIds: newSongs.map(s => s.id),
        createdBy: req.session.userId,
        sharedWith: [],
        shared: false,
        shareToken: null,
        createdAt: new Date().toISOString()
      };
      const pls = getPlaylists();
      pls.push(pl);
      setPlaylists(pls);
    }

    res.json({ success: true, songs: newSongs });
  } catch (e) {
    console.error('Upload album error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/songs', requireAuth, (req, res) => {
  const songs = getSongs().map(s => {
    const uploader = findUser(s.uploadedBy);
    return { ...s, uploader: uploader ? { id: uploader.id, username: uploader.username } : null };
  });
  res.json(songs);
});

app.delete('/api/songs/:id', requireAuth, (req, res) => {
  try {
    const songs = getSongs();
    const idx = songs.findIndex(s => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Song not found' });
    const song = songs[idx];
    if (song.uploadedBy !== req.session.userId) return res.status(403).json({ error: 'Not your song' });
    try { fs.unlinkSync(song.path); } catch(e) {}
    songs.splice(idx, 1);
    setSongs(songs);
    const pls = getPlaylists();
    pls.forEach(p => { p.songIds = p.songIds.filter(id => id !== song.id); });
    setPlaylists(pls);
    res.json({ success: true });
  } catch (e) {
    console.error('Delete song error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/songs/:id/stream', (req, res) => {
  const song = findSong(req.params.id);
  if (!song) return res.status(404).json({ error: 'Song not found' });
  if (/^https?:\/\//.test(song.path)) return res.redirect(song.path);
  if (!fs.existsSync(song.path)) return res.status(404).json({ error: 'File missing' });
  res.sendFile(path.resolve(song.path));
});

// ---------- Playlists ----------
app.get('/api/playlists', requireAuth, (req, res) => {
  const pls = getPlaylistsForUser(req.session.userId);
  res.json(pls);
});

app.post('/api/playlists', requireAuth, (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const pl = {
      id: uuidv4(),
      name,
      songIds: [],
      createdBy: req.session.userId,
      sharedWith: [],
      shared: false,
      shareToken: null,
      createdAt: new Date().toISOString()
    };
    const pls = getPlaylists();
    pls.push(pl);
    setPlaylists(pls);
    res.json({ success: true, playlist: pl });
  } catch (e) {
    console.error('Create playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/playlists/:id', requireAuth, (req, res) => {
  try {
    const pls = getPlaylists();
    const idx = pls.findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Playlist not found' });
    if (pls[idx].createdBy !== req.session.userId) return res.status(403).json({ error: 'Not your playlist' });
    pls.splice(idx, 1);
    setPlaylists(pls);
    res.json({ success: true });
  } catch (e) {
    console.error('Delete playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/playlists/:id', requireAuth, (req, res) => {
  const pl = findPlaylist(req.params.id);
  if (!pl) return res.status(404).json({ error: 'Playlist not found' });
  if (pl.createdBy !== req.session.userId && !pl.sharedWith.includes(req.session.userId)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const songs = pl.songIds.map(id => findSong(id)).filter(Boolean);
  res.json({ ...pl, songs });
});

app.post('/api/playlists/:id/songs', requireAuth, (req, res) => {
  try {
    const { songId } = req.body;
    const pl = findPlaylist(req.params.id);
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (pl.createdBy !== req.session.userId) return res.status(403).json({ error: 'Not your playlist' });
    if (pl.songIds.includes(songId)) return res.status(400).json({ error: 'Song already in playlist' });
    pl.songIds.push(songId);
    setPlaylists(getPlaylists());
    res.json({ success: true });
  } catch (e) {
    console.error('Add song to playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/playlists/:id/songs/:songId', requireAuth, (req, res) => {
  try {
    const pl = findPlaylist(req.params.id);
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (pl.createdBy !== req.session.userId) return res.status(403).json({ error: 'Not your playlist' });
    pl.songIds = pl.songIds.filter(id => id !== req.params.songId);
    setPlaylists(getPlaylists());
    res.json({ success: true });
  } catch (e) {
    console.error('Remove song from playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/playlists/:id/share', requireAuth, (req, res) => {
  try {
    const { username } = req.body;
    const pl = findPlaylist(req.params.id);
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (pl.createdBy !== req.session.userId) return res.status(403).json({ error: 'Not your playlist' });
    const user = findUserByUsername(username);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!pl.sharedWith.includes(user.id)) {
      pl.sharedWith.push(user.id);
      pl.shared = true;
      setPlaylists(getPlaylists());
    }
    res.json({ success: true });
  } catch (e) {
    console.error('Share playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/playlists/:id/share/:userId', requireAuth, (req, res) => {
  try {
    const pl = findPlaylist(req.params.id);
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (pl.createdBy !== req.session.userId) return res.status(403).json({ error: 'Not your playlist' });
    pl.sharedWith = pl.sharedWith.filter(id => id !== req.params.userId);
    if (pl.sharedWith.length === 0) pl.shared = false;
    setPlaylists(getPlaylists());
    res.json({ success: true });
  } catch (e) {
    console.error('Unshare playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/playlists/random', requireAuth, (req, res) => {
  try {
    const { mode, param } = req.body;
    let pool = getSongs();
    if (mode === 'genre' && param) pool = pool.filter(s => s.genre.toLowerCase().includes(param.toLowerCase()));
    else if (mode === 'artist' && param) pool = pool.filter(s => s.artist.toLowerCase().includes(param.toLowerCase()));
    else if (mode === 'era' && param) pool = pool.filter(s => s.year && s.year.includes(param));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const selected = pool.slice(0, 20);
    const pl = {
      id: uuidv4(),
      name: `🎲 Random ${param || 'Mix'}`,
      songIds: selected.map(s => s.id),
      createdBy: req.session.userId,
      sharedWith: [],
      shared: false,
      shareToken: null,
      createdAt: new Date().toISOString()
    };
    const pls = getPlaylists();
    pls.push(pl);
    setPlaylists(pls);
    res.json({ success: true, playlist: pl });
  } catch (e) {
    console.error('Random playlist error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- Messages ----------
app.get('/api/messages', requireAuth, (req, res) => {
  const msgs = getMessages().filter(m => m.to === req.session.userId || m.from === req.session.userId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const enriched = msgs.map(m => {
    const from = findUser(m.from);
    const to = findUser(m.to);
    return { ...m, fromUser: from ? { id: from.id, username: from.username } : null,
      toUser: to ? { id: to.id, username: to.username } : null };
  });
  res.json(enriched);
});

app.post('/api/messages', requireAuth, (req, res) => {
  try {
    const { to, subject, content } = req.body;
    if (!to || !content) return res.status(400).json({ error: 'Recipient and content required' });
    const recipient = findUserByUsername(to);
    if (!recipient) return res.status(404).json({ error: 'User not found' });
    if (recipient.id === req.session.userId) return res.status(400).json({ error: 'Cannot message yourself' });
    const msg = {
      id: uuidv4(),
      from: req.session.userId,
      to: recipient.id,
      subject: subject || '(no subject)',
      content,
      timestamp: new Date().toISOString(),
      read: false
    };
    const msgs = getMessages();
    msgs.push(msg);
    setMessages(msgs);
    res.json({ success: true, message: msg });
  } catch (e) {
    console.error('Send message error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/messages/:id/read', requireAuth, (req, res) => {
  try {
    const msgs = getMessages();
    const msg = msgs.find(m => m.id === req.params.id);
    if (!msg) return res.status(404).json({ error: 'Message not found' });
    if (msg.to !== req.session.userId) return res.status(403).json({ error: 'Not your message' });
    msg.read = true;
    setMessages(msgs);
    res.json({ success: true });
  } catch (e) {
    console.error('Mark read error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/messages/:id', requireAuth, (req, res) => {
  try {
    const msgs = getMessages();
    const idx = msgs.findIndex(m => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Message not found' });
    const msg = msgs[idx];
    if (msg.from !== req.session.userId && msg.to !== req.session.userId) {
      return res.status(403).json({ error: 'Not your message' });
    }
    msgs.splice(idx, 1);
    setMessages(msgs);
    res.json({ success: true });
  } catch (e) {
    console.error('Delete message error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- Search ----------
app.get('/api/search', requireAuth, (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (!q) return res.json({ users: [], songs: [], playlists: [] });
  const users = getUsers().filter(u => u.username.toLowerCase().includes(q)).map(u => ({ id: u.id, username: u.username }));
  const songs = getSongs().filter(s => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q) || s.album.toLowerCase().includes(q));
  const playlists = getPlaylistsForUser(req.session.userId).filter(p => p.name.toLowerCase().includes(q));
  res.json({ users, songs, playlists });
});

// ---------- Serve frontend ----------
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------- Start ----------
// Runs standalone when executed directly; exports the app so the unified
// playground server can mount it at /retroWave on a single port.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 RetroWave running on http://localhost:${PORT}`);
    console.log(`📁 Data: ${DATA_DIR}`);
    console.log(`📤 Uploads: ${UPLOAD_DIR}`);
  });
}

module.exports = app;
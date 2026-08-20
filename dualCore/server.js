require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const path = require('path');
const fs = require('fs');
const morgan = require('morgan');
const cors = require('cors');

// Import routes
const authRoutes = require('./routes/authRoutes');
const workRoutes = require('./routes/workRoutes');
const playRoutes = require('./routes/playRoutes');

const app = express();
const PORT = process.env.PORT || 5005;

// Middleware
app.use(morgan('dev'));
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Static media files
app.use('/music', express.static(path.join(__dirname, 'media/music')));
app.use('/ebooks', express.static(path.join(__dirname, 'media/ebooks')));
app.use('/webapps', express.static(path.join(__dirname, 'media/webapps')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/work', workRoutes);
app.use('/api/play', playRoutes);

// Frontend
app.get('*', function(req, res) {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Create necessary folders
const folders = ['media/music', 'media/ebooks', 'media/webapps', 'public', 'uploads'];
for (let i = 0; i < folders.length; i++) {
  const fullPath = path.join(__dirname, folders[i]);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
}

// Initialize database
require('./config/database');

// Runs standalone when executed directly; exports the app so the unified
// playground server can mount it at /dualCore on a single port.
if (require.main === module) {
  app.listen(PORT, function() {
    console.log('');
    console.log('✨🚀 DUALCORE-DOMAIN v3.0 🚀✨');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🌐 http://localhost:' + PORT);
    console.log('📁 Structure: MVC Architecture');
    console.log('💼 Work Hard | 🎸 Play Harder');
    console.log('');
  });
}

module.exports = app;
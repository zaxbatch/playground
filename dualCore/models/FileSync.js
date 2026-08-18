const db = require('../config/database');
const fs = require('fs');
const path = require('path');

class FileSync {
  // Sync music library with filesystem
  static syncMusicLibrary(userId) {
    const musicDir = path.join(__dirname, '../media/music');
    if (!fs.existsSync(musicDir)) return [];
    
    const files = fs.readdirSync(musicDir);
    const musicFiles = files.filter(f => f.match(/\.(mp3|wav|flac|m4a|ogg)$/i));
    
    // Get current tracks from DB
    const stmt = db.prepare("SELECT filename FROM music_tracks WHERE user_id = ?");
    const dbFiles = stmt.all(userId).map(row => row.filename);
    
    // Find missing files (in DB but not on disk)
    const missingFiles = dbFiles.filter(f => !musicFiles.includes(f));
    
    // Delete missing files from DB
    if (missingFiles.length > 0) {
      const deleteStmt = db.prepare("DELETE FROM music_tracks WHERE filename = ? AND user_id = ?");
      for (const file of missingFiles) {
        deleteStmt.run(file, userId);
      }
      console.log(`[Sync] Removed ${missingFiles.length} missing music files from database`);
    }
    
    return musicFiles;
  }
  
  // Sync ebook library with filesystem
  static syncEbookLibrary(userId) {
    const ebookDir = path.join(__dirname, '../media/ebooks');
    if (!fs.existsSync(ebookDir)) return [];
    
    const files = fs.readdirSync(ebookDir);
    const ebookFiles = files.filter(f => f.match(/\.(pdf|epub|mobi|azw3)$/i));
    
    // Get current ebooks from DB
    const stmt = db.prepare("SELECT filename FROM ebooks WHERE user_id = ?");
    const dbFiles = stmt.all(userId).map(row => row.filename);
    
    // Find missing files (in DB but not on disk)
    const missingFiles = dbFiles.filter(f => !ebookFiles.includes(f));
    
    // Delete missing files from DB
    if (missingFiles.length > 0) {
      const deleteStmt = db.prepare("DELETE FROM ebooks WHERE filename = ? AND user_id = ?");
      for (const file of missingFiles) {
        deleteStmt.run(file, userId);
      }
      console.log(`[Sync] Removed ${missingFiles.length} missing ebook files from database`);
    }
    
    return ebookFiles;
  }
  
  // Get file info from filesystem
  static getFileInfo(filename, type) {
    const dir = type === 'music' ? '../media/music' : '../media/ebooks';
    const filePath = path.join(__dirname, dir, filename);
    
    if (!fs.existsSync(filePath)) return null;
    
    const stats = fs.statSync(filePath);
    return {
      filename: filename,
      size: stats.size,
      modified: stats.mtime,
      path: `/${type}/${filename}`
    };
  }
}

module.exports = FileSync;
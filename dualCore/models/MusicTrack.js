const db = require('../config/database');

class MusicTrack {
  static create(userId, title, artist, filename, filePath) {
    const stmt = db.prepare(`
      INSERT INTO music_tracks (user_id, title, artist, filename, file_path) 
      VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(userId, title, artist, filename, filePath);
    return { id: info.lastInsertRowid, title, artist, file_path: filePath };
  }
  
  static findAllByUser(userId, sortBy = 'uploaded_at', order = 'DESC') {
    const allowedSortFields = ['title', 'artist', 'uploaded_at', 'filename'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'uploaded_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    
    const stmt = db.prepare(`
      SELECT * FROM music_tracks 
      WHERE user_id = ? 
      ORDER BY ${sortField} ${sortOrder}
    `);
    return stmt.all(userId);
  }
  
  static findById(id, userId) {
    const stmt = db.prepare("SELECT * FROM music_tracks WHERE id = ? AND user_id = ?");
    return stmt.get(id, userId);
  }
  
  static delete(id, userId) {
    const stmt = db.prepare("DELETE FROM music_tracks WHERE id = ? AND user_id = ?");
    return stmt.run(id, userId);
  }
}

module.exports = MusicTrack;
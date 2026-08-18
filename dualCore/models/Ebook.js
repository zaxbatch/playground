const db = require('../config/database');

class Ebook {
  static create(userId, title, author, filename, filePath) {
    const stmt = db.prepare(`
      INSERT INTO ebooks (user_id, title, author, filename, file_path) 
      VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(userId, title, author, filename, filePath);
    return { id: info.lastInsertRowid, title, author, file_path: filePath };
  }
  
  static findAllByUser(userId, sortBy = 'uploaded_at', order = 'DESC') {
    const allowedSortFields = ['title', 'author', 'uploaded_at', 'filename'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'uploaded_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    
    const stmt = db.prepare(`
      SELECT * FROM ebooks 
      WHERE user_id = ? 
      ORDER BY ${sortField} ${sortOrder}
    `);
    return stmt.all(userId);
  }
  
  static findById(id, userId) {
    const stmt = db.prepare("SELECT * FROM ebooks WHERE id = ? AND user_id = ?");
    return stmt.get(id, userId);
  }
  
  static delete(id, userId) {
    const stmt = db.prepare("DELETE FROM ebooks WHERE id = ? AND user_id = ?");
    return stmt.run(id, userId);
  }
}

module.exports = Ebook;
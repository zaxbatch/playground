const db = require('../config/database');
const fs = require('fs');
const path = require('path');

class WebApp {
  static create(userId, name, description, filename, filePath) {
    const stmt = db.prepare(`
      INSERT INTO web_apps (user_id, name, description, filename, file_path) 
      VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(userId, name, description, filename, filePath);
    return { id: info.lastInsertRowid, name, description, file_path: filePath };
  }
  
  static findAllByUser(userId, sortBy = 'created_at', order = 'DESC') {
    const allowedSortFields = ['name', 'created_at', 'filename'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    
    const stmt = db.prepare(`
      SELECT * FROM web_apps 
      WHERE user_id = ? 
      ORDER BY ${sortField} ${sortOrder}
    `);
    return stmt.all(userId);
  }
  
  static findById(id, userId) {
    const stmt = db.prepare("SELECT * FROM web_apps WHERE id = ? AND user_id = ?");
    return stmt.get(id, userId);
  }
  
  static delete(id, userId) {
    const stmt = db.prepare("DELETE FROM web_apps WHERE id = ? AND user_id = ?");
    return stmt.run(id, userId);
  }
  
  static update(id, userId, name, description) {
    const stmt = db.prepare("UPDATE web_apps SET name = ?, description = ? WHERE id = ? AND user_id = ?");
    return stmt.run(name, description, id, userId);
  }
}

module.exports = WebApp;
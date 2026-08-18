const db = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
  static create(username, email, password) {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const stmt = db.prepare("INSERT INTO users (username, email, password) VALUES (?, ?, ?)");
    const info = stmt.run(username, email, hashedPassword);
    return { id: info.lastInsertRowid, username, email };
  }
  
  static findByUsernameOrEmail(usernameOrEmail) {
    const stmt = db.prepare("SELECT * FROM users WHERE username = ? OR email = ?");
    return stmt.get(usernameOrEmail, usernameOrEmail);
  }
  
  static findById(id) {
    const stmt = db.prepare("SELECT id, username, email, created_at FROM users WHERE id = ?");
    return stmt.get(id);
  }
}

module.exports = User;
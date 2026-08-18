const db = require('../config/database');

class Lead {
  static create(userId, data) {
    const { name, email, phone, property_interest, budget } = data;
    const stmt = db.prepare(`
      INSERT INTO leads (user_id, name, email, phone, property_interest, budget) 
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(userId, name, email, phone, property_interest, budget);
    return { id: info.lastInsertRowid, ...data };
  }
  
  static findAllByUser(userId) {
    const stmt = db.prepare("SELECT * FROM leads WHERE user_id = ? ORDER BY created_at DESC");
    return stmt.all(userId);
  }
  
  static updateStatus(id, userId, status) {
    const stmt = db.prepare("UPDATE leads SET status = ? WHERE id = ? AND user_id = ?");
    const info = stmt.run(status, id, userId);
    return info.changes > 0;
  }
  
  static getStats(userId) {
    const stmt = db.prepare(`
      SELECT 
        COUNT(*) as total_leads,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) as new_leads,
        SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) as contacted,
        AVG(budget) as avg_budget 
      FROM leads WHERE user_id = ?
    `);
    let stats = stmt.get(userId);
    if (!stats) {
      stats = { total_leads: 0, new_leads: 0, contacted: 0, avg_budget: 0 };
    }
    return stats;
  }
}

module.exports = Lead;
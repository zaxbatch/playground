const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// Add lead
router.post('/leads', authenticateToken, async (req, res) => {
  const { name, email, phone, property_interest, budget } = req.body;
  try {
    const result = await db.runAsync(
      'INSERT INTO leads (user_id, name, email, phone, property_interest, budget) VALUES (?, ?, ?, ?, ?, ?)',
      req.user.id, name, email, phone, property_interest, budget
    );
    res.json({ id: result.lastID, message: 'Lead captured!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all leads
router.get('/leads', authenticateToken, async (req, res) => {
  try {
    const leads = await db.allAsync(
      'SELECT * FROM leads WHERE user_id = ? ORDER BY created_at DESC',
      req.user.id
    );
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update lead status
router.put('/leads/:id/status', authenticateToken, async (req, res) => {
  const { status } = req.body;
  try {
    const result = await db.runAsync(
      'UPDATE leads SET status = ? WHERE id = ? AND user_id = ?',
      status, req.params.id, req.user.id
    );
    res.json({ updated: result.changes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get stats
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    let stats = await db.getAsync(
      "SELECT COUNT(*) as total_leads, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) as new_leads, SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) as contacted, AVG(budget) as avg_budget FROM leads WHERE user_id = ?",
      req.user.id
    );
    if (!stats) stats = { total_leads: 0, new_leads: 0, contacted: 0, avg_budget: 0 };
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
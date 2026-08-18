const Lead = require('../models/Lead');

exports.createLead = function(req, res) {
  const lead = Lead.create(req.user.id, req.body);
  res.json({ id: lead.id, message: 'Lead captured!' });
};

exports.getLeads = function(req, res) {
  const leads = Lead.findAllByUser(req.user.id);
  res.json(leads);
};

exports.updateStatus = function(req, res) {
  const { status } = req.body;
  const updated = Lead.updateStatus(req.params.id, req.user.id, status);
  res.json({ updated });
};

exports.getStats = function(req, res) {
  const stats = Lead.getStats(req.user.id);
  res.json(stats);
};
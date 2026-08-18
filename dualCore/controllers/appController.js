const WebApp = require('../models/WebApp');
const fs = require('fs');
const path = require('path');

exports.uploadApp = function(req, res) {
  const { name, description } = req.body;
  const app = WebApp.create(
    req.user.id,
    name,
    description,
    req.file.filename,
    '/webapps/' + req.file.filename
  );
  res.json({ id: app.id, message: 'Web app uploaded successfully!' });
};

exports.getApps = function(req, res) {
  const apps = WebApp.findAllByUser(req.user.id);
  
  // Add file info to each app
  const enrichedApps = apps.map(app => {
    const filePath = path.join(__dirname, '../media/webapps', app.filename);
    const exists = fs.existsSync(filePath);
    const stats = exists ? fs.statSync(filePath) : null;
    
    return {
      ...app,
      exists: exists,
      size: stats ? stats.size : 0,
      modified: stats ? stats.mtime : null
    };
  });
  
  res.json(enrichedApps);
};

exports.deleteApp = function(req, res) {
  const appId = req.params.id;
  
  // Get app info first
  const app = WebApp.findById(appId, req.user.id);
  if (!app) {
    return res.status(404).json({ error: 'Web app not found' });
  }
  
  // Delete file from filesystem
  const filePath = path.join(__dirname, '../media/webapps', app.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  
  // Delete from database
  WebApp.delete(appId, req.user.id);
  
  res.json({ message: 'Web app deleted successfully!' });
};

exports.updateApp = function(req, res) {
  const { name, description } = req.body;
  WebApp.update(req.params.id, req.user.id, name, description);
  res.json({ message: 'Web app updated successfully!' });
};

exports.sortApps = function(req, res) {
  const { sortBy, order } = req.query;
  const apps = WebApp.findAllByUser(req.user.id, sortBy, order);
  res.json(apps);
};

exports.getAppContent = function(req, res) {
  const appId = req.params.id;
  const app = WebApp.findById(appId, req.user.id);
  
  if (!app) {
    return res.status(404).json({ error: 'App not found' });
  }
  
  const filePath = path.join(__dirname, '../media/webapps', app.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'App file not found' });
  }
  
  res.sendFile(filePath);
};
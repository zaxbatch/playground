const Ebook = require('../models/Ebook');
const FileSync = require('../models/FileSync');
const fs = require('fs');
const path = require('path');

exports.uploadEbook = function(req, res) {
  const { title, author } = req.body;
  const ebook = Ebook.create(
    req.user.id, 
    title, 
    author, 
    req.file.filename, 
    '/ebooks/' + req.file.filename
  );
  res.json({ id: ebook.id, message: 'Ebook added!' });
};

exports.getEbooks = function(req, res) {
  // Sync with filesystem first
  FileSync.syncEbookLibrary(req.user.id);
  
  const ebooks = Ebook.findAllByUser(req.user.id);
  
  // Add file info to each ebook
  const enrichedEbooks = ebooks.map(ebook => {
    const fileInfo = FileSync.getFileInfo(ebook.filename, 'ebooks');
    return {
      ...ebook,
      exists: fileInfo !== null,
      size: fileInfo ? fileInfo.size : 0,
      modified: fileInfo ? fileInfo.modified : null
    };
  });
  
  res.json(enrichedEbooks);
};

exports.deleteEbook = function(req, res) {
  const ebookId = req.params.id;
  
  // Get ebook info first
  const ebook = Ebook.findById(ebookId, req.user.id);
  if (!ebook) {
    return res.status(404).json({ error: 'Ebook not found' });
  }
  
  // Delete file from filesystem
  const filePath = path.join(__dirname, '../media/ebooks', ebook.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  
  // Delete from database
  Ebook.delete(ebookId, req.user.id);
  
  res.json({ message: 'Ebook deleted successfully!' });
};

exports.sortEbooks = function(req, res) {
  const { sortBy, order } = req.query;
  const ebooks = Ebook.findAllByUser(req.user.id, sortBy, order);
  res.json(ebooks);
};
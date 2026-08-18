const MusicTrack = require('../models/MusicTrack');
const FileSync = require('../models/FileSync');
const fs = require('fs');
const path = require('path');

exports.uploadTrack = function(req, res) {
  const { title, artist } = req.body;
  const track = MusicTrack.create(
    req.user.id, 
    title, 
    artist, 
    req.file.filename, 
    '/music/' + req.file.filename
  );
  res.json({ id: track.id, message: 'Track uploaded!' });
};

exports.getTracks = function(req, res) {
  // Sync with filesystem first
  FileSync.syncMusicLibrary(req.user.id);
  
  const tracks = MusicTrack.findAllByUser(req.user.id);
  
  // Add file info to each track
  const enrichedTracks = tracks.map(track => {
    const fileInfo = FileSync.getFileInfo(track.filename, 'music');
    return {
      ...track,
      exists: fileInfo !== null,
      size: fileInfo ? fileInfo.size : 0,
      modified: fileInfo ? fileInfo.modified : null
    };
  });
  
  res.json(enrichedTracks);
};

exports.deleteTrack = function(req, res) {
  const trackId = req.params.id;
  
  // Get track info first
  const track = MusicTrack.findById(trackId, req.user.id);
  if (!track) {
    return res.status(404).json({ error: 'Track not found' });
  }
  
  // Delete file from filesystem
  const filePath = path.join(__dirname, '../media/music', track.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  
  // Delete from database
  MusicTrack.delete(trackId, req.user.id);
  
  res.json({ message: 'Track deleted successfully!' });
};

exports.sortTracks = function(req, res) {
  const { sortBy, order } = req.query;
  const tracks = MusicTrack.findAllByUser(req.user.id, sortBy, order);
  res.json(tracks);
};
const User = require('../models/User');
const jwt = require('jsonwebtoken');

exports.register = async function(req, res) {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  try {
    const user = User.create(username, email, password);
    const token = jwt.sign(
      { id: user.id, username: user.username }, 
      process.env.JWT_SECRET, 
      { expiresIn: '7d' }
    );
    res.json({ token, user });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }
    res.status(500).json({ error: 'Server error' });
  }
};

exports.login = function(req, res) {
  const { username, password } = req.body;
  
  const user = User.findByUsernameOrEmail(username);
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  const bcrypt = require('bcryptjs');
  const validPassword = bcrypt.compareSync(password, user.password);
  
  if (!validPassword) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  const token = jwt.sign(
    { id: user.id, username: user.username }, 
    process.env.JWT_SECRET, 
    { expiresIn: '7d' }
  );
  
  res.json({ 
    token, 
    user: { id: user.id, username: user.username, email: user.email } 
  });
};

exports.verify = function(req, res) {
  res.json({ valid: true, user: req.user });
};
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Simple token verification
function verifyToken(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Please login to access this resource' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Check if user owns the resource
function checkOwnership(req, res, next) {
  const resourceUserId = req.params.userId;
  const currentUserId = req.user.userId;
  
  if (resourceUserId && resourceUserId !== currentUserId) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  next();
}

module.exports = {
  verifyToken,
  checkOwnership
};
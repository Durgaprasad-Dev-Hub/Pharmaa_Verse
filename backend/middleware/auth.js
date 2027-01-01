const jwt = require('jsonwebtoken');
const database = require('../models/database');
const { jwtSecret } = require('../config/settings');
const { problem } = require('../utils/validation');

async function authenticate(req, res, next) {
  const header = req.get('authorization');
  if (!header || !header.startsWith('Bearer ')) throw problem(401, 'Sign in to continue.');
  let token;
  try {
    token = jwt.verify(header.slice(7), jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw problem(401, 'Your session is invalid or expired. Sign in again.');
  }
  const user = await database.get('users', token.sub);
  if (!user) throw problem(401, 'Account not found.');
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

function roles(allowed) {
  return function (req, res, next) {
    if (!allowed.includes(req.user.role)) throw problem(403, 'Your role cannot perform this action.');
    next();
  };
}

module.exports = { authenticate, roles };

const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const database = require('../models/database');
const { jwtSecret } = require('../config/settings');
const { text, email, object, choice, problem } = require('../utils/validation');

async function register(req, res) {
  const body = object(req.body);
  const name = text(body.name, 'Full name', 80);
  const address = email(body.email);
  const password = body.password;
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw problem(400, 'Use a password with at least 8 characters and at most 72 bytes.');
  }
  const user = { id: randomUUID(), name: name, email: address, role: 'customer' };
  const passwordHash = await bcrypt.hash(password, 10);
  const data = await database.write(async function () {
    const matches = await database.list('users', { email: address });
    if (matches.length > 0) {
      throw problem(409, 'An account already uses that email address.');
    }
    const record = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      passwordHash: passwordHash
    };
    const changes = [database.save('users', record)];
    return { changes: changes, data: user };
  });
  res.status(201).json({ success: true, data });
}

async function login(req, res) {
  const body = object(req.body);
  const address = email(body.email);
  if (typeof body.password !== 'string' || !body.password || Buffer.byteLength(body.password) > 72) {
    throw problem(400, 'Enter a valid password.');
  }
  let requestedRole;
  if (body.role !== undefined) {
    requestedRole = choice(body.role, 'Role', ['customer', 'pharmacist', 'admin']);
  }
  const users = await database.list('users', { email: address });
  const user = users[0];
  if (!user || !await bcrypt.compare(body.password, user.passwordHash)) {
    throw problem(401, 'Email or password is incorrect.');
  }
  if (requestedRole !== undefined && requestedRole !== user.role) {
    throw problem(403, 'Select the role assigned to this account.');
  }
  const token = jwt.sign({}, jwtSecret, { algorithm: 'HS256', subject: user.id, expiresIn: '2h' });
  const data = { token: token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
  res.json({ success: true, data });
}

function session(req, res) {
  res.json({ success: true, data: req.user });
}

module.exports = { register, login, session };

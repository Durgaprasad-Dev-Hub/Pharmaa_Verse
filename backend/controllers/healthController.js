const database = require('../models/database');
const { problem } = require('../utils/validation');

async function get(req, res) {
  let data;
  try {
    data = await database.health();
  } catch (error) {
    throw problem(503, 'A database is unavailable.');
  }
  if (data.pending > 0) {
    res.status(503).json({ success: false, data: data });
    return;
  }
  res.json({ success: true, data: data });
}

module.exports = { get };

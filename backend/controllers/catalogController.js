const database = require('../models/database');
const { listMedicines } = require('../services/catalogService');
const { problem } = require('../utils/validation');

async function list(req, res) {
  const medicines = await listMedicines(req.query);
  res.json({ success: true, data: medicines });
}

async function get(req, res) {
  const filters = { id: req.params.id, sort: 'name', page: 1, limit: 1 };
  const medicines = await database.catalog(filters);
  if (medicines.total === 0) {
    throw problem(404, 'Medicine not found.');
  }
  res.json({ success: true, data: medicines.items[0] });
}

module.exports = { list, get };

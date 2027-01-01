const { randomUUID } = require('node:crypto');
const database = require('../models/database');
const { categories, forms } = require('../services/catalogService');
const { requireRecord, deleteStockRecord } = require('../services/records');
const { object, text, integer, choice } = require('../utils/validation');

function readMedicine(body, id) {
  return {
    id: id,
    name: text(body.name, 'Medicine name', 70),
    salt: text(body.salt, 'Generic salt', 100),
    category: choice(body.category, 'Category', categories),
    form: choice(body.form, 'Dosage form', forms),
    price: integer(body.price, 'Price in paise', 1, 10000000),
    lowStock: integer(body.lowStock, 'Low-stock threshold', 0, 1000000),
    prescriptionRequired: choice(body.prescriptionRequired, 'Prescription required', [true, false])
  };
}

async function get(req, res) {
  const medicine = await requireRecord('medicines', req.params.id);
  medicine.prescriptionRequired = Boolean(medicine.prescriptionRequired);
  res.json({ success: true, data: medicine });
}

async function create(req, res) {
  const medicine = readMedicine(object(req.body), randomUUID());
  await database.write(function () {
    const changes = [database.save('medicines', medicine)];
    return { changes: changes };
  });
  res.status(201).json({ success: true, data: medicine });
}

async function update(req, res) {
  const body = object(req.body);
  const data = await database.write(async function () {
    const current = await requireRecord('medicines', req.params.id);
    const medicine = readMedicine(body, current.id);
    const changes = [database.save('medicines', medicine)];
    return { changes: changes, data: medicine };
  });
  res.json({ success: true, data: data });
}

async function remove(req, res) {
  await deleteStockRecord('medicines', req.params.id);
  res.sendStatus(204);
}

module.exports = { get, create, update, remove };

const { randomUUID } = require('node:crypto');
const database = require('../models/database');
const { requireRecord, deleteStockRecord } = require('../services/records');
const { object, text, email } = require('../utils/validation');

function readSupplier(body, id) {
  return {
    id: id,
    name: text(body.name, 'Supplier name', 80),
    email: email(body.email),
    phone: text(body.phone, 'Phone', 30)
  };
}

async function list(req, res) {
  const suppliers = await database.list('suppliers');
  res.json({ success: true, data: suppliers });
}

async function get(req, res) {
  const supplier = await requireRecord('suppliers', req.params.id);
  res.json({ success: true, data: supplier });
}

async function create(req, res) {
  const supplier = readSupplier(object(req.body), randomUUID());
  await database.write(function () {
    const changes = [database.save('suppliers', supplier)];
    return { changes: changes };
  });
  res.status(201).json({ success: true, data: supplier });
}

async function update(req, res) {
  const body = object(req.body);
  const data = await database.write(async function () {
    const current = await requireRecord('suppliers', req.params.id);
    const supplier = readSupplier(body, current.id);
    const changes = [database.save('suppliers', supplier)];
    return { changes: changes, data: supplier };
  });
  res.json({ success: true, data: data });
}

async function remove(req, res) {
  await deleteStockRecord('suppliers', req.params.id);
  res.sendStatus(204);
}

module.exports = { list, get, create, update, remove };

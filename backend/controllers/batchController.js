const database = require('../models/database');
const { createBatch, updateBatch } = require('../services/batchService');
const { requireRecord, deleteStockRecord } = require('../services/records');
const { object } = require('../utils/validation');

async function list(req, res) {
  const batches = await database.batches();
  res.json({ success: true, data: batches });
}

async function get(req, res) {
  const batch = await requireRecord('batches', req.params.id);
  res.json({ success: true, data: batch });
}

async function create(req, res) {
  const batch = await createBatch(object(req.body));
  res.status(201).json({ success: true, data: batch });
}

async function update(req, res) {
  const batch = await updateBatch(req.params.id, object(req.body));
  res.json({ success: true, data: batch });
}

async function remove(req, res) {
  await deleteStockRecord('batches', req.params.id);
  res.sendStatus(204);
}

module.exports = { list, get, create, update, remove };

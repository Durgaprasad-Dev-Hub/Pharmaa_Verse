const { randomUUID } = require('node:crypto');
const database = require('../models/database');
const { requireRecord } = require('./records');
const { text, integer, expiry, problem } = require('../utils/validation');

async function readBatch(body, id) {
  const medicineId = text(body.medicineId, 'Medicine ID', 80);
  const supplierId = text(body.supplierId, 'Supplier ID', 80);
  const lot = text(body.lot, 'Batch code', 40).toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(lot)) {
    throw problem(400, 'Use letters, numbers and hyphens for the batch code.');
  }
  const date = expiry(body.expiry);
  const quantity = integer(body.quantity, 'Quantity', 0, 1000000);
  await requireRecord('medicines', medicineId);
  await requireRecord('suppliers', supplierId);

  const matches = await database.list('batches', { medicineId: medicineId, lot: lot });
  if (matches.length > 0 && matches[0].id !== id) {
    throw problem(409, 'That batch code already exists for this medicine.');
  }
  return { id: id, medicineId: medicineId, supplierId: supplierId, lot: lot, expiry: date, quantity: quantity };
}

function createBatch(body) {
  return database.write(async function () {
    const batch = await readBatch(body, randomUUID());
    const changes = [database.save('batches', batch)];
    return { changes: changes, data: batch };
  });
}

function updateBatch(id, body) {
  return database.write(async function () {
    const current = await requireRecord('batches', id);
    const batch = await readBatch(body, current.id);
    if (current.medicineId !== batch.medicineId) {
      const items = await database.list('orderItems', { batchId: id }, 'id');
      if (items.length > 0) {
        throw problem(409, 'A batch used in an order must keep its original medicine.');
      }
    }
    const changes = [database.save('batches', batch)];
    return { changes: changes, data: batch };
  });
}

module.exports = { createBatch, updateBatch };

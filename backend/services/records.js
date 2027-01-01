const database = require('../models/database');
const { problem } = require('../utils/validation');

const references = {
  medicines: [
    { table: 'batches', field: 'medicineId' },
    { table: 'prescriptions', field: 'medicineId' },
    { table: 'orderItems', field: 'medicineId' }
  ],
  suppliers: [{ table: 'batches', field: 'supplierId' }],
  batches: [{ table: 'orderItems', field: 'batchId' }]
};

async function requireRecord(table, id) {
  const row = await database.get(table, id);
  if (!row) {
    throw problem(404, 'Record not found.');
  }
  return row;
}

function deleteStockRecord(table, id) {
  return database.write(async function () {
    await requireRecord(table, id);
    for (const reference of references[table]) {
      const filters = {};
      filters[reference.field] = id;
      const linkedRows = await database.list(reference.table, filters, 'id');
      if (linkedRows.length > 0) {
        throw problem(409, 'This record is linked to another resource.');
      }
    }
    const changes = [database.remove(table, id)];
    return { changes: changes };
  });
}

module.exports = { requireRecord, deleteStockRecord };

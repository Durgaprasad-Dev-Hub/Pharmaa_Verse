const sqlite = require('./sqlite');
const mongo = require('./mongo');
const { mode, mongoUrl, sqliteFile } = require('../config/settings');
const { problem, today } = require('../utils/validation');

let previousWrite = Promise.resolve();
let primary = sqlite;
if (mode === 'mongo') {
  primary = mongo;
}

async function syncMongo() {
  for (const entry of sqlite.pending()) {
    await mongo.apply(JSON.parse(entry.changes));
    sqlite.finishSync(entry.id);
  }
}

async function connect() {
  if (!['dual', 'sqlite', 'mongo'].includes(mode)) {
    throw new Error('DB_MODE must be dual, sqlite or mongo.');
  }
  if (mode !== 'mongo') {
    await sqlite.connect(sqliteFile);
  }
  if (mode !== 'sqlite') {
    await mongo.connect(mongoUrl);
  }
  if (mode === 'dual') {
    await syncMongo();
  }
}

async function get(table, id) {
  const rows = await primary.list(table, { id: id });
  return rows[0];
}

function save(table, row) {
  return { table: table, id: row.id, row: row };
}

function remove(table, id) {
  return { table: table, id: id, row: null };
}

async function applyMongoOnly(changes) {
  const undo = [];
  try {
    for (const change of changes) {
      const original = await get(change.table, change.id);
      if (original) {
        undo.unshift(save(change.table, original));
      } else {
        undo.unshift(remove(change.table, change.id));
      }
      await mongo.apply([change]);
    }
  } catch (error) {
    await mongo.apply(undo);
    throw error;
  }
}

async function storeChanges(changes) {
  if (mode === 'sqlite') {
    sqlite.apply(changes, false);
    return;
  }
  await mongo.validate(changes);
  if (mode === 'mongo') {
    await applyMongoOnly(changes);
    return;
  }
  // Save the changes and the pending MongoDB copy in one SQLite transaction.
  sqlite.apply(changes, true);
  try {
    await syncMongo();
  } catch (error) {
    throw problem(503, 'Saved to SQLite. MongoDB synchronization is pending.');
  }
}

async function runWrite(plan) {
  if (mode === 'dual') {
    try {
      await syncMongo();
    } catch (error) {
      throw problem(503, 'MongoDB is unavailable. Pending records will be synchronized before the next write.');
    }
  }
  const result = await plan();
  await storeChanges(result.changes);
  return result.data;
}

// One write runs at a time so two orders cannot reserve the same stock.
function write(plan) {
  const operation = previousWrite.then(function () {
    return runWrite(plan);
  });
  previousWrite = operation.catch(function () {
    // Keep the next write in the queue after an error.
  });
  return operation;
}

async function health() {
  if (mode !== 'sqlite') {
    await mongo.ping();
  }
  let pending = 0;
  if (mode === 'dual') {
    pending = sqlite.pending().length;
  }
  return { mode: mode, sqlite: mode !== 'mongo', mongo: mode !== 'sqlite', pending: pending };
}

async function catalog(options) {
  const result = await primary.catalog(options, today());
  for (const medicine of result.items) {
    medicine.prescriptionRequired = Boolean(medicine.prescriptionRequired);
  }
  return result;
}

module.exports = {
  connect, write, get, save, remove, health, catalog,
  list: primary.list, batches: primary.batches, orderItems: primary.orderItems
};

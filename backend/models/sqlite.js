const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs/promises');
const path = require('node:path');

let connection;

async function connect(file) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  connection = new DatabaseSync(file);
  connection.exec(await fs.readFile(path.join(__dirname, '../config/schema.sql'), 'utf8'));
}

function all(sql, values = []) {
  return connection.prepare(sql).all(...values);
}

function run(sql, values = []) {
  return connection.prepare(sql).run(...values);
}

function list(table, filters = {}, fields = '*') {
  const conditions = [];
  const values = [];
  for (const column of Object.keys(filters)) {
    conditions.push(column + ' = ?');
    values.push(filters[column]);
  }
  let sql = 'SELECT ' + fields + ' FROM ' + table;
  if (conditions.length > 0) {
    sql = sql + ' WHERE ' + conditions.join(' AND ');
  }
  return all(sql, values);
}

// The table and columns are chosen by the backend. Row values use placeholders.
function saveRow(table, row) {
  const columns = Object.keys(row);
  const placeholders = [];
  const updates = [];
  const values = [];
  for (const column of columns) {
    placeholders.push('?');
    if (column !== 'id') {
      updates.push(column + ' = excluded.' + column);
    }
    let value = row[column];
    if (typeof value === 'boolean') {
      value = Number(value);
    }
    values.push(value);
  }
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})
    ON CONFLICT(id) DO UPDATE SET ${updates.join(', ')}`;
  run(sql, values);
}

function apply(changes, mirror) {
  connection.exec('BEGIN');
  try {
    for (const change of changes) {
      if (change.row) {
        saveRow(change.table, change.row);
      } else {
        run('DELETE FROM ' + change.table + ' WHERE id = ?', [change.id]);
      }
    }
    if (mirror && changes.length > 0) {
      run('INSERT INTO pendingSync (changes) VALUES (?)', [JSON.stringify(changes)]);
    }
    connection.exec('COMMIT');
  } catch (error) {
    connection.exec('ROLLBACK');
    throw error;
  }
}

function pending() {
  return all('SELECT id, changes FROM pendingSync ORDER BY id');
}

function finishSync(id) {
  run('DELETE FROM pendingSync WHERE id = ?', [id]);
}

function catalog(options, today) {
  let sql = `WITH stock AS (
    SELECT medicineId, SUM(quantity) AS stock, MIN(expiry) AS expiry
    FROM batches WHERE expiry >= ? AND quantity > 0 GROUP BY medicineId
  ), catalog AS (
    SELECT medicines.*, COALESCE(stock.stock, 0) AS stock, stock.expiry
    FROM medicines LEFT JOIN stock ON stock.medicineId = medicines.id
  ) SELECT * FROM catalog WHERE 1 = 1`;
  const values = [today];
  if (options.search) {
    sql += ' AND (INSTR(LOWER(name), LOWER(?)) > 0 OR INSTR(LOWER(salt), LOWER(?)) > 0)';
    values.push(options.search, options.search);
  }
  for (const column of ['category', 'form']) {
    if (options[column]) {
      sql += ` AND ${column} = ? COLLATE NOCASE`;
      values.push(options[column]);
    }
  }
  if (options.id) {
    sql += ' AND id = ?';
    values.push(options.id);
  }
  if (options.rx !== undefined) {
    sql += ' AND prescriptionRequired = ?';
    values.push(Number(options.rx));
  }
  if (options.availability === 'in') sql += ' AND stock > 0';
  if (options.availability === 'out') sql += ' AND stock = 0';
  if (options.availability === 'low') sql += ' AND stock > 0 AND stock <= lowStock';
  if (options.maxPrice !== undefined) {
    sql += ' AND price <= ?';
    values.push(options.maxPrice);
  }
  const total = all(`SELECT COUNT(*) AS total FROM (${sql})`, values)[0].total;
  let direction = 'ASC';
  if (options.direction === 'desc') direction = 'DESC';
  const sort = { name: 'name COLLATE NOCASE', price: 'price', expiry: 'expiry IS NULL, expiry' };
  sql += ` ORDER BY ${sort[options.sort]} ${direction}, name COLLATE NOCASE, id LIMIT ? OFFSET ?`;
  values.push(options.limit, (options.page - 1) * options.limit);
  return { items: all(sql, values), total, page: options.page, limit: options.limit };
}

function batches() {
  return all(`SELECT batches.*, medicines.name AS medicineName, suppliers.name AS supplierName
    FROM batches JOIN medicines ON batches.medicineId = medicines.id
    JOIN suppliers ON batches.supplierId = suppliers.id ORDER BY expiry, batches.id`);
}

function orderItems(orderId) {
  return all(`SELECT orderItems.*, medicines.name AS medicineName, batches.lot
    FROM orderItems JOIN medicines ON orderItems.medicineId = medicines.id
    JOIN batches ON orderItems.batchId = batches.id WHERE orderId = ? ORDER BY orderItems.id`, [orderId]);
}

module.exports = { connect, list, apply, pending, finishSync, catalog, batches, orderItems };

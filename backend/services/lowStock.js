const fs = require('node:fs/promises');
const path = require('node:path');
const database = require('../models/database');
const { dataFolder } = require('../config/settings');
const { today } = require('../utils/validation');

function csvCell(value) {
  let cell = String(value);
  if (/^[=+@-]/.test(cell)) cell = "'" + cell;
  return '"' + cell.replace(/"/g, '""') + '"';
}

async function writeReport() {
  const date = today();
  const rows = [];
  const options = { sort: 'name', page: 1, limit: 100 };
  let result;
  do {
    result = await database.catalog(options);
    for (const row of result.items) {
      if (row.stock <= row.lowStock) rows.push(row);
    }
    options.page++;
  } while ((options.page - 1) * options.limit < result.total);
  const lines = ['medicineId,name,available,threshold'];
  for (const row of rows) lines.push([row.id, row.name, row.stock, row.lowStock].map(csvCell).join(','));
  const folder = path.join(dataFolder, 'reports');
  const name = 'low-stock-' + date + '.csv';
  const content = lines.join('\n') + '\n';
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, name), content, 'utf8');
  return { name, date, rows, content };
}

function schedule() {
  const tomorrow = new Date();
  tomorrow.setUTCHours(24, 0, 0, 0);
  const timer = setTimeout(async function () {
    try {
      await writeReport();
    } catch (error) {
      console.error('Could not write the daily stock report:', error.message);
    }
    schedule();
  }, tomorrow.getTime() - Date.now());
  timer.unref();
}

module.exports = { writeReport, schedule };

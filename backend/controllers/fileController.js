const { importDelivery } = require('../services/deliveryImport');
const { writeReport } = require('../services/lowStock');
const { problem } = require('../utils/validation');

async function delivery(req, res) {
  if (!req.is('text/csv')) throw problem(400, 'Send the file as text/csv.');
  if (Number(req.get('content-length')) > 5 * 1024 * 1024) throw problem(413, 'The CSV exceeds 5 MB.');
  res.json({ success: true, data: await importDelivery(req) });
}

async function report(req, res) {
  const { name, date, rows } = await writeReport();
  res.json({ success: true, data: { name, date, rows } });
}

async function download(req, res) {
  const { name, content } = await writeReport();
  res.attachment(name).type('text/csv').send(content);
}

module.exports = { delivery, report, download };

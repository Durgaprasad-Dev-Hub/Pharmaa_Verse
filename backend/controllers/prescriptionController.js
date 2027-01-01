const { randomUUID } = require('node:crypto');
const database = require('../models/database');
const { requireRecord } = require('../services/records');
const { text, choice, object, problem } = require('../utils/validation');

function withoutFile(row) {
  return {
    id: row.id,
    userId: row.userId,
    medicineId: row.medicineId,
    fileName: row.fileName,
    fileType: row.fileType,
    status: row.status,
    createdAt: row.createdAt
  };
}

function checkOwner(row, user) {
  if (user.role === 'customer' && row.userId !== user.id) throw problem(404, 'Prescription not found.');
}

async function checkUpload(body) {
  const medicine = await requireRecord('medicines', text(body.medicineId, 'Medicine ID', 80));
  if (!medicine.prescriptionRequired) throw problem(400, 'Choose a prescription medicine.');
  const fileName = text(body.fileName, 'File name', 120);
  if (/[\\/\r\n]/.test(fileName)) throw problem(400, 'Invalid file name.');
  const fileType = choice(body.fileType, 'File type', ['application/pdf', 'image/jpeg', 'image/png']);
  if (typeof body.fileData !== 'string' || body.fileData.length > 2796204 ||
      body.fileData.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.fileData)) {
    throw problem(400, 'Choose a PDF, JPG or PNG file up to 2 MB.');
  }
  const bytes = Buffer.from(body.fileData, 'base64');
  const signatures = { 'application/pdf': '255044462d', 'image/jpeg': 'ffd8ff', 'image/png': '89504e470d0a1a0a' };
  if (bytes.length > 2 * 1024 * 1024 || !bytes.subarray(0, 8).toString('hex').startsWith(signatures[fileType])) {
    throw problem(400, 'The uploaded file does not match its file type.');
  }
  return { medicineId: medicine.id, fileName, fileType, fileData: body.fileData };
}

async function create(req, res) {
  const body = object(req.body);
  const data = await database.write(async function () {
    const details = await checkUpload(body);
    details.id = randomUUID();
    details.userId = req.user.id;
    details.status = 'pending';
    details.createdAt = new Date().toISOString();
    const changes = [database.save('prescriptions', details)];
    return { changes: changes, data: withoutFile(details) };
  });
  res.status(201).json({ success: true, data });
}

async function list(req, res) {
  const filters = {};
  if (req.user.role === 'customer') {
    filters.userId = req.user.id;
  }
  const data = await database.list('prescriptions', filters, 'id, userId, medicineId, fileName, fileType, status, createdAt');
  data.sort(function (first, second) {
    return second.createdAt.localeCompare(first.createdAt);
  });
  res.json({ success: true, data });
}

async function get(req, res) {
  const row = await requireRecord('prescriptions', req.params.id);
  checkOwner(row, req.user);
  res.json({ success: true, data: withoutFile(row) });
}

async function file(req, res) {
  const row = await requireRecord('prescriptions', req.params.id);
  checkOwner(row, req.user);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'no-store');
  res.attachment(row.fileName).type(row.fileType).send(Buffer.from(row.fileData, 'base64'));
}

async function update(req, res) {
  const body = object(req.body);
  const data = await database.write(async function () {
    const row = await requireRecord('prescriptions', req.params.id);
    checkOwner(row, req.user);
    if (req.user.role === 'customer') {
      if (row.status === 'approved') throw problem(409, 'An approved prescription cannot be replaced.');
      const upload = await checkUpload(body);
      row.medicineId = upload.medicineId;
      row.fileName = upload.fileName;
      row.fileType = upload.fileType;
      row.fileData = upload.fileData;
      row.status = 'pending';
    } else {
      if (row.status !== 'pending') throw problem(409, 'This prescription was already reviewed.');
      row.status = choice(body.status, 'Review status', ['approved', 'rejected']);
    }
    return { changes: [database.save('prescriptions', row)], data: withoutFile(row) };
  });
  res.json({ success: true, data });
}

async function remove(req, res) {
  await database.write(async function () {
    const row = await requireRecord('prescriptions', req.params.id);
    checkOwner(row, req.user);
    if (req.user.role === 'customer' && row.status === 'approved') throw problem(409, 'An approved prescription cannot be deleted.');
    if ((await database.list('orderItems', { prescriptionId: row.id }, 'id')).length) {
      throw problem(409, 'This prescription is linked to an order.');
    }
    return { changes: [database.remove('prescriptions', row.id)] };
  });
  res.sendStatus(204);
}

module.exports = { create, list, get, file, update, remove };

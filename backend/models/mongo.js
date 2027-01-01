const mongoose = require('mongoose');
const models = require('./mongoModels');

async function connect(url) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 4000 });
  for (const model of Object.values(models)) {
    await model.init();
  }
}

function normalize(document) {
  document.id = document._id;
  delete document._id;
  return document;
}

function normalizeRows(documents) {
  const rows = [];
  for (const document of documents) {
    rows.push(normalize(document));
  }
  return rows;
}

async function list(table, filters = {}, fields = '*') {
  const query = Object.assign({}, filters);
  if (query.id !== undefined) {
    query._id = query.id;
    delete query.id;
  }
  let select;
  if (fields !== '*') {
    select = fields.replace(/,/g, '');
  }
  const documents = await models[table].find(query, select).lean();
  return normalizeRows(documents);
}

function makeDocument(row) {
  const document = Object.assign({}, row);
  document._id = row.id;
  delete document.id;
  return document;
}

async function validate(changes) {
  for (const change of changes) {
    if (change.row) {
      const Model = models[change.table];
      const document = new Model(makeDocument(change.row));
      await document.validate();
    }
  }
}

async function apply(changes) {
  for (const change of changes) {
    const model = models[change.table];
    const match = { _id: change.id };
    if (change.row) {
      await model.replaceOne(match, makeDocument(change.row), { upsert: true, runValidators: true });
    } else {
      await model.deleteOne(match);
    }
  }
}

function medicineFilters(options) {
  const filters = {};
  if (options.search) {
    const safeSearch = options.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const search = { $regex: safeSearch, $options: 'i' };
    filters.$or = [{ name: search }, { salt: search }];
  }
  if (options.category) filters.category = options.category;
  if (options.form) filters.form = options.form;
  if (options.id) filters._id = options.id;
  if (options.rx !== undefined) filters.prescriptionRequired = options.rx;
  if (options.maxPrice !== undefined) filters.price = { $lte: options.maxPrice };
  return filters;
}

function stockFilters(availability) {
  if (availability === 'in') {
    return { stock: { $gt: 0 } };
  }
  if (availability === 'out') {
    return { stock: 0 };
  }
  if (availability === 'low') {
    return { stock: { $gt: 0 }, $expr: { $lte: ['$stock', '$lowStock'] } };
  }
  return {};
}

function medicineSort(options) {
  let direction = 1;
  if (options.direction === 'desc') {
    direction = -1;
  }
  const sort = {};
  if (options.sort === 'expiry') sort.noExpiry = 1;
  sort[options.sort] = direction;
  if (options.sort !== 'name') sort.name = 1;
  sort._id = 1;
  return sort;
}

async function catalog(options, today) {
  const offset = (options.page - 1) * options.limit;
  const stages = [
    { $match: medicineFilters(options) },
    { $lookup: {
      from: 'batches', localField: '_id', foreignField: 'medicineId', as: 'availableBatches',
      pipeline: [{ $match: { expiry: { $gte: today }, quantity: { $gt: 0 } } }]
    } },
    { $set: {
      stock: { $sum: '$availableBatches.quantity' },
      expiry: { $ifNull: [{ $min: '$availableBatches.expiry' }, null] }
    } },
    { $set: { noExpiry: { $eq: ['$expiry', null] } } },
    { $match: stockFilters(options.availability) },
    { $facet: {
      items: [
        { $sort: medicineSort(options) },
        { $skip: offset },
        { $limit: options.limit },
        { $unset: ['availableBatches', 'noExpiry'] }
      ],
      count: [{ $count: 'total' }]
    } }
  ];
  const result = await models.medicines.aggregate(stages).collation({ locale: 'en', strength: 2 });
  const page = result[0];
  let total = 0;
  if (page.count.length > 0) {
    total = page.count[0].total;
  }
  return {
    items: normalizeRows(page.items),
    total: total,
    page: options.page,
    limit: options.limit
  };
}

async function batches() {
  const rows = await models.batches.find().sort({ expiry: 1, _id: 1 })
    .populate('medicineId', 'name').populate('supplierId', 'name').lean();
  for (const row of rows) {
    row.medicineName = row.medicineId.name;
    row.supplierName = row.supplierId.name;
    row.medicineId = row.medicineId._id;
    row.supplierId = row.supplierId._id;
  }
  return normalizeRows(rows);
}

async function orderItems(orderId) {
  const rows = await models.orderItems.find({ orderId: orderId }).sort({ _id: 1 })
    .populate('medicineId', 'name').populate('batchId', 'lot').lean();
  for (const row of rows) {
    row.medicineName = row.medicineId.name;
    row.lot = row.batchId.lot;
    row.medicineId = row.medicineId._id;
    row.batchId = row.batchId._id;
  }
  return normalizeRows(rows);
}

async function ping() {
  await mongoose.connection.db.command({ ping: 1 });
}

module.exports = { connect, list, validate, apply, catalog, batches, orderItems, ping };

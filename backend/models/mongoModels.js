const mongoose = require('mongoose');

function reference(model, required = true) {
  return { type: String, ref: model, required };
}

function integer(minimum) {
  return { type: Number, required: true, min: minimum, validate: Number.isInteger };
}

const requiredText = { type: String, required: true, trim: true };
const date = { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ };

function makeModel(name, collection, fields, uniqueFields, collation) {
  fields._id = requiredText;
  const schema = new mongoose.Schema(fields, { versionKey: false, collection: collection });
  if (uniqueFields) {
    const options = { unique: true };
    if (collation) options.collation = collation;
    schema.index(uniqueFields, options);
  }
  return mongoose.model(name, schema);
}

module.exports = {
  users: makeModel('User', 'users', {
    name: requiredText, email: requiredText, passwordHash: requiredText,
    role: { type: String, required: true, enum: ['admin', 'pharmacist', 'customer'] }
  }, { email: 1 }),
  medicines: makeModel('Medicine', 'medicines', {
    name: requiredText, salt: requiredText, category: requiredText, form: requiredText,
    price: integer(1), lowStock: integer(0), prescriptionRequired: { type: Boolean, required: true }
  }, { name: 1 }, { locale: 'en', strength: 2 }),
  suppliers: makeModel('Supplier', 'suppliers', {
    name: requiredText, email: requiredText, phone: requiredText
  }, { email: 1 }),
  batches: makeModel('Batch', 'batches', {
    medicineId: reference('Medicine'), supplierId: reference('Supplier'),
    lot: requiredText, expiry: date, quantity: integer(0)
  }, { medicineId: 1, lot: 1 }),
  prescriptions: makeModel('Prescription', 'prescriptions', {
    userId: reference('User'), medicineId: reference('Medicine'),
    fileName: requiredText, fileData: requiredText, createdAt: requiredText,
    fileType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'application/pdf'] },
    status: { type: String, required: true, enum: ['pending', 'approved', 'rejected'] }
  }),
  orders: makeModel('Order', 'orders', {
    userId: reference('User'), total: integer(1), note: String, createdAt: requiredText,
    status: { type: String, required: true, enum: ['placed', 'fulfilled', 'cancelled'] }
  }),
  orderItems: makeModel('OrderItem', 'orderItems', {
    orderId: reference('Order'), medicineId: reference('Medicine'), batchId: reference('Batch'),
    prescriptionId: reference('Prescription', false), quantity: integer(1), price: integer(1)
  })
};

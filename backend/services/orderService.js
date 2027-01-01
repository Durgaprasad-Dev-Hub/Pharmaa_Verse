const { randomUUID } = require('node:crypto');
const database = require('../models/database');
const { requireRecord } = require('./records');
const { object, text, choice, integer, today, problem } = require('../utils/validation');

function checkOwner(order, user) {
  if (user.role === 'customer' && order.userId !== user.id) {
    throw problem(404, 'Order not found.');
  }
}

function readNote(value) {
  if (value === undefined || value === '') {
    return '';
  }
  return text(value, 'Order note', 220);
}

function readOrderId(requestId) {
  if (requestId === undefined) {
    return randomUUID();
  }
  const id = text(requestId, 'Request ID', 36);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    throw problem(400, 'Invalid request ID.');
  }
  return id;
}

async function verifyPrescription(medicine, item, userId) {
  if (!medicine.prescriptionRequired) {
    return null;
  }
  const message = 'An approved prescription is required for ' + medicine.name + '.';
  if (typeof item.prescriptionId !== 'string') {
    throw problem(400, message);
  }
  const prescription = await database.get('prescriptions', item.prescriptionId);
  if (!prescription || prescription.userId !== userId ||
      prescription.medicineId !== medicine.id || prescription.status !== 'approved') {
    throw problem(409, message);
  }
  const uses = await database.list('orderItems', { prescriptionId: prescription.id });
  for (const item of uses) {
    const order = await database.get('orders', item.orderId);
    if (order.status !== 'cancelled') {
      throw problem(409, 'Upload a new prescription to reorder ' + medicine.name + '.');
    }
  }
  return prescription.id;
}

function compareBatches(first, second) {
  if (first.expiry === second.expiry) {
    return first.id.localeCompare(second.id);
  }
  return first.expiry.localeCompare(second.expiry);
}

async function allocateStock(order, medicine, quantity, prescriptionId, changes) {
  const batches = await database.list('batches', { medicineId: medicine.id });
  batches.sort(compareBatches);
  const date = today();
  let remaining = quantity;

  for (const batch of batches) {
    if (remaining === 0) break;
    if (batch.quantity === 0 || batch.expiry < date) continue;

    const used = Math.min(remaining, batch.quantity);
    batch.quantity = batch.quantity - used;
    remaining = remaining - used;
    const orderItem = {
      id: randomUUID(),
      orderId: order.id,
      medicineId: medicine.id,
      batchId: batch.id,
      prescriptionId: prescriptionId,
      quantity: used,
      price: medicine.price
    };
    changes.push(database.save('batches', batch));
    changes.push(database.save('orderItems', orderItem));
  }

  if (remaining > 0) {
    throw problem(409, 'There is insufficient stock for ' + medicine.name + '.');
  }
}

async function placeOrder(body, user) {
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    throw problem(400, 'Add between 1 and 30 medicines to the order.');
  }
  const note = readNote(body.note);
  const id = readOrderId(body.requestId);
  const order = await database.write(async function () {
    const previous = await database.get('orders', id);
    if (previous) {
      checkOwner(previous, user);
      return { changes: [], data: previous };
    }

    const newOrder = {
      id: id,
      userId: user.id,
      status: 'placed',
      total: 0,
      note: note,
      createdAt: new Date().toISOString()
    };
    const changes = [];
    const medicinesSeen = new Set();
    for (const entry of body.items) {
      const item = object(entry);
      const medicineId = text(item.medicineId, 'Medicine ID', 80);
      const medicine = await requireRecord('medicines', medicineId);
      if (medicinesSeen.has(medicine.id)) {
        throw problem(400, 'Send each medicine once per order.');
      }
      medicinesSeen.add(medicine.id);
      const quantity = integer(item.quantity, 'Quantity', 1, 100);
      const prescriptionId = await verifyPrescription(medicine, item, user.id);
      await allocateStock(newOrder, medicine, quantity, prescriptionId, changes);
      newOrder.total = newOrder.total + quantity * medicine.price;
    }
    changes.unshift(database.save('orders', newOrder));
    return { changes: changes, data: newOrder };
  });
  order.items = await database.orderItems(order.id);
  return order;
}

async function listOrders(user) {
  const filters = {};
  if (user.role === 'customer') {
    filters.userId = user.id;
  }
  const orders = await database.list('orders', filters);
  orders.sort(function (first, second) {
    return second.createdAt.localeCompare(first.createdAt);
  });
  return orders;
}

async function getOrder(id, user) {
  const order = await requireRecord('orders', id);
  checkOwner(order, user);
  order.items = await database.orderItems(order.id);
  return order;
}

async function changeStatus(order, status, user, changes) {
  const allowed = ['cancelled'];
  if (user.role !== 'customer') {
    allowed.push('fulfilled');
  }
  order.status = choice(status, 'Order status', allowed);
  const items = await database.list('orderItems', { orderId: order.id });
  const date = today();
  for (const item of items) {
    const batch = await requireRecord('batches', item.batchId);
    if (order.status === 'fulfilled' && batch.expiry < date) {
      throw problem(409, 'An order batch has expired.');
    }
    if (order.status === 'cancelled') {
      batch.quantity = batch.quantity + item.quantity;
      changes.push(database.save('batches', batch));
    }
  }
}

function updateOrder(id, body, user) {
  return database.write(async function () {
    const order = await requireRecord('orders', id);
    checkOwner(order, user);
    if (order.status !== 'placed') {
      throw problem(409, 'Only placed orders can be updated.');
    }
    if (body.status === undefined && body.note === undefined) {
      throw problem(400, 'Provide an order note or status.');
    }
    if (body.note !== undefined) {
      order.note = readNote(body.note);
    }

    const changes = [];
    if (body.status !== undefined) {
      await changeStatus(order, body.status, user, changes);
    }
    changes.push(database.save('orders', order));
    return { changes: changes, data: order };
  });
}

function deleteOrder(id) {
  return database.write(async function () {
    const order = await requireRecord('orders', id);
    if (order.status !== 'cancelled') {
      throw problem(409, 'Only cancelled orders can be deleted.');
    }
    const items = await database.list('orderItems', { orderId: order.id });
    const changes = [];
    for (const item of items) {
      changes.push(database.remove('orderItems', item.id));
    }
    changes.push(database.remove('orders', order.id));
    return { changes: changes };
  });
}

module.exports = { listOrders, getOrder, placeOrder, updateOrder, deleteOrder };

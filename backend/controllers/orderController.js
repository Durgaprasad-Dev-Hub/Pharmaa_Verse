const orders = require('../services/orderService');
const { object } = require('../utils/validation');

async function list(req, res) {
  const data = await orders.listOrders(req.user);
  res.json({ success: true, data: data });
}

async function get(req, res) {
  const data = await orders.getOrder(req.params.id, req.user);
  res.json({ success: true, data: data });
}

async function create(req, res) {
  const data = await orders.placeOrder(object(req.body), req.user);
  res.status(201).json({ success: true, data: data });
}

async function update(req, res) {
  const data = await orders.updateOrder(req.params.id, object(req.body), req.user);
  res.json({ success: true, data: data });
}

async function remove(req, res) {
  await orders.deleteOrder(req.params.id);
  res.sendStatus(204);
}

module.exports = { list, get, create, update, remove };

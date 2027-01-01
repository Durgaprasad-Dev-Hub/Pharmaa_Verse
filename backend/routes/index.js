const router = require('express').Router();
const catalog = require('../controllers/catalogController');
const health = require('../controllers/healthController');
const { problem } = require('../utils/validation');

router.get('/health', health.get);
router.get('/catalog', catalog.list);
router.get('/catalog/:id', catalog.get);
router.use('/auth', require('./auth'));
router.use('/medicines', require('./medicines'));
router.use('/suppliers', require('./suppliers'));
router.use('/batches', require('./batches'));
router.use('/prescriptions', require('./prescriptions'));
router.use('/orders', require('./orders'));
router.use('/reports', require('./reports'));

router.use(function () {
  throw problem(404, 'API route not found.');
});

module.exports = router;

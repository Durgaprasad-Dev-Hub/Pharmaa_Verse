const router = require('express').Router();
const controller = require('../controllers/orderController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate, roles(['admin', 'pharmacist', 'customer']));
router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', roles(['customer']), controller.create);
router.put('/:id', controller.update);
router.delete('/:id', roles(['admin']), controller.remove);

module.exports = router;

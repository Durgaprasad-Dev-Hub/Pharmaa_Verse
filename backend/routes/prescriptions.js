const router = require('express').Router();
const controller = require('../controllers/prescriptionController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate, roles(['admin', 'pharmacist', 'customer']));
router.get('/', controller.list);
router.get('/:id', controller.get);
router.get('/:id/file', controller.file);
router.post('/', roles(['customer']), controller.create);
router.put('/:id', controller.update);
router.delete('/:id', roles(['admin', 'customer']), controller.remove);

module.exports = router;

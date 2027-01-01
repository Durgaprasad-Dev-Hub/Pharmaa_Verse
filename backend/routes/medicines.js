const router = require('express').Router();
const medicines = require('../controllers/medicineController');
const catalog = require('../controllers/catalogController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate);
router.get('/', roles(['admin', 'pharmacist', 'customer']), catalog.list);
router.get('/:id', roles(['admin', 'pharmacist', 'customer']), medicines.get);
router.post('/', roles(['admin', 'pharmacist']), medicines.create);
router.put('/:id', roles(['admin', 'pharmacist']), medicines.update);
router.delete('/:id', roles(['admin']), medicines.remove);

module.exports = router;

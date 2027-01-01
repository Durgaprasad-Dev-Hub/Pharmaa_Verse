const router = require('express').Router();
const suppliers = require('../controllers/supplierController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate, roles(['admin', 'pharmacist']));
router.get('/', suppliers.list);
router.get('/:id', suppliers.get);
router.post('/', suppliers.create);
router.put('/:id', suppliers.update);
router.delete('/:id', roles(['admin']), suppliers.remove);

module.exports = router;

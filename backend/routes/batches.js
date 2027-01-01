const router = require('express').Router();
const batches = require('../controllers/batchController');
const { delivery } = require('../controllers/fileController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate, roles(['admin', 'pharmacist']));
router.post('/import', delivery);
router.get('/', batches.list);
router.get('/:id', batches.get);
router.post('/', batches.create);
router.put('/:id', batches.update);
router.delete('/:id', roles(['admin']), batches.remove);

module.exports = router;

const router = require('express').Router();
const controller = require('../controllers/fileController');
const { authenticate, roles } = require('../middleware/auth');

router.use(authenticate, roles(['admin', 'pharmacist']));
router.get('/low-stock', controller.report);
router.get('/low-stock.csv', controller.download);

module.exports = router;

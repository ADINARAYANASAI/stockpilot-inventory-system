const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/:type/export', reportController.exportReportCsv);
router.get('/:type', reportController.getReport);

module.exports = router;

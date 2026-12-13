const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  stockMovementValidator,
  stockAdjustmentValidator,
  stockTransferValidator,
} = require('../validators/inventoryValidator');

const router = express.Router();

router.use(authenticate);

router.get('/transactions', inventoryController.listTransactions);
router.get('/alerts', inventoryController.getStockAlerts);
router.post(
  '/stock-in',
  stockMovementValidator,
  validate,
  inventoryController.stockIn
);
router.post(
  '/stock-out',
  stockMovementValidator,
  validate,
  inventoryController.stockOut
);
router.post(
  '/adjust',
  authorize('admin', 'manager'),
  stockAdjustmentValidator,
  validate,
  inventoryController.adjustStock
);
router.post(
  '/transfer',
  stockTransferValidator,
  validate,
  inventoryController.transferStock
);

module.exports = router;

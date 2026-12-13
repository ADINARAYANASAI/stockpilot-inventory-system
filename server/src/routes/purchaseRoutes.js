const express = require('express');
const purchaseController = require('../controllers/purchaseController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  purchaseIdValidator,
  createPurchaseValidator,
} = require('../validators/purchaseValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', purchaseController.listPurchases);
router.get('/:id', purchaseIdValidator, validate, purchaseController.getPurchaseById);
router.post(
  '/',
  authorize('admin', 'manager'),
  createPurchaseValidator,
  validate,
  purchaseController.createPurchase
);

module.exports = router;

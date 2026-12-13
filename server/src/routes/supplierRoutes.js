const express = require('express');
const supplierController = require('../controllers/supplierController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  supplierIdValidator,
  createSupplierValidator,
  updateSupplierValidator,
} = require('../validators/supplierValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', supplierController.listSuppliers);
router.get('/:id', supplierIdValidator, validate, supplierController.getSupplierById);
router.post(
  '/',
  authorize('admin', 'manager'),
  createSupplierValidator,
  validate,
  supplierController.createSupplier
);
router.put(
  '/:id',
  authorize('admin', 'manager'),
  updateSupplierValidator,
  validate,
  supplierController.updateSupplier
);
router.delete(
  '/:id',
  authorize('admin', 'manager'),
  supplierIdValidator,
  validate,
  supplierController.deleteSupplier
);

module.exports = router;

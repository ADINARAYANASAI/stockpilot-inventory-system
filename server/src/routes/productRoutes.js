const express = require('express');
const productController = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  productIdValidator,
  createProductValidator,
  updateProductValidator,
} = require('../validators/productValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', productController.listProducts);
router.get('/:id', productIdValidator, validate, productController.getProductById);
router.post(
  '/',
  authorize('admin', 'manager'),
  createProductValidator,
  validate,
  productController.createProduct
);
router.put(
  '/:id',
  authorize('admin', 'manager'),
  updateProductValidator,
  validate,
  productController.updateProduct
);
router.delete(
  '/:id',
  authorize('admin', 'manager'),
  productIdValidator,
  validate,
  productController.deleteProduct
);

module.exports = router;

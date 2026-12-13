const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  categoryIdValidator,
  createCategoryValidator,
  updateCategoryValidator,
} = require('../validators/categoryValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.listCategories);
router.get('/:id', categoryIdValidator, validate, categoryController.getCategoryById);
router.post(
  '/',
  authorize('admin', 'manager'),
  createCategoryValidator,
  validate,
  categoryController.createCategory
);
router.put(
  '/:id',
  authorize('admin', 'manager'),
  updateCategoryValidator,
  validate,
  categoryController.updateCategory
);
router.delete(
  '/:id',
  authorize('admin', 'manager'),
  categoryIdValidator,
  validate,
  categoryController.deleteCategory
);

module.exports = router;

const { body, param } = require('express-validator');

const productIdValidator = [
  param('id').isMongoId().withMessage('Invalid product ID'),
];

const createProductValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ min: 2, max: 150 })
    .withMessage('Product name must be between 2 and 150 characters'),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('SKU is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('SKU must be between 2 and 50 characters'),
  body('barcode')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 80 })
    .withMessage('Barcode cannot exceed 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category').isMongoId().withMessage('Valid category ID is required'),
  body('supplier').isMongoId().withMessage('Valid supplier ID is required'),
  body('brand')
    .trim()
    .notEmpty()
    .withMessage('Brand is required')
    .isLength({ max: 80 })
    .withMessage('Brand cannot exceed 80 characters'),
  body('costPrice')
    .isFloat({ min: 0 })
    .withMessage('Cost price must be a non-negative number'),
  body('sellingPrice')
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a non-negative number'),
  body('stockQuantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock quantity must be a non-negative integer'),
  body('minStockThreshold')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock threshold must be a non-negative integer'),
  body('unit')
    .trim()
    .notEmpty()
    .withMessage('Unit of measurement is required')
    .isLength({ max: 30 })
    .withMessage('Unit cannot exceed 30 characters'),
  body('imageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL()
    .withMessage('Image URL must be a valid URL'),
];

const updateProductValidator = [
  ...productIdValidator,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Product name must be between 2 and 150 characters'),
  body('sku')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('SKU must be between 2 and 50 characters'),
  body('barcode').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('category').optional().isMongoId().withMessage('Valid category ID is required'),
  body('supplier').optional().isMongoId().withMessage('Valid supplier ID is required'),
  body('brand').optional().trim().notEmpty().isLength({ max: 80 }),
  body('costPrice').optional().isFloat({ min: 0 }).withMessage('Cost price must be non-negative'),
  body('sellingPrice').optional().isFloat({ min: 0 }).withMessage('Selling price must be non-negative'),
  body('stockQuantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock quantity must be a non-negative integer'),
  body('minStockThreshold')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock threshold must be a non-negative integer'),
  body('unit').optional().trim().notEmpty().isLength({ max: 30 }),
  body('imageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL()
    .withMessage('Image URL must be a valid URL'),
];

module.exports = {
  productIdValidator,
  createProductValidator,
  updateProductValidator,
};

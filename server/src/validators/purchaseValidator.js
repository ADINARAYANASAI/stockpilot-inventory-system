const { body, param } = require('express-validator');

const purchaseIdValidator = [
  param('id').isMongoId().withMessage('Invalid purchase ID'),
];

const createPurchaseValidator = [
  body('supplierId').isMongoId().withMessage('Valid supplier ID is required'),
  body('poNumber')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('PO number must be between 3 and 50 characters'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one purchase item is required'),
  body('items.*.productId').isMongoId().withMessage('Each item must reference a valid product ID'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Each item quantity must be an integer of at least 1'),
  body('items.*.unitCost')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Unit cost must be a non-negative number'),
  body('tax').optional().isFloat({ min: 0 }).withMessage('Tax must be non-negative'),
  body('discount').optional().isFloat({ min: 0 }).withMessage('Discount must be non-negative'),
  body('purchaseDate').optional().isISO8601().withMessage('Invalid purchase date'),
  body('notes').optional().trim().isLength({ max: 500 }),
];

module.exports = {
  purchaseIdValidator,
  createPurchaseValidator,
};
